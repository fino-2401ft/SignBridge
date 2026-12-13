import { create } from 'zustand';
import { PracticeAccuracyEntry, UserProgress } from '../types/data.types';

interface ProgressStore {
  progress: UserProgress | null;
  status: 'idle' | 'loading' | 'success' | 'error';
  setProgress: (progress: UserProgress | null) => void;
  setStatus: (status: 'idle' | 'loading' | 'success' | 'error') => void;
  addCompletedLesson: (lessonId: string, xpReward: number, localDateKey?: string) => void;
  addCompletedPath: (pathId: string) => void;
  addUnlockedPathLocal: (pathId: string, xpCost: number) => void;
  updateStreak: (streakDays: number, lastPracticeDate: string) => void;
  saveQuizScore: (lessonId: string, score: number) => void;
  recordPracticeSuccessLocal: (
    entry: PracticeAccuracyEntry,
    xpReward: number,
    localDateKey: string,
  ) => void;
  recordRoleplaySuccessLocal: (
    scenarioId: string,
    xpReward: number,
    localDateKey: string,
  ) => void;
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export const useProgressStore = create<ProgressStore>((set) => ({
  progress: null,
  status: 'idle',

  setProgress: (progress) => set({ progress }),
  setStatus: (status) => set({ status }),

  addCompletedLesson: (lessonId, xpReward, localDateKey = getTodayKey()) =>
    set((state) => {
      if (!state.progress) return state;
      if (state.progress.completedLessons.includes(lessonId)) return state;

      const prevDaily = state.progress.dailyActivity || {};
      return {
        progress: {
          ...state.progress,
          completedLessons: [...state.progress.completedLessons, lessonId],
          totalXP: state.progress.totalXP + xpReward,
          lessonXP: {
            ...(state.progress.lessonXP || {}),
            [lessonId]: xpReward,
          },
          dailyActivity: {
            ...prevDaily,
            [localDateKey]: (prevDaily[localDateKey] || 0) + xpReward,
          },
        }
      };
    }),

  addCompletedPath: (pathId) =>
    set((state) => {
      if (!state.progress) return state;
      if (state.progress.completedPaths.includes(pathId)) return state;

      return {
        progress: {
          ...state.progress,
          completedPaths: [...state.progress.completedPaths, pathId],
        }
      };
    }),

  addUnlockedPathLocal: (pathId, xpCost) =>
    set((state) => {
      if (!state.progress) return state;
      const prevUnlocked = state.progress.unlockedPaths || [];
      if (prevUnlocked.includes(pathId)) return state;

      return {
        progress: {
          ...state.progress,
          unlockedPaths: [...prevUnlocked, pathId],
          totalXP: Math.max(0, state.progress.totalXP - xpCost),
        },
      };
    }),

  updateStreak: (streakDays, lastPracticeDate) =>
    set((state) => {
      if (!state.progress) return state;
      return {
        progress: {
          ...state.progress,
          streakDays,
          lastPracticeDate,
        }
      };
    }),

  saveQuizScore: (lessonId, score) =>
    set((state) => {
      if (!state.progress) return state;
      return {
        progress: {
          ...state.progress,
          quizScores: {
            ...(state.progress.quizScores || {}),
            [lessonId]: score,
          },
        }
      };
    }),

  recordPracticeSuccessLocal: (entry, xpReward, localDateKey) =>
    set((state) => {
      if (!state.progress) return state;
      const prevSigns = state.progress.practicedSigns || [];
      const nextSigns = prevSigns.includes(entry.signId)
        ? prevSigns
        : [...prevSigns, entry.signId];
      const prevHistory = state.progress.practiceAccuracyHistory || [];
      const nextHistory = [...prevHistory, entry].slice(-12);
      const prevDaily = state.progress.dailyActivity || {};

      return {
        progress: {
          ...state.progress,
          practicedSigns: nextSigns,
          practiceAccuracyHistory: nextHistory,
          totalXP: state.progress.totalXP + xpReward,
          dailyActivity: {
            ...prevDaily,
            [localDateKey]: (prevDaily[localDateKey] || 0) + xpReward,
          },
        },
      };
    }),

  recordRoleplaySuccessLocal: (scenarioId, xpReward, localDateKey) =>
    set((state) => {
      if (!state.progress) return state;
      const prevRoleplays = state.progress.completedRoleplays || [];
      const nextRoleplays = prevRoleplays.includes(scenarioId)
        ? prevRoleplays
        : [...prevRoleplays, scenarioId];
      const prevDaily = state.progress.dailyActivity || {};

      return {
        progress: {
          ...state.progress,
          completedRoleplays: nextRoleplays,
          totalXP: state.progress.totalXP + xpReward,
          dailyActivity: {
            ...prevDaily,
            [localDateKey]: (prevDaily[localDateKey] || 0) + xpReward,
          },
        },
      };
    }),
}));
