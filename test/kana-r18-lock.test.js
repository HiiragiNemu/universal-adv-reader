import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { classicApp, classicModules } from '../test-support/classic-module-loader.js';
import {
  KANA_R18_SCENES,
  KANA_R18_VAULT_PUBLIC_PATH,
} from '../tools/lib/kana-r18-policy.mjs';

const publicRoot = path.resolve(process.env.ADV_CLASSIC_PUBLIC_ROOT ?? path.join(classicApp, 'public'));
const modules = classicModules();
const r18 = modules.load('lib/kana-r18-lock.ts');
const parser = modules.load('lib/story-parser.ts');
const routing = modules.load('lib/legacy-vn-voice-routing.ts');
const alignment = modules.load('lib/legacy-vn-alignment.ts');

const readPublic = (rel) => fs.readFileSync(path.join(publicRoot, rel.replace(/^\/+/u, '')), 'utf8');
const vault = r18.validateKanaR18Vault(JSON.parse(readPublic(KANA_R18_VAULT_PUBLIC_PATH)));

function buildSyntheticVault(passphrase) {
  const salt = crypto.randomBytes(16);
  const iterations = 10000;
  const key = crypto.pbkdf2Sync(passphrase, salt, iterations, 32, 'sha256');
  const encryptJson = (value) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
    return { iv: iv.toString('base64'), ciphertext: ciphertext.toString('base64') };
  };

  const payload = {
    sceneId: 'ev463-kana-night',
    sourceIdentity: 'kana-okaeri/ev463',
    events: {
      'ikura-b72': {
        rawLineCn: '加奈\t测试恢复的中文对白。',
        rawLineJp: '加奈\tテスト復元テキスト。',
        cues: [
          {
            cueId: 'test-voice-1',
            kind: 'voice',
            mediaId: 'test-media-1',
            raw: { sourceKey: 'KANA0001' },
          },
        ],
      },
    },
    media: [
      {
        mediaId: 'test-media-1',
        role: 'voice',
        url: '/corpus/archive/raw/kana/VOICE.unpacked/KANA0001.OGG',
        mimeType: 'audio/ogg',
      },
    ],
  };

  return {
    schema: r18.KANA_R18_VAULT_SCHEMA,
    vaultId: r18.KANA_R18_VAULT_ID,
    kdf: {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      salt: salt.toString('base64'),
    },
    cipher: 'AES-GCM',
    verifier: encryptJson({
      schema: r18.KANA_R18_VAULT_SCHEMA,
      vaultId: r18.KANA_R18_VAULT_ID,
      verified: true,
    }),
    stories: {
      'kana-okaeri/ev463': {
        storyId: 'legacy-kana-okaeri-ev463',
        scenes: [
          {
            sceneId: 'ev463-kana-night',
            sourceIdentity: 'kana-okaeri/ev463',
            storyId: 'legacy-kana-okaeri-ev463',
            labelCn: '高等期 · 加奈的自慰（R18）',
            labelJp: '高等期・加奈の自慰（R18）',
            startEventId: 'ikura-b72',
            endEventId: 'ikura-b72',
            eventIds: ['ikura-b72'],
            lineCount: 1,
            voiceCount: 1,
            ...encryptJson(payload),
          },
        ],
      },
    },
  };
}

