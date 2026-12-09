import { account, stable, origin, checkDestination } from './media-routing.mjs';
// Only large, content-addressed WAVs move. Pages, its two shards and their
// credentials stay on the original account. Never deploy over the legacy relay.
import { setTimeout as delay } from 'node:timers/promises';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const app = path.join(root, 'apps/classic-reader');
const require = createRequire(path.join(app,'package.json'));
export { account, stable, origin };
const bucket = 'universal-adv-media', api = 'https://api.cloudflare.com/client/v4';
const cache = 'public, max-age=31536000, immutable';
const digest = (data, alg='sha256') => createHash(alg).update(data).digest('hex');
function ensure(ok, msg) { if (!ok) throw Error(msg); }

export function budget(used, added) {
  const remaining = 10_000_000_000 - used - added;
  ensure([used,added].every(x => Number.isSafeInteger(x) && x >= 0), 'Invalid R2 ledger');
  if (remaining < 100_000_000) console.warn('LOW R2 HEADROOM: estimated remaining bytes',remaining);
  ensure(!added || remaining >= 0, 'Projected usage exceeds the 10 GB planning threshold. Nothing uploaded. Review live usage and obtain an explicit cost decision before proceeding.');
  return remaining;
}
function credential() {
  if (process.env.ADV_MEDIA_API_TOKEN) return process.env.ADV_MEDIA_API_TOKEN;
  const p = spawnSync(process.execPath,[path.join(app,'node_modules/wrangler/bin/wrangler.js'),'auth','token','--json'],
    {cwd:root,encoding:'utf8',windowsHide:true,env:{...process.env,WRANGLER_SEND_METRICS:'false',CLOUDFLARE_ACCOUNT_ID:account}});
  let token;
  try { if (p.status === 0) token = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'))).token; } catch {}
  ensure(token,'Sign in with Wrangler or supply ADV_MEDIA_API_TOKEN for the destination account.');
  return token;
}
export async function syncLarge(objects, corpus, { dryRun=true }={}) {
  checkDestination();
  ensure(typeof dryRun==='boolean','Expected explicit boolean dryRun');
  const { fetch, EnvHttpProxyAgent } = require('undici');
  const token = credential(), dispatcher = new EnvHttpProxyAgent({connectTimeout:30000,bodyTimeout:300000,headersTimeout:300000});
  async function request(route, init={}) {
    if (init.method === 'PUT') {
      ensure(!dryRun && route.startsWith(own+'/objects/') && /^[a-f0-9]{64}\.wav$/.test(route.slice((own+'/objects/').length)), 'Blocked media write outside destination');
    } else {
      ensure(!init.method || (route==='/graphql' && init.method==='POST'), 'Unexpected media API operation');
    }
    // Resume at the failed inventory page, before visiting any rows.
    // Never retry a PUT: after an ambiguous response, re-inventory first.
    for (let attempt=0; ; attempt++) {
      let status;
      try {
        const res = await fetch(api + route,{...init,dispatcher,redirect:'error',signal:AbortSignal.timeout(360000),
          headers:{...init.headers, Authorization:'Bearer '+token}});
        status=res.status;
        if (!res.ok) {
          await res.body?.cancel();
          throw Error('Cloudflare '+status+' '+route.split('?')[0]);
        }
        const j = await res.json();
        ensure(!j.errors?.length && j.success !== false,'Cloudflare refused inventory or update');
        return j;
      } catch (error) {
        const transient = error instanceof TypeError || error.name==='TimeoutError' ||
          status===429 || status>=500;
        if (init.method==='PUT' || !transient || attempt>=2) throw error;
        console.warn('Retrying read:',route.split('?')[0],attempt+1);
        await delay(1000 * 2**attempt);
      }
    }
  }
  const base = '/accounts/'+account, buckets = base+'/r2/buckets', own = buckets+'/'+bucket;
  async function list(route,visit) {
    const seen = new Set(); let cursor='';
    for (;;) {
      const j = await request(route+(route.includes('?')?'&':'?')+'per_page=1000'+(cursor?'&cursor='+encodeURIComponent(cursor):''));
      const rows = j.result.buckets || j.result;
      ensure(Array.isArray(rows),'Unexpected R2 list');rows.forEach(visit);
      const info=j.result_info;
      ensure(typeof info?.is_truncated === 'boolean' || rows.length<1000,'Incomplete pagination metadata');
      if (!info?.is_truncated) break;
      cursor=info.cursor;ensure(cursor && !seen.has(cursor),'Incomplete R2 pagination');seen.add(cursor);
    }
  }
  try {
    ensure(!(await request(own+'/domains/managed')).result.enabled && !(await request(own+'/domains/custom')).result.domains.length,'Bucket must stay private');
    const binding=(await request(base+'/workers/scripts/universal-adv-large-media/settings')).result.bindings;
    ensure(binding.some(b=>b.type==='r2_bucket' && b.name==='MEDIA' && b.bucket_name===bucket),'Destination Worker binding mismatch');
    const since=new Date(Date.now()-24*3600000).toISOString().split('.')[0]+'Z';
    const query='{viewer{accounts(filter:{accountTag:"'+account+'"}){r2StorageAdaptiveGroups(limit:2000,filter:{datetime_geq:"'+since+'"},orderBy:[datetime_DESC]){max{objectCount uploadCount payloadSize metadataSize} dimensions{datetime bucketName}}}}}';
    const data=await request('/graphql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query})});
    const stats=new Map();
    for(const {dimensions:{bucketName},max} of data.data.viewer.accounts[0].r2StorageAdaptiveGroups) {
      if(!stats.has(bucketName)) stats.set(bucketName,[]);
      stats.get(bucketName).push(max);
    }
    const names=[], existing=new Map(), inventory=[];
    await list(buckets,b=>names.push(b.name));
    ensure(names.includes(bucket),'Destination bucket missing');
    let used=0;
    for(const name of names) {
      let bytes=0, count=0;
      await list(buckets+'/'+encodeURIComponent(name)+'/objects'+(name===bucket?'?include=httpMetadata&include=customMetadata':''),item=>{
        bytes+=item.size;count++;if(name===bucket) existing.set(item.key,item);
      });
      const samples=stats.get(name) || [];
      const latest=samples[0];
      // Some recent analytics intervals are partial. Prefer a sample matching
      // BOTH the live count and payload; never ignore a pending upload.
      const s=samples.find(v=>v.objectCount===count && v.payloadSize===bytes) || latest;
      // The dedicated WAV bucket may not have its first analytics sample yet.
      // Its metadata is known from the paginated inventory; other buckets
      // still require account metrics. This publisher never uses multipart.
      const knownWavBucket=name===bucket && [...existing.values()].every(x=>
        /^[a-f0-9]{64}\.wav$/.test(x.key) && x.http_metadata?.contentType==='audio/wav' &&
        x.http_metadata?.cacheControl===cache && Object.keys(x.custom_metadata??{}).length===0);
      ensure(latest ? latest.uploadCount===0 : knownWavBucket,'Missing storage metrics or pending multipart uploads: '+name);
      const metadata=knownWavBucket ? Math.max(s?.metadataSize??0,count*1024)
        : s.metadataSize+Math.max(0,count-s.objectCount)*1024;
      used+=bytes+metadata;inventory.push({name,bytes,count,metadata,matchedSample:s?.objectCount===count && s?.payloadSize===bytes});
    }
    const entries=new Map();let added=0;
    for (const obj of objects) {
      ensure(/^[a-f0-9]{64}$/.test(obj.sha256) && obj.key===obj.sha256+'.wav' && !entries.has(obj.key),'Invalid or duplicate WAV key');
      const file=await fs.realpath(path.resolve(corpus,obj.relativePath));
      ensure(file.startsWith(path.resolve(corpus)+path.sep),'Media source escapes corpus');
      const bytes=await fs.readFile(file);
      ensure(bytes.length===obj.bytes && digest(bytes)===obj.sha256,'Source differs from manifest: '+obj.key);
      const found=existing.get(obj.key);
      if(found) ensure(found.size===obj.bytes && found.etag===digest(bytes,'md5') && found.http_metadata?.contentType==='audio/wav' && found.http_metadata?.cacheControl===cache,'Unexpected existing object; refusing overwrite');
      else added+=bytes.length+1024;
      entries.set(obj.key,{file,obj});
    }
    const remaining=budget(used,added);
    // Check the live compatibility relay BEFORE any upload. A rollback must
    // stop publishing, not leave new content reachable via the origin alone.
    const sample=[...existing.keys()].find(k=>/^[a-f0-9]{64}\.wav$/.test(k));
    ensure(sample,'No existing WAV to verify the live relay; review routing before publishing.');
    for (const host of [origin,stable]) {
      const r=await fetch(host+'/'+sample,{dispatcher,method:'HEAD',redirect:'error',signal:AbortSignal.timeout(30000)});
      ensure(r.status===200 && Number(r.headers.get('content-length'))===existing.get(sample).size &&
        r.headers.get('etag')==='"'+sample.slice(0,-4)+'"' && (host!==stable || r.headers.get('x-adv-media-origin')==='v2'),
        'Missing or stale media relay; no upload started.');
    }
    console.log(JSON.stringify({account,bucket,origin,stable,relay:'v2',inventory,added,remaining,dryRun}));
    if(dryRun)return;
    for(const [key,{file,obj}] of entries) {
      if(!existing.has(key)) {
        const body=await fs.readFile(file);ensure(digest(body)===obj.sha256,'Source changed during upload');
        await request(own+'/objects/'+key,{method:'PUT',headers:{'Content-Type':'audio/wav','Cache-Control':cache},body});
      }
      for(const host of [origin,stable]) {
        const res=await fetch(host+'/'+key,{dispatcher,redirect:'error',method:existing.has(key)?'HEAD':'GET',signal:AbortSignal.timeout(360000)});
        ensure(res.status===200 && Number(res.headers.get('content-length'))===obj.bytes && res.headers.get('etag')==='"'+obj.sha256+'"' && (host!==stable || res.headers.get('x-adv-media-origin')==='v2'),'Media endpoint readback failed: '+host+'/'+key);
        if(!existing.has(key)) ensure(digest(Buffer.from(await res.arrayBuffer()))===obj.sha256,'Uploaded WAV digest mismatch');
      }
    }
    console.log('Verified destination and compatibility URLs:',entries.size);
  } finally { await dispatcher.close(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  ensure(!args.length || (args.length===1 && args[0]==='--sync'), 'Expected no arguments (inventory) or --sync (add missing WAVs only)');
  const media=JSON.parse(await fs.readFile(path.join(root,'work/cloudflare/media-manifest.json'),'utf8'));
  const corpus=await fs.realpath(process.env.ADV_CORPUS_REPOSITORY || path.join(root,'../narcissu-kana-research'));
  await syncLarge(media.objects, corpus, {dryRun:!args.length});
}
