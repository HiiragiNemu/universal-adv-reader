import type { AlignedStoryLine } from './story-parser.ts';
import type { LegacyVoiceRouteDocument } from './legacy-vn-voice-routing.ts';

export const KANA_R18_VAULT_SCHEMA = 'adv-r18-key-vault/v1';
export const KANA_R18_VAULT_ID = 'kana-r18';
export const KANA_R18_VAULT_PUBLIC_PATH = '/data/legacy-vn/kana-okaeri/r18-vault.json';
export const KANA_R18_MARKER_PREFIX = '[R18-LOCKED:';
export const KANA_R18_MARKER_SUFFIX = ']';
export const KANA_R18_KDF_ITERATIONS = 150_000;

const SESSION_KEY_STORAGE = 'adv-kana-r18-derived-key-v1';
const PERSIST_KEY_STORAGE = 'adv-kana-r18-derived-key-persist-v1';
const UNLOCK_CHANGE_EVENT = 'adv-kana-r18-state-change';
const MAX_VAULT_BYTES = 8 * 1024 * 1024;
const MARKER_RE = /^\[R18-LOCKED:([a-z0-9-]+):([a-z0-9-]+)\]$/u;
const RAW_LINE_MARKER_RE = /\[R18-LOCKED:([a-z0-9-]+):([a-z0-9-]+)\]\s*$/u;

export type KanaR18SceneDescriptor = {
  sceneId: string;
  sourceIdentity: string;
  storyId: string;
  labelCn: string;
  labelJp: string;
  startEventId: string;
  endEventId: string;
};

