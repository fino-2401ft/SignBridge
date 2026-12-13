import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useProgressStore } from '../store/progressStore';
import { learningService } from '../services/learning.service';
import { notificationService } from '../services/notification.service';

const getLocalDateString = (dateInput?: string | Date | number): string => {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(date.getTime())) {
    const fallback = new Date();
    return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(fallback.getDate()).padStart(2, '0')}`;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getYesterdayLocalDateString = (dateInput?: string | Date | number): string => {
  const date = dateInput ? new Date(dateInput) : new Date();
  const yesterday = new Date(date);
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDateString(yesterday);
};

export const useProgress = () => {
  const { user } = useAuthStore();
  const {
    progress, status,
    setProgress, setStatus,
    addCompletedLesson, addCompletedPath, addUnlockedPathLocal,
    updateStreak, saveQuizScore,
    recordPracticeSuccessLocal, recordRoleplaySuccessLocal,
  } = useProgressStore();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setProgress(null);
      setStatus('idle');
      return;
    }

    const loadProgress = async () => {
      setLoading(true);
      setStatus('loading');
      try {
        // 6 second timeout for fetching progress
        let p = await Promise.race([
          learningService.getUserProgress(user.uid),
          new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 6000))
        ]);
        if (!p) {
          // 6 second timeout for initializing progress
          p = await Promise.race([
            learningService.initUserProgress(user.uid),
            new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 6000))
          ]);
        }

        // Robust streak check logic using local timezone calendar days
        const today = getLocalDateString();
        const lastPractice = getLocalDateString(p.lastPracticeDate);
        const yesterday = getYesterdayLocalDateString();

        if (lastPractice !== today) {
          if (lastPractice !== yesterday && p.streakDays > 0) {
            await learningService.updateStreak(user.uid, 0, p.lastPracticeDate);
            p.streakDays = 0;
          }
        }

        setProgress(p);
        setStatus('success');

        // Dynamically schedule/update daily streak reminder based on user's progress
        notificationService.scheduleStreakReminder(p.lastPracticeDate).catch(err => {
          console.warn("Failed to schedule streak reminder on progress load:", err);
        });
      } catch (err) {
        console.error('Failed to load user progress:', err);
        setStatus('error');
      } finally {
        setLoading(false);
      }
    };

    if (status === 'idle') {
      loadProgress();
    }
  }, [user, status]);

  const syncStreakForToday = async (uid: string) => {
    const today = getLocalDateString();
    const p = useProgressStore.getState().progress;
    if (!p) return;

    const lastPractice = getLocalDateString(p.lastPracticeDate);
    const yesterday = getYesterdayLocalDateString();
    const nowIso = new Date().toISOString();

    let nextStreak = 1;
    if (p.streakDays > 0) {
      if (lastPractice === today) {
        nextStreak = p.streakDays;
      } else if (lastPractice === yesterday) {
        nextStreak = p.streakDays + 1;
      }
    }

    await learningService.updateStreak(uid, nextStreak, nowIso);
    updateStreak(nextStreak, nowIso);

    notificationService.scheduleStreakReminder(nowIso).catch((err) => {
      console.warn('Failed to schedule streak reminder after activity:', err);
    });
  };

  const completeLesson = async (lessonId: string, pathId: string, xpReward: number) => {
    if (!user) return;
    try {
      const todayKey = getLocalDateString();
      await learningService.markLessonComplete(user.uid, lessonId, xpReward, todayKey);
      addCompletedLesson(lessonId, xpReward, todayKey);
      await syncStreakForToday(user.uid);
    } catch (err) {
      console.error('Failed to complete lesson:', err);
    }
  };

  const recordPracticeSuccess = async (
    signId: string,
    title: string,
    confidencePct: number,
    xpReward = 10,
  ) => {
    if (!user) return;
    try {
      const todayKey = getLocalDateString();
      const entry = {
        signId,
        title,
        confidence: confidencePct,
        timestamp: Date.now(),
      };
      await learningService.recordPracticeSuccess(user.uid, entry, xpReward, todayKey);
      recordPracticeSuccessLocal(entry, xpReward, todayKey);
      await syncStreakForToday(user.uid);
    } catch (err) {
      console.error('Failed to persist practice progress:', err);
    }
  };

  const recordRoleplayCompletion = async (scenarioId: string, xpReward: number) => {
    if (!user || xpReward <= 0) return;
    try {
      const todayKey = getLocalDateString();
      await learningService.recordRoleplayCompletion(user.uid, scenarioId, xpReward, todayKey);
      recordRoleplaySuccessLocal(scenarioId, xpReward, todayKey);
      await syncStreakForToday(user.uid);
    } catch (err) {
      console.error('Failed to persist roleplay completion:', err);
    }
  };

  const completePath = async (pathId: string) => {
    if (!user) return;
    try {
      await learningService.markPathComplete(user.uid, pathId);
      addCompletedPath(pathId);
    } catch (err) {
      console.error('Failed to complete path:', err);
    }
  };

  const recordQuizScore = async (lessonId: string, score: number) => {
    if (!user) return;
    try {
      await learningService.saveQuizScore(user.uid, lessonId, score);
      saveQuizScore(lessonId, score);
    } catch (err) {
      console.error('Failed to save quiz score:', err);
    }
  };

  const unlockPathWithXP = async (pathId: string, xpCost: number): Promise<boolean> => {
    if (!user) return false;
    const current = useProgressStore.getState().progress;
    if (!current || current.totalXP < xpCost) return false;
    if (current.unlockedPaths?.includes(pathId)) return true;

    try {
      const todayKey = getLocalDateString();
      await learningService.unlockPathWithXP(user.uid, pathId, xpCost, todayKey);
      addUnlockedPathLocal(pathId, xpCost);
      return true;
    } catch (err) {
      console.error('Failed to unlock path with XP:', err);
      return false;
    }
  };

  return {
    progress,
    status,
    loading,
    completeLesson,
    completePath,
    recordQuizScore,
    recordPracticeSuccess,
    recordRoleplayCompletion,
    unlockPathWithXP,
  };
};
