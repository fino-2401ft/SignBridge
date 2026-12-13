export interface SignParameters {
  handshape: string;
  location: string;
  movement: string;
  nms?: string; // Non-Manual Signals (biểu cảm mặt / đầu)
}

export interface SignExampleSentence {
  aslGloss: string;
  vietnamese: string;
  english: string;
}

export interface ConceptSlide {
  title: string;
  badge: string;
  summary: string;
  keyPoints: { heading: string; detail: string }[];
  aslExample?: SignExampleSentence;
}

export interface UnitGuide {
  pathId: string;
  unitTitleVi: string;
  goal: string;
  slides: ConceptSlide[];
  sentenceBuilderTask?: {
    vietnamesePrompt: string;
    correctGlossOrder: string[];
    hint: string;
  };
}

// Sign dictionary entry
export interface Sign {
  id: string;
  title: string;          // "Hello", "Thank You"
  category: string;       // "Greetings", "Numbers", "Family"
  difficulty: 'Easy' | 'Medium' | 'Hard';
  emoji: string;          // Quick visual identifier e.g. "👋"
  videoURL: string;       // Cloudinary CDN URL (mp4), empty string nếu chưa có
  thumbnailURL?: string;  // Cloudinary thumbnail (optional)
  description: string;
  keywords: string[];     // For search
  createdAt: number;
  vietnameseMeaning?: string;
  parameters?: SignParameters;
  commonMistake?: string;
  exampleSentence?: SignExampleSentence;
  aiCameraSupported?: boolean;
}


// Learning path
export interface LearningPath {
  id: string;
  title: string;
  description: string;
  icon: string;           // Emoji icon
  order: number;
  totalXP: number;
  lessonCount: number;
  unitGuide?: UnitGuide;
}

// Individual lesson inside a path
export interface Lesson {
  id: string;
  pathId: string;
  title: string;
  signId: string;         // References Sign.id
  order: number;
  xpReward: number;
  type: 'video' | 'practice' | 'quiz';
}

// Recent AI Practice sign accuracy sample
export interface PracticeAccuracyEntry {
  signId: string;
  title: string;
  confidence: number; // 0..100 integer
  timestamp: number;
}

// User progress tracking
export interface UserProgress {
  uid: string;
  completedLessons: string[];           // lesson IDs
  completedPaths: string[];             // path IDs
  unlockedPaths?: string[];             // path IDs unlocked early via XP
  totalXP: number;
  streakDays: number;
  lastPracticeDate: string;
  lessonXP: Record<string, number>;     // { "basics_1": 30 } — XP per lesson
  quizScores: Record<string, number>;   // { "basics_1": 85 } — quiz score % per lesson
  practicedSigns?: string[];            // AI Camera practiced sign IDs
  completedRoleplays?: string[];        // Completed roleplay scenario IDs
  dailyActivity?: Record<string, number>; // XP logged per local calendar day ("YYYY-MM-DD")
  practiceAccuracyHistory?: PracticeAccuracyEntry[];
}

// Practice session result
export interface PracticeResult {
  id: string;
  uid: string;
  signId: string;
  signTitle: string;
  score: number;          // 0-100
  timestamp: number;
}

// Flashcard review progress (persisted per user per path)
export interface FlashCardProgress {
  pathId: string;
  masteredSignIds: string[];     // Sign IDs the user has mastered
  unmasteredSignIds: string[];   // Sign IDs still learning
  lastReviewDate: string;        // ISO timestamp
  totalReviews: number;          // Total review sessions completed
  completionRate: number;        // 0-100 percentage
}

// Database Quiz representations
export interface QuizQuestion {
  id: string;
  signId: string;
  questionText: string;
  options: string[];
  correctIndex: number;
}

export interface Quiz {
  id: string;
  pathId: string;
  passingScore: number;
  questions: QuizQuestion[];
  createdAt?: any;
}

// Phase A: Creator Studio custom decks & community sharing (community_decks)
export interface CustomExercise {
  id: string;
  type: 'camera_practice' | 'multiple_choice' | 'gloss_order';
  prompt: string;
  targetSignId: string;
  options?: string[];        // for multiple_choice
  glossTokens?: string[];    // for gloss_order
}

export interface CommunityDeck {
  id: string;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  isPublic: boolean;
  tags: string[];            // e.g., ["Daily", "Beginner"]
  signIds: string[];         // 3..15 signs from dictionary / ISLR-250
  aiReadyCount: number;      // count of signIds in ISLR_LABEL_SET_LOWER
  exercises: CustomExercise[];
  likesCount: number;
  likedBy: string[];
  practiceCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface CustomDeckLaunchParam {
  deckId?: string;
  title: string;
  signIds: string[];
}
