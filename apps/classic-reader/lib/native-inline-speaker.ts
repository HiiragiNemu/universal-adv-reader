import type { NativeAlignedRow } from './legacy-vn-alignment.ts';

// The 3rd Chinese patch sometimes stores the role in the body instead of
// a writable name slot. Only split an attested prefix on a single aligned
// dialogue. Do not infer the role from a nearby line, voice or JP alone.
const roles = new Map<string, ReadonlyMap<string, readonly string[]>>([
  ['narcissu-3rd/nar1_06', new Map([
    ['店の人', ['售货员']], ['彼氏', ['男子', '男性']], ['彼女', ['女子']], ['二人', ['两人']],
  ])],
  ['narcissu-3rd/nar3_06', new Map([['誰か', ['某人']]])],
  ['narcissu-3rd/nar3_07', new Map([['助祭', ['辅祭']]])],
]);

export function inlineSpeakerForReading(story: string | undefined, row: Partial<NativeAlignedRow>) {
  const { cn, jp, pairing, reviewedParagraphs } = row;
  if (!story || !cn || !jp || cn.speaker !== '旁白' || cn.isChoice || jp.isChoice || cn.isHeader || jp.isHeader
    || (pairing !== 'verified' && pairing !== 'reviewed') || row.pendingReviewPassage
    || row.cnIndices?.length !== 1 || row.jpIndices?.length !== 1
    || (reviewedParagraphs && (reviewedParagraphs.cn.length !== 1 || reviewedParagraphs.jp.length !== 1))) return cn;
  const speaker = roles.get(story)?.get(jp.speaker)?.find(name => cn.text.startsWith(name + '「'));
  if (!speaker || !cn.text.endsWith('」') || !jp.text.startsWith('「') || !jp.text.endsWith('」')) return cn;
  return { ...cn, speaker, text: cn.text.slice(speaker.length) };
}
