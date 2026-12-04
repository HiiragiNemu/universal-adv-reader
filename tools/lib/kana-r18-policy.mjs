/**
 * Authoritative scene-level R18 protection registry for Kana ~Okaeri!!~ (加奈～欢迎回来～).
 *
 * Every range stays strictly inside normal dialogue/narration events: never
 * swallows native chapter headings (0xF7) or VM choice selectors (0x07), so all
 * native section anchors, branch choices, and all-ages SFW story progression
 * remain intact while locked.
 */

export const KANA_R18_VAULT_SCHEMA = 'adv-r18-key-vault/v1';
export const KANA_R18_VAULT_ID = 'kana-r18';
export const KANA_R18_VAULT_PUBLIC_PATH = '/data/legacy-vn/kana-okaeri/r18-vault.json';
export const KANA_R18_MARKER_PREFIX = '[R18-LOCKED:';
export const KANA_R18_MARKER_SUFFIX = ']';
export const KANA_R18_PLACEHOLDER_DISPLAY_TEXT = '[R18-LOCKED]';
export const KANA_R18_KDF_ITERATIONS = 150_000;

export const KANA_R18_SCENES = [
  {
    sceneId: 'ev42-yumi-hotel',
    sourceIdentity: 'kana-okaeri/ev42',
    storyId: 'legacy-kana-okaeri-ev42',
    labelCn: '高中时期 · 联欢会后的宾馆（R18）',
    labelJp: '高等期・コンパ後のホテル（R18）',
    startEventId: 'ikura-29f1',
    endEventId: 'ikura-65fe',
  },
  {
    sceneId: 'ev44-yumi-honeymoon',
    sourceIdentity: 'kana-okaeri/ev44',
    storyId: 'legacy-kana-okaeri-ev44',
    labelCn: '高等期 · 和夕美的蜜月（R18）',
    labelJp: '高等期・夕美との蜜月（R18）',
    startEventId: 'ikura-243e',
    endEventId: 'ikura-4f63',
  },
  {
    sceneId: 'ev44-yumi-climax-alt',
    sourceIdentity: 'kana-okaeri/ev44',
    storyId: 'legacy-kana-okaeri-ev44',
    labelCn: '高等期 · 与夕美的后续（R18）',
    labelJp: '高等期・夕美との続き（R18）',
    startEventId: 'ikura-6233',
    endEventId: 'ikura-6787',
  },
  {
    sceneId: 'ev44-kana-album-after',
    sourceIdentity: 'kana-okaeri/ev44',
    storyId: 'legacy-kana-okaeri-ev44',
    labelCn: '高等期 · 加奈的相簿之后（R18）',
    labelJp: '高等期・加奈のアルバムの後（R18）',
    startEventId: 'ikura-7b76',
    endEventId: 'ikura-8016',
  },
  {
    sceneId: 'ev45-yumi-affair',
    sourceIdentity: 'kana-okaeri/ev45',
    storyId: 'legacy-kana-okaeri-ev45',
    labelCn: '高等期 · 和夕美的情事（R18）',
    labelJp: '高等期・夕美との情事（R18）',
    startEventId: 'ikura-3488',
    endEventId: 'ikura-5351',
  },
  {
    sceneId: 'ev463-kana-night',
    sourceIdentity: 'kana-okaeri/ev463',
    storyId: 'legacy-kana-okaeri-ev463',
    labelCn: '高等期 · 加奈的自慰（R18）',
    labelJp: '高等期・加奈の自慰（R18）',
    startEventId: 'ikura-5a2',
    endEventId: 'ikura-1fea',
  },
  {
    sceneId: 'ev49a-kana-room',
    sourceIdentity: 'kana-okaeri/ev49a',
    storyId: 'legacy-kana-okaeri-ev49a',
    labelCn: '高等期 · 和加奈……（R18）',
    labelJp: '高等期・加奈と……（R18）',
    startEventId: 'ikura-43c0',
    endEventId: 'ikura-4867',
  },
  {
    sceneId: 'ev49b3-kana-night',
    sourceIdentity: 'kana-okaeri/ev49b3',
    storyId: 'legacy-kana-okaeri-ev49b3',
    labelCn: '高等期 · 两人的一夜（R18）',
    labelJp: '高等期・二人の一夜（R18）',
    startEventId: 'ikura-4c05',
    endEventId: 'ikura-8297',
  },
  {
    sceneId: 'ed1-kana-ending',
    sourceIdentity: 'kana-okaeri/ed1',
    storyId: 'legacy-kana-okaeri-ed1',
    labelCn: '结局 1 · 初次别离（R18）',
    labelJp: 'エンディング 1 · はじまりのさよなら（R18）',
    startEventId: 'ikura-5888',
    endEventId: 'ikura-79fb',
  },
];

const MARKER_RE = /^\[R18-LOCKED:([a-z0-9-]+):([a-z0-9-]+)\]$/u;

export function formatKanaR18Marker(sceneId, eventId) {
  return `${KANA_R18_MARKER_PREFIX}${sceneId}:${eventId}${KANA_R18_MARKER_SUFFIX}`;
}

export function parseKanaR18Marker(text) {
  const trimmed = String(text ?? '').trim();
  const match = trimmed.match(MARKER_RE);
  if (!match) return null;
  return { sceneId: match[1], eventId: match[2] };
}

export function isKanaR18MarkerText(text) {
  return parseKanaR18Marker(text) !== null;
}

export function kanaR18ScenesForStory(sourceIdentity) {
  return KANA_R18_SCENES.filter((scene) => scene.sourceIdentity === sourceIdentity);
}
