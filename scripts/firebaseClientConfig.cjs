// Shared Firebase web client config for the maintenance scripts in scripts/.
// Values come from the repository .env (see .env.example) so no project keys live in Git.
const fs = require('fs');
const path = require('path');

// Minimal .env reader (KEY=value lines) so the scripts need no extra dependency.
// Variables already set in the shell take precedence.
const envFile = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const KEYS = {
  apiKey: 'EXPO_PUBLIC_FIREBASE_API_KEY',
  authDomain: 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  databaseURL: 'EXPO_PUBLIC_FIREBASE_DATABASE_URL',
  projectId: 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  storageBucket: 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'EXPO_PUBLIC_FIREBASE_APP_ID',
};

const config = {};
const missing = [];
for (const [field, envName] of Object.entries(KEYS)) {
  const value = process.env[envName];
  if (value) config[field] = value;
  else missing.push(envName);
}

if (missing.length > 0) {
  throw new Error(`Missing Firebase configuration in .env: ${missing.join(', ')}`);
}

module.exports = config;
