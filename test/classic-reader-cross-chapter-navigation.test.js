import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { classicApp, classicModules } from '../test-support/classic-module-loader.js';

const publicRoot = process.env.ADV_CLASSIC_PUBLIC_ROOT ?? path.join(classicApp, 'public');
const stories = JSON.parse(fs.readFileSync(path.join(publicRoot, 'story_index.json'), 'utf8'));
const source = stories.find(story => story.source_identity === 'narcissu-3rd/nar3_06');
const target = stories.find(story => story.source_identity === 'narcissu-3rd/nar3_07');
assert.ok(source && target);
const { parseStoryIndex } = classicModules().load('lib/story-index.ts');
const relation = {
  id: 'iris-cn06-to-jp07',
  source_locale: 'zh-CN', source_event_ids: ['mjo-51e0'],
  target_story_id: target.id, target_locale: 'ja-JP', target_event_id: 'mjo-c5',
  message_cn: '这一段中文对应日文下一章的开头。',
  message_jp: 'この中国語部分は次章の日本語冒頭に対応します。',
};

test('cross-chapter navigation retains original story identities, text paths and source event ids', () => {
  const before = structuredClone(source);
  const entry = { ...source, cross_chapter_relations: [relation] };
  const parsed = parseStoryIndex([entry, target]);
  assert.deepEqual(parsed[0].cross_chapter_relations, [relation]);
  assert.equal(parsed[0].source_identity, before.source_identity);
  assert.equal(parsed[0].source_archive_identity, before.source_archive_identity);
  assert.equal(parsed[0].path_cn, before.path_cn);
  assert.equal(parsed[0].path_jp, before.path_jp);
  assert.deepEqual(parsed[0].sections, before.sections);
  assert.deepEqual(source, before);
});

test('cross-chapter metadata rejects unsafe routes, duplicate ids, invalid locales, invalid events and empty messages', () => {
  for (const change of [
    { id: '../relation' }, { source_locale: 'en' }, { target_locale: 'zh' },
    { target_story_id: '../reader/other' }, { target_story_id: 'https://example.invalid' },
    { target_story_id: 'other-safe-id' }, { target_event_id: '../mjo-1' },
    { source_event_ids: [] }, { source_event_ids: ['mjo-51e0', 'mjo-51e0'] },
    { source_event_ids: ['mjo-51e0', 4] }, { source_event_ids: ['mjo-51e0', ''] },
    { message_cn: '' }, { message_jp: '  ' }, { message_cn: 'text\u0000' },
    { message_jp: 'x'.repeat(2049) },
  ]) {
    assert.throws(() => parseStoryIndex([{ ...source,
      cross_chapter_relations: [{ ...relation, ...change }],
    }]), /cross_chapter_relations/u);
  }
  assert.throws(() => parseStoryIndex([{ ...source,
    cross_chapter_relations: [relation, { ...relation }],
  }]), /cross_chapter_relations/u);
  assert.throws(() => parseStoryIndex([{ ...source,
    cross_chapter_relations: { ...relation },
  }]), /cross_chapter_relations/u);
});

const { indexIrisLocations, crossChapterRelationForRow, nativeChapterRelationHref } =
  classicModules().load('lib/native-section-anchors.ts');

test('Iris 06/07 sentence links match all 46 CN and 45 JP native sources, not the chapter header', () => {
  const registry = JSON.parse(fs.readFileSync(path.join(publicRoot, 'native-reader-revisions.json'), 'utf8'));
  const revision = registry.entries[target.source_identity];
  const review = JSON.parse(fs.readFileSync(path.join(publicRoot, revision.path), 'utf8')).translationReview.rows;
  const before = structuredClone([source, target]);
  const cn = indexIrisLocations(source, stories), jp = indexIrisLocations(target, stories);
  const groups = new Map();
  for (const id of target.cross_chapter_relations[0].source_event_ids) {
    const reviewed = review['["mjo/narcissu3/scenario.arc.unpacked/nar3_07","main"]/' + id];
    const [origin] = reviewed.sources;
    assert.equal(origin.identity, source.source_identity);
    assert.equal(reviewed.state, 'reviewed');
    const key = origin.eventIds.join(',');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(id);
  }
  assert.equal(groups.size, 44);
  assert.equal(cn.size, 46);
  assert.equal(jp.size, 45);
  for (const [ids, events] of groups) {
    const cnIds = ids.split(',');
    const forward = {cn:{text:'句'}, cnSlot:{eventIds:cnIds}};
    const reverse = {jp:{text:'文'}, jpSlot:{eventIds:events}};
    assert.equal(nativeChapterRelationHref(crossChapterRelationForRow(source, forward, cn)),
      '/reader/' + target.id + '#source-jp-' + events[0]);
    assert.equal(nativeChapterRelationHref(crossChapterRelationForRow(target, reverse, jp)),
      '/reader/' + source.id + '#source-cn-' + cnIds[0]);
    for (const id of cnIds) assert.equal(cn.get(id).target_event_id, events[0]);
    for (const id of events) assert.equal(jp.get(id).target_event_id, cnIds[0]);
  }
  assert.deepEqual([source, target], before);
  assert.equal(nativeChapterRelationHref(source.cross_chapter_relations[0]), '/reader/' + target.id + '#source-jp-mjo-c5');
});

test('Iris row hints require both intact scene lists, one unambiguous group and the original source language', () => {
  const row = { cn: { text:'句' }, cnSlot: {eventIds:['mjo-5f5d']} };
  const links = indexIrisLocations(source, stories);
  for (const invalid of [{...row, jp:{text:'文'}}, {jp:row.cn, jpSlot:row.cnSlot},
    ...[['mjo-5f5d','mjo-5ef6'], ['mjo-5f5d','mjo-5f5d'], ['mjo-absent'], []]
      .map(eventIds => ({...row,cnSlot:{eventIds}}))]) {
    assert.equal(crossChapterRelationForRow(source, invalid, links), undefined);
  }
  for (const modify of [
    (s, t) => t.cross_chapter_relations[0].source_event_ids.reverse(),
    (s, t) => { t.source_identity = 'narcissu-iris/nar3_07'; },
    (s, t) => { s.cross_chapter_relations[0].target_event_id = 'mjo-1138'; },
    (s, t) => { s.cross_chapter_relations[0].source_locale = 'ja-JP'; },
    (s, t) => { t.cross_chapter_relations = []; },
  ]) {
    const [s, t] = structuredClone([source, target]);
    modify(s,t);
    assert.equal(crossChapterRelationForRow(s, row, indexIrisLocations(s, [s,t])), undefined);
  }
  assert.equal(crossChapterRelationForRow(source, row, indexIrisLocations(source, [])), undefined);
  assert.equal(indexIrisLocations({id:'another'}, stories), undefined);
});
