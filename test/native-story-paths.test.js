import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexStoryPaths } from '../apps/classic-reader/lib/native-story-paths.ts';
import { indexNativeEventRows } from '../apps/classic-reader/lib/native-section-anchors.ts';
import { parseLegacyVoiceRouteDocument } from '../apps/classic-reader/lib/legacy-vn-voice-routing.ts';

const id = 'narcissu-3rd/nara07';
const input = JSON.parse(readFileSync(new URL('../apps/classic-reader/public/data/legacy-vn/narcissu-3rd/nara07.routes.json',import.meta.url), 'utf8'));
const route = parseLegacyVoiceRouteDocument(input, id);
const rows = [
  ['mjo-7258', 'mjo-8e96'], ['mjo-72ce', 'mjo-8f28'], [], ['mjo-7e43', 'mjo-9dd3'], ['mjo-7ed3', 'mjo-9e7f'],
].map(([c,j]) => c ? { cnSlot:{eventIds:[c]}, jpSlot:{eventIds:[j]} } : {});

test('both endings are identified by their source events and move with the rows', () => {
  const snapshot = structuredClone(route);
  for (const offset of [0, 3, 417]) {
    const anchors = indexNativeEventRows([...Array.from({ length:offset },()=>({})), ...rows]);
    assert.deepEqual([...indexStoryPaths(route, anchors)], [[offset+1,'分支一 · 本话内结束'],[offset+4,'分支二 · 续接下一话']]);
  }
  assert.deepEqual(route, snapshot);
});

test('do not classify a different story, partial data, displaced pairs, or a changed successor', () => {
  const anchors = indexNativeEventRows(rows);
  for (const doc of [null, {...route,canonicalStoryId:'narcissu-3rd/nara08'}, {...route,variantRoutes:route.variantRoutes.slice(1)}]) {
    assert.equal(indexStoryPaths(doc, anchors),undefined);
  }
  for (const side of ['cn','jp']) for(const id of anchors[side].keys()){
    const altered = structuredClone(anchors);
    altered[side].set(id,99);
    assert.equal(indexStoryPaths(route,altered),undefined);
    altered[side].delete(id);
    assert.equal(indexStoryPaths(route,altered),undefined);
  }
  for (const id of ['mjo-7258','mjo-8e96','mjo-7e43','mjo-9dd3']) {
    const other = structuredClone(route);
    const target = other.variantRoutes.flatMap(x=>x.sections).flatMap(s=>s.events).find(e=>e.eventId===id);
    target.nextEventId = 'changed';
    assert.equal(indexStoryPaths(other, anchors),undefined);
  }
});