export const KANA_R18_SCENES: readonly KanaR18SceneDescriptor[] = [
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

const SCENES_BY_ID = new Map(KANA_R18_SCENES.map((scene) => [scene.sceneId, scene]));
const SCENES_BY_IDENTITY = new Map<string, KanaR18SceneDescriptor[]>();
const SCENES_BY_STORY_ID = new Map<string, KanaR18SceneDescriptor[]>();
for (const scene of KANA_R18_SCENES) {
  const byIdentity = SCENES_BY_IDENTITY.get(scene.sourceIdentity) ?? [];
  byIdentity.push(scene);
  SCENES_BY_IDENTITY.set(scene.sourceIdentity, byIdentity);
  const byStory = SCENES_BY_STORY_ID.get(scene.storyId) ?? [];
  byStory.push(scene);
  SCENES_BY_STORY_ID.set(scene.storyId, byStory);
}

export type KanaR18EncryptedBox = {
  iv: string;
  ciphertext: string;
};

export type KanaR18VaultSceneEntry = KanaR18SceneDescriptor & {
  eventIds: string[];
  lineCount: number;
  voiceCount: number;
  iv: string;
  ciphertext: string;
};

export type KanaR18VaultDocument = {
  schema: typeof KANA_R18_VAULT_SCHEMA;
  vaultId: typeof KANA_R18_VAULT_ID;
  kdf: {
    algorithm: 'PBKDF2';
    hash: 'SHA-256';
    iterations: number;
    salt: string;
  };
  cipher: 'AES-GCM';
  verifier: KanaR18EncryptedBox;
  stories: Record<string, {
    storyId: string;
    scenes: KanaR18VaultSceneEntry[];
  }>;
};

export type KanaR18DecryptedMediaItem = {
  mediaId: string;
  role: string;
  url: string;
  mimeType: string;
};

export type KanaR18DecryptedEvent = {
  rawLineCn: string;
  rawLineJp: string;
  cues: Array<{
    cueId: string;
    kind: string;
    timing?: string;
    mediaId: string;
    resolverId?: string;
    raw?: { sourceKey?: string; [key: string]: unknown };
  }>;
};

export type KanaR18DecryptedScenePayload = {
  sceneId: string;
  sourceIdentity: string;
  events: Record<string, KanaR18DecryptedEvent>;
  media: KanaR18DecryptedMediaItem[];
};

export type KanaR18StoryOverlay = {
  sourceIdentity: string;
  events: Map<string, KanaR18DecryptedEvent>;
  media: KanaR18DecryptedMediaItem[];
};

export type KanaR18LockSnapshot = {
  unlocked: boolean;
  remembered: boolean;
  checking: boolean;
};

export type KanaR18DisplayItem =
  | { kind: 'row'; rowIndex: number }
  | {
      kind: 'locked-scene';
      sceneId: string;
      firstRowIndex: number;
      rowIndices: number[];
      eventIds: string[];
      labelCn: string;
      labelJp: string;
    };

export function kanaR18SceneById(sceneId: string): KanaR18SceneDescriptor | undefined {
  return SCENES_BY_ID.get(sceneId);
}

export function kanaR18ScenesForStory(storyIdOrIdentity?: string | null): readonly KanaR18SceneDescriptor[] {
  if (!storyIdOrIdentity) return [];
  return SCENES_BY_IDENTITY.get(storyIdOrIdentity) ?? SCENES_BY_STORY_ID.get(storyIdOrIdentity) ?? [];
}

export function hasKanaR18Content(storyIdOrIdentity?: string | null): boolean {
  return kanaR18ScenesForStory(storyIdOrIdentity).length > 0;
}

export function parseKanaR18Marker(text?: string | null): { sceneId: string; eventId: string } | null {
  const trimmed = String(text ?? '').trim();
  const match = trimmed.match(MARKER_RE);
  if (!match) return null;
  return { sceneId: match[1], eventId: match[2] };
}

export function isKanaR18MarkerText(text?: string | null): boolean {
  return parseKanaR18Marker(text) !== null;
}

export function kanaR18LockedMarkerForRow(row?: AlignedStoryLine | null): { sceneId: string; eventId: string } | null {
  if (!row) return null;
  return parseKanaR18Marker(row.cn?.text) ?? parseKanaR18Marker(row.jp?.text);
}

export function isKanaR18LockedRow(row?: AlignedStoryLine | null): boolean {
  return kanaR18LockedMarkerForRow(row) !== null;
}

export function buildKanaR18DisplayPlan(rows: readonly AlignedStoryLine[]): {
  items: KanaR18DisplayItem[];
  rowToItemIndex: Map<number, number>;
} {
  const items: KanaR18DisplayItem[] = [];
  const rowToItemIndex = new Map<number, number>();
  let index = 0;
  while (index < rows.length) {
    const marker = kanaR18LockedMarkerForRow(rows[index]);
    if (!marker) {
      const itemIndex = items.length;
      items.push({ kind: 'row', rowIndex: index });
      rowToItemIndex.set(index, itemIndex);
      index += 1;
      continue;
    }
    const itemIndex = items.length;
    const sceneId = marker.sceneId;
    const firstRowIndex = index;
    const rowIndices: number[] = [];
    const eventIds: string[] = [];
    while (index < rows.length) {
      const current = kanaR18LockedMarkerForRow(rows[index]);
      if (!current || current.sceneId !== sceneId) break;
      rowIndices.push(index);
      eventIds.push(current.eventId);
      rowToItemIndex.set(index, itemIndex);
      index += 1;
    }
    const descriptor = SCENES_BY_ID.get(sceneId);
    items.push({
      kind: 'locked-scene',
      sceneId,
      firstRowIndex,
      rowIndices,
      eventIds,
      labelCn: descriptor?.labelCn ?? '加奈 R18 加密内容',
      labelJp: descriptor?.labelJp ?? '加奈 R18 暗号化コンテンツ',
    });
  }
  return { items, rowToItemIndex };
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function requireSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('当前浏览器环境不支持 Web Crypto 解密接口，请使用 HTTPS 或现代浏览器。');
  }
  return subtle;
}

export function validateKanaR18Vault(value: unknown): KanaR18VaultDocument {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('R18 密钥库格式无效。');
  }
  const vault = value as Record<string, unknown>;
  const kdf = vault.kdf as Record<string, unknown> | undefined;
  const verifier = vault.verifier as Record<string, unknown> | undefined;
  if (
    vault.schema !== KANA_R18_VAULT_SCHEMA
    || vault.vaultId !== KANA_R18_VAULT_ID
    || vault.cipher !== 'AES-GCM'
    || !kdf || kdf.algorithm !== 'PBKDF2' || kdf.hash !== 'SHA-256'
    || !Number.isSafeInteger(kdf.iterations) || Number(kdf.iterations) < 10_000
    || typeof kdf.salt !== 'string' || !kdf.salt
    || !verifier || typeof verifier.iv !== 'string' || typeof verifier.ciphertext !== 'string'
    || !vault.stories || typeof vault.stories !== 'object' || Array.isArray(vault.stories)
  ) {
    throw new Error('R18 密钥库校验字段不完整。');
  }
  return vault as unknown as KanaR18VaultDocument;
}

