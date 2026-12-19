import test from 'node:test';
import assert from 'node:assert/strict';
import { captureReadingPosition, pageForReadingRow, restoreReadingPosition } from './reader-theme-position.ts';

function fixture(rows: number[][]) {
  let delta: ScrollToOptions | undefined;
  const main = {
    getBoundingClientRect: () => ({top: 80, bottom: 810}),
    scrollBy: (options: ScrollToOptions) => { delta = options; },
  };
  const list = rows.map(([index,top,height]) => ({
    dataset:{readerRowIndex:String(index)}, closest: () => main,
    getBoundingClientRect: () => ({top,height,bottom:top + height}),
  }));
  const doc = { closest: () => main, querySelectorAll: () => list };
  return {doc:doc as unknown as HTMLElement, row:list[0] as unknown as HTMLElement, moved:()=>delta};
}

test('paper to frost: remember the visible row, not the page index', () => {
  const {doc} = fixture([[200,0,80],[201,80,0],[202,85,72],[203,157,40]]);
  const p = captureReadingPosition(doc);
  assert.deepEqual(p,{rowIndex:202,top:5});
  const dest = fixture([[202,460,66]]);
  restoreReadingPosition(dest.row, p.top);
  assert.deepEqual(dest.moved(),{top:375,behavior:'instant'});
});

test('frost to paper: a long clipped row keeps its negative offset', () => {
  const {doc} = fixture([[256,-120,750],[257,630,60]]);
  const p = captureReadingPosition(doc);
  assert.deepEqual(p,{rowIndex:256,top:-200});
  const dest = fixture([[256,-139,712]]);
  restoreReadingPosition(dest.row, p.top);
  assert.deepEqual(dest.moved(),{top:-19,behavior:'instant'});
});

test('empty or offscreen reader has no stale row to restore', () => {
  assert.equal(captureReadingPosition(null),null);
  assert.equal(captureReadingPosition(fixture([[0,830,60]]).doc),null);
});

test('a folded scene stays one viewport slot across the 200 / 120 page boundary', () => {
  const slots = new Map([[212, 119], [250, 119], [251, 120]]);
  assert.equal(pageForReadingRow(212, 120, slots), 0);
  assert.equal(pageForReadingRow(250, 120, slots), 0);
  assert.equal(pageForReadingRow(251, 120, slots), 1);
  assert.equal(pageForReadingRow(251, 200, slots), 0);
  assert.equal(pageForReadingRow(251, 120), 2);
  const { doc, row } = fixture([[212, 60, 110]]);
  delete row.dataset.readerRowIndex;
  row.id = 'line-212';
  assert.deepEqual(captureReadingPosition(doc), {rowIndex: 212, top: -20});
});
