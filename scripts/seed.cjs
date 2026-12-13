// ─────────────────────────────────────────────────────────────────────────────
// SIGNBRIDGE — Firestore Seed Script (Full — v5, Deduplicated & Verified)
// Run: node scripts/seed.cjs
//
// Structure:
//   - intro: Introduction to ASL (3 theory lessons)
//   - vocab_1..vocab_5: 50 unique ISLR-250 words (zero cross-unit repetition)
//     * Unit 1 (10/10) + start of Unit 2 (4/10) already have verified PASS videos!
//   - numbers, alphabet_1, alphabet_2: Video-Only Units at the end
// ─────────────────────────────────────────────────────────────────────────────

const { initializeApp } = require('firebase/app');
const { getFirestore, doc, writeBatch, collection, getDocs, deleteDoc, setDoc } = require('firebase/firestore');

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

// Failing / misclassified legacy Cloudinary URLs identified by scripts/verify_reference_videos.py
// Clearing these lets passing words (home, like, green) play verified local .mp4 via videoMap.ts
// and prevents wrong reference videos from playing for book, food, go, read, tomorrow.
const BLOCKED_LEGACY_VIDEO_IDS = new Set([
  'home',
  'like',
  'green',
  'book',
  'food',
  'go',
  'read',
  'tomorrow',
]);

