import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { ISLR_LABEL_SET_LOWER } from '../ml/islrContract';
import { CommunityDeck, CustomExercise, Sign } from '../types/data.types';

const DECKS_COLLECTION = 'community_decks';

export const VERIFIED_DEMO_SIGN_IDS: readonly string[] = [
  'hello',
  'please',
  'thankyou',
  'yes',
  'no',
  'drink',
  'water',
  'sleep',
  'home',
  'like',
  'red',
  'blue',
  'green',
  'morning',
];

export const VERIFIED_DEMO_SET: ReadonlySet<string> = new Set(VERIFIED_DEMO_SIGN_IDS);

export interface CreateDeckInput {
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  isPublic: boolean;
  tags: string[];
  signIds: string[];
  exercises?: CustomExercise[];
}

export interface UpdateDeckInput {
  title?: string;
  description?: string;
  isPublic?: boolean;
  tags?: string[];
  signIds?: string[];
  exercises?: CustomExercise[];
}

export interface PublicDeckFilter {
  search?: string;
  aiReadyOnly?: boolean;
}

export function countAiReadySigns(signIds: readonly string[]): number {
  let count = 0;
  for (const id of signIds) {
    if (ISLR_LABEL_SET_LOWER.has(id.toLowerCase())) {
      count += 1;
    }
  }
  return count;
}

/**
 * Generates baseline camera_practice (for ISLR-250 signs) and multiple_choice exercises
 * so learners get a ready-to-play quiz deck immediately after picking signs.
 */
export function autoGenerateExercises(
  signIds: readonly string[],
  signsMap: Readonly<Record<string, Sign>> = {},
): CustomExercise[] {
  const uniqueIds = Array.from(new Set(signIds));
  const allTitles = uniqueIds.map((id) => signsMap[id]?.title ?? id.toUpperCase());
  const exercises: CustomExercise[] = [];

  uniqueIds.forEach((signId, idx) => {
    const signTitle = signsMap[signId]?.title ?? signId;
    const isAi = ISLR_LABEL_SET_LOWER.has(signId.toLowerCase());

    if (isAi) {
      exercises.push({
        id: `ex_${idx}_cam_${signId}`,
        type: 'camera_practice',
        prompt: `Perform the ASL sign for "${signTitle}" in front of the camera.`,
        targetSignId: signId,
      });
    } else {
      const fallbackTitles = Object.values(signsMap).map((s) => s.title);
      const distractorPool = Array.from(
        new Set([...allTitles, ...fallbackTitles]),
      ).filter((t) => t.toLowerCase() !== signTitle.toLowerCase());
      const distractors = distractorPool.slice(0, 3);
      const options = [signTitle, ...distractors];
      exercises.push({
        id: `ex_${idx}_mc_${signId}`,
        type: 'multiple_choice',
        prompt: `Which sign matches the video demonstration for "${signTitle}"?`,
        targetSignId: signId,
        options,
      });
    }
  });

  return exercises;
}

