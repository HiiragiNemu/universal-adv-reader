import { sourceEventAnchor } from './native-section-anchors.ts';
import type { StoryIndexEntry } from './story-index.ts';
import type { StoryLine } from './story-parser.ts';

// A direct ?cn= link can finish loading the file before the catalogue arrives.
// Paragraph boundaries belong to the edition, not to the order of the requests.
export function isSupplementalText(id: string, local: boolean, format?: string): boolean {
  return !local && (format === 'supplemental-text/v1'
    || (!format && id.startsWith('legacy-narcissu-texts-')));
}

// Compatibility for the published transcription. The old importer recognised
// numbered chapters but not the F (final) prefix. Preserve original/editor rows.
export function supplementalReadingLines(id: string, lines: StoryLine[]): StoryLine[] {
  if (id !== 'legacy-narcissu-texts-bride-012') return lines;
  return lines.map(line => {
    const text = line.text.replace(/^\[0-F-\d{4}\][ \t　]*/gm, '');
    return text === line.text ? line : { ...line, text };
  });
}

// These links compare editions, not a reconstruction of missing original lines.
// Keep them tied to the reviewed transcription and actual CN script events.
const brideSource = '20749060ce92c1cd2931645fe3ea29a5e6fcb020d41796d711dce1f35a883e64';
const firstSource = '0e833345f16b26dcb6f2e14536f96650d378ddf32c3a85041810138bfa0624e2';
const comparisons = new Map([
  ['narcissu-texts/one-003', { source: firstSource, script: 'nar1_01', event: 'mjo-5099',
    note: '整理本里，谈白花的两句连续出现了两次。', label: '对照游戏版的对话' }],
  ['narcissu-texts/one-013', { source: firstSource, script: 'nar1_06', event: 'mjo-19a8',
    note: '整理本少了店员追问处方和男主心声这两句。', label: '对照游戏版的药店片段' }],
  ['narcissu-texts/one-014', { source: firstSource, script: 'nar1_06', event: 'mjo-4954',
    note: '抵达洲本时，整理本没有单列一声应答。', label: '查看游戏版的应答' }],
  ['narcissu-texts/one-016', { source: firstSource, script: 'nar1_07', event: 'mjo-5513',
    note: '整理本只写了哭泣的旁白，没有单列呜咽声。', label: '对照游戏版的文字' }],
  ['narcissu-texts/bride-005', { source: brideSource, script: 'nara03', event: 'mjo-ee45',
    note: '整理本在午休一段跳过了 12 行。', label: '对照游戏版这段对话' }],
  ['narcissu-texts/bride-007', { source: brideSource, script: 'nara05', event: 'mjo-733d',
    note: '原文件在手术途中中断，未收录本话后半段。', label: '从断点继续读游戏版' }],
  ['narcissu-texts/bride-008', { source: brideSource, script: 'nara06', event: 'mjo-75',
    note: '原文件从对话中途开始，未收录本话开头。', label: '从头读游戏版第六话' }],
  ['narcissu-texts/bride-009', { source: brideSource, script: 'nara07', event: 'mjo-72ce',
    note: '整理本只收录了通往下一话的结局。', label: '查看游戏版的另一条分支' }],
]);

type Edition = Pick<StoryIndexEntry, 'id' | 'source_identity' | 'source_format' | 'supplement_source'>;
export function supplementalComparison(story: Edition | undefined, catalogue: readonly Edition[]) {
  if (story?.source_format !== 'supplemental-text/v1') return;
  const item = comparisons.get(story.source_identity ?? '');
  if (!item || story.supplement_source?.sha256 !== item.source) return;
  const id = 'legacy-narcissu-3rd-' + item.script;
  if (!catalogue.some(s => s.id === id && s.source_identity === 'narcissu-3rd/' + item.script)) return;
  return { note: item.note, label: item.label, href: '/reader/' + id + '#' + sourceEventAnchor('zh-CN', item.event) };
}
