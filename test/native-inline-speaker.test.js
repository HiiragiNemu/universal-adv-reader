import test from 'node:test';
import assert from 'node:assert/strict';
import { inlineSpeakerForReading } from '../apps/classic-reader/lib/native-inline-speaker.ts';

const id = 'narcissu-3rd/nar1_06';
const row = Object.freeze({
  cn: Object.freeze({ speaker: '旁白', text: '售货员「欢迎光临」' }),
  jp: Object.freeze({ speaker: '店の人', text: '「いらっしゃいませ」' }),
  cnIndices: [64], jpIndices: [64], pairing: 'verified',
});

test('inline names are a read projection, not a change to the original edit or export fields', () => {
  const read = inlineSpeakerForReading(id, row);
  assert.deepEqual(read, { speaker: '售货员', text: '「欢迎光临」' });
  assert.equal(row.cn.speaker, '旁白');
  assert.equal(row.cn.text, read.speaker + read.text);
  for (const [story, role, name] of [
    ['nar1_06','彼氏','男子'], ['nar1_06','彼氏','男性'], ['nar1_06','二人','两人'],
    ['nar1_06','彼女','女子'], ['nar3_06','誰か','某人'], ['nar3_07','助祭','辅祭'],
  ]) {
    const cn = { speaker:'旁白', text:name + '「一\n二」' };
    const jp = { speaker:role, text:'「いち\nに」' };
    const result = inlineSpeakerForReading('narcissu-3rd/' + story, {
      ...row, cn, jp, pairing:'reviewed', reviewedParagraphs:{cn:[cn],jp:[jp]},
    });
    assert.equal(result.speaker, name);
    assert.equal(result.text, '「一\n二」');
  }
});

test('no role guesses for other editions, ambiguous, missing or mismatched sources', () => {
  for (const story of [undefined, 'narcissu-one-two/nar1_06', 'narcissu-3rd/nar1_05', 'kana-okaeri/ev45'])
    assert.equal(inlineSpeakerForReading(story, row), row.cn);
  for (const delta of [
    { jp: undefined }, { cn: undefined }, { pairing: undefined }, { pairing:'unpaired-cn' },
    { pendingReviewPassage:{} }, { cnIndices:[2,3] }, { jpIndices:[] },
    { reviewedParagraphs:{cn:[row.cn,row.cn],jp:[row.jp]} },
    { jp:{...row.jp,speaker:'彼氏'} }, { jp:{...row.jp,text:'店の人'} },
    ...[{speaker:'店员'}, {text:'「欢迎光临」'}, {text:'售货员「欢迎光临」说完。'},
      {text:'销售员「欢迎光临」'}, {isHeader:true}, {isChoice:true}].map(s=>({cn:{...row.cn,...s}})),
  ]) {
    const item = { ...row, ...delta };
    assert.equal(inlineSpeakerForReading(id, item), item.cn);
  }
});
