import type { LegacyVoiceRouteDocument } from './legacy-vn-voice-routing.ts';
import type { indexNativeEventRows } from './native-section-anchors.ts';

// The source order contains two different continuations of the same scene.
// Both archives end the first at end-001. The companion transcript
// (bride-009, 0-7-0410 → 0411) follows the second instead. This is a reading
// aid, not a reconstruction of unlock conditions or a change to the event graph.
const story = 'narcissu-3rd/nara07';
const cn = ['mjo-7258', 'mjo-72ce', 'mjo-7e43', 'mjo-7ed3'] as const;
const jp = ['mjo-8e96', 'mjo-8f28', 'mjo-9dd3', 'mjo-9e7f'] as const;
const labels = ['分支一 · 本话内结束', '分支二 · 续接下一话'] as const;

export function indexStoryPaths(
  route: LegacyVoiceRouteDocument | null,
  events: ReturnType<typeof indexNativeEventRows>,
): ReadonlyMap<number, string> | undefined {
  if (route?.canonicalStoryId !== story) return;

  // Require both localized anchors on the same display rows even in single
  // language mode. No fallback by page, line number or ambiguous dialogue.
  const positions: number[] = [];
  for (let i = 0; i < cn.length; i++) {
    const row = events.cn.get(cn[i]);
    if (row === undefined || row !== events.jp.get(jp[i])) return;
    positions.push(row);
  }
  const [common, first, last, second] = positions;
  if (first !== common + 1 || last < first || second !== last + 1) return;

  for (const [variantId, ids] of [[route.chineseVariantId, cn], [route.japaneseVariantId, jp]] as const) {
    const section = route.variantRoutes.find(v => v.variantId === variantId)?.sections.find(s => s.sectionId === 'main');
    if (!section) return;
    const source = section.events;
    const split = source.findIndex(e => e.eventId === ids[0]);
    const end = source.findIndex(e => e.eventId === ids[2]);
    if (split < 0 || end <= split || source[split].nextEventId !== ids[1] || source[split + 1]?.eventId !== ids[1]
      || source[end].nextEventId !== 'end-001' || source[end + 1]?.eventId !== ids[3]) return;
  }
  return new Map([[first, labels[0]], [second, labels[1]]]);
}
