import test from 'node:test';
import assert from 'node:assert/strict';
import { readStorySearchHash, storySearchHash, searchScrollTarget } from '../apps/classic-reader/lib/story-search-link.ts';

test('content hits keep the original spelling, but only in a fragment', () => {
  for (const term of ['祖父和孙女的关系', '祖父と孫という関係', 'ＡＢ 型', '空格 # ? & + %', '古𠮷']) {
    const href = '/reader/story?cn=&jp=%2Ffile.txt' + storySearchHash(' ' + term + ' ');
    const url = new URL(href, 'https://reader.example');
    assert.equal(url.search, '?cn=&jp=%2Ffile.txt');
    assert.equal(readStorySearchHash(url.hash), term);
  }
});
test('other anchors, malformed or unsearchable fragments do not initiate navigation', () => {
  for (const term of ['', '一', '\uD800不完整', '!!', '字'.repeat(257)]) assert.equal(storySearchHash(term), '');
  for (const hash of ['', '#sec-1', '#source-1', '#line-3', '#find=%EF%FF', '#find=-', '#find=' + '词'.repeat(257)]) {
    assert.equal(readStorySearchHash(hash), '');
  }
  assert.equal(readStorySearchHash(storySearchHash('中'.repeat(256))), '中'.repeat(256));
});

import { React, renderToStaticMarkup, readerRowFragments, rowProps } from '../test-support/classic-module-loader.js';

test('metric space is present before text measurement; terminal choices never link to an unrelated last line', () => {
  for (const theme of ['light','paper','green','dark','frost']) {
    const { StoryRow } = readerRowFragments(theme);
    const render = (row, options = {}) => renderToStaticMarkup(React.createElement(StoryRow, { ...rowProps, theme, row, ...options }));
    const text = { cn: {speaker:'旁白',text:'示例'}, jp:{speaker:'旁白',text:'テスト'} };
    for (const measurement of [undefined, {cn:1,jp:1,cnChars:2,jpChars:3}]) {
      const body = render(text, {lineCounts:measurement});
      assert.match(body, /magi-reader-text-row/);
      assert.equal(body.includes('data-lines-cn='), !!measurement);
    }
    const option = { text:'选项', isChoice:true, choiceLabel:'保留原始选项', choiceTargetId:'end-001' };
    const stop = render({cn:option,nativeKeys:['choice']});
    assert.match(stop,/本脚本终点/);
    assert.match(stop,/保留原始选项/);
    assert.doesNotMatch(stop,/<button|点击跳转/);
    assert.match(render({cn:{...option,choiceTargetId:'next'},nativeKeys:['choice']}),/点击跳转/);
    assert.match(render({cn:option}),/点击跳转/);
  }
});

import { classicModules } from '../test-support/classic-module-loader.js';
import { startsInSpeaker, normalizeSearchText, splitHighlightSegments } from '../apps/classic-reader/lib/search.ts';

test('a page match may span one speaker + body, never CN + JP or the next metadata label', () => {
  const renderList = [
    { cn:{speaker:'优花',text:'「说起来昨天，你打我打得真狠啊」'},jp:{speaker:'優花',text:'「そういえば昨日は」'} },
    { cn:{speaker:'旁白',text:'文末',isHeader:true,headerSection:'3'} },
    { cn:{speaker:'优花',text:'锁定行'},locked:true },
    { jp:{speaker:'姫子',text:'「声が」'} },
  ];
  const { findMatchedIndices } = classicModules().fragments('app/reader/[id]/page.tsx', ['findMatchedIndices'], {
    useCallback: f=>f, renderList, normalizeSearchText, isKanaR18LockedRow: row=>row.locked,
  });
  for (const [q, expected] of [['优花：说起来昨天',[0]],['優花そういえば',[0]],['花声が',[]],['真狠啊優花',[]],
    ['声が',[3]],['锁定行',[]],['文末第3节',[]],['第３节',[1]]]) {
    assert.deepEqual(findMatchedIndices(normalizeSearchText(q)),expected,q);
  }
});

test('a cross-label match highlights the opening occurrence only and keeps source characters', () => {
  for (const [name,text,term,needle] of [
    ['优花','「说起来昨天，说起来昨天」','花：说起来昨天','「说起来昨天'],
    ['店の人','「いらっしゃいませ」','店の人 いらっしゃい','「いらっしゃい'],
    ['濑津美','「ﾊﾟﾝ。ﾊﾟﾝ」','瀨津美：パン','「ﾊﾟﾝ'],
    ['𠮷','「ＬＯＶＥ love」','𠮷love','「ＬＯＶＥ'],
  ]) {
    assert.ok(startsInSpeaker(name,text,normalizeSearchText(term)));
    const parts=splitHighlightSegments(text,term,name);
    assert.equal(parts.map(p=>p.text).join(''),text);
    assert.deepEqual(parts.filter(p=>p.highlight).map(p=>p.text),[needle]);
  }
  assert.equal(startsInSpeaker('优花','昨天优花说','优花说'),false);
  assert.deepEqual(splitHighlightSegments('「答」','优花','优花'),[{text:'「答」',highlight:false}]);
});

test('real reader labels and bodies highlight the same language, including inline names', () => {
  const row = {cn:{speaker:'旁白',text:'售货员「欢迎光临」'},jp:{speaker:'店の人',text:'「いらっしゃいませ」'},
    pairing:'verified',cnIndices:[1],jpIndices:[1]};
  for (const theme of ['paper','dark','frost']) {
    const { StoryRow }=readerRowFragments(theme);
    for(const [query, label,part] of [['售货员：欢迎光临','售货员','欢迎光临'],['店の人いらっしゃい','店の人','いらっしゃい']]){
      const html=renderToStaticMarkup(React.createElement(StoryRow,{...rowProps,theme,row,sourceStoryId:'narcissu-3rd/nar1_06',
        nativeSpeakerEditable:false,query,normalizedQuery:normalizeSearchText(query)}));
      assert.match(html,new RegExp('ring-yellow-400[^>]*>'+label+'<'));
      assert.match(html,new RegExp('<mark[^>]*>「'+part+'</mark>'));
      assert.equal((html.match(/<mark/g)||[]).length,1);
    }
  }
});

test('search centres the first visible match inside long rows, falling back for speaker-only hits', () => {
  const hidden = { getClientRects: () => [] };
  const visible = { getClientRects: () => [{}] };
  const marks = [hidden, visible, { ...visible }];
  const row = { querySelectorAll(selector) { assert.equal(selector, 'mark'); return marks; } };
  assert.equal(searchScrollTarget(row), visible);
  marks.length = 1;
  assert.equal(searchScrollTarget(row), row);
  marks.length = 0;
  assert.equal(searchScrollTarget(row), row);
});