// ── 50 Unique ISLR-250 Supported ASL Signs (Units 1–5) ───────────────────────
const ISLR_SIGNS = [
  // Unit 1: Everyday Essentials (ordered highest-reliability camera signs first)
  { id: 'hello',     title: 'Hello',     category: 'Greetings', difficulty: 'Easy',   emoji: '👋', description: 'Open flat hand starts at the forehead and moves outward like a friendly salute.' },
  { id: 'water',     title: 'Water',     category: 'Daily',     difficulty: 'Easy',   emoji: '💧', description: 'W-handshape index finger taps the side of the chin twice.' },
  { id: 'drink',     title: 'Drink',     category: 'Daily',     difficulty: 'Easy',   emoji: '🥤', description: 'C-shaped hand tilts upward toward the mouth as if drinking from a cup.' },
  { id: 'sleep',     title: 'Sleep',     category: 'Daily',     difficulty: 'Easy',   emoji: '😴', description: 'Open 5-hand moves down across the face while closing fingers into a flat O.' },
  { id: 'home',      title: 'Home',      category: 'Daily',     difficulty: 'Easy',   emoji: '🏠', description: 'Flat O-fingertips touch near the mouth corner, then touch the upper cheek.' },
  { id: 'like',      title: 'Like',      category: 'Basics',    difficulty: 'Easy',   emoji: '👍', description: 'Middle finger and thumb start open on chest and pinch together pulling forward.' },
  { id: 'please',    title: 'Please',    category: 'Greetings', difficulty: 'Easy',   emoji: '🙏', description: 'Flat palm rubs smoothly in a circle over the center of the chest.' },
  { id: 'yes',       title: 'Yes',       category: 'Greetings', difficulty: 'Easy',   emoji: '✅', description: 'Closed S-fist nods up and down at the wrist.' },
  { id: 'no',        title: 'No',        category: 'Greetings', difficulty: 'Easy',   emoji: '❌', description: 'Index and middle fingers snap closed onto the thumb twice.' },
  { id: 'thankyou',  title: 'Thank You', category: 'Greetings', difficulty: 'Easy',   emoji: '🤲', description: 'Flat fingertips touch the chin then move forward toward the listener.' },

  // Unit 2: Colors, Time & Daily Actions (top 4 verified PASS + 6 next ISLR words)
  { id: 'red',       title: 'Red',       category: 'Colors',    difficulty: 'Easy',   emoji: '🔴', description: 'Index finger brushes downward gently from the lower lip twice.' },
  { id: 'blue',      title: 'Blue',      category: 'Colors',    difficulty: 'Easy',   emoji: '🔵', description: 'B-handshape twists gently at the wrist at shoulder height.' },
  { id: 'green',     title: 'Green',     category: 'Colors',    difficulty: 'Easy',   emoji: '🟢', description: 'G-handshape twists gently at the wrist at shoulder height.' },
  { id: 'morning',   title: 'Morning',   category: 'Time',      difficulty: 'Easy',   emoji: '🌅', description: 'Non-dominant hand tucks under elbow crease while dominant forearm rises upward.' },
  { id: 'go',        title: 'Go',        category: 'Daily',     difficulty: 'Easy',   emoji: '🚶', description: 'Both index fingers point forward and arc outward from the chest.' },
  { id: 'book',      title: 'Book',      category: 'Daily',     difficulty: 'Easy',   emoji: '📖', description: 'Palms pressed together hinge open like opening a book.' },
  { id: 'read',      title: 'Read',      category: 'Daily',     difficulty: 'Easy',   emoji: '📚', description: 'Dominant V-fingers scan downward across the open non-dominant palm.' },
  { id: 'wake',      title: 'Wake',      category: 'Daily',     difficulty: 'Easy',   emoji: '⏰', description: 'Pinched index and thumb near the eyes pop open cleanly like opening eyelids.' },
  { id: 'night',     title: 'Night',     category: 'Time',      difficulty: 'Easy',   emoji: '🌙', description: 'Bent dominant wrist arcs downward over the back of the non-dominant forearm.' },
  { id: 'tomorrow',  title: 'Tomorrow',  category: 'Time',      difficulty: 'Easy',   emoji: '📆', description: 'A-handshape thumb touches side of cheek then arcs forward into future space.' },

  // Unit 3: Family, Feelings & Conversation
  { id: 'mom',       title: 'Mom',       category: 'Family',    difficulty: 'Easy',   emoji: '👩', description: 'Open 5-hand thumb taps the chin twice (female lower face zone).' },
  { id: 'dad',       title: 'Dad',       category: 'Family',    difficulty: 'Easy',   emoji: '👨', description: 'Open 5-hand thumb taps the forehead twice (male upper face zone).' },
  { id: 'brother',   title: 'Brother',   category: 'Family',    difficulty: 'Medium', emoji: '👦', description: 'Index touches forehead, then drops into a bent L/gun hand resting beside the other.' },
  { id: 'child',     title: 'Child',     category: 'Family',    difficulty: 'Easy',   emoji: '🧒', description: 'Flat palm facing down pats downward at waist-to-chest height.' },
  { id: 'happy',     title: 'Happy',     category: 'Feelings',  difficulty: 'Easy',   emoji: '😊', description: 'Open flat palm brushes upward repeatedly over the chest with a smile.' },
  { id: 'sad',       title: 'Sad',       category: 'Feelings',  difficulty: 'Easy',   emoji: '😢', description: 'Both open 5-hands slide smoothly downward in front of the face.' },
  { id: 'fine',      title: 'Fine',      category: 'Greetings', difficulty: 'Easy',   emoji: '👌', description: 'Open 5-hand thumb taps the center of the chest lightly once or twice.' },
  { id: 'look',      title: 'Look',      category: 'Basics',    difficulty: 'Easy',   emoji: '👀', description: 'V-handshape points outward from near the eyes toward what you are viewing.' },
  { id: 'give',      title: 'Give',      category: 'Basics',    difficulty: 'Easy',   emoji: '🤲', description: 'Flat O-hand starts near torso and opens slightly forward as if handing something.' },
  { id: 'who',       title: 'Who',       category: 'Basics',    difficulty: 'Medium', emoji: '❓', description: 'L-handshape thumb rests on chin while index finger bends downward twice.' },

  // Unit 4: Verbs, Clothes & Spaces
  { id: 'food',      title: 'Food',      category: 'Daily',     difficulty: 'Easy',   emoji: '🍽️', description: 'Flat O-handshape fingertips tap the lips lightly twice.' },
  { id: 'have',      title: 'Have',      category: 'Basics',    difficulty: 'Easy',   emoji: '🙌', description: 'Bent 5-hands bring fingertips cleanly onto both sides of the chest.' },
  { id: 'can',       title: 'Can',       category: 'Basics',    difficulty: 'Easy',   emoji: '💪', description: 'Both S-fists dip sharply downward together once in front of torso.' },
  { id: 'find',      title: 'Find',      category: 'Basics',    difficulty: 'Easy',   emoji: '🔍', description: 'Open hand reaches downward and pinches thumb and index upward as if picking up a gem.' },
  { id: 'open',      title: 'Open',      category: 'Basics',    difficulty: 'Easy',   emoji: '🔓', description: 'Flat hands edge-to-edge swing outward cleanly as if opening double doors.' },
  { id: 'where',     title: 'Where',     category: 'Basics',    difficulty: 'Easy',   emoji: '📍', description: 'Index finger points up and wags gently side to side with furrowed brows.' },
  { id: 'shirt',     title: 'Shirt',     category: 'Clothing',  difficulty: 'Easy',   emoji: '👕', description: 'Pinch the shirt fabric near both shoulders lightly with thumb and index finger.' },
  { id: 'shoe',      title: 'Shoe',      category: 'Clothing',  difficulty: 'Easy',   emoji: '👟', description: 'Tap the inner sides of both closed S-fists together twice in front of chest.' },
  { id: 'store',     title: 'Store',     category: 'Places',    difficulty: 'Medium', emoji: '🏪', description: 'Both flat O-hands pivot outward twice from the wrists at chest height.' },
  { id: 'room',      title: 'Room',      category: 'Places',    difficulty: 'Easy',   emoji: '🚪', description: 'Flat hands face inward showing two parallel walls, then rotate to show the sides.' },

  // Unit 5: Extra Colors, Family & Objects
  { id: 'yellow',    title: 'Yellow',    category: 'Colors',    difficulty: 'Easy',   emoji: '🟡', description: 'Y-handshape (thumb + pinky out) twists gently back and forth at shoulder height.' },
  { id: 'white',     title: 'White',     category: 'Colors',    difficulty: 'Easy',   emoji: '⚪', description: 'Open 5-hand rests on chest and pulls forward while closing fingertips to thumb.' },
  { id: 'black',     title: 'Black',     category: 'Colors',    difficulty: 'Easy',   emoji: '⚫', description: 'Index finger sweeps cleanly across the forehead from center to side.' },
  { id: 'brown',     title: 'Brown',     category: 'Colors',    difficulty: 'Easy',   emoji: '🟤', description: 'B-handshape index edge slides smoothly downward along the cheek.' },
  { id: 'orange',    title: 'Orange',    category: 'Colors',    difficulty: 'Easy',   emoji: '🟠', description: 'C-hand squeezes gently into an S-fist twice right in front of the chin.' },
  { id: 'grandma',   title: 'Grandma',   category: 'Family',    difficulty: 'Easy',   emoji: '👵', description: 'Open 5-hand thumb touches chin, then bounces forward once in two gentle arcs.' },
  { id: 'grandpa',   title: 'Grandpa',   category: 'Family',    difficulty: 'Easy',   emoji: '👴', description: 'Open 5-hand thumb touches forehead, then bounces forward once in two gentle arcs.' },
  { id: 'bath',      title: 'Bath',      category: 'Daily',     difficulty: 'Easy',   emoji: '🛁', description: 'Both A-fists rub up and down gently over the chest.' },
  { id: 'clean',     title: 'Clean',     category: 'Daily',     difficulty: 'Easy',   emoji: '✨', description: 'Dominant flat palm sweeps smoothly across the upward-facing non-dominant palm.' },
  { id: 'table',     title: 'Table',     category: 'Daily',     difficulty: 'Easy',   emoji: '🪵', description: 'Dominant forearm pats down twice across the horizontal non-dominant forearm.' },
];