function normalizeDeckDoc(id: string, raw: Record<string, unknown>): CommunityDeck {
  const signIds = Array.isArray(raw.signIds) ? (raw.signIds as string[]) : [];
  const likedBy = Array.isArray(raw.likedBy) ? (raw.likedBy as string[]) : [];
  return {
    id,
    title: typeof raw.title === 'string' ? raw.title : 'Untitled Deck',
    description: typeof raw.description === 'string' ? raw.description : '',
    authorId: typeof raw.authorId === 'string' ? raw.authorId : '',
    authorName: typeof raw.authorName === 'string' ? raw.authorName : 'Learner',
    isPublic: Boolean(raw.isPublic),
    tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : [],
    signIds,
    aiReadyCount:
      typeof raw.aiReadyCount === 'number' ? raw.aiReadyCount : countAiReadySigns(signIds),
    exercises: Array.isArray(raw.exercises) ? (raw.exercises as CustomExercise[]) : [],
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : likedBy.length,
    likedBy,
    practiceCount: typeof raw.practiceCount === 'number' ? raw.practiceCount : 0,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export const communityDeckService = {
  createDeck: async (input: CreateDeckInput): Promise<CommunityDeck> => {
    const cleanIds = Array.from(new Set(input.signIds));
    const now = Date.now();
    const deckRef = doc(collection(db, DECKS_COLLECTION));
    const deck: CommunityDeck = {
      id: deckRef.id,
      title: input.title.trim(),
      description: input.description.trim(),
      authorId: input.authorId,
      authorName: input.authorName.trim() || 'ASL Learner',
      isPublic: input.isPublic,
      tags: input.tags,
      signIds: cleanIds,
      aiReadyCount: countAiReadySigns(cleanIds),
      exercises:
        input.exercises && input.exercises.length > 0
          ? input.exercises
          : autoGenerateExercises(cleanIds),
      likesCount: 0,
      likedBy: [],
      practiceCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(deckRef, deck);
    return deck;
  },

  getDeckById: async (deckId: string): Promise<CommunityDeck | null> => {
    const snap = await getDoc(doc(db, DECKS_COLLECTION, deckId));
    if (!snap.exists()) return null;
    return normalizeDeckDoc(snap.id, snap.data() as Record<string, unknown>);
  },

  updateDeck: async (
    deckId: string,
    userId: string,
    patch: UpdateDeckInput,
  ): Promise<CommunityDeck> => {
    const ref = doc(db, DECKS_COLLECTION, deckId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Deck not found.');
    }
    const existing = normalizeDeckDoc(snap.id, snap.data() as Record<string, unknown>);
    if (existing.authorId !== userId) {
      throw new Error('Only the deck owner can edit this deck.');
    }

    const nextSignIds = patch.signIds
      ? Array.from(new Set(patch.signIds))
      : existing.signIds;

    const updates: Partial<CommunityDeck> = {
      title: patch.title !== undefined ? patch.title.trim() : existing.title,
      description:
        patch.description !== undefined ? patch.description.trim() : existing.description,
      isPublic: patch.isPublic !== undefined ? patch.isPublic : existing.isPublic,
      tags: patch.tags !== undefined ? patch.tags : existing.tags,
      signIds: nextSignIds,
      aiReadyCount: countAiReadySigns(nextSignIds),
      exercises: patch.exercises !== undefined ? patch.exercises : existing.exercises,
      updatedAt: Date.now(),
    };

    await updateDoc(ref, updates);
    return { ...existing, ...updates };
  },

  deleteDeck: async (deckId: string, userId: string): Promise<void> => {
    const ref = doc(db, DECKS_COLLECTION, deckId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const existing = normalizeDeckDoc(snap.id, snap.data() as Record<string, unknown>);
    if (existing.authorId !== userId) {
      throw new Error('Only the deck owner can delete this deck.');
    }
    await deleteDoc(ref);
  },

  getMyDecks: async (userId: string): Promise<CommunityDeck[]> => {
    const q = query(collection(db, DECKS_COLLECTION), where('authorId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeDeckDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },

  getPublicDecks: async (filter?: PublicDeckFilter): Promise<CommunityDeck[]> => {
    const q = query(collection(db, DECKS_COLLECTION), where('isPublic', '==', true));
    const snap = await getDocs(q);
    let decks = snap.docs.map((d) =>
      normalizeDeckDoc(d.id, d.data() as Record<string, unknown>),
    );

    if (filter?.aiReadyOnly) {
      decks = decks.filter(
        (d) => d.signIds.length > 0 && d.aiReadyCount === d.signIds.length,
      );
    }

    const searchLower = filter?.search?.trim().toLowerCase() ?? '';
    if (searchLower) {
      decks = decks.filter(
        (d) =>
          d.title.toLowerCase().includes(searchLower) ||
          d.description.toLowerCase().includes(searchLower) ||
          d.authorName.toLowerCase().includes(searchLower) ||
          d.tags.some((t) => t.toLowerCase().includes(searchLower)),
      );
    }

    return decks.sort((a, b) => {
      if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
      return b.updatedAt - a.updatedAt;
    });
  },

  /**
   * Likes or unlikes a deck atomically. The membership check and both writes run
   * inside one transaction, so two learners liking at the same time can never leave
   * `likesCount` out of step with `likedBy` (Firestore retries on contention).
   */
  toggleLikeDeck: async (deckId: string, userId: string): Promise<boolean> => {
    const ref = doc(db, DECKS_COLLECTION, deckId);
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Deck not found.');
      }
      const existing = normalizeDeckDoc(snap.id, snap.data() as Record<string, unknown>);
      const alreadyLiked = existing.likedBy.includes(userId);

      tx.update(ref, {
        likedBy: alreadyLiked ? arrayRemove(userId) : arrayUnion(userId),
        likesCount: increment(alreadyLiked ? -1 : 1),
      });
      return !alreadyLiked;
    });
  },

  incrementPracticeCount: async (deckId: string): Promise<void> => {
    const ref = doc(db, DECKS_COLLECTION, deckId);
    await updateDoc(ref, {
      practiceCount: increment(1),
    }).catch((err) => {
      console.warn('[communityDeck.service] Failed to increment practiceCount:', err);
    });
  },

  cloneDeckToMyDecks: async (
    sourceDeck: CommunityDeck,
    userId: string,
    authorName: string,
  ): Promise<CommunityDeck> => {
    const cleanIds = Array.from(new Set(sourceDeck.signIds));
    const now = Date.now();
    const deckRef = doc(collection(db, DECKS_COLLECTION));
    const baseTitle = sourceDeck.title.replace(/\s*\(Saved\)$/i, '').trim();
    const cloned: CommunityDeck = {
      id: deckRef.id,
      title: `${baseTitle} (Saved)`,
      description: sourceDeck.description,
      authorId: userId,
      authorName: authorName.trim() || 'ASL Learner',
      isPublic: false,
      tags: sourceDeck.tags,
      signIds: cleanIds,
      aiReadyCount: countAiReadySigns(cleanIds),
      exercises:
        sourceDeck.exercises.length > 0
          ? sourceDeck.exercises
          : autoGenerateExercises(cleanIds),
      likesCount: 0,
      likedBy: [],
      practiceCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(deckRef, cloned);
    return cloned;
  },
};