test('KANA R18 public files and search chunks leak zero explicit text and lock all 9 scenes', () => {
  const stories = JSON.parse(readPublic('story_index.json')).filter((story) => story.game === 'kana');
  assert.equal(stories.length, 52);

  const leakRe = /内射|精液|秘裂|秘所|秘部|蜜壶|抽插|射精|自慰了|分身|避孕|舐|舌头伸|吐入了加奈|淫荡|高潮|双丘|掰开|手指侵入|喉头.*咽|ペニス|絶頂|愛液|陰唇|クンニ|ピストン|淫ら|オナニー|パイズリ|フェラ/u;
  for (const story of stories) {
    const slug = story.source_identity.split('/').at(-1);
    for (const suffix of ['_cn.txt', '_jp.txt', '.routes.json', '.edit-source.json']) {
      const content = readPublic(`data/legacy-vn/kana-okaeri/${slug}${suffix}`);
      assert.equal(leakRe.test(content), false, `Plaintext R18 leaked in ${slug}${suffix}`);
    }
  }

  const manifest = JSON.parse(readPublic('search_index_manifest.generic.json'));
  const entries = JSON.parse(
    Buffer.concat(
      manifest.chunks.map((_, index) =>
        fs.readFileSync(
          path.join(publicRoot, `search-chunks/generic/${manifest.sha256}/${String(index).padStart(4, '0')}.part`),
        ),
      ),
    ).toString('utf8'),
  );
  const kanaEntries = entries.filter((entry) => entry.id.startsWith('legacy-kana-'));
  assert.ok(kanaEntries.length > 0);
  for (const entry of kanaEntries) {
    assert.equal(leakRe.test(entry.c), false, `Plaintext R18 leaked in search index for ${entry.id}`);
    assert.equal(entry.c.includes('[R18-LOCKED:'), false, `Marker leaked in search index for ${entry.id}`);
  }

  // Verify the shipped vault covers all 9 policy scenes with strong PBKDF2 parameters.
  assert.equal(vault.kdf.iterations >= 100000, true);
  const vaultScenes = Object.values(vault.stories).flatMap((story) => story.scenes);
  assert.equal(vaultScenes.length, KANA_R18_SCENES.length);
  const vaultSceneById = new Map(vaultScenes.map((scene) => [scene.sceneId, scene]));
  for (const scene of KANA_R18_SCENES) {
    const entry = vaultSceneById.get(scene.sceneId);
    assert.ok(entry, `Missing encrypted scene ${scene.sceneId} in vault`);
    assert.equal(entry.sourceIdentity, scene.sourceIdentity);
    assert.ok(entry.lineCount > 0);
  }

  // Verify locked-state display collapses each of the 9 scenes into one compact lock card while preserving SFW rows.
  const uniqueIdentities = [...new Set(KANA_R18_SCENES.map((scene) => scene.sourceIdentity))];
  assert.equal(uniqueIdentities.length, 7);
  for (const identity of uniqueIdentities) {
    const slug = identity.split('/').at(-1);
    const cnRaw = readPublic(`data/legacy-vn/kana-okaeri/${slug}_cn.txt`);
    const jpRaw = readPublic(`data/legacy-vn/kana-okaeri/${slug}_jp.txt`);
    const routeJson = JSON.parse(readPublic(`data/legacy-vn/kana-okaeri/${slug}.routes.json`));
    const baseRoute = routing.parseLegacyVoiceRouteDocument(routeJson, identity);
    const lockedCn = parser.parseStoryContent(cnRaw, { mergeConsecutiveTextLines: false }).lines;
    const lockedJp = parser.parseStoryContent(jpRaw, { mergeConsecutiveTextLines: false }).lines;
    const lockedRows = alignment.buildSharedNativeAlignment(baseRoute, lockedCn, lockedJp);
    assert.ok(lockedRows && lockedRows.length > 0);
    const lockedPlan = r18.buildKanaR18DisplayPlan(alignment.mergeNativeAlignedRows(lockedRows));
    const expectedScenes = r18.kanaR18ScenesForStory(identity);
    const lockedCards = lockedPlan.items.filter((item) => item.kind === 'locked-scene');
    assert.equal(lockedCards.length, expectedScenes.length, `${identity} should render one lock card per R18 scene`);
  }
});

test('KANA R18 shipped vault rejects wrong passwords', async () => {
  for (const bad of ['wrong', 'password', '123456', 'kana', 'r18']) {
    const { cryptoKey } = await r18.deriveKanaR18KeyFromPassphrase(bad, vault.kdf.salt, vault.kdf.iterations);
    assert.equal(await r18.verifyKanaR18VaultKey(vault, cryptoKey), false, `Password ${bad} must be rejected`);
  }
});

test('KANA R18 AES-256-GCM crypto, overlay, and store lifecycle work end-to-end', async () => {
  r18.resetKanaR18StateForTests();
  const syntheticPass = 'SYNTHETIC-TEST-PASSPHRASE';
  const syntheticVault = buildSyntheticVault(syntheticPass);
  const vaultText = JSON.stringify(syntheticVault);
  const fetcher = async (url) => {
    assert.equal(url, KANA_R18_VAULT_PUBLIC_PATH);
    return new Response(vaultText, { status: 200 });
  };

  assert.equal(r18.getKanaR18Snapshot().unlocked, false);
  const badResult = await r18.unlockKanaR18WithPassphrase('NOT_THE_KEY', { fetcher });
  assert.equal(badResult.ok, false);
  assert.equal(r18.getKanaR18Snapshot().unlocked, false);

  const okResult = await r18.unlockKanaR18WithPassphrase(syntheticPass, { fetcher });
  assert.equal(okResult.ok, true);
  assert.equal(r18.getKanaR18Snapshot().unlocked, true);

  // Re-importing the derived raw key must also verify cleanly.
  const { rawKeyBase64 } = await r18.deriveKanaR18KeyFromPassphrase(
    syntheticPass,
    syntheticVault.kdf.salt,
    syntheticVault.kdf.iterations,
  );
  const reimported = await r18.importKanaR18RawKey(rawKeyBase64);
  assert.equal(await r18.verifyKanaR18VaultKey(syntheticVault, reimported), true);

  const overlay = await r18.getActiveKanaR18StoryOverlay('kana-okaeri/ev463', fetcher);
  assert.ok(overlay);
  assert.equal(overlay.events.size, 1);

  const lockedCnSample = '旁白\t安全段落。\n[R18-LOCKED:ev463-kana-night:ikura-b72]\n';
  const lockedJpSample = 'ナレーション\t安全な段落。\n[R18-LOCKED:ev463-kana-night:ikura-b72]\n';
  const unlockedCnSample = r18.applyKanaR18RawTextOverlay(lockedCnSample, 'cn', overlay);
  const unlockedJpSample = r18.applyKanaR18RawTextOverlay(lockedJpSample, 'jp', overlay);
  assert.equal(unlockedCnSample.includes('[R18-LOCKED:'), false);
  assert.equal(unlockedJpSample.includes('[R18-LOCKED:'), false);
  assert.match(unlockedCnSample, /加奈\t测试恢复的中文对白。/);
  assert.match(unlockedJpSample, /加奈\tテスト復元テキスト。/);

  r18.lockKanaR18();
  assert.equal(r18.getKanaR18Snapshot().unlocked, false);
  assert.equal(await r18.getActiveKanaR18StoryOverlay('kana-okaeri/ev463', fetcher), null);
  r18.resetKanaR18StateForTests();
});