export async function deriveKanaR18KeyFromPassphrase(
  passphrase: string,
  saltBase64: string,
  iterations: number,
): Promise<{ cryptoKey: CryptoKey; rawKeyBase64: string }> {
  const subtle = requireSubtleCrypto();
  const normalized = passphrase.trim();
  if (!normalized) {
    throw new Error('请输入解锁密码。');
  }
  const keyMaterial = await subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(normalized)),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toArrayBuffer(base64ToBytes(saltBase64)),
      iterations,
    },
    keyMaterial,
    256,
  );
  const rawBytes = new Uint8Array(derivedBits);
  const cryptoKey = await subtle.importKey(
    'raw',
    toArrayBuffer(rawBytes),
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  return { cryptoKey, rawKeyBase64: bytesToBase64(rawBytes) };
}

export async function importKanaR18RawKey(rawKeyBase64: string): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  const rawBytes = base64ToBytes(rawKeyBase64);
  if (rawBytes.byteLength !== 32) {
    throw new Error('已保存的 R18 解锁密钥长度无效。');
  }
  return subtle.importKey(
    'raw',
    toArrayBuffer(rawBytes),
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
}

async function decryptAesGcmJson<T>(box: KanaR18EncryptedBox, cryptoKey: CryptoKey): Promise<T> {
  const subtle = requireSubtleCrypto();
  const iv = base64ToBytes(box.iv);
  const ciphertext = base64ToBytes(box.ciphertext);
  const plaintext = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    cryptoKey,
    toArrayBuffer(ciphertext),
  );
  const text = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(plaintext));
  return JSON.parse(text) as T;
}

export async function verifyKanaR18VaultKey(
  vault: KanaR18VaultDocument,
  cryptoKey: CryptoKey,
): Promise<boolean> {
  try {
    const payload = await decryptAesGcmJson<{
      schema?: string;
      vaultId?: string;
      verified?: boolean;
    }>(vault.verifier, cryptoKey);
    return (
      payload.schema === KANA_R18_VAULT_SCHEMA
      && payload.vaultId === KANA_R18_VAULT_ID
      && payload.verified === true
    );
  } catch {
    return false;
  }
}

export async function decryptKanaR18StoryOverlay(
  vault: KanaR18VaultDocument,
  cryptoKey: CryptoKey,
  sourceIdentity: string,
): Promise<KanaR18StoryOverlay | null> {
  const storyVault = vault.stories[sourceIdentity];
  if (!storyVault || storyVault.scenes.length === 0) return null;
  const events = new Map<string, KanaR18DecryptedEvent>();
  const mediaById = new Map<string, KanaR18DecryptedMediaItem>();
  for (const scene of storyVault.scenes) {
    const payload = await decryptAesGcmJson<KanaR18DecryptedScenePayload>(
      { iv: scene.iv, ciphertext: scene.ciphertext },
      cryptoKey,
    );
    if (payload.sceneId !== scene.sceneId || payload.sourceIdentity !== sourceIdentity) {
      throw new Error(`R18 片段身份不匹配：${scene.sceneId}`);
    }
    for (const [eventId, eventPayload] of Object.entries(payload.events)) {
      events.set(eventId, eventPayload);
    }
    for (const item of payload.media ?? []) {
      if (!mediaById.has(item.mediaId)) mediaById.set(item.mediaId, item);
    }
  }
  return {
    sourceIdentity,
    events,
    media: [...mediaById.values()],
  };
}

export function applyKanaR18RawTextOverlay(
  rawText: string,
  language: 'cn' | 'jp',
  overlay: KanaR18StoryOverlay | null,
): string {
  if (!overlay || !rawText) return rawText;
  const lineEnding = rawText.includes('\r\n') ? '\r\n' : '\n';
  const lines = rawText.split(/\r?\n/);
  let changed = false;
  const next = lines.map((line) => {
    const match = line.match(RAW_LINE_MARKER_RE);
    if (!match) return line;
    const event = overlay.events.get(match[2]);
    if (!event) return line;
    changed = true;
    return language === 'cn' ? event.rawLineCn : event.rawLineJp;
  });
  return changed ? next.join(lineEnding) : rawText;
}

