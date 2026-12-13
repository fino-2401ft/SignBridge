import { db } from '../config/firebase';
import {
  collection, doc, getDoc, getDocs, setDoc,
  updateDoc, query, orderBy, increment, arrayUnion
} from 'firebase/firestore';
import { LearningPath, Lesson, PracticeAccuracyEntry, UserProgress } from '../types/data.types';

function getLocalDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

async function syncUserLeaderboardXP(uid: string, xpReward: number, localDateKey: string): Promise<void> {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    totalXP: increment(xpReward),
    lastActiveDate: localDateKey,
  }).catch((err) => {
    console.warn('Failed to sync totalXP in users collection:', err);
  });
}

export const learningService = {
  getLearningPaths: async (): Promise<LearningPath[]> => {
    try {
      const pathsRef = collection(db, 'learningPaths');
      const q = query(pathsRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => doc.data() as LearningPath);
    } catch (error) {
      console.error('Error fetching learning paths:', error);
      throw error;
    }
  },

  getLessonsForPath: async (pathId: string): Promise<Lesson[]> => {
    try {
      const lessonsRef = collection(db, 'learningPaths', pathId, 'lessons');
      const q = query(lessonsRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => doc.data() as Lesson);
    } catch (error) {
      console.error(`Error fetching lessons for path ${pathId}:`, error);
      throw error;
    }
  },

  getUserProgress: async (uid: string): Promise<UserProgress | null> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      const progressDoc = await getDoc(progressRef);
      if (progressDoc.exists()) {
        const data = progressDoc.data() as UserProgress;
        // Backward-compat: ensure new fields exist
        return {
          ...data,
          lessonXP: data.lessonXP || {},
          quizScores: data.quizScores || {},
          practicedSigns: data.practicedSigns || [],
          completedRoleplays: data.completedRoleplays || [],
          unlockedPaths: data.unlockedPaths || [],
          dailyActivity: data.dailyActivity || {},
          practiceAccuracyHistory: data.practiceAccuracyHistory || [],
        };
      }
      return null;
    } catch (error) {
      console.error(`Error fetching progress for user ${uid}:`, error);
      throw error;
    }
  },

  initUserProgress: async (uid: string): Promise<UserProgress> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      const newProgress: UserProgress = {
        uid,
        completedLessons: [],
        completedPaths: [],
        unlockedPaths: [],
        totalXP: 0,
        streakDays: 0,
        lastPracticeDate: new Date().toISOString(),
        lessonXP: {},
        quizScores: {},
        practicedSigns: [],
        completedRoleplays: [],
        dailyActivity: {},
        practiceAccuracyHistory: [],
      };
      await setDoc(progressRef, newProgress);
      return newProgress;
    } catch (error) {
      console.error(`Error init progress for user ${uid}:`, error);
      throw error;
    }
  },

  markLessonComplete: async (uid: string, lessonId: string, xpReward: number, localDateKey = getLocalDateKey()): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      const now = new Date().toISOString();
      
      await updateDoc(progressRef, {
        completedLessons: arrayUnion(lessonId),
        totalXP: increment(xpReward),
        lastPracticeDate: now,
        [`lessonXP.${lessonId}`]: xpReward,
        [`dailyActivity.${localDateKey}`]: increment(xpReward),
      });

      await syncUserLeaderboardXP(uid, xpReward, localDateKey);
    } catch (error) {
      console.error(`Error marking lesson ${lessonId} complete:`, error);
      throw error;
    }
  },

  markPathComplete: async (uid: string, pathId: string): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      await updateDoc(progressRef, {
        completedPaths: arrayUnion(pathId),
      });
    } catch (error) {
      console.error(`Error marking path ${pathId} complete:`, error);
      throw error;
    }
  },

  saveQuizScore: async (uid: string, lessonId: string, score: number): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      await updateDoc(progressRef, {
        [`quizScores.${lessonId}`]: score,
      });
    } catch (error) {
      console.error(`Error saving quiz score for ${lessonId}:`, error);
      throw error;
    }
  },

  updateStreak: async (uid: string, newStreak: number, lastDate: string): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      await updateDoc(progressRef, {
        streakDays: newStreak,
        lastPracticeDate: lastDate,
      });
    } catch (error) {
      console.error(`Error updating streak for user ${uid}:`, error);
      throw error;
    }
  },

  recordPracticeSuccess: async (
    uid: string,
    entry: PracticeAccuracyEntry,
    xpReward: number,
    localDateKey = getLocalDateKey(),
  ): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      const snap = await getDoc(progressRef);
      const existingHistory = snap.exists()
        ? ((snap.data().practiceAccuracyHistory as PracticeAccuracyEntry[] | undefined) ?? [])
        : [];
      const nextHistory = [...existingHistory, entry].slice(-12);

      await updateDoc(progressRef, {
        practicedSigns: arrayUnion(entry.signId),
        totalXP: increment(xpReward),
        lastPracticeDate: new Date().toISOString(),
        [`dailyActivity.${localDateKey}`]: increment(xpReward),
        practiceAccuracyHistory: nextHistory,
      });

      await syncUserLeaderboardXP(uid, xpReward, localDateKey);
    } catch (error) {
      console.error(`Error recording AI practice sign ${entry.signId}:`, error);
      throw error;
    }
  },

  recordRoleplayCompletion: async (
    uid: string,
    scenarioId: string,
    xpReward: number,
    localDateKey = getLocalDateKey(),
  ): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      await updateDoc(progressRef, {
        completedRoleplays: arrayUnion(scenarioId),
        totalXP: increment(xpReward),
        lastPracticeDate: new Date().toISOString(),
        [`dailyActivity.${localDateKey}`]: increment(xpReward),
      });

      await syncUserLeaderboardXP(uid, xpReward, localDateKey);
    } catch (error) {
      console.error(`Error recording roleplay completion ${scenarioId}:`, error);
      throw error;
    }
  },

  unlockPathWithXP: async (
    uid: string,
    pathId: string,
    xpCost: number,
    localDateKey = getLocalDateKey(),
  ): Promise<void> => {
    try {
      const progressRef = doc(db, 'userProgress', uid);
      await updateDoc(progressRef, {
        unlockedPaths: arrayUnion(pathId),
        totalXP: increment(-xpCost),
      });
      await syncUserLeaderboardXP(uid, -xpCost, localDateKey);
    } catch (error) {
      console.error(`Error unlocking path ${pathId} with XP:`, error);
      throw error;
    }
  },
};