test('KANA R18 shipped vault decrypts all 9 scenes when ADV_KANA_R18_KEY is supplied', async (t) => {
  const passphrase = process.env.ADV_KANA_R18_KEY;
  if (!passphrase) {
    t.skip('Set ADV_KANA_R18_KEY to verify decryption against the shipped vault.');
    return;
  }

  for (const file of [
    'lib/kana-r18-lock.ts',
    'components/KanaR18LockCard.tsx',
    'app/reader/[id]/page.tsx',
    'components/SiteSettingsWindow.tsx',
    'public/data/legacy-vn/kana-okaeri/r18-vault.json',
  ]) {
    const source = fs.readFileSync(path.join(classicApp, file), 'utf8');
    assert.equal(source.includes(passphrase), false, `Plaintext passphrase must not appear in ${file}`);
  }

  const { cryptoKey, rawKeyBase64 } = await r18.deriveKanaR18KeyFromPassphrase(
    passphrase,
    vault.kdf.salt,
    vault.kdf.iterations,
  );
  assert.equal(await r18.verifyKanaR18VaultKey(vault, cryptoKey), true);
  const reimported = await r18.importKanaR18RawKey(rawKeyBase64);
  assert.equal(await r18.verifyKanaR18VaultKey(vault, reimported), true);

  const uniqueIdentities = [...new Set(KANA_R18_SCENES.map((scene) => scene.sourceIdentity))];
  let restoredLines = 0;
  let restoredVoices = 0;
  for (const identity of uniqueIdentities) {
    const slug = identity.split('/').at(-1);
    const cnRaw = readPublic(`data/legacy-vn/kana-okaeri/${slug}_cn.txt`);
    const jpRaw = readPublic(`data/legacy-vn/kana-okaeri/${slug}_jp.txt`);
    const routeJson = JSON.parse(readPublic(`data/legacy-vn/kana-okaeri/${slug}.routes.json`));
    const baseRoute = routing.parseLegacyVoiceRouteDocument(routeJson, identity);
    const lockedCn = parser.parseStoryContent(cnRaw, { mergeConsecutiveTextLines: false }).lines;
    const lockedJp = parser.parseStoryContent(jpRaw, { mergeConsecutiveTextLines: false }).lines;

    const overlay = await r18.decryptKanaR18StoryOverlay(vault, cryptoKey, identity);
    assert.ok(overlay);
    restoredLines += overlay.events.size;

    const unlockedCnRaw = r18.applyKanaR18RawTextOverlay(cnRaw, 'cn', overlay);
    const unlockedJpRaw = r18.applyKanaR18RawTextOverlay(jpRaw, 'jp', overlay);
    assert.equal(unlockedCnRaw.includes('[R18-LOCKED:'), false, `${identity} CN must have zero remaining lock markers`);
    assert.equal(unlockedJpRaw.includes('[R18-LOCKED:'), false, `${identity} JP must have zero remaining lock markers`);

    const unlockedRoute = r18.applyKanaR18RouteOverlay(baseRoute, overlay);
    const unlockedCn = parser.parseStoryContent(unlockedCnRaw, { mergeConsecutiveTextLines: false }).lines;
    const unlockedJp = parser.parseStoryContent(unlockedJpRaw, { mergeConsecutiveTextLines: false }).lines;
    assert.equal(unlockedCn.length, lockedCn.length);
    assert.equal(unlockedJp.length, lockedJp.length);

    const unlockedRows = alignment.buildSharedNativeAlignment(unlockedRoute, unlockedCn, unlockedJp);
    assert.ok(unlockedRows);
    const unlockedPlan = r18.buildKanaR18DisplayPlan(alignment.mergeNativeAlignedRows(unlockedRows));
    assert.equal(unlockedPlan.items.some((item) => item.kind === 'locked-scene'), false);

    const lockedSummary = routing.summarizeLegacyVoiceSlots(
      routing.buildLegacyVoiceSlots(baseRoute, 'ja-JP', lockedJp).eventSlots,
    );
    const unlockedSummary = routing.summarizeLegacyVoiceSlots(
      routing.buildLegacyVoiceSlots(unlockedRoute, 'ja-JP', unlockedJp).eventSlots,
    );
    assert.ok(unlockedSummary.cueCount >= lockedSummary.cueCount);
    restoredVoices += unlockedSummary.cueCount - lockedSummary.cueCount;
  }

  assert.equal(restoredLines, 939);
  assert.equal(restoredVoices, 238);
});
