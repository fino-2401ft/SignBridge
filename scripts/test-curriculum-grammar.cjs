// Verifies that curriculum, roleplay and media references point at real ISLR labels and bundled assets.
// Run: node scripts/test-curriculum-grammar.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    file,
  );

const ROOT = path.resolve(__dirname, '..');
const fromRoot = (p) => path.join(ROOT, p);
const readText = (p) => fs.readFileSync(fromRoot(p), 'utf8');

const ISLR_LABELS = new Set(
  Object.values(JSON.parse(readText('assets/models/islr_labels_250.json'))).map((label) =>
    String(label).toLowerCase(),
  ),
);

// roleplayScenarios.ts has no imports, so it can be loaded directly.
const { ROLEPLAY_SCENARIOS } = require('../src/data/roleplayScenarios.ts');

// communityDeck.service.ts imports Firebase, so read the constant from source instead of executing it.
function readVerifiedDemoSignIds() {
  const source = readText('src/services/communityDeck.service.ts');
  const match = source.match(/VERIFIED_DEMO_SIGN_IDS[^=]*=\s*\[([\s\S]*?)\]/);
  assert.ok(match, 'VERIFIED_DEMO_SIGN_IDS array not found');
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

/** Returns the unique `require('...')` targets of a module, resolved to absolute paths. */
function requiredAssetPaths(modulePath) {
  const source = readText(modulePath);
  const dir = path.dirname(fromRoot(modulePath));
  return [...new Set([...source.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]))].map((p) =>
    path.resolve(dir, p),
  );
}

function switchCaseKeys(modulePath) {
  return new Set([...readText(modulePath).matchAll(/case '([^']+)'/g)].map((m) => m[1]));
}

function filesWithExtension(dir, ext) {
  return fs
    .readdirSync(fromRoot(dir))
    .filter((f) => f.endsWith(ext))
    .map((f) => path.resolve(fromRoot(dir), f));
}

test('ISLR label file exposes exactly 250 unique labels', () => {
  assert.equal(ISLR_LABELS.size, 250);
});

test('every VERIFIED_DEMO_SIGN_ID is an ISLR-250 label with a bundled local video', () => {
  const ids = readVerifiedDemoSignIds();
  const videoKeys = switchCaseKeys('src/utils/videoMap.ts');
  assert.equal(ids.length, 14);
  for (const id of ids) {
    assert.ok(ISLR_LABELS.has(id), `verified sign "${id}" is not an ISLR-250 label`);
    assert.ok(videoKeys.has(id), `verified sign "${id}" has no local video in videoMap.ts`);
  }
});

test('every roleplay target, accepted and NPC sign is an ISLR-250 label', () => {
  assert.equal(ROLEPLAY_SCENARIOS.length, 3);
  for (const scenario of ROLEPLAY_SCENARIOS) {
    for (const turn of scenario.turns) {
      const ids = [turn.targetSignId, ...(turn.acceptedSignIds ?? []), ...turn.npcSignIds];
      for (const id of ids) {
        assert.ok(ISLR_LABELS.has(id), `${scenario.id}/${turn.id}: "${id}" is not an ISLR-250 label`);
      }
      if (turn.acceptedSignIds) {
        assert.ok(
          turn.acceptedSignIds.includes(turn.targetSignId),
          `${scenario.id}/${turn.id}: acceptedSignIds must include targetSignId`,
        );
      }
    }
  }
});

test('Build Gloss chips can always form the expected gloss order', () => {
  for (const scenario of ROLEPLAY_SCENARIOS) {
    for (const turn of scenario.turns) {
      assert.ok(turn.expectedGlossOrder.length > 0, `${scenario.id}/${turn.id}: empty expectedGlossOrder`);
      for (const token of turn.expectedGlossOrder) {
        assert.ok(
          turn.glossChipPool.includes(token),
          `${scenario.id}/${turn.id}: chip "${token}" missing from glossChipPool`,
        );
      }
    }
  }
});

test('videoMap.ts and signThumbMap.ts resolve the same keys to existing files', () => {
  const videoKeys = switchCaseKeys('src/utils/videoMap.ts');
  const thumbKeys = switchCaseKeys('src/utils/signThumbMap.ts');
  assert.deepEqual([...thumbKeys].sort(), [...videoKeys].sort());

  for (const modulePath of ['src/utils/videoMap.ts', 'src/utils/signThumbMap.ts']) {
    for (const file of requiredAssetPaths(modulePath)) {
      assert.ok(fs.existsSync(file), `${modulePath} requires a missing file: ${file}`);
    }
  }
});

test('every bundled .mp4 and .jpg is referenced exactly by the media maps (62 each)', () => {
  const referencedVideos = new Set(requiredAssetPaths('src/utils/videoMap.ts'));
  const referencedThumbs = new Set(requiredAssetPaths('src/utils/signThumbMap.ts'));
  const videos = filesWithExtension('assets/extracted_videos', '.mp4');
  const thumbs = filesWithExtension('assets/sign_thumbs', '.jpg');

  assert.equal(videos.length, 62);
  assert.equal(thumbs.length, 62);
  assert.deepEqual(videos.filter((f) => !referencedVideos.has(f)), [], 'unreferenced .mp4 files');
  assert.deepEqual(thumbs.filter((f) => !referencedThumbs.has(f)), [], 'unreferenced .jpg files');
});

test('every illustration and roleplay thumbnail resolves to a real .png', () => {
  const required = requiredAssetPaths('src/assets/illustrations.ts');
  assert.equal(required.length, 6);
  for (const file of required) {
    assert.ok(fs.existsSync(file), `illustrations.ts requires a missing file: ${file}`);
  }

  const source = readText('src/assets/illustrations.ts');
  const thumbnailBlock = source.match(/ROLEPLAY_THUMBNAILS[\s\S]*?\{([\s\S]*?)\}/);
  assert.ok(thumbnailBlock, 'ROLEPLAY_THUMBNAILS map not found');
  const thumbnailIds = new Set([...thumbnailBlock[1].matchAll(/(\w+):/g)].map((m) => m[1]));
  for (const scenario of ROLEPLAY_SCENARIOS) {
    assert.ok(thumbnailIds.has(scenario.id), `no ROLEPLAY_THUMBNAILS entry for "${scenario.id}"`);
  }
});