export function applyKanaR18RouteOverlay(
  route: LegacyVoiceRouteDocument,
  overlay: KanaR18StoryOverlay | null,
): LegacyVoiceRouteDocument {
  if (!overlay || overlay.sourceIdentity !== route.canonicalStoryId) return route;
  const existingMediaIds = new Set(route.media.map((item) => item.mediaId));
  const extraMedia = overlay.media.filter((item) => !existingMediaIds.has(item.mediaId));
  return {
    ...route,
    media: [...route.media, ...extraMedia],
    variantRoutes: route.variantRoutes.map((variant) => ({
      ...variant,
      sections: variant.sections.map((section) => ({
        ...section,
        events: section.events.map((event) => {
          const decrypted = overlay.events.get(event.eventId);
          if (!decrypted || decrypted.cues.length === 0) return event;
          const existingCueIds = new Set((event.cues ?? []).map((cue) => String(cue.cueId ?? '')));
          const mergedCues = [
            ...(event.cues ?? []),
            ...decrypted.cues.filter((cue) => !existingCueIds.has(cue.cueId)),
          ];
          return {
            ...event,
            cues: mergedCues,
          };
        }),
      })),
    })),
  };
}

// --- Client Reactive Store (SSR-safe) ---

const SERVER_SNAPSHOT: KanaR18LockSnapshot = {
  unlocked: false,
  remembered: false,
  checking: false,
};

let currentSnapshot: KanaR18LockSnapshot = {
  unlocked: false,
  remembered: false,
  checking: false,
};
let activeCryptoKey: CryptoKey | null = null;
let cachedVaultPromise: Promise<KanaR18VaultDocument> | null = null;
let restoreStarted = false;
const overlayCache = new Map<string, KanaR18StoryOverlay>();
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(UNLOCK_CHANGE_EVENT));
  }
}

function setSnapshot(next: KanaR18LockSnapshot) {
  if (
    currentSnapshot.unlocked === next.unlocked
    && currentSnapshot.remembered === next.remembered
    && currentSnapshot.checking === next.checking
  ) {
    return;
  }
  currentSnapshot = next;
  notifyListeners();
}

export async function loadKanaR18Vault(fetcher: typeof fetch = fetch): Promise<KanaR18VaultDocument> {
  if (fetcher === fetch && cachedVaultPromise) return cachedVaultPromise;
  const task = (async () => {
    const response = await fetcher(KANA_R18_VAULT_PUBLIC_PATH, {
      cache: 'no-cache',
      credentials: 'same-origin',
    });
    if (!response.ok) {
      throw new Error(`R18 密钥库读取失败（HTTP ${response.status}）`);
    }
    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_VAULT_BYTES) {
      throw new Error('R18 密钥库超过大小限制。');
    }
    const text = await response.text();
    if (text.length > MAX_VAULT_BYTES) {
      throw new Error('R18 密钥库超过大小限制。');
    }
    return validateKanaR18Vault(JSON.parse(text));
  })();
  if (fetcher === fetch) {
    cachedVaultPromise = task.catch((error) => {
      cachedVaultPromise = null;
      throw error;
    });
    return cachedVaultPromise;
  }
  return task;
}

function readStoredRawKey(): { rawKey: string; remembered: boolean } | null {
  if (typeof window === 'undefined') return null;
  try {
    const persisted = window.localStorage.getItem(PERSIST_KEY_STORAGE)?.trim();
    if (persisted) return { rawKey: persisted, remembered: true };
  } catch {
    // Ignore storage restriction.
  }
  try {
    const session = window.sessionStorage.getItem(SESSION_KEY_STORAGE)?.trim();
    if (session) return { rawKey: session, remembered: false };
  } catch {
    // Ignore storage restriction.
  }
  return null;
}

function writeStoredRawKey(rawKeyBase64: string, remember: boolean) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_KEY_STORAGE, rawKeyBase64);
  } catch {
    // Ignore storage restriction.
  }
  try {
    if (remember) {
      window.localStorage.setItem(PERSIST_KEY_STORAGE, rawKeyBase64);
    } else {
      window.localStorage.removeItem(PERSIST_KEY_STORAGE);
    }
  } catch {
    // Ignore storage restriction.
  }
}

function clearStoredRawKeys() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY_STORAGE);
  } catch {
    // Ignore storage restriction.
  }
  try {
    window.localStorage.removeItem(PERSIST_KEY_STORAGE);
  } catch {
    // Ignore storage restriction.
  }
}

