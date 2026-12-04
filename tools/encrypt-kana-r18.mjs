import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, webcrypto } from 'node:crypto';
import {
  KANA_R18_KDF_ITERATIONS,
  KANA_R18_PLACEHOLDER_DISPLAY_TEXT,
  KANA_R18_SCENES,
  KANA_R18_VAULT_ID,
  KANA_R18_VAULT_PUBLIC_PATH,
  KANA_R18_VAULT_SCHEMA,
  formatKanaR18Marker,
  parseKanaR18Marker,
} from './lib/kana-r18-policy.mjs';
import {
  buildNativeEditSource,
  createNativeSourceContext,
  publicRoot as defaultPublicRoot,
  root as repoRoot,
} from './build-native-edit-sources.mjs';
import { buildGenericSearchIndex } from './build-generic-search-index.mjs';
import { parseStoryContent } from '../apps/classic-reader/lib/story-parser.ts';
import {
  applyKanaR18RawTextOverlay,
  applyKanaR18RouteOverlay,
  decryptKanaR18StoryOverlay,
  deriveKanaR18KeyFromPassphrase,
  validateKanaR18Vault,
  verifyKanaR18VaultKey,
} from '../apps/classic-reader/lib/kana-r18-lock.ts';
import { buildCurrentGenericProgress, loadCurrentGenericProgress } from '../apps/classic-reader/lib/generic-progress-server.ts';

const { subtle } = webcrypto;
const encoder = new TextEncoder();

