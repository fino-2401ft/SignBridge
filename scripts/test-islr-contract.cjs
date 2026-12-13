// Verifies that the shipped (model, labels) pair matches the checksums pinned in
// src/ml/islrContract.ts and THIRD_PARTY_NOTICES.md, and that the rejection gates behave.
// Run: node scripts/test-islr-contract.cjs
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText,
    file,
  );

const ROOT = path.resolve(__dirname, '..');
const MODEL_PATH = path.join(ROOT, 'assets/models/islr_model.tflite');
const LABELS_PATH = path.join(ROOT, 'assets/models/islr_labels_250.json');

const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

// The label map is pinned over LF line endings (see .gitattributes); a Windows checkout
// made before .gitattributes existed may still hold CRLF, so normalize before hashing.
const labelsBytesLf = () =>
  Buffer.from(fs.readFileSync(LABELS_PATH, 'utf8').replace(/\r\n/g, '\n'), 'utf8');

const {
  ACTIVE_ISLR_MODEL,
  DEFAULT_REJECTION_CONFIG,
  ISLR_LABELS_250,
  evaluatePrediction,
  softmax,
} = require('../src/ml/islrContract.ts');

test('model file matches the pinned byte length and SHA-256', () => {
  const model = fs.readFileSync(MODEL_PATH);
  assert.equal(model.length, ACTIVE_ISLR_MODEL.byteLength);
  assert.equal(sha256(model), ACTIVE_ISLR_MODEL.modelSha256);
  assert.equal(ACTIVE_ISLR_MODEL.checksumSha256, ACTIVE_ISLR_MODEL.modelSha256);
});

test('label map matches the pinned SHA-256 and holds 250 unique labels', () => {
  assert.equal(sha256(labelsBytesLf()), ACTIVE_ISLR_MODEL.labelsSha256);
  assert.equal(ISLR_LABELS_250.length, ACTIVE_ISLR_MODEL.labelCount);
  assert.equal(new Set(ISLR_LABELS_250).size, 250);
});

test('THIRD_PARTY_NOTICES.md cites the same model and label hashes', () => {
  const notices = fs.readFileSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  const cited = [...notices.matchAll(/\b[0-9a-f]{64}\b/g)].map((m) => m[0]);
  assert.ok(cited.includes(ACTIVE_ISLR_MODEL.modelSha256), 'model SHA-256 missing from notices');
  assert.ok(cited.includes(ACTIVE_ISLR_MODEL.labelsSha256), 'labels SHA-256 missing from notices');
  for (const hash of cited) {
    assert.ok(
      hash === ACTIVE_ISLR_MODEL.modelSha256 || hash === ACTIVE_ISLR_MODEL.labelsSha256,
      `notices cite an unknown SHA-256: ${hash}`,
    );
  }
});

test('softmax turns logits into a probability distribution', () => {
  const probs = softmax([2, 1, 0, Number.NaN]);
  const total = Array.from(probs).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-6);
  assert.ok(probs[0] > probs[1] && probs[1] > probs[2]);
  assert.equal(probs[3], 0);
});

test('rejection gates accept a clear sign and reject each failure mode', () => {
  const logits = new Float32Array(250).fill(-10);
  logits[0] = 10;
  const clear = { hands: 1, motion: 0.05 };

  const accepted = evaluatePrediction(logits, clear.hands, clear.motion);
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.prediction.label, ISLR_LABELS_250[0]);

  assert.equal(evaluatePrediction(logits, 0, clear.motion).reason, 'no_hands');
  assert.equal(evaluatePrediction(logits, clear.hands, 0).reason, 'low_motion');

  const flat = new Float32Array(250).fill(0);
  assert.equal(evaluatePrediction(flat, clear.hands, clear.motion).reason, 'low_confidence');

  const tie = new Float32Array(250).fill(-10);
  tie[0] = 5;
  tie[1] = 5;
  const tieResult = evaluatePrediction(tie, clear.hands, clear.motion, ISLR_LABELS_250, {
    minConfidence: 0.4,
  });
  assert.equal(tieResult.reason, 'low_margin');

  assert.deepEqual(DEFAULT_REJECTION_CONFIG, {
    minHandPresentRatio: 0.25,
    minMotionScore: 0.012,
    minConfidence: 0.65,
    minMargin: 0.15,
  });
});
