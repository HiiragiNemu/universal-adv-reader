import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { checkDestination, publicationMode, publicMediaURL } from '../tools/cloudflare/media-routing.mjs';
import bridge from '../tools/cloudflare/large-media-bridge.mjs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { account, budget, origin, stable, syncLarge } from '../tools/cloudflare/adv-private-media.mjs';

const key = '/' + '1'.repeat(64) + '.wav';
test('only the target owns an R2 binding and existing Pages redirects stay stable', async () => {
  const config = async name => JSON.parse(await fs.readFile(new URL('../config/cloudflare/'+name, import.meta.url)));
  const source = await config('large-media-bridge.jsonc');
  const target = await config('large-media-origin.jsonc');
  assert.notEqual(source.account_id, account);
  assert.equal(target.account_id, account);
  assert.equal(source.r2_buckets, undefined);
  assert.deepEqual(target.r2_buckets, [{binding:'MEDIA',bucket_name:'universal-adv-media'}]);
  assert.equal((await config('media-deployment.json')).largeMediaUrl, stable);
});
test('relay streams bytes, preserves conditional range and CORS, never forwards credentials', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, origin + key);
    assert.equal(init.redirect,'manual');
    assert.equal(init.headers.get('range'),'bytes=2-3');
    assert.equal(init.headers.get('if-range'),'"v"');
    assert.equal(init.headers.get('authorization'),null);
    assert.equal(init.headers.get('cookie'),null);
    return new Response('ab',{status:206,headers:{'Content-Range':'bytes 2-3/4','Access-Control-Allow-Origin':'*'}});
  });
  const res = await bridge.fetch(new Request(stable+key,{headers:{Range:'bytes=2-3','If-Range':'"v"',Authorization:'test',Cookie:'test'}}));
  assert.equal(fetch.mock.callCount(),1);
  assert.equal(res.status,206);
  assert.equal(res.headers.get('content-range'),'bytes 2-3/4');
  assert.equal(res.headers.get('access-control-allow-origin'),'*');
  assert.equal(res.headers.get('x-adv-media-origin'),'v2');
  assert.equal(await res.text(),'ab');
});
test('legacy URL stays read-only, rejects arbitrary routes and never follows redirects', async t => {
  const net=t.mock.method(globalThis,'fetch',async()=>Response.redirect('https://example.invalid/'));
  for(const [method,path,status] of [['GET','/',404],['GET',key+'?x',404],['PUT',key,405],['DELETE',key,405],['OPTIONS',key,204]]) {
    assert.equal((await bridge.fetch(new Request(stable+path,{method}))).status,status);
  }
  assert.equal(net.mock.callCount(),0);
  assert.equal((await bridge.fetch(new Request(stable+key))).status,503);
});
test('low capacity warns without an artificial 20 MB floor; over-budget writes stop', t => {
  const warning=t.mock.method(console,'warn',()=>{});
  assert.equal(budget(9_945_290_231,50_000_000),4_709_769);
  assert.equal(warning.mock.callCount(),1);
  assert.equal(budget(10_000_000_001,0),-1);
  assert.throws(()=>budget(9_999_999_999,2),/Nothing uploaded/);
  assert.throws(()=>budget(NaN,1));
});

test('old flags and ambiguous modes stop before the release workflow', () => {
  for (const entry of ['release','deploy']) {
    assert.equal(publicationMode(entry,[],{}),'pages');
    for (const args of [['--media'],['--media-only'],['--media','--media-only'],
      ['--verify-only','--sync-media-only'],['--unknown']]) {
      assert.throws(()=>publicationMode(entry,args,{}),/No deployment started/);
    }
    assert.throws(()=>publicationMode(entry,[],{npm_config_media:'true'}));
  }
  assert.equal(publicationMode('release',['--sync-media'],{}),'--sync-media');
  assert.equal(publicationMode('deploy',['--sync-media-only'],{}),'--sync-media-only');
  assert.equal(publicationMode('deploy',['--verify-only'],{}),'--verify-only');
  assert.throws(()=>publicationMode('release',['--verify-only'],{}));
});