function toArrayBuffer(bytes) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function deriveEncryptKey(passphrase, saltBytes, iterations = KANA_R18_KDF_ITERATIONS) {
  const material = await subtle.importKey(
    'raw',
    toArrayBuffer(encoder.encode(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toArrayBuffer(saltBytes),
      iterations,
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encryptJson(value, cryptoKey) {
  const iv = randomBytes(12);
  const plaintext = encoder.encode(JSON.stringify(value));
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    cryptoKey,
    toArrayBuffer(plaintext),
  );
  return {
    iv: Buffer.from(iv).toString('base64'),
    ciphertext: Buffer.from(encrypted).toString('base64'),
  };
}

function mapTextLineIndexToPhysicalLines(rawText) {
  const lineEnding = rawText.includes('\r\n') ? '\r\n' : '\n';
  const rawLines = rawText.split(/\r?\n/);
  const parsed = parseStoryContent(rawText, { mergeConsecutiveTextLines: false }).lines;
  const nonStructuralParsedCount = parsed.filter((line) => !line.isHeader && !line.isChoice).length;

  const physicalIndices = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) continue;
    if (
      trimmed.startsWith('--- Start:')
      || trimmed.startsWith('选项:')
      || trimmed.startsWith('選択肢:')
      || trimmed.startsWith('Choice:')
    ) {
      continue;
    }
    physicalIndices.push(i);
  }
  if (physicalIndices.length !== nonStructuralParsedCount) {
    throw new Error(`Physical TXT line count (${physicalIndices.length}) differs from parsed non-structural lines (${nonStructuralParsedCount})`);
  }
  return { rawLines, lineEnding, physicalIndices };
}

function collectLockedEventsForScene(events, scene) {
  const startIndex = events.findIndex((event) => event.eventId === scene.startEventId);
  const endIndex = events.findIndex((event) => event.eventId === scene.endEventId);
  if (startIndex < 0 || endIndex < 0 || endIndex < startIndex) {
    throw new Error(`Invalid scene bounds for ${scene.sceneId}: ${scene.startEventId}..${scene.endEventId}`);
  }
  const locked = events.slice(startIndex, endIndex + 1);
  for (const event of locked) {
    if (event.kind !== 'line') {
      throw new Error(`Locked scene ${scene.sceneId} must not include non-line event ${event.eventId} (${event.kind})`);
    }
    if (event.source?.opcode === 0xf7) {
      throw new Error(`Locked scene ${scene.sceneId} must not swallow native title opcode ${event.eventId}`);
    }
    if (event.source?.presentationGroup) {
      throw new Error(`Locked scene ${scene.sceneId} overlaps presentation group ${event.source.presentationGroup.id}`);
    }
    if (event.textLineIndex?.['zh-CN'] === undefined || event.textLineIndex?.['ja-JP'] === undefined) {
      throw new Error(`Locked event ${scene.sceneId}/${event.eventId} is missing bilingual textLineIndex`);
    }
  }
  return locked;
}

async function tryLoadExistingVaultOverlay(publicRoot, passphrase, sourceIdentity) {
  const vaultPath = path.join(publicRoot, KANA_R18_VAULT_PUBLIC_PATH.replace(/^\/+/u, ''));
  let raw;
  try {
    raw = await fs.readFile(vaultPath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const vault = validateKanaR18Vault(JSON.parse(raw));
  const { cryptoKey } = await deriveKanaR18KeyFromPassphrase(passphrase, vault.kdf.salt, vault.kdf.iterations);
  const valid = await verifyKanaR18VaultKey(vault, cryptoKey);
  if (!valid) {
    throw new Error('Existing r18-vault.json exists and lines are already redacted, but the provided decryption passphrase did not match.');
  }
  return decryptKanaR18StoryOverlay(vault, cryptoKey, sourceIdentity);
}

export async function encryptKanaR18Corpus({
  passphrase,
  oldPassphrase = passphrase,
  publicRoot = defaultPublicRoot,
  rebuildEditSources = true,
  rebuildSearchIndex = true,
} = {}) {
  const normalizedPassphrase = String(passphrase ?? '').trim();
  if (!normalizedPassphrase) {
    throw new Error('Passphrase is required (pass --passphrase or ADV_KANA_R18_KEY).');
  }

  const resolvedPublic = path.resolve(publicRoot);
  const index = JSON.parse(await fs.readFile(path.join(resolvedPublic, 'story_index.json'), 'utf8'));
  const saltBytes = randomBytes(16);
  const encryptKey = await deriveEncryptKey(normalizedPassphrase, saltBytes, KANA_R18_KDF_ITERATIONS);
  const verifier = await encryptJson({
    schema: KANA_R18_VAULT_SCHEMA,
    vaultId: KANA_R18_VAULT_ID,
    verified: true,
  }, encryptKey);

  const groupedScenes = new Map();
  for (const scene of KANA_R18_SCENES) {
    const list = groupedScenes.get(scene.sourceIdentity) ?? [];
    list.push(scene);
    groupedScenes.set(scene.sourceIdentity, list);
  }

  const vaultStories = {};
  const touchedIdentities = [];
  let totalLockedLines = 0;
  let totalLockedVoices = 0;

  for (const [sourceIdentity, scenes] of groupedScenes.entries()) {
    const storyEntry = index.find((item) => item.source_identity === sourceIdentity);
    if (!storyEntry) throw new Error(`Story not found in story_index.json: ${sourceIdentity}`);

    const cnPath = path.join(resolvedPublic, storyEntry.path_cn.replace(/^\/+/u, ''));
    const jpPath = path.join(resolvedPublic, storyEntry.path_jp.replace(/^\/+/u, ''));
    const routePath = path.join(resolvedPublic, `data/legacy-vn/${sourceIdentity}.routes.json`);

    let cnRaw = await fs.readFile(cnPath, 'utf8');
    let jpRaw = await fs.readFile(jpPath, 'utf8');
    let routeJson = JSON.parse(await fs.readFile(routePath, 'utf8'));

    // Idempotency: if already redacted, decrypt existing vault first to recover originals.
    if (cnRaw.includes('[R18-LOCKED:') || jpRaw.includes('[R18-LOCKED:')) {
      const existingOverlay = await tryLoadExistingVaultOverlay(resolvedPublic, oldPassphrase, sourceIdentity);
      if (!existingOverlay) {
        throw new Error(`Found locked markers in ${sourceIdentity} but no readable r18-vault.json to restore originals.`);
      }
      cnRaw = applyKanaR18RawTextOverlay(cnRaw, 'cn', existingOverlay);
      jpRaw = applyKanaR18RawTextOverlay(jpRaw, 'jp', existingOverlay);
      routeJson = applyKanaR18RouteOverlay(routeJson, existingOverlay);
      // Also restore top-level sections cues if present.
      if (Array.isArray(routeJson.sections)) {
        for (const section of routeJson.sections) {
          for (const event of section.events ?? []) {
            const restored = existingOverlay.events.get(event.eventId);
            if (!restored || !restored.cues.length) continue;
            const existingIds = new Set((event.cues ?? []).map((cue) => cue.cueId));
            event.cues = [...(event.cues ?? []), ...restored.cues.filter((cue) => !existingIds.has(cue.cueId))];
          }
        }
      }
    }

    const cnMap = mapTextLineIndexToPhysicalLines(cnRaw);
    const jpMap = mapTextLineIndexToPhysicalLines(jpRaw);
    const primaryEvents = routeJson.variantRoutes?.[0]?.sections?.[0]?.events;
    if (!Array.isArray(primaryEvents)) {
      throw new Error(`Missing primary variant events in ${sourceIdentity}`);
    }

    const mediaById = new Map((routeJson.media ?? []).map((item) => [item.mediaId, item]));
    const lockedEventIds = new Set();
    const lockedEventSceneById = new Map();
    const encryptedScenes = [];

    for (const scene of scenes) {
      const lockedEvents = collectLockedEventsForScene(primaryEvents, scene);
      const sceneEventsPayload = {};
      const sceneMediaById = new Map();
      let sceneVoiceCount = 0;

      for (const event of lockedEvents) {
        if (lockedEventIds.has(event.eventId)) {
          throw new Error(`Duplicate locked event ${event.eventId} in ${sourceIdentity}`);
        }
        lockedEventIds.add(event.eventId);
        lockedEventSceneById.set(event.eventId, scene.sceneId);

        const cnPhysicalIdx = cnMap.physicalIndices[event.textLineIndex['zh-CN']];
        const jpPhysicalIdx = jpMap.physicalIndices[event.textLineIndex['ja-JP']];
        const rawLineCn = cnMap.rawLines[cnPhysicalIdx];
        const rawLineJp = jpMap.rawLines[jpPhysicalIdx];
        if (parseKanaR18Marker(rawLineCn) || parseKanaR18Marker(rawLineJp)) {
          throw new Error(`Unexpected un-restored marker at ${sourceIdentity}/${event.eventId}`);
        }

        const sensitiveCues = (event.cues ?? []).filter((cue) => cue.kind === 'voice' || cue.kind === 'image');
        for (const cue of sensitiveCues) {
          if (cue.kind === 'voice') sceneVoiceCount += 1;
          const media = mediaById.get(cue.mediaId);
          if (media && !sceneMediaById.has(media.mediaId)) {
            sceneMediaById.set(media.mediaId, media);
          }
        }

        sceneEventsPayload[event.eventId] = {
          rawLineCn,
          rawLineJp,
          cues: sensitiveCues,
        };

        const marker = formatKanaR18Marker(scene.sceneId, event.eventId);
        cnMap.rawLines[cnPhysicalIdx] = `旁白: ${marker}`;
        jpMap.rawLines[jpPhysicalIdx] = `ナレーション: ${marker}`;
      }

      const encryptedBox = await encryptJson({
        sceneId: scene.sceneId,
        sourceIdentity,
        events: sceneEventsPayload,
        media: [...sceneMediaById.values()],
      }, encryptKey);

      encryptedScenes.push({
        ...scene,
        eventIds: lockedEvents.map((event) => event.eventId),
        lineCount: lockedEvents.length,
        voiceCount: sceneVoiceCount,
        iv: encryptedBox.iv,
        ciphertext: encryptedBox.ciphertext,
      });

      totalLockedLines += lockedEvents.length;
      totalLockedVoices += sceneVoiceCount;
    }

    // Redact both variantRoutes and top-level sections in routes.json.
    const redactEventsList = (eventsList) => {
      for (const event of eventsList ?? []) {
        if (!lockedEventIds.has(event.eventId)) continue;
        if (event.source?.originalDisplayText) {
          event.source.originalDisplayText = {
            'zh-CN': KANA_R18_PLACEHOLDER_DISPLAY_TEXT,
            'ja-JP': KANA_R18_PLACEHOLDER_DISPLAY_TEXT,
          };
        }
        if (Array.isArray(event.cues)) {
          const remaining = event.cues.filter((cue) => cue.kind !== 'voice' && cue.kind !== 'image');
          if (remaining.length > 0) {
            event.cues = remaining;
          } else {
            delete event.cues;
          }
        }
      }
    };

    for (const section of routeJson.sections ?? []) redactEventsList(section.events);
    for (const variant of routeJson.variantRoutes ?? []) {
      for (const section of variant.sections ?? []) redactEventsList(section.events);
    }

    // Prune media entries no longer referenced by any remaining SFW cue.
    const remainingMediaIds = new Set();
    const collectRefs = (eventsList) => {
      for (const event of eventsList ?? []) {
        for (const cue of event.cues ?? []) {
          if (cue.mediaId) remainingMediaIds.add(cue.mediaId);
        }
      }
    };
    for (const section of routeJson.sections ?? []) collectRefs(section.events);
    for (const variant of routeJson.variantRoutes ?? []) {
      for (const section of variant.sections ?? []) collectRefs(section.events);
    }
    if (Array.isArray(routeJson.media)) {
      routeJson.media = routeJson.media.filter((item) => remainingMediaIds.has(item.mediaId));
    }

    await fs.writeFile(cnPath, cnMap.rawLines.join(cnMap.lineEnding), 'utf8');
    await fs.writeFile(jpPath, jpMap.rawLines.join(jpMap.lineEnding), 'utf8');
    await fs.writeFile(routePath, JSON.stringify(routeJson, null, 2) + '\n', 'utf8');

    vaultStories[sourceIdentity] = {
      storyId: storyEntry.id,
      scenes: encryptedScenes,
    };
    touchedIdentities.push(sourceIdentity);
  }

  const vaultDocument = {
    schema: KANA_R18_VAULT_SCHEMA,
    vaultId: KANA_R18_VAULT_ID,
    kdf: {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: KANA_R18_KDF_ITERATIONS,
      salt: Buffer.from(saltBytes).toString('base64'),
    },
    cipher: 'AES-GCM',
    verifier,
    stories: vaultStories,
  };

  // Validate vault immediately with the real client verifier before writing.
  const validatedVault = validateKanaR18Vault(vaultDocument);
  const { cryptoKey: verifyKey } = await deriveKanaR18KeyFromPassphrase(
    normalizedPassphrase,
    validatedVault.kdf.salt,
    validatedVault.kdf.iterations,
  );
  if (!(await verifyKanaR18VaultKey(validatedVault, verifyKey))) {
    throw new Error('Self-verification of newly generated R18 vault failed.');
  }

  const vaultPath = path.join(resolvedPublic, KANA_R18_VAULT_PUBLIC_PATH.replace(/^\/+/u, ''));
  await fs.writeFile(vaultPath, JSON.stringify(vaultDocument, null, 2) + '\n', 'utf8');

  if (rebuildEditSources) {
    const context = await createNativeSourceContext(resolvedPublic);
    for (const sourceIdentity of touchedIdentities) {
      const storyEntry = index.find((item) => item.source_identity === sourceIdentity);
      const built = await buildNativeEditSource(context, storyEntry, resolvedPublic);
      const editSourcePath = path.join(resolvedPublic, `data/legacy-vn/${sourceIdentity}.edit-source.json`);
      await fs.writeFile(editSourcePath, built.raw, 'utf8');
    }
  }

  let searchResult = null;
  if (rebuildSearchIndex) {
    let oldSearchSha = null;
    try {
      const oldManifest = JSON.parse(await fs.readFile(path.join(resolvedPublic, 'search_index_manifest.generic.json'), 'utf8'));
      oldSearchSha = oldManifest.sha256;
    } catch {
      // Ignore missing old manifest.
    }
    searchResult = await buildGenericSearchIndex(resolvedPublic, resolvedPublic);
    if (oldSearchSha && oldSearchSha !== searchResult.sha256) {
      const oldDir = path.join(resolvedPublic, 'search-chunks/generic', oldSearchSha);
      await fs.rm(oldDir, { recursive: true, force: true });
    }
  }

  // Re-validate progress calculation against updated public files.
  const freshProgress = await buildCurrentGenericProgress(resolvedPublic);
  const snapshotProgress = await loadCurrentGenericProgress(resolvedPublic);
  if (freshProgress.rows !== snapshotProgress.rows || freshProgress.reviewedRows !== snapshotProgress.reviewedRows) {
    throw new Error(`Progress mismatch after R18 encryption: fresh=${freshProgress.rows}/${freshProgress.reviewedRows}, snapshot=${snapshotProgress.rows}/${snapshotProgress.reviewedRows}`);
  }

  return {
    schema: KANA_R18_VAULT_SCHEMA,
    stories: touchedIdentities.length,
    scenes: KANA_R18_SCENES.length,
    totalLockedLines,
    totalLockedVoices,
    vaultPath: path.relative(repoRoot, vaultPath),
    search: searchResult,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const arg = (flag) => {
    const index = process.argv.indexOf(flag);
    return index >= 0 ? process.argv[index + 1] : undefined;
  };
  const passphrase = arg('--passphrase') ?? process.env.ADV_KANA_R18_KEY;
  const oldPassphrase = arg('--old-passphrase') ?? passphrase;
  const result = await encryptKanaR18Corpus({ passphrase, oldPassphrase });
  console.log(JSON.stringify(result, null, 2));
}
