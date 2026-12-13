// Fails when the custom Android native layer that powers offline sign recognition is
// missing from the checkout. src/ml/useOnDeviceIslr.ts calls the 'holisticLandmarks'
// VisionCamera plugin; without these files a clean clone cannot build the core feature.
// Run: node scripts/verify-native-sources.cjs
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function findFiles(dir, predicate, found = []) {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'build' || entry.name.startsWith('.')) continue;
      findFiles(full, predicate, found);
    } else if (predicate(entry.name, full)) {
      found.push(full);
    }
  }
  return found;
}

const androidDir = path.join(ROOT, 'android');
const javaDir = path.join(androidDir, 'app/src/main/java');
const checks = [
  ['android/settings.gradle', () => fs.existsSync(path.join(androidDir, 'settings.gradle'))],
  ['android/app/build.gradle', () => fs.existsSync(path.join(androidDir, 'app/build.gradle'))],
  [
    'HolisticLandmarkPlugin.kt',
    () => findFiles(javaDir, (name) => name === 'HolisticLandmarkPlugin.kt').length === 1,
  ],
  [
    "Kotlin registration of the 'holisticLandmarks' frame processor plugin",
    () =>
      findFiles(javaDir, (name) => name.endsWith('.kt')).some((file) =>
        fs.readFileSync(file, 'utf8').includes('holisticLandmarks'),
      ),
  ],
  [
    'android/app/src/main/assets/hand_landmarker.task',
    () => fs.existsSync(path.join(androidDir, 'app/src/main/assets/hand_landmarker.task')),
  ],
  [
    'android/app/src/main/assets/face_landmarker.task',
    () => fs.existsSync(path.join(androidDir, 'app/src/main/assets/face_landmarker.task')),
  ],
];

const missing = checks.filter(([, ok]) => !ok()).map(([label]) => label);
if (missing.length > 0) {
  console.error('Missing Android native sources required for on-device recognition:');
  for (const label of missing) console.error(`  - ${label}`);
  process.exit(1);
}
console.log(`Android native sources present (${checks.length}/${checks.length} checks).`);
