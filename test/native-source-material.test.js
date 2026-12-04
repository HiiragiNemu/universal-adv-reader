import test from 'node:test';
import assert from 'node:assert/strict';
import { classicModules } from '../test-support/classic-module-loader.js';
import fs from 'node:fs';
const {nativeSourceWash,sourceRowTotals} = classicModules().load('lib/source-progress-metrics.ts');
test('source material uses native row counts, never source badges or synthetic status', () => {
  assert.equal(nativeSourceWash(sourceRowTotals([{}])),undefined);
  const entry=(r,p,m)=>({progress_rows:r+p+m,chinese_rows:r+p,reviewed_rows:r,pending_review_rows:p});
  assert.equal(nativeSourceWash(sourceRowTotals([entry(0,0,0)])),undefined);
  assert.equal(nativeSourceWash(sourceRowTotals([entry(10,0,0)])), 'linear-gradient(90deg, var(--adv-reviewed) 0% 100%)');
  assert.equal(nativeSourceWash(sourceRowTotals([entry(0,0,2)])), 'linear-gradient(90deg, var(--adv-missing) 0% 100%)');
  assert.equal(nativeSourceWash(sourceRowTotals([entry(3,0,0),entry(0,1,6)])), 'linear-gradient(90deg, var(--adv-reviewed) 0% 25%, var(--adv-pending) 35% 35%, var(--adv-missing) 45% 100%)');
});
test('the real Iris folder and chapter use different measured fractions; parent equals their row-weighted sum', () => {
  const corpus=JSON.parse(fs.readFileSync(new URL('../apps/classic-reader/public/story_index.json',import.meta.url)));
  const group=corpus.filter(x=>x.category==='event_story' && x.folder==='小小的伊丽丝');
  const chapter=group.find(x=>x.nav_title_cn==='面包与伤痕');
  const g=sourceRowTotals(group), c=sourceRowTotals([chapter]);
  assert.equal(g.pending,4);assert.equal(c.pending,2);assert.equal(c.rows,439);
  assert.notEqual(nativeSourceWash(g),nativeSourceWash(c));
  for(const x of [g,c]) {const stops=Array.from(nativeSourceWash(x).matchAll(/(\d+(?:\.\d+)?)%/g),m=>+m[1]);assert.equal(stops.at(-1),100);assert(stops.every((v,i)=>!i||v>=stops[i-1]));}
});
