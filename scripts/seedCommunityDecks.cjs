// Seed realistic Public & Private sample decks into `community_decks` (non-destructive)
// Run: node scripts/seedCommunityDecks.cjs

const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: 'AIzaSyBh5WzJk-nk_FX3fBe5jMeMCGLkLBaAG6M',
  authDomain: 'signbridge-c0b9c.firebaseapp.com',
  projectId: 'signbridge-c0b9c',
  storageBucket: 'signbridge-c0b9c.firebasestorage.app',
  messagingSenderId: '438957272127',
  appId: '1:438957272127:web:d88641dc3ea73a837bdc8a',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const OWNER_UID = '2glSegh1wDb6BtXJF6Wrlo6qrYO2'; // vothanhlong1704@gmail.com

function buildExercises(signIds) {
  return signIds.map((signId, idx) => ({
    id: `seed_ex_${idx}_${signId}`,
    type: 'camera_practice',
    prompt: `Perform the ASL sign for "${signId.toUpperCase()}" in front of the camera.`,
    targetSignId: signId,
  }));
}

const SAMPLE_DECKS = [
  // Public Community Decks (shared by other creators)
  {
    id: 'community_morning_cafe',
    title: 'Morning Cafe Essentials',
    description: 'Order water politely and greet baristas with 100% AI-verified signs.',
    authorId: 'UywTCXv4AoSmM5xJiUu3nqp0Ws12',
    authorName: 'Quoc Anh',
    isPublic: true,
    tags: ['Daily', 'Conversation', 'Beginner'],
    signIds: ['morning', 'hello', 'drink', 'water', 'please', 'thankyou'],
    likesCount: 18,
    likedBy: ['UywTCXv4AoSmM5xJiUu3nqp0Ws12'],
    practiceCount: 42,
  },
  {
    id: 'community_home_evening',
    title: 'Cozy Evening at Home',
    description: 'Quick everyday signs for home, rest, and polite replies.',
    authorId: 'g6o8bv1MpTdHfVImOSKuZdoPG9k1',
    authorName: 'SignBridge Community',
    isPublic: true,
    tags: ['Daily', 'Beginner'],
    signIds: ['home', 'like', 'drink', 'sleep', 'yes', 'no'],
    likesCount: 12,
    likedBy: [],
    practiceCount: 27,
  },
  {
    id: 'community_colors_starter',
    title: 'Primary Colors Quick Drill',
    description: 'Sharpen your wrist-twist handshapes for Red, Blue, and Green.',
    authorId: 'UywTCXv4AoSmM5xJiUu3nqp0Ws12',
    authorName: 'Quoc Anh',
    isPublic: true,
    tags: ['Colors', 'Beginner'],
    signIds: ['red', 'blue', 'green', 'like', 'yes', 'please'],
    likesCount: 9,
    likedBy: [],
    practiceCount: 19,
  },
  {
    id: 'community_polite_basics',
    title: 'Polite Conversation Starter',
    description: 'Essential first words for welcoming Deaf guests warmly.',
    authorId: 'g6o8bv1MpTdHfVImOSKuZdoPG9k1',
    authorName: 'SignBridge Community',
    isPublic: true,
    tags: ['Conversation', 'Beginner'],
    signIds: ['hello', 'please', 'thankyou', 'yes', 'no'],
    likesCount: 24,
    likedBy: [],
    practiceCount: 61,
  },

  // User's Own Starter Decks (1 Private + 1 Public owned by OWNER_UID)
  {
    id: 'my_private_warmup',
    title: 'My Daily Camera Warmup',
    description: 'Private 5-sign warmup deck for quick offline camera practice.',
    authorId: OWNER_UID,
    authorName: 'long',
    isPublic: false,
    tags: ['Daily', 'Beginner'],
    signIds: ['hello', 'drink', 'water', 'please', 'thankyou'],
    likesCount: 0,
    likedBy: [],
    practiceCount: 3,
  },
  {
    id: 'my_public_color_pack',
    title: 'Color & Home Favorites',
    description: 'Shared starter pack mixing primary colors with home essentials.',
    authorId: OWNER_UID,
    authorName: 'long',
    isPublic: true,
    tags: ['Colors', 'Daily'],
    signIds: ['home', 'like', 'red', 'blue', 'green'],
    likesCount: 4,
    likedBy: [OWNER_UID],
    practiceCount: 8,
  },
];

async function run() {
  const now = Date.now();
  for (let i = 0; i < SAMPLE_DECKS.length; i++) {
    const item = SAMPLE_DECKS[i];
    const payload = {
      ...item,
      aiReadyCount: item.signIds.length,
      exercises: buildExercises(item.signIds),
      createdAt: now - (SAMPLE_DECKS.length - i) * 3600 * 1000,
      updatedAt: now - (SAMPLE_DECKS.length - i) * 1800 * 1000,
    };
    await setDoc(doc(db, 'community_decks', item.id), payload);
    console.log(`Seeded ${item.isPublic ? 'PUBLIC ' : 'PRIVATE'} deck: ${item.id} (${item.title})`);
  }
  console.log('Done seeding community_decks!');
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed community_decks failed:', err);
  process.exit(1);
});

