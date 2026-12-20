import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { classicApp } from '../test-support/classic-module-loader.js';
import { projectNativeProse, bindSearchProse } from '../apps/classic-reader/lib/native-prose.ts';
import { parseStoryContent } from '../apps/classic-reader/lib/story-parser.ts';

const pub = path.resolve(process.env.ADV_CLASSIC_PUBLIC_ROOT ?? path.join(classicApp, 'public'));
const read = f => fs.readFile(path.join(pub, f));
const hash = data => createHash('sha256').update(data).digest('hex');
const sources = JSON.parse(await read('search_index_manifest.generic.json')).sources;
const bindings = bindSearchProse(sources);
const fixtures = [
  ['nar3_00','2d6','31a','这就是这个世界的真理。'],
  ['nara00','ac','ac','与绝望'],
  ['narb01','25ee','2e26','不像是'],
  ['narb03','5df7','7050','现在'],
  ['narb04','24c1','2c6b','这样的传闻'],
  ['narb04','3503','4059','反正我也就不到一个月命了，'],
  ['narb10','6725','7600','我们'],
  ['nard00','1d26','22c6','我叫'],
  ['nard01','5d83','716f','老爷爷'],
];

test('only attested CN ruby prose is visible, with the same line in search; preserve unedited source and JP', async () => {
  assert.equal([...bindings.values()].reduce((n, m) => n + m.size, 0), fixtures.length);
  for (const [name, cn, jp, reading] of fixtures) {
    const story = 'narcissu-3rd/' + name, id = 'legacy-narcissu-3rd-' + name;
    const raw = await read('data/legacy-vn/' + story + '.routes.json');
    const doc = JSON.parse(raw);
    const route = { canonicalStoryId: story, documentSha256: hash(raw) };
    const variant = doc.variantRoutes.find(v => v.variantId === doc.chineseVariantId);
    const event = variant.sections.flatMap(s => s.events).find(e => e.eventId === 'mjo-' + cn);
    const unit = event.source.nativeUnit;
    assert.equal(unit.ruby[0].reading.trim(), reading);
    const text = unit.textParts.map(p => p.text).join('').trim();
    const bytes = await read('data/legacy-vn/' + story + '_cn.txt');
    assert.equal(hash(bytes), sources.find(s => s.id === id && s.language === 'cn').sha256);
    const hits = parseStoryContent(bytes.toString('utf8'), {mergeConsecutiveTextLines:false}).lines.filter(l => l.text === text);
    assert.equal(hits.length, 1);
    const row = { cn: {...hits[0]}, pairing:'verified', jp:{text:'原文'}, cnSlot:{eventIds:['mjo-'+cn]}, jpSlot:{eventIds:['mjo-'+jp]} };
    const snapshot = structuredClone(row);
    const [out] = projectNativeProse(route, [row]);
    assert.deepEqual(row, snapshot);
    assert.equal(out.jp, row.jp); assert.equal(out.cnSlot, row.cnSlot);
    assert.ok(out.cn.text.includes(reading), name);
    if (name === 'nar3_00') {
      const excerpt = (await read('data/legacy-vn/narcissu-texts/iris-001_cn.txt')).toString('utf8').replaceAll('\\n', '\n');
      assert.ok(excerpt.includes(out.cn.text));
    } else if (cn === '3503') {
      assert.equal(out.cn.text, '「嘛，' + reading + text.split('，')[1].split('」')[0] + '」');
    } else {
      const base = unit.ruby[0].text;
      assert.equal(out.cn.text, text.replace(base, reading + base));
    }
    const prefix = hits[0].speaker + '：';
    assert.equal(bindings.get(id).get(prefix + text), prefix + out.cn.text);
    assert.equal(projectNativeProse({...route, documentSha256:'changed'}, [row])[0], row);
    for (const bad of [{cn:{...row.cn,text:'本机修订'}}, {cnSlot:null}, {jpSlot:row.cnSlot.eventIds[0]===row.jpSlot.eventIds[0]?null:row.cnSlot},
      {pairing:'unpaired-cn'}, {cn:{...row.cn,speaker:'别名'}}, {pendingReviewPassage:{}}, {cnSlot:{eventIds:['extra','mjo-'+cn]}}]) {
      const stale = {...row,...bad};
      assert.equal(projectNativeProse(route, [stale])[0], stale);
    }
    assert.equal(projectNativeProse(route, [out])[0],out);
  }
});

test('no text override on stale, duplicate or unbound sources, including other editions', () => {
  assert.equal(bindSearchProse(sources.map(s => ({...s,sha256:'old'}))).size,0);
  assert.equal(bindSearchProse([...sources,...sources]).size,0);
  assert.equal(bindSearchProse(undefined).size,0);
  assert.equal(bindings.has('legacy-narcissu-iris-nar3_00'),false);
});
