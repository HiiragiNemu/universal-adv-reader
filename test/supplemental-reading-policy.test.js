import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {classicApp} from '../test-support/classic-module-loader.js';
import {isSupplementalText,supplementalComparison,supplementalReadingLines} from '../apps/classic-reader/lib/supplemental-text.ts';
import {parseStoryContent} from '../apps/classic-reader/lib/story-parser.ts';
import {buildCurrentGenericProgress,loadCurrentGenericProgress} from '../apps/classic-reader/lib/generic-progress-server.ts';
const pub=path.resolve(process.env.ADV_CLASSIC_PUBLIC_ROOT??path.join(classicApp,'public'));
const read=rel=>fs.readFile(path.join(pub,rel.replace(/^\//,'')));
const json=async rel=>JSON.parse(await read(rel));
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=await json('data/legacy-vn/manifests/supplemental-texts.json');
const index=await json('story_index.json');
const plain=s=>s.replace(/\s/g,'');

test('supplied ten source editions and identical archive members are preserved once, apart from native game membership',async()=>{
 assert.equal(manifest.sources.length,10);assert.equal(manifest.entries.length,121);assert.equal(manifest.counts.nativeGameScriptsAdded,0);
 const subset=index.filter(s=>s.source_format==='supplemental-text/v1');
 assert.equal(index.length-subset.length,202);
 assert.deepEqual(subset.map(s=>s.id).sort(),manifest.entries.map(s=>s.id).sort());
 for(const source of manifest.sources){
  const original=await fs.readFile(path.join(manifest.sourceRoot,source.filename));
  assert.equal(hash(original),source.sha256);assert.deepEqual(await read(source.originalPath),original);
  const decoder=new TextDecoder(source.encoding==='utf-8-sig'?'utf-8':source.encoding,{fatal:true});
  const lines=decoder.decode(original).replace(/\r\n?/g,'\n').split('\n');
  const covered=new Set();
  for(const record of manifest.entries.filter(e=>e.sourceSha256===source.sha256)){
   for(let i=record.startLine-1;i<record.endLine;i++){assert(!covered.has(i),'overlapping source span '+record.id);covered.add(i);}
   assert.equal(plain(record.paragraphs.map(p=>p.original).join('\n')),plain(lines.slice(record.startLine-1,record.endLine).join('\n')),record.id+' preserves every source character');
  }
  for(let i=0;i<lines.length;i++)if(lines[i].trim())assert(covered.has(i),source.filename+':'+(i+1));
 }
 for(const archive of manifest.archives){assert.equal(archive.members,10);assert.equal(archive.byteIdenticalToLooseSources,true);assert.equal(archive.importedAgain,false);}
});

test('each supplied paragraph remains a separate source-bound reading row with no synthesized Japanese or review flag',async()=>{
 for(const record of manifest.entries){
  const entry=index.find(s=>s.id===record.id),bytes=await read(record.path);assert.equal(hash(bytes),record.sha256);
  const rows=parseStoryContent(bytes.toString('utf8'),{mergeConsecutiveTextLines:false}).lines.filter(r=>!r.isHeader);
  assert.equal(rows.length,record.paragraphs.length,entry.id);
  assert.equal(entry.progress_rows,rows.length,entry.id);
  assert.equal(entry.pending_review_rows,0);assert.equal(entry.human_verified,true);assert.equal(entry.has_jp,false);assert.equal(entry.path_jp,undefined);
  for(let i=0;i<rows.length;i++){assert.equal(rows[i].speaker,record.paragraphs[i].speaker);assert.equal(rows[i].text,record.paragraphs[i].text);}
 }
});

test('direct supplemental links keep unmerged paragraphs before and after the index; only the final transcription loses its prefixes in reading mode',async()=>{
 for(const story of index){
  const expected=story.source_format==='supplemental-text/v1';
  assert.equal(isSupplementalText(story.id,false),expected,story.id);
  assert.equal(isSupplementalText(story.id,false,story.source_format),expected,story.id);
  assert.equal(isSupplementalText(story.id,true),false);
 }
 const id='legacy-narcissu-texts-bride-012',source=manifest.entries.find(e=>e.id===id);
 const events=parseStoryContent((await read(source.path)).toString('utf8'),{mergeConsecutiveTextLines:false}).lines.filter(x=>!x.isHeader);
 const copy=structuredClone(events),view=supplementalReadingLines(id,events);
 assert.equal(view.length,202);
 assert.deepEqual(view.map(x=>x.text),source.paragraphs.map(p=>p.original.trim().replace(/^\[0-F-\d{4}\][ \t　]*/gm,'')));
 assert.equal(view[21].text.split('\n').length,2);
 assert.equal(view[21].text.includes('反面教材'),true);
 assert.deepEqual(events,copy);
 assert.equal(supplementalReadingLines('legacy-narcissu-texts-bride-011',events),events);
 assert.deepEqual(supplementalReadingLines(id,view),view);
 assert.equal(supplementalReadingLines(id,[{speaker:'旁白',text:'原注 [0-F-0012]'}])[0].text,'原注 [0-F-0012]');
});

test('single-newline novel and Himeko editions never collapse a whole chapter into one narration cell',()=>{
 for(const source of manifest.sources.filter(s=>['novel1','himeko'].includes(s.id))){
  const records=manifest.entries.filter(e=>e.sourceSha256===source.sha256);
  for(const record of records)for(const paragraph of record.paragraphs)assert(!paragraph.original.includes('\n'),record.id);
 }
 const prologue=manifest.entries.find(e=>e.id==='legacy-narcissu-texts-novel1-002');
 assert(prologue.paragraphs.length>30);assert.equal(index.find(s=>s.id===prologue.id).progress_rows,prologue.paragraphs.length);
});

test('native projection separates two pending and six relocated Japanese rows from six translation proofreading tasks',async()=>{
 const direct=await buildCurrentGenericProgress(pub),snapshot=await loadCurrentGenericProgress(pub);
 assert.deepEqual(snapshot,direct,'initial catalog/snapshot and asynchronous API use the same counts');
 assert.equal(direct.withoutChinese,0);assert.equal(direct.entries.reduce((n,e)=>n+e.unmatchedJapaneseRows,0),8);
 assert.deepEqual(direct.entries.filter(e=>e.unmatchedJapaneseRows).map(e=>[
   e.identity,e.unmatchedJapaneseRows,e.pendingCorrespondenceRows??0,e.pendingCorrespondenceJapaneseRows??0,e.relocatedJapaneseRows??0,e.missingChineseRows,
 ]).sort(),[['narcissu-3rd/nard01',2,3,2,0,0],['narcissu-3rd/nar3_05',2,0,0,2,0],['narcissu-3rd/nar3_08',1,0,0,1,0],['narcissu-3rd/nara03',3,0,0,3,0]].sort());
 assert.equal(direct.entries.reduce((n,e)=>n+(e.pendingCorrespondenceJapaneseRows??0),0),2);
 assert.equal(direct.entries.reduce((n,e)=>n+(e.relocatedJapaneseRows??0),0),6);
 assert.equal(direct.entries.reduce((n,e)=>n+e.missingChineseRows,0),0);
 assert.equal(direct.chineseRows+8,direct.rows);assert.equal(direct.pendingReviewRows,134);
 const policyHumanVerified=direct.humanVerified;
 assert.equal(policyHumanVerified,317,'translation-policy count is separate from human correspondence acceptance');
 assert.equal(direct.needsReview,6);
 assert.deepEqual(direct.entries.filter(e=>e.pendingReviewRows).map(e=>[e.identity,e.pendingReviewRows]).sort(),[
  ['kana-okaeri/ev49b',1],['narcissu-3rd/nar3_04',2],['narcissu-3rd/nar3_07',1],['narcissu-3rd/nar3_08',1],['narcissu-3rd/product',4],['narcissu-himeko/omake_062',125],
 ].sort());
 assert.equal(direct.rows,direct.reviewedRows+direct.pendingReviewRows+8);
 for(const e of direct.entries){
  const pending=e.pendingCorrespondenceJapaneseRows??0,relocated=e.relocatedJapaneseRows??0,missing=e.missingChineseRows;
  assert.ok([pending,relocated,missing].every(n=>Number.isSafeInteger(n)&&n>=0),e.identity);
  assert.equal(e.unmatchedJapaneseRows,pending+relocated+missing,e.identity+' exact correspondence decomposition');
  assert.equal(missing,0,e.identity+' has no unexplained Chinese gap');
  const s=index.find(s=>s.id===e.id);assert.equal(s.reviewed_rows,e.reviewedRows);assert.equal(s.pending_review_rows,e.pendingReviewRows);assert.equal(s.progress_rows,e.rows);
 }
});

test('edition notes are scoped to the unchanged archive and link to real playable-edition CN events',async()=>{
 const found=index.map(story=>[story,supplementalComparison(story,index)]).filter(([,link])=>link);
 const first = new Map([
  ['one-003', ['nar1_01', 'mjo-5099']],
  ['one-013', ['nar1_06', 'mjo-19a8']],
  ['one-014', ['nar1_06', 'mjo-4954']],
  ['one-016', ['nar1_07', 'mjo-5513']],
 ]);
 assert.equal(found.length,4 + first.size);
 assert.equal(found.filter(([s])=>s.source_identity.startsWith('narcissu-texts/bride-')).length,4);
 for(const [story,link]of found){
  const [route,anchor]=link.href.split('#');
  const target=index.find(s=>'/reader/'+s.id===route);
  assert.ok(target?.has_cn && target.has_jp);
  const doc=await json('data/legacy-vn/'+target.source_identity+'.routes.json');
  const cn=doc.variantRoutes.find(v=>v.variantId===doc.chineseVariantId);
  const hits=cn.sections.flatMap(s=>s.events).filter(e=>'source-cn-'+e.eventId===anchor);
  assert.equal(hits.length,1);
  const piece=story.source_identity.split('/').at(-1);
  if(first.has(piece)){
   const [script,event]=first.get(piece);
   assert.equal(target.source_identity,'narcissu-3rd/'+script);
   assert.equal(hits[0].eventId,event);
   const voices=hits[0].cues?.filter(c=>c.kind==='voice').map(c=>c.raw.sourceKey)??[];
   assert.deepEqual(voices,piece==='one-014'?['nv310']:[]);
   const other=index.find(s=>s.source_identity==='narcissu-texts/bride-005');
   assert.equal(supplementalComparison({...story,supplement_source:other.supplement_source},index),undefined);
   first.delete(piece);
  }
  assert.equal(supplementalComparison({...story,supplement_source:{...story.supplement_source,sha256:'changed'}},index),undefined);
  assert.equal(supplementalComparison(story,index.filter(s=>s!==target)),undefined);
  assert.equal(supplementalComparison({...story,source_format:'other'},index),undefined);
 }
 assert.equal(first.size,0);
});
