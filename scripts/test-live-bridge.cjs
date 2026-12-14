const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const test = require('node:test');

// Exercise the services on Node with Android media and Metro assets stubbed.
require.extensions['.ts'] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    file,
  );
require.extensions['.mp4'] = (mod) => {
  mod.exports = 1;
};
const originalLoad = Module._load;
const audio = {};
const vibration = [];
Module._load = function (name, ...args) {
  if (name === 'expo-av') return { Audio: audio };
  if (name === 'react-native') return { Vibration: { vibrate: (ms) => vibration.push(ms) } };
  return originalLoad.call(this, name, ...args);
};
delete process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const { pcmBase64ToWavDataUri, parsePcmSampleRate } = require('../src/services/bridgeAudio.service.ts');
const {
  AVATAR_SIGN_COUNT,
  buildAvatarSequence,
  getAvatarSignMotion,
  hasAvatarSign,
} = require('../src/data/avatarMotionCatalog.ts');
const {
  translateToAslSequence,
  naturalizeAslGloss,
} = require('../src/services/bridgeAi.service.ts');
const { glossToOfflineEnglish } = require('../src/utils/aslToEnglishGrammar.ts');
const media = require('../src/services/bridgeAudio.service.ts');

test('a missing voice key gives a compact text fallback and a 40ms vibration', async () => {
  const result = await media.speakTextWithGeminiTts('Water please');
  assert.equal(result.ok, false);
  assert.deepEqual(vibration, [40]);
});

test('recording releases the speaker first, excludes replay and restores mode on stop failure', async () => {
  const events = [];
  const sound = {
    setOnPlaybackStatusUpdate() { },
    async playAsync() {
      events.push('play');
    },
    async unloadAsync() {
      events.push('unload');
    },
  };
  const recording = {
    async stopAndUnloadAsync() {
      throw Error('No samples');
    },
  };
  Object.assign(audio, {
    Sound: { createAsync: async () => ({ sound }) },
    requestPermissionsAsync: async () => ({ granted: true }),
    setAudioModeAsync: async (mode) =>
      events.push(mode.allowsRecordingIOS ? 'record-mode' : 'play-mode'),
    RecordingOptionsPresets: { HIGH_QUALITY: {} },
    Recording: {
      createAsync: async () => {
        events.push('record');
        return { recording };
      },
    },
  });
  await media.replayAudioUri('cached');
  const capture = await media.startVoiceRecording();
  await media.replayAudioUri('cached');
  await assert.rejects(media.releaseRecording(capture), /No samples/);
  assert.deepEqual(events, ['play', 'unload', 'record-mode', 'record', 'play-mode']);
});

test('WAV playback wraps the original little-endian samples', () => {
  const wav = Buffer.from(pcmBase64ToWavDataUri('AQIDBA==').split(',')[1], 'base64');
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), 4);
  assert.deepEqual([...wav.subarray(44)], [1, 2, 3, 4]);
});
test('offline replies preserve words when a letter clip is missing', async () => {
  const reply = await translateToAslSequence({ kind: 'text', text: 'work cab' }, []);
  assert.equal(reply.provider, 'offline_fallback');
  assert.equal(reply.tokens[0].signId, 'work');
  assert.deepEqual(
    reply.tokens.slice(1).map((t) => t.signId),
    ['asl_c', 'asl_a', 'asl_b'],
  );
  assert.equal(reply.tokens[1].missingLetterChar, 'C');
  assert.equal((await naturalizeAslGloss(['Hello', 'Water'])).provider, 'offline_fallback');
  await assert.rejects(
    translateToAslSequence({ kind: 'audio', base64: 'AQ==', mimeType: 'audio/mp4' }, []),
    /type/i,
  );
});

test('hyphenated or punctuated gloss normalizes cleanly to local video asset', async () => {
  const reply = await translateToAslSequence({ kind: 'text', text: 'thank-you!' }, []);
  assert.equal(reply.tokens.length, 1);
  assert.equal(reply.tokens[0].signId, 'thankyou');
  assert.equal(reply.tokens[0].hasLocalVideo, true);
  assert.equal(reply.tokens[0].isFingerspelled, false);
});

test('parsePcmSampleRate parses rate parameter and falls back to 24000', () => {
  assert.equal(parsePcmSampleRate('audio/L16;codec=pcm;rate=16000'), 16000);
  assert.equal(parsePcmSampleRate(undefined), 24000);
  assert.equal(parsePcmSampleRate('audio/L16;rate=999999'), 24000);
  const wav16k = Buffer.from(pcmBase64ToWavDataUri('AQIDBA==', 16000).split(',')[1], 'base64');
  assert.equal(wav16k.readUInt32LE(24), 16000);
});

test('250-sign avatar catalog resolves non-video ISLR signs and extra video signs cleanly', async () => {
  assert.ok(AVATAR_SIGN_COUNT >= 280);
  assert.equal(hasAvatarSign('store'), true);
  assert.equal(hasAvatarSign('airplane'), true);
  assert.equal(hasAvatarSign('TV'), true);
  assert.equal(hasAvatarSign('eat'), true);
  assert.equal(hasAvatarSign('baby'), true);
  assert.equal(hasAvatarSign('asl_a'), true);
  assert.equal(hasAvatarSign('A'), true);
  assert.equal(getAvatarSignMotion('eat')?.keyframes.length, 18);
  assert.equal(getAvatarSignMotion('A')?.keyframes.length, 18);

  const reply = await translateToAslSequence({ kind: 'text', text: 'where store' }, []);
  assert.equal(reply.tokens.length, 2);
  // ASL WH-question reordering places "where" at the end.
  assert.deepEqual(
    reply.tokens.map((t) => t.signId),
    ['store', 'where'],
  );
  assert.equal(reply.tokens.every((t) => t.hasAvatarMotion && !t.isFingerspelled), true);

  const clips = buildAvatarSequence(reply.tokens);
  assert.equal(clips.length, 2);
  assert.equal(clips.every((c) => c.keyframes.length === 18), true);
});

test('offline ASL-to-English grammar builds complete sentences with tone and grammar rules', async () => {
  assert.equal(
    glossToOfflineEnglish(['tomorrow', 'morning', 'go', 'school']),
    'Tomorrow morning, I will go to school.',
  );
  assert.equal(
    glossToOfflineEnglish(['hello', 'water', 'please']),
    'Hello, could I please have some water?',
  );
  assert.equal(glossToOfflineEnglish(['store', 'where']), 'Where is the store?');
  assert.equal(glossToOfflineEnglish(['water'], 'question'), 'Do you want some water?');
  assert.equal(glossToOfflineEnglish(['water'], 'negative'), "I don't want water.");
  assert.equal(
    glossToOfflineEnglish(['no', 'water'], 'statement', [
      { role: 'partner', text: 'Wait please, hot drink or food?' },
    ]),
    'No thanks, just some water, please.',
  );
  assert.equal(glossToOfflineEnglish(['hello', 'home']), 'Hello, I am going home.');
  assert.equal(glossToOfflineEnglish(['hungry', 'food']), 'I am hungry and want food.');
  assert.equal(glossToOfflineEnglish(['hungry']), 'I am hungry.');

  const offlineQuestion = await naturalizeAslGloss(['water'], { tone: 'question' });
  assert.equal(offlineQuestion.provider, 'offline_fallback');
  assert.equal(offlineQuestion.naturalEnglish, 'Do you want some water?');
});