export async function restoreKanaR18FromStorage(fetcher: typeof fetch = fetch): Promise<boolean> {
  if (activeCryptoKey && currentSnapshot.unlocked) return true;
  const stored = readStoredRawKey();
  if (!stored) {
    setSnapshot({ unlocked: false, remembered: false, checking: false });
    return false;
  }
  setSnapshot({ unlocked: false, remembered: stored.remembered, checking: true });
  try {
    const [vault, key] = await Promise.all([
      loadKanaR18Vault(fetcher),
      importKanaR18RawKey(stored.rawKey),
    ]);
    const valid = await verifyKanaR18VaultKey(vault, key);
    if (!valid) {
      clearStoredRawKeys();
      activeCryptoKey = null;
      overlayCache.clear();
      setSnapshot({ unlocked: false, remembered: false, checking: false });
      return false;
    }
    activeCryptoKey = key;
    setSnapshot({ unlocked: true, remembered: stored.remembered, checking: false });
    return true;
  } catch {
    activeCryptoKey = null;
    overlayCache.clear();
    setSnapshot({ unlocked: false, remembered: false, checking: false });
    return false;
  }
}

export async function unlockKanaR18WithPassphrase(
  passphrase: string,
  options: { remember?: boolean; fetcher?: typeof fetch } = {},
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { remember = false, fetcher = fetch } = options;
  const trimmed = passphrase.trim();
  if (!trimmed) {
    return { ok: false, error: '请输入访问密码。' };
  }
  setSnapshot({ ...currentSnapshot, checking: true });
  try {
    const vault = await loadKanaR18Vault(fetcher);
    const { cryptoKey, rawKeyBase64 } = await deriveKanaR18KeyFromPassphrase(
      trimmed,
      vault.kdf.salt,
      vault.kdf.iterations,
    );
    const valid = await verifyKanaR18VaultKey(vault, cryptoKey);
    if (!valid) {
      setSnapshot({ unlocked: Boolean(activeCryptoKey), remembered: currentSnapshot.remembered, checking: false });
      return { ok: false, error: '密码错误，无法解锁加奈 R18 内容。' };
    }
    activeCryptoKey = cryptoKey;
    overlayCache.clear();
    writeStoredRawKey(rawKeyBase64, remember);
    setSnapshot({ unlocked: true, remembered: remember, checking: false });
    return { ok: true };
  } catch (error) {
    setSnapshot({ unlocked: Boolean(activeCryptoKey), remembered: currentSnapshot.remembered, checking: false });
    return {
      ok: false,
      error: error instanceof Error ? error.message : '密钥验证失败，请稍后重试。',
    };
  }
}

export function lockKanaR18() {
  activeCryptoKey = null;
  overlayCache.clear();
  clearStoredRawKeys();
  setSnapshot({ unlocked: false, remembered: false, checking: false });
}

export async function getActiveKanaR18StoryOverlay(
  sourceIdentity: string,
  fetcher: typeof fetch = fetch,
): Promise<KanaR18StoryOverlay | null> {
  if (!activeCryptoKey || !hasKanaR18Content(sourceIdentity)) return null;
  const cached = overlayCache.get(sourceIdentity);
  if (cached) return cached;
  const vault = await loadKanaR18Vault(fetcher);
  const overlay = await decryptKanaR18StoryOverlay(vault, activeCryptoKey, sourceIdentity);
  if (overlay) overlayCache.set(sourceIdentity, overlay);
  return overlay;
}

export function subscribeKanaR18State(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window !== 'undefined' && !restoreStarted) {
    restoreStarted = true;
    void restoreKanaR18FromStorage();
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === PERSIST_KEY_STORAGE || event.key === SESSION_KEY_STORAGE) {
      if (!readStoredRawKey()) {
        activeCryptoKey = null;
        overlayCache.clear();
        setSnapshot({ unlocked: false, remembered: false, checking: false });
        return;
      }
      void restoreKanaR18FromStorage();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function getKanaR18Snapshot(): KanaR18LockSnapshot {
  return currentSnapshot;
}

export function getKanaR18ServerSnapshot(): KanaR18LockSnapshot {
  return SERVER_SNAPSHOT;
}

export function resetKanaR18StateForTests() {
  activeCryptoKey = null;
  cachedVaultPromise = null;
  restoreStarted = false;
  overlayCache.clear();
  currentSnapshot = { unlocked: false, remembered: false, checking: false };
}