test('a conflicting account or stale debug override stops publication', () => {
  checkDestination({CLOUDFLARE_ACCOUNT_ID:account});
  for (const name of ['CLOUDFLARE_ACCOUNT_ID','CF_ACCOUNT_ID']) {
    assert.throws(()=>checkDestination({[name]:'old-account'}),/Conflicting account/);
  }
  assert.equal(publicMediaURL(stable,stable),stable);
  assert.throws(()=>publicMediaURL(origin,''),/Unexpected ADV/);
  assert.throws(()=>checkDestination({ADV_LARGE_MEDIA_URL:'https://cda98a47-example.workers.dev'}));
});

test('preflight is read-only; stale relay blocks writes; only the target receives a simulated PUT', async t => {
  // No real network or credentials. Use this file as a byte fixture.
  const require = createRequire(new URL('../apps/classic-reader/package.json',import.meta.url));
  const undici = require('undici');
  const old = {...process.env};
  t.after(() => {
    for (const key of ['ADV_MEDIA_API_TOKEN','CF_ACCOUNT_ID','CLOUDFLARE_ACCOUNT_ID','ADV_LARGE_MEDIA_URL']) {
      if (old[key]===undefined) delete process.env[key]; else process.env[key]=old[key];
    }
  });
  process.env.ADV_MEDIA_API_TOKEN='local-test-only';
  for (const key of ['CF_ACCOUNT_ID','CLOUDFLARE_ACCOUNT_ID','ADV_LARGE_MEDIA_URL']) delete process.env[key];
  const file=fileURLToPath(import.meta.url), bytes=await fs.readFile(file);
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const obj={key:sha256+'.wav',sha256,bytes:bytes.length,relativePath:path.basename(file)};
  const bucket='universal-adv-media', sample='f'.repeat(64)+'.wav';
  const base='/client/v4/accounts/'+account, uploads=[];
  let relay=true, failWrite=false, interrupted=false;
  t.mock.method(undici,'fetch',async (url,opts)=>{
    const u=new URL(url);
    if ([origin,stable].includes(u.origin)) {
      const isSample=u.pathname==='/'+sample;
      const headers={'Content-Length':String(isSample?1:bytes.length),ETag:'"'+u.pathname.slice(1,-4)+'"'};
      if (relay && u.origin===stable) headers['X-ADV-Media-Origin']='v2';
      return new Response(opts.method==='HEAD'?null:bytes,{headers});
    }
    assert.equal(u.origin,'https://api.cloudflare.com');
    if (u.pathname==='/client/v4/graphql') {
      return Response.json({data:{viewer:{accounts:[{r2StorageAdaptiveGroups:[]}]}}});
    }
    assert.ok(u.pathname.startsWith(base+'/'));
    if (opts.method==='PUT') {
      assert.equal(u.pathname,base+'/r2/buckets/'+bucket+'/objects/'+obj.key);
      assert.deepEqual(opts.body,bytes);
      uploads.push(u.pathname);
      if (failWrite) throw new TypeError('simulated lost write response');
      return Response.json({success:true});
    }
    assert.equal(opts.method,undefined);
    const ok=result=>Response.json({success:true,result});
    if (u.pathname.endsWith('/managed')) return ok({enabled:false});
    if (u.pathname.endsWith('/custom')) return ok({domains:[]});
    if (u.pathname.endsWith('/settings')) return ok({bindings:[{name:'MEDIA',type:'r2_bucket',bucket_name:bucket}]});
    if (u.pathname.endsWith('/buckets')) return ok({buckets:[{name:bucket}]});
    assert.ok(u.pathname.endsWith('/objects'));
    if (!interrupted) { interrupted=true; throw new TypeError('simulated inventory interruption'); }
    return ok([{key:sample,size:1,http_metadata:{contentType:'audio/wav',cacheControl:'public, max-age=31536000, immutable'}}]);
  });
  const sync=options=>syncLarge([obj],path.dirname(file),options);
  await sync();
  assert.ok(interrupted);
  assert.equal(uploads.length,0);
  relay=false;
  await assert.rejects(sync({dryRun:false}),/stale media relay/);
  assert.equal(uploads.length,0);
  relay=true;failWrite=true;
  await assert.rejects(sync({dryRun:false}),/lost write response/);
  assert.equal(uploads.length,1);
  failWrite=false;
  await sync({dryRun:false});
  assert.equal(uploads.length,2);
});
