import type { NativeAlignedRow } from './legacy-vn-alignment.ts';
import type { LegacyVoiceRouteDocument } from './legacy-vn-voice-routing.ts';

// Some 3rd Chinese scripts stored *dialogue* in the Japanese ruby reading
// operand. Most readings are pronunciations, alternate wording or control
// tokens: never concatenate them generically. These nine verified lines
// are for reading/search only. The raw editor, TXT and event graph stay intact.
type Line = {
  cn: string; jp: string; speaker: string; before: string; after: string;
};
type Chapter = { route: string; cnHash: string; lines: Line[] };
const chapters: Record<string, Chapter> = {
  'narcissu-3rd/nar3_00': {
    route: 'c53aa925e07bd5253bf4b0bddb003b51776250fbdb54c83216748ce32fa74b56',
    cnHash: '76108d254b90945eac06bc4b1c4f3362c8899f1651e4e92a0c453e17938084be',
    lines: [
      { cn: 'mjo-2d6', jp: 'mjo-31a', speaker: '旁白',
        // Exact sentence from the parallel iris-001 transcript (including its punctuation).
        before: "我想\n\n与　任何人　任何事物，都绝对逃避不了的真理。",
        after: "我想\n这就是这个世界的真理。任何人、任何事物，都绝对逃避不了的真理。" },
    ],
  },
  'narcissu-3rd/nara00': {
    route: '0e04515262a57f6b3711bd7c56de2c85cfc6a93ca1473178205dd0be82662bc1',
    cnHash: '735bf2cb85250c3a8322bb37f197a18637aca90a904e450a629728b0bff24d79',
    lines: [
      { cn: 'mjo-ac', jp: 'mjo-ac', speaker: '旁白',
        before: "我想掌握抗争的方法。",
        after: "我想掌握与绝望抗争的方法。" },
    ],
  },
  'narcissu-3rd/narb01': {
    route: '8b49045fa5d31832007cd91b458e68d8ab066c00f3ba3af16044c44323ea74ad',
    cnHash: '329eacde20cfcfc8787131688f003d14d73fe137bd9342ffb71cdae6ae7ceb86',
    lines: [
      { cn: 'mjo-25ee', jp: 'mjo-2e26', speaker: '久也',
        before: "「看来，摔伤的吧，那么……」",
        after: "「看来，不像是摔伤的吧，那么……」" },
    ],
  },
  'narcissu-3rd/narb03': {
    route: '4c0be320f5fd3237cf96cc98124cdd5de07962fe0940500b0da1225a83bba39d',
    cnHash: '5b03e6a1d836cabf3de915d46b44f55e6ccbb8c76c85bccf864de23f632798ad',
    lines: [
      { cn: 'mjo-5df7', jp: 'mjo-7050', speaker: '久也',
        before: "「所以说，我的车\n其实RZV500还停在这里的停车场里哦。」",
        after: "「所以说，我的车\n其实现在RZV500还停在这里的停车场里哦。」" },
    ],
  },
  'narcissu-3rd/narb04': {
    route: 'f5a24d07fe06c5268d0c595a533388a1366d8368ec16a110b93807222a2ad763',
    cnHash: '33b0ca4b06243d406d562a0ea82ad1078854c6eb92b0612b687343873802e064',
    lines: [
      { cn: 'mjo-24c1', jp: 'mjo-2c6b', speaker: '拓人',
        before: "「我们医生基本上都会死于自己最精通的疾病，……我想没有一个医生没听说过的。」",
        after: "「我们医生基本上都会死于自己最精通的疾病，这样的传闻……我想没有一个医生没听说过的。」" },
      { cn: 'mjo-3503', jp: 'mjo-4059', speaker: '久也',
        // The localized base repeats the ending and closing quote twice. Keep one copy.
        before: "「嘛，要是把小姐惹恼了我也没办法帮你。」　要是把小姐惹恼了　我也没办法帮你。」",
        after: "「嘛，反正我也就不到一个月命了，要是把小姐惹恼了我也没办法帮你。」" },
    ],
  },
  'narcissu-3rd/narb10': {
    route: '5a07b643f92d5de342cc53a240de1e5355f2547a12c17a5fd30a0e2ad36dc323',
    cnHash: '6d080e8e8685c61c834ef8a20dd8391f4274ee9eecab94470dd15a82854f4369',
    lines: [
      { cn: 'mjo-6725', jp: 'mjo-7600', speaker: '旁白',
        before: "「医院不是政府机关，医生可是二十四小时在岗的哦……总是给孩子看病忙得不可开交,还要按时提交资料报告的话,是不合理的……」",
        after: "「医院不是政府机关，我们医生可是二十四小时在岗的哦……总是给孩子看病忙得不可开交,还要按时提交资料报告的话,是不合理的……」" },
    ],
  },
  'narcissu-3rd/nard00': {
    route: '933a5a7c597c3c0d783d93e9f6ce69c4f244d1dfd27296b38fb4683dcfcfd32b',
    cnHash: '842d404e6ffe91f0e85ae371e40661dfe9bcae031fde6468e8d27236e2e46c9d',
    lines: [
      { cn: 'mjo-1d26', jp: 'mjo-22c6', speaker: '旁白',
        before: "「……楠木千里」",
        after: "「……我叫楠木千里」" },
    ],
  },
  'narcissu-3rd/nard01': {
    route: 'dec0aac730eccb517fde6422ac53bab4b3ca7e17614775412c032ba31357768f',
    cnHash: '95dc4f80c19b8d8c83a3318acf646ac5ea1951b1155375e6de7cf1d8ff8be4c0',
    lines: [
      { cn: 'mjo-5d83', jp: 'mjo-716f', speaker: '旁白',
        before: "女孩特别强调往左拐了，\n但是总是故意听错。……你是小孩子吗喂。",
        after: "女孩特别强调往左拐了，\n但是老爷爷总是故意听错。……你是小孩子吗喂。" },
    ],
  },
};

export function projectNativeProse(route: LegacyVoiceRouteDocument | null, rows: NativeAlignedRow[]) {
  if (!route || !route.documentSha256) return rows;
  const chapter = chapters[route.canonicalStoryId];
  if (chapter?.route !== route.documentSha256) return rows;
  return rows.map(row => {
    const { cn, cnSlot, jpSlot } = row;
    if (!cn || cn.isChoice || cn.isHeader || row.pairing !== 'verified' || row.reviewedParagraphs
      || row.pendingReviewPassage || cnSlot?.eventIds.length !== 1 || jpSlot?.eventIds.length !== 1) return row;
    const line = chapter.lines.find(item => item.cn === cnSlot.eventIds[0] && item.jp === jpSlot.eventIds[0]
      && item.speaker === cn.speaker && item.before === cn.text);
    return line ? { ...row, cn: { ...cn, text: line.after } } : row;
  });
}

// The compact index retains the unedited TXT and has no event IDs. Require
// the exact source digest and unique speaker + text (verified by tests).
export type SearchProse = Map<string, Map<string, string>>;
export function bindSearchProse(sources: unknown): SearchProse {
  const result: SearchProse = new Map();
  if (!Array.isArray(sources)) return result;
  for (const [story, chapter] of Object.entries(chapters)) {
    const id = 'legacy-' + story.replace('/', '-');
    const matches = sources.filter(item => item?.id === id && item.language === 'cn');
    if (matches.length !== 1 || matches[0].sha256 !== chapter.cnHash) continue;
    result.set(id, new Map(chapter.lines.map(({ speaker, before, after }) =>
      [speaker + '：' + before, speaker + '：' + after])));
  }
  return result;
}