// ── Video-Only Reference Signs (Outside 250 ISLR Camera Model) ───────────────
const VIDEO_ONLY_SIGNS = [
  // Numbers
  { id: 'one',   title: 'One',   category: 'Numbers', difficulty: 'Easy', emoji: '1️⃣', description: 'Index finger points straight up with palm facing inward.' },
  { id: 'two',   title: 'Two',   category: 'Numbers', difficulty: 'Easy', emoji: '2️⃣', description: 'Index and middle fingers form a V shape with palm facing inward.' },
  { id: 'three', title: 'Three', category: 'Numbers', difficulty: 'Easy', emoji: '3️⃣', description: 'Thumb, index, and middle fingers extended with palm facing inward.' },
  { id: 'five',  title: 'Five',  category: 'Numbers', difficulty: 'Easy', emoji: '5️⃣', description: 'Open hand with all five fingers spread wide, palm facing inward.' },
  { id: 'ten',   title: 'Ten',   category: 'Numbers', difficulty: 'Easy', emoji: '🔟', description: 'Thumb pointing up in an A-fist, shaking wrist gently side to side.' },
  // Alphabet A-Z
  { id: 'asl_a', title: 'A', category: 'Alphabet', difficulty: 'Easy',   emoji: '🅰️', description: 'Fist with thumb resting on the side of the index finger.' },
  { id: 'asl_b', title: 'B', category: 'Alphabet', difficulty: 'Easy',   emoji: '🅱️', description: 'Four fingers up and together, thumb folded across palm.' },
  { id: 'asl_c', title: 'C', category: 'Alphabet', difficulty: 'Easy',   emoji: '©️', description: 'Curved hand forming a C shape, fingers and thumb facing sideways.' },
  { id: 'asl_d', title: 'D', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Index finger up, other fingers curved, touch thumb to form a D shape.' },
  { id: 'asl_e', title: 'E', category: 'Alphabet', difficulty: 'Easy',   emoji: '📧', description: 'Fingers bent and curved down, touching thumb in an E shape.' },
  { id: 'asl_f', title: 'F', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Index finger and thumb touch (OK sign), other 3 fingers up.' },
  { id: 'asl_g', title: 'G', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Index finger and thumb point horizontally with other fingers closed.' },
  { id: 'asl_h', title: 'H', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Index and middle finger extended together, pointing sideways.' },
  { id: 'asl_i', title: 'I', category: 'Alphabet', difficulty: 'Easy',   emoji: 'ℹ️', description: 'Pinky finger extended up, other fingers closed in a fist.' },
  { id: 'asl_j', title: 'J', category: 'Alphabet', difficulty: 'Medium', emoji: '🔤', description: 'Pinky up (like I), then draw a J shape in the air.' },
  { id: 'asl_k', title: 'K', category: 'Alphabet', difficulty: 'Medium', emoji: '🔤', description: 'Index and middle fingers up in a V, thumb between them.' },
  { id: 'asl_l', title: 'L', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Index finger up, thumb out to side forming an L shape.' },
  { id: 'asl_m', title: 'M', category: 'Alphabet', difficulty: 'Medium', emoji: 'Ⓜ️', description: 'Three fingers folded over thumb.' },
  { id: 'asl_n', title: 'N', category: 'Alphabet', difficulty: 'Medium', emoji: '🔤', description: 'Two fingers folded over thumb.' },
  { id: 'asl_o', title: 'O', category: 'Alphabet', difficulty: 'Easy',   emoji: '⭕', description: 'All fingers and thumb curve around to form an O shape.' },
  { id: 'asl_p', title: 'P', category: 'Alphabet', difficulty: 'Medium', emoji: '🅿️', description: 'Like K handshape but pointing downward.' },
  { id: 'asl_q', title: 'Q', category: 'Alphabet', difficulty: 'Medium', emoji: '🔤', description: 'Like G handshape but pointing downward.' },
  { id: 'asl_r', title: 'R', category: 'Alphabet', difficulty: 'Easy',   emoji: '®️', description: 'Index and middle fingers extended and crossed.' },
  { id: 'asl_s', title: 'S', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Fist with thumb over fingers.' },
  { id: 'asl_t', title: 'T', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Fist with thumb between index and middle fingers.' },
  { id: 'asl_u', title: 'U', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Index and middle fingers up together, pointing up.' },
  { id: 'asl_v', title: 'V', category: 'Alphabet', difficulty: 'Easy',   emoji: '✌️', description: 'Index and middle fingers spread apart forming a V.' },
  { id: 'asl_w', title: 'W', category: 'Alphabet', difficulty: 'Easy',   emoji: '🔤', description: 'Three fingers (index, middle, ring) spread apart forming a W.' },
  { id: 'asl_x', title: 'X', category: 'Alphabet', difficulty: 'Easy',   emoji: '❌', description: 'Index finger bent like a hook.' },
  { id: 'asl_y', title: 'Y', category: 'Alphabet', difficulty: 'Easy',   emoji: '🤙', description: 'Pinky and thumb extended out.' },
  { id: 'asl_z', title: 'Z', category: 'Alphabet', difficulty: 'Medium', emoji: '💤', description: 'Index finger traces a Z shape in the air.' },
];

const ALL_SIGNS = [...ISLR_SIGNS, ...VIDEO_ONLY_SIGNS];

// ── Learning Paths (Zero Cross-Unit Word Repetition) ──────────────────────────
const LEARNING_PATHS = [
  { id: 'intro',      title: 'Introduction to ASL',             description: 'Understand ASL structure, visual grammar, and Deaf culture basics', icon: '✨', order: 1, totalXP: 90,  lessonCount: 3  },
  // 5 Progressive AI-Camera-Ready Units (50 unique words, 100% inside 250 ISLR labels)
  { id: 'vocab_1',    title: 'Unit 1 · Everyday Essentials',    description: 'hello, water, drink, sleep, home, like, please, yes, no, thank you', icon: 'star-outline', order: 2, totalXP: 300, lessonCount: 10 },
  { id: 'vocab_2',    title: 'Unit 2 · Colors, Time & Actions', description: 'red, blue, green, morning, go, book, read, wake, night, tomorrow', icon: 'star-outline', order: 3, totalXP: 300, lessonCount: 10 },
  { id: 'vocab_3',    title: 'Unit 3 · Family & Feelings',      description: 'mom, dad, brother, child, happy, sad, fine, look, give, who', icon: 'star-outline', order: 4, totalXP: 300, lessonCount: 10 },
  { id: 'vocab_4',    title: 'Unit 4 · Verbs, Clothes & Places',description: 'food, have, can, find, open, where, shirt, shoe, store, room', icon: 'star-outline', order: 5, totalXP: 300, lessonCount: 10 },
  { id: 'vocab_5',    title: 'Unit 5 · Extra Colors & Objects', description: 'yellow, white, black, brown, orange, grandma, grandpa, bath, clean, table', icon: 'star-outline', order: 6, totalXP: 300, lessonCount: 10 },
  // Video-Only Reference Units (Outside 250 ISLR Camera Vocabulary)
  { id: 'numbers',    title: 'ASL Numbers',                     description: 'Counting 1–10 with proper palm orientation (Video Guide)', icon: '🔢', order: 7, totalXP: 150, lessonCount: 5  },
  { id: 'alphabet_1', title: 'ASL Alphabet - Part 1',           description: 'Finger-spelling letters A to M (Video Guide)', icon: '🔤', order: 8, totalXP: 260, lessonCount: 13 },
  { id: 'alphabet_2', title: 'ASL Alphabet - Part 2',           description: 'Finger-spelling letters N to Z (Video Guide)', icon: '🔤', order: 9, totalXP: 260, lessonCount: 13 },
];

// ── Lesson mapping ─────────────────────────────────────────────────────────────
const PATH_LESSONS = {
  intro:      ['hello', 'like', 'yes'],
  vocab_1:    ['hello', 'water', 'drink', 'sleep', 'home', 'like', 'please', 'yes', 'no', 'thankyou'],
  vocab_2:    ['red', 'blue', 'green', 'morning', 'go', 'book', 'read', 'wake', 'night', 'tomorrow'],
  vocab_3:    ['mom', 'dad', 'brother', 'child', 'happy', 'sad', 'fine', 'look', 'give', 'who'],
  vocab_4:    ['food', 'have', 'can', 'find', 'open', 'where', 'shirt', 'shoe', 'store', 'room'],
  vocab_5:    ['yellow', 'white', 'black', 'brown', 'orange', 'grandma', 'grandpa', 'bath', 'clean', 'table'],
  numbers:    ['one', 'two', 'three', 'five', 'ten'],
  alphabet_1: VIDEO_ONLY_SIGNS.filter(s => s.category === 'Alphabet').slice(0, 13).map(s => s.id),
  alphabet_2: VIDEO_ONLY_SIGNS.filter(s => s.category === 'Alphabet').slice(13).map(s => s.id),
};

// ── Seed ────────────────────────────────────────────────────────────────────────
async function seedAll() {
  const now = Date.now();
  console.log('🌱 Starting Firestore full seed v5 (Deduplicated & ISLR-250 verified)...\n');

  // 0a. Reset ALL user progress so unit order & lessons stay clean
  console.log('🔄 Resetting all user progress...');
  try {
    const progressSnap = await getDocs(collection(db, 'userProgress'));
    let resetCount = 0;
    for (const progressDoc of progressSnap.docs) {
      await setDoc(progressDoc.ref, {
        uid: progressDoc.id,
        completedLessons: [],
        completedPaths: [],
        totalXP: 0,
        streakDays: 0,
        lastActivity: null,
        quizScores: {},
        lessonXP: {},
        resetAt: now,
      }, { merge: false });
      resetCount++;
    }
    console.log(`  ✓ Reset progress for ${resetCount} user(s)`);
  } catch (err) {
    console.warn('  ⚠ Could not reset user progress:', err.message);
  }

  // 0. Clean up obsolete paths (including retired overlapping greetings/basics/daily/family/colors)
  console.log('🧹 Checking for obsolete learning paths to delete...');
  try {
    const pathsCol = collection(db, 'learningPaths');
    const pathsSnap = await getDocs(pathsCol);
    const activePathIds = LEARNING_PATHS.map(p => p.id);

    for (const pathDoc of pathsSnap.docs) {
      if (!activePathIds.includes(pathDoc.id)) {
        console.log(`🧹 Deleting obsolete path: ${pathDoc.id}...`);
        const lessonsCol = collection(db, 'learningPaths', pathDoc.id, 'lessons');
        const lessonsSnap = await getDocs(lessonsCol);
        for (const lessonDoc of lessonsSnap.docs) {
          await deleteDoc(doc(db, 'learningPaths', pathDoc.id, 'lessons', lessonDoc.id));
        }
        await deleteDoc(doc(db, 'learningPaths', pathDoc.id));
        console.log(`  ✓ Cleaned up obsolete path: ${pathDoc.id}`);
      }
    }
  } catch (err) {
    console.warn('Warning during obsolete paths cleanup:', err.message);
  }

  // 1. Fetch existing dictionary documents to preserve verified Cloudinary URLs
  console.log('🔍 Checking existing dictionary in Firestore for verified Cloudinary URLs...');
  const dictCol = collection(db, 'dictionary');
  const dictSnap = await getDocs(dictCol);
  const existingSigns = {};
  dictSnap.forEach(dDoc => {
    existingSigns[dDoc.id] = dDoc.data();
  });

  // 1.1 Seed all dictionary signs
  const batch1 = writeBatch(db);
  for (const sign of ALL_SIGNS) {
    const ref = doc(db, 'dictionary', sign.id);
    const existing = existingSigns[sign.id];

    let videoURL = '';
    let thumbnailURL = '';

    if (
      existing &&
      existing.videoURL &&
      !BLOCKED_LEGACY_VIDEO_IDS.has(sign.id) &&
      (existing.videoURL.includes('cloudinary') || existing.videoURL.includes('res.cloudinary.com'))
    ) {
      console.log(`   preserving verified Cloudinary URL for sign: ${sign.id}`);
      videoURL = existing.videoURL;
      if (existing.thumbnailURL) {
        thumbnailURL = existing.thumbnailURL;
      }
    } else if (BLOCKED_LEGACY_VIDEO_IDS.has(sign.id) && existing && existing.videoURL) {
      console.log(`   clearing failing/legacy URL for sign: ${sign.id}`);
    }

    batch1.set(ref, {
      id: sign.id,
      title: sign.title,
      category: sign.category,
      difficulty: sign.difficulty,
      emoji: sign.emoji,
      videoURL,
      thumbnailURL,
      description: sign.description,
      keywords: [sign.title.toLowerCase(), sign.category.toLowerCase()],
      createdAt: now,
    });
  }
  await batch1.commit();
  console.log(`✅ ${ALL_SIGNS.length} signs seeded → dictionary/`);

  // 2. Learning Paths
  const batch2 = writeBatch(db);
  for (const path of LEARNING_PATHS) {
    const ref = doc(db, 'learningPaths', path.id);
    batch2.set(ref, { ...path, createdAt: now });
  }
  await batch2.commit();
  console.log(`✅ ${LEARNING_PATHS.length} paths seeded → learningPaths/`);

  // 3. Lessons (subcollection)
  for (const [pathId, signIds] of Object.entries(PATH_LESSONS)) {
    const existingLessonsSnap = await getDocs(collection(db, 'learningPaths', pathId, 'lessons'));
    const validLessonIds = new Set(signIds.map((_, idx) => `${pathId}_${idx + 1}`));
    for (const oldLessonDoc of existingLessonsSnap.docs) {
      if (!validLessonIds.has(oldLessonDoc.id)) {
        await deleteDoc(oldLessonDoc.ref);
      }
    }

    const batch = writeBatch(db);
    signIds.forEach((signId, i) => {
      const lessonId = `${pathId}_${i + 1}`;
      const sign = ALL_SIGNS.find(s => s.id === signId);
      const ref = doc(db, 'learningPaths', pathId, 'lessons', lessonId);
      let lessonTitle = sign ? sign.title : signId;
      if (pathId === 'intro') {
        if (i === 0) lessonTitle = 'What is ASL?';
        if (i === 1) lessonTitle = 'How ASL Sentences Work';
        if (i === 2) lessonTitle = 'The ASL Alphabet & Its Uses';
      }

      batch.set(ref, {
        id: lessonId,
        pathId,
        title: lessonTitle,
        signId,
        order: i + 1,
        xpReward: pathId.startsWith('alphabet') ? 20 : 30,
        type: 'video',
        createdAt: now,
      });
    });
    await batch.commit();
    console.log(`  ✓ Lessons seeded for path: ${pathId} (${signIds.length} lessons)`);
  }

  console.log('\n🎉 Done! Deduplicated ISLR-250 curriculum seeded.');
  process.exit(0);
}

seedAll().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
