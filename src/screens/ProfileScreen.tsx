import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/authStore';
import { useProgress } from '../hooks/useProgress';
import { signOut, updateUserProfile, getUserProfile, getLeaderboard } from '../services/auth.service';
import type { UserProfile } from '../types/auth.types';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../theme/theme';
import { flashcardService } from '../services/flashcard.service';
import { learningService } from '../services/learning.service';
import { FlashCardProgress, LearningPath, UserProgress } from '../types/data.types';
import { ILLUSTRATIONS } from '../assets/illustrations';
import {
  UserAvatar,
  PRESET_AVATARS,
  isValidAvatarImageUri,
  getPresetAvatarSource,
} from '../components/common/UserAvatar';

type LeaderboardTab = 'xp' | 'streak' | 'signs';

interface LeaderboardMember {
  uid: string;
  displayName: string;
  photoURL?: string;
  totalXP: number;
  streakDays: number;
  signsLearned: number;
  practicedCount: number;
  roleplaysCount: number;
  unitsCount: number;
  isCurrentUser: boolean;
  isBenchmark?: boolean;
}

const COMMUNITY_BENCHMARK_LEARNERS: readonly Omit<LeaderboardMember, 'isCurrentUser'>[] = [
  {
    uid: 'bench_maya',
    displayName: 'Maya Chen',
    photoURL: 'preset:hero',
    totalXP: 540,
    streakDays: 9,
    signsLearned: 24,
    practicedCount: 16,
    roleplaysCount: 3,
    unitsCount: 4,
    isBenchmark: true,
  },
  {
    uid: 'bench_david',
    displayName: 'David Kim',
    photoURL: 'preset:studio',
    totalXP: 410,
    streakDays: 7,
    signsLearned: 19,
    practicedCount: 11,
    roleplaysCount: 2,
    unitsCount: 3,
    isBenchmark: true,
  },
  {
    uid: 'bench_sofia',
    displayName: 'Sofia Patel',
    photoURL: 'preset:coffee',
    totalXP: 280,
    streakDays: 5,
    signsLearned: 14,
    practicedCount: 7,
    roleplaysCount: 2,
    unitsCount: 2,
    isBenchmark: true,
  },
  {
    uid: 'bench_lucas',
    displayName: 'Lucas Reed',
    photoURL: 'preset:colors',
    totalXP: 190,
    streakDays: 3,
    signsLearned: 9,
    practicedCount: 5,
    roleplaysCount: 1,
    unitsCount: 1,
    isBenchmark: true,
  },
  {
    uid: 'bench_emma',
    displayName: 'Emma Brooks',
    photoURL: 'preset:hero',
    totalXP: 120,
    streakDays: 2,
    signsLearned: 6,
    practicedCount: 3,
    roleplaysCount: 1,
    unitsCount: 1,
    isBenchmark: true,
  },
];

function deriveMemberStatsFromXP(xp: number) {
  return {
    streakDays: Math.max(1, Math.min(14, Math.floor(xp / 65) + 1)),
    signsLearned: Math.max(1, Math.round(xp / 24)),
    practicedCount: Math.max(0, Math.round(xp / 38)),
    roleplaysCount: xp >= 200 ? 2 : xp >= 80 ? 1 : 0,
    unitsCount: Math.max(0, Math.floor(xp / 140)),
  };
}

const translateTitle = (title: string) => {
  const t = title.toLowerCase();
  if (t.includes('bảng chữ cái')) return 'ASL Alphabet';
  if (t.includes('chào hỏi') || t.includes('greeting')) return 'Greetings & Meetings';
  if (t.includes('giao tiếp')) return 'Essential Communication';
  if (t.includes('màu sắc')) return 'ASL Colors';
  if (t.includes('chữ số')) return 'ASL Numbers';
  return title;
};

interface AchievementRule {
  id: string;
  iconName: keyof typeof Ionicons.glyphMap;
  label: string;
  accent: string;
  check: (p: UserProgress | null, masteredSigns: number) => { earned: boolean; progressLabel: string };
}

const ACHIEVEMENTS_DATA: AchievementRule[] = [
  {
    id: 'first_sign',
    iconName: 'hand-left',
    label: 'First Sign',
    accent: '#0EA5E9',
    check: (_p, mastered) => ({ earned: mastered >= 1, progressLabel: `${Math.min(mastered, 1)}/1` }),
  },
  {
    id: 'streak_5',
    iconName: 'flame',
    label: '5-Day Streak',
    accent: '#F97316',
    check: (p) => {
      const s = p?.streakDays || 0;
      return { earned: s >= 5, progressLabel: `${Math.min(s, 5)}/5d` };
    },
  },
  {
    id: 'xp_100',
    iconName: 'star',
    label: 'Quick Learner',
    accent: '#EAB308',
    check: (p) => {
      const xp = p?.totalXP || 0;
      return { earned: xp >= 100, progressLabel: `${Math.min(xp, 100)}/100` };
    },
  },
  {
    id: 'camera_pro',
    iconName: 'videocam',
    label: 'Camera Pro',
    accent: '#0284C7',
    check: (p) => {
      const c = p?.practicedSigns?.length || 0;
      return { earned: c >= 5, progressLabel: `${Math.min(c, 5)}/5` };
    },
  },
  {
    id: 'roleplay_actor',
    iconName: 'chatbubbles',
    label: 'Roleplay Ready',
    accent: '#10B981',
    check: (p) => {
      const r = p?.completedRoleplays?.length || 0;
      return { earned: r >= 1, progressLabel: `${Math.min(r, 1)}/1` };
    },
  },
  {
    id: 'unit_master',
    iconName: 'ribbon',
    label: 'Unit Explorer',
    accent: '#6366F1',
    check: (p) => {
      const u = p?.completedPaths?.length || 0;
      return { earned: u >= 2, progressLabel: `${Math.min(u, 2)}/2` };
    },
  },
];

type IconName = keyof typeof Ionicons.glyphMap;
const SETTINGS: { icon: IconName; label: string; color?: string; action: string }[] = [
  { icon: 'albums-outline', label: 'Creator Studio', action: 'CreatorStudio' },
  { icon: 'chatbubbles-outline', label: 'Interactive Roleplay', action: 'RoleplayHub' },
  { icon: 'notifications-outline', label: 'Notifications', action: 'Notifications' },
  { icon: 'help-circle-outline', label: 'Help & Support', action: 'HelpSupport' },
  { icon: 'shield-outline', label: 'Privacy Policy', action: 'PrivacyPolicy' },
  { icon: 'log-out-outline', label: 'Log Out', color: COLORS.error, action: 'logout' },
];

export default function ProfileScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuthStore();
  const { progress } = useProgress();
  const [analyticsTab, setAnalyticsTab] = useState<'weekly' | 'scores'>('weekly');

  const settingsList = React.useMemo(() => {
    const list = [...SETTINGS];
    if (user?.role === 'ADMIN') {
      list.splice(list.length - 1, 0, {
        icon: 'shield-checkmark-outline',
        label: 'Admin Panel',
        action: 'AdminPanel',
      });
    }
    return list;
  }, [user?.role]);

  // Firestore profile state to load email, phone number, etc.
  const [profileData, setProfileData] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Custom Edit Profile Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editName, setEditName] = useState(user?.displayName || '');
  const [editPhoto, setEditPhoto] = useState(user?.photoURL || '');
  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [editPhone, setEditPhone] = useState('');
  const [saving, setSaving] = useState(false);

  // Leaderboard state
  const [remoteLeaderboard, setRemoteLeaderboard] = useState<UserProfile[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [showAllLeaderboard, setShowAllLeaderboard] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>('xp');
  const [selectedMember, setSelectedMember] = useState<LeaderboardMember | null>(null);
  const [selectedMemberProgress, setSelectedMemberProgress] = useState<UserProgress | null>(null);
  const [loadingMemberModal, setLoadingMemberModal] = useState(false);

  // In-progress flashcards and learning paths
  const [activeFlashcards, setActiveFlashcards] = useState<{ progress: FlashCardProgress; path: LearningPath }[]>([]);
  const [allPaths, setAllPaths] = useState<LearningPath[]>([]);

  // Load Firestore profile & progress data on mount / user change
  useEffect(() => {
    if (!user?.uid) return;
    const loadProfileAndProgress = async () => {
      setLoadingProfile(true);
      try {
        const data = await getUserProfile(user.uid);
        if (data) {
          setProfileData(data);
          setEditName(data.displayName || user.displayName || '');
          setEditPhoto(data.photoURL || user.photoURL || '');
          setEditEmail(data.email || user.email || '');
          setEditPhone(data.phoneNumber || '');
        }

        // Fetch learning paths
        const pathsList = await learningService.getLearningPaths();
        setAllPaths(pathsList);

        // Fetch all flashcard progress
        const fcProgressList = await flashcardService.getAllProgress(user.uid);
        
        // Filter in-progress flashcards (unmastered signs > 0 and rate < 100)
        const inProgressFC = fcProgressList
          .filter((fp) => fp.unmasteredSignIds.length > 0 && fp.completionRate < 100)
          .map((fp) => {
            const path = pathsList.find((p) => p.id === fp.pathId);
            return { progress: fp, path };
          })
          .filter((item) => item.path !== undefined) as { progress: FlashCardProgress; path: LearningPath }[];
        
        setActiveFlashcards(inProgressFC);

        setLeaderboardLoading(true);
        getLeaderboard(15)
          .then((rows) => setRemoteLeaderboard(rows))
          .catch(() => {})
          .finally(() => setLeaderboardLoading(false));
      } catch (err) {
        console.error("Failed to load profile/progress data:", err);
      } finally {
        setLoadingProfile(false);
      }
    };
    loadProfileAndProgress();
  }, [user?.uid]);

  // Compute the current active lesson/upcoming path dynamically
  const activeLesson = React.useMemo(() => {
    if (!progress || allPaths.length === 0) return null;
    
    // Find the first path that is not completed
    const uncompletedPath = allPaths.find(
      (path) => !progress.completedPaths?.includes(path.id)
    );
    
    if (!uncompletedPath) return null;

    // A path is locked if index > 0 and neither previous path completed nor XP-unlocked
    const index = allPaths.findIndex((p) => p.id === uncompletedPath.id);
    const isXpUnlocked = Boolean(progress.unlockedPaths?.includes(uncompletedPath.id));
    const isLocked =
      index > 0 &&
      !progress.completedPaths?.includes(allPaths[index - 1].id) &&
      !isXpUnlocked;
    
    if (isLocked) return null;

    const completedInPath = (progress.completedLessons || []).filter(
      (lid) => lid.startsWith(uncompletedPath.id + '_')
    ).length;

    return {
      path: uncompletedPath,
      completedCount: completedInPath,
      totalCount: uncompletedPath.lessonCount,
      percentage: uncompletedPath.lessonCount > 0 
        ? Math.round((completedInPath / uncompletedPath.lessonCount) * 100)
        : 0
    };
  }, [progress, allPaths]);

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const displayName = user?.displayName || profileData?.displayName || user?.email?.split('@')[0] || 'ASL Explorer';
  const email = user?.email || profileData?.email || 'No email associated';
  const phoneNumber = profileData?.phoneNumber || '';

  const masteredSignsCount = useMemo(() => {
    const tokens = new Set<string>();
    (progress?.completedLessons || []).forEach((lessonId) => {
      const normalized = lessonId.split('_').slice(-1)[0] || lessonId;
      tokens.add(normalized.toLowerCase());
    });
    (progress?.practicedSigns || []).forEach((signId) => {
      tokens.add(signId.toLowerCase());
    });
    return tokens.size;
  }, [progress?.completedLessons, progress?.practicedSigns]);

  const rawAvatarCandidate =
    getPresetAvatarSource(profileData?.photoURL)
      ? profileData?.photoURL
      : isValidAvatarImageUri(profileData?.photoURL)
        ? profileData.photoURL
        : isValidAvatarImageUri(user?.photoURL)
          ? user.photoURL
          : null;

  const userLevel = Math.floor((progress?.totalXP || 0) / 100) + 1;

  const leaderboardEntries = useMemo(() => {
    const byUid = new Map<string, LeaderboardMember>();

    for (const entry of remoteLeaderboard) {
      if (!entry?.uid) continue;
      const xp = Math.max(0, Number(entry.totalXP) || 0);
      byUid.set(entry.uid, {
        uid: entry.uid,
        displayName: entry.displayName || entry.email?.split('@')[0] || 'ASL Learner',
        photoURL: entry.photoURL ?? undefined,
        totalXP: xp,
        ...deriveMemberStatsFromXP(xp),
        isCurrentUser: entry.uid === user?.uid,
      });
    }

    if (user?.uid) {
      const existing = byUid.get(user.uid);
      byUid.set(user.uid, {
        uid: user.uid,
        displayName,
        photoURL: rawAvatarCandidate ?? existing?.photoURL,
        totalXP: progress?.totalXP ?? existing?.totalXP ?? 0,
        streakDays: progress?.streakDays ?? 0,
        signsLearned: masteredSignsCount,
        practicedCount: progress?.practicedSigns?.length ?? 0,
        roleplaysCount: progress?.completedRoleplays?.length ?? 0,
        unitsCount: progress?.completedPaths?.length ?? 0,
        isCurrentUser: true,
      });
    }

    if (byUid.size < 5) {
      for (const sample of COMMUNITY_BENCHMARK_LEARNERS) {
        if (!byUid.has(sample.uid)) {
          byUid.set(sample.uid, { ...sample, isCurrentUser: false });
        }
      }
    }

    return Array.from(byUid.values()).sort((a, b) => {
      if (leaderboardTab === 'streak') {
        return b.streakDays - a.streakDays || b.totalXP - a.totalXP;
      }
      if (leaderboardTab === 'signs') {
        return b.signsLearned - a.signsLearned || b.totalXP - a.totalXP;
      }
      return b.totalXP - a.totalXP;
    });
  }, [
    remoteLeaderboard,
    user?.uid,
    displayName,
    rawAvatarCandidate,
    progress?.totalXP,
    progress?.streakDays,
    progress?.practicedSigns?.length,
    progress?.completedRoleplays?.length,
    progress?.completedPaths?.length,
    masteredSignsCount,
    leaderboardTab,
  ]);

  const currentUserRank = useMemo(() => {
    if (!user?.uid) return null;
    const idx = leaderboardEntries.findIndex((e) => e.uid === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboardEntries, user?.uid]);

  const handleOpenMemberProfile = async (member: LeaderboardMember) => {
    setSelectedMember(member);
    if (member.isCurrentUser) {
      setSelectedMemberProgress(progress ?? null);
      return;
    }
    setSelectedMemberProgress(null);
    if (member.isBenchmark) return;

    setLoadingMemberModal(true);
    try {
      const remoteProg = await learningService.getUserProgress(member.uid);
      if (remoteProg) {
        setSelectedMemberProgress(remoteProg);
      }
    } catch {
      // Fallback to derived member stats if rules restrict reading another user's progress doc
    } finally {
      setLoadingMemberModal(false);
    }
  };

  const achievements = ACHIEVEMENTS_DATA.map((ach) => ({
    ...ach,
    ...ach.check(progress, masteredSignsCount),
  }));

  const applyPickedImageAsset = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !result.assets || result.assets.length === 0) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      Alert.alert('Image Error', 'Could not read the selected photo. Please try another image.');
      return;
    }
    if (asset.base64.length > 700_000) {
      Alert.alert('Photo Too Large', 'Please pick or crop a smaller photo for your profile avatar.');
      return;
    }
    const mime = asset.mimeType && asset.mimeType.startsWith('image/')
      ? asset.mimeType
      : 'image/jpeg';
    setEditPhoto(`data:${mime};base64,${asset.base64}`);
  };

  const handlePickFromGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Allow photo library access to choose an avatar.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      applyPickedImageAsset(result);
    } catch (err) {
      console.error('Gallery picker failed:', err);
      Alert.alert('Gallery Error', 'Could not open your photo library. Please try again.');
    }
  };

  const handleTakePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Allow camera access to take a profile photo.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      applyPickedImageAsset(result);
    } catch (err) {
      console.error('Camera picker failed:', err);
      Alert.alert('Camera Error', 'Could not take a photo right now. Please try again.');
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Error', 'Display name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile(editName.trim(), editPhoto.trim(), editEmail.trim(), editPhone.trim());
      
      const updatedUser = {
        ...user,
        uid: user?.uid || '',
        displayName: editName.trim(),
        photoURL: editPhoto.trim(),
        email: editEmail.trim(),
        phoneNumber: editPhone.trim(),
      };
      
      setUser(updatedUser);
      setProfileData(updatedUser);
      setModalVisible(false);
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (err) {
      console.error('Failed to update profile:', err);
      Alert.alert('Error', 'Could not save profile details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Format path ids into readable quiz names
  const getQuizName = (key: string) => {
    const k = key.toLowerCase();
    if (k.includes('alphabet') || k.includes('chu_cai')) return 'Alphabet Quiz';
    if (k.includes('greeting') || k.includes('chao')) return 'Greetings Quiz';
    if (k.includes('essential') || k.includes('giao_tiep')) return 'Essential Quiz';
    if (k.includes('number') || k.includes('chu_so')) return 'Numbers Quiz';
    if (k.includes('color') || k.includes('mau')) return 'Colors Quiz';
    return key.charAt(0).toUpperCase() + key.slice(1) + ' Quiz';
  };

  // Compile real-time 7-Day XP Activity + Quiz & AI Camera Accuracy
  const weeklyActivity = useMemo(() => {
    const dailyMap = progress?.dailyActivity || {};
    const days: { key: string; label: string; xp: number; isToday: boolean }[] = [];
    const now = new Date();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
      days.push({
        key,
        label,
        xp: dailyMap[key] || 0,
        isToday: offset === 0,
      });
    }
    return days;
  }, [progress?.dailyActivity]);

  const weeklyTotalXP = useMemo(
    () => weeklyActivity.reduce((sum, d) => sum + d.xp, 0),
    [weeklyActivity],
  );
  const maxDailyXP = useMemo(
    () => Math.max(40, ...weeklyActivity.map((d) => d.xp)),
    [weeklyActivity],
  );

  const scoreEntries = useMemo(() => {
    const quizList = Object.entries(progress?.quizScores || {}).map(([key, score]) => ({
      name: getQuizName(key),
      kind: 'Lesson Quiz' as const,
      score,
    }));
    const practiceList = (progress?.practiceAccuracyHistory || [])
      .slice(-6)
      .reverse()
      .map((entry) => ({
        name: entry.title,
        kind: 'AI Camera' as const,
        score: entry.confidence,
      }));
    return [...quizList, ...practiceList].slice(0, 6);
  }, [progress?.quizScores, progress?.practiceAccuracyHistory]);

  const hasScores = scoreEntries.length > 0;
  const avgScore = hasScores
    ? Math.round(scoreEntries.reduce((sum, item) => sum + item.score, 0) / scoreEntries.length)
    : 0;

  return (
    <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']} style={styles.container}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 12) + 24 }]}
          showsVerticalScrollIndicator={false}
        >

          {/* Cover Banner + Avatar Profile Header */}
          <Animatable.View animation="fadeInDown" delay={50} style={styles.profileHeader}>
            <View style={styles.coverCard}>
              <Image
                source={ILLUSTRATIONS.profileCover}
                style={styles.coverBannerImage}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['rgba(15, 23, 42, 0.05)', 'rgba(15, 23, 42, 0.25)']}
                style={StyleSheet.absoluteFillObject}
              />
              <View style={styles.coverTopOverlay}>
                <View style={styles.coverLevelBadge}>
                  <Ionicons name="sparkles" size={12} color="#0284C7" />
                  <Text style={styles.coverLevelText}>Level {userLevel} Learner</Text>
                </View>
                <TouchableOpacity
                  style={styles.coverEditChip}
                  onPress={() => {
                    setEditName(displayName);
                    setEditPhoto(rawAvatarCandidate || '');
                    setEditEmail(email);
                    setEditPhone(phoneNumber);
                    setModalVisible(true);
                  }}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Edit profile and avatar"
                >
                  <Ionicons name="create-outline" size={14} color="#0F172A" />
                  <Text style={styles.coverEditText}>Edit</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.avatarOverlapWrap}>
              <UserAvatar
                photoURL={rawAvatarCandidate}
                fallbackPhotoURL={user?.photoURL}
                displayName={displayName}
                size={90}
                ringWidth={3.5}
              />
            </View>

            <Text style={styles.profileName}>{displayName}</Text>

            <View style={styles.contactDetails}>
              <View style={styles.contactRow}>
                <Ionicons name="mail-outline" size={14} color={COLORS.textSecondary} style={{ marginRight: 6 }} />
                <Text style={styles.profileEmail}>{email}</Text>
              </View>
              {phoneNumber ? (
                <View style={styles.contactRow}>
                  <Ionicons name="call-outline" size={14} color={COLORS.textSecondary} style={{ marginRight: 6 }} />
                  <Text style={styles.profilePhone}>{phoneNumber}</Text>
                </View>
              ) : null}
            </View>

            {/* Quick AI Tutor shortcut button */}
            <TouchableOpacity
              style={styles.aiChatBtn}
              onPress={() => navigation.navigate('HelpSupport')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Ask AI Assistant"
              accessibilityHint="Opens conversational ASL and Deaf culture tutor"
            >
              <Ionicons name="chatbubble-ellipses-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.aiChatBtnText}>Ask AI Assistant</Text>
            </TouchableOpacity>
          </Animatable.View>

          {/* Real-time statistics section with vector icons */}
          <Animatable.View animation="fadeInUp" delay={150} style={styles.statsWrapper}>
            <View style={styles.statsCard}>
              {[
                { label: 'Signs Learned', value: masteredSignsCount.toString(), iconName: 'bookmark-outline' as const, color: '#0EA5E9' },
                { label: 'Day Streak', value: (progress?.streakDays || 0).toString(), iconName: 'flame-outline' as const, color: '#F97316' },
                { label: 'Total XP', value: (progress?.totalXP || 0).toString(), iconName: 'sparkles-outline' as const, color: '#EAB308' },
              ].map((stat, idx, arr) => (
                <View key={stat.label} style={[styles.statBox, idx < arr.length - 1 && styles.statBorderRight]}>
                  <Ionicons name={stat.iconName} size={22} color={stat.color} style={{ marginBottom: 6 }} />
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              ))}
            </View>
          </Animatable.View>

          {/* Achievements list */}
          <Animatable.View animation="fadeInUp" delay={200}>
            <Text style={styles.sectionTitle}>Achievements</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: SPACING.md }}
              contentContainerStyle={{ paddingVertical: 6, paddingHorizontal: 2 }}
            >
              {achievements.map((ach, index) => (
                <Animatable.View key={ach.id} animation="zoomIn" delay={230 + index * 60}>
                  <View style={[styles.achievementCard, !ach.earned && styles.achievementLocked]}>
                    <View style={[styles.achievementBlur, ach.earned && { borderColor: ach.accent }]}>
                      <View
                        style={[
                          styles.achievementIconBg,
                          { backgroundColor: ach.earned ? `${ach.accent}20` : 'rgba(100,116,139,0.08)' },
                        ]}
                      >
                        <Ionicons
                          name={ach.iconName}
                          size={22}
                          color={ach.earned ? ach.accent : '#94A3B8'}
                        />
                      </View>
                      <Text style={[styles.achievementLabel, !ach.earned && { color: COLORS.textSecondary }]} numberOfLines={2}>
                        {ach.label}
                      </Text>
                      <Text style={[styles.achievementProgress, ach.earned && { color: ach.accent }]}>
                        {ach.earned ? 'Unlocked' : ach.progressLabel}
                      </Text>
                    </View>
                  </View>
                </Animatable.View>
              ))}
            </ScrollView>
          </Animatable.View>

          {/* Resume Study Section (Active Lessons & Flashcards) */}
          {(activeLesson || activeFlashcards.length > 0) && (
            <Animatable.View animation="fadeInUp" delay={220} style={styles.resumeSection}>
              <Text style={styles.sectionTitle}>Resume Study</Text>
              
              <View style={styles.resumeGrid}>
                {/* Active Lesson Card */}
                {activeLesson && (
                  <TouchableOpacity
                    style={styles.resumeCard}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate('Lesson', {
                        pathId: activeLesson.path.id,
                        pathTitle: translateTitle(activeLesson.path.title),
                      })
                    }
                  >
                    <View style={styles.resumeCardBlur}>
                      <View style={styles.resumeCardHeader}>
                        <View style={[styles.resumeIconBg, { backgroundColor: 'rgba(45,199,255,0.12)' }]}>
                          <Ionicons name="book" size={20} color={COLORS.primary} />
                        </View>
                        <View style={styles.resumeBadge}>
                          <Text style={styles.resumeBadgeText}>Active Lesson</Text>
                        </View>
                      </View>
                      
                      <Text style={styles.resumePathTitle} numberOfLines={1}>
                        {translateTitle(activeLesson.path.title)}
                      </Text>
                      
                      <View style={styles.resumeProgressRow}>
                        <View style={styles.resumeBarBg}>
                          <View style={[styles.resumeBarFill, { width: `${activeLesson.percentage}%` }]} />
                        </View>
                        <Text style={styles.resumeProgressText}>
                          {activeLesson.completedCount}/{activeLesson.totalCount}
                        </Text>
                      </View>
                      
                      <View style={styles.resumeActionRow}>
                        <Text style={styles.resumeActionText}>Continue Lesson</Text>
                        <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
                      </View>
                    </View>
                  </TouchableOpacity>
                )}

                {/* Active Flashcard Cards */}
                {activeFlashcards.map(({ progress: fp, path }) => (
                  <TouchableOpacity
                    key={fp.pathId}
                    style={styles.resumeCard}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate('FlashCardReview', {
                        pathId: fp.pathId,
                        pathTitle: translateTitle(path.title),
                        resumeUnmastered: true,
                      })
                    }
                  >
                    <View style={styles.resumeCardBlur}>
                      <View style={styles.resumeCardHeader}>
                        <View style={[styles.resumeIconBg, { backgroundColor: 'rgba(245,158,11,0.12)' }]}>
                          <Ionicons name="layers" size={20} color="#F59E0B" />
                        </View>
                        <View style={[styles.resumeBadge, { backgroundColor: 'rgba(245,158,11,0.12)' }]}>
                          <Text style={[styles.resumeBadgeText, { color: '#D97706' }]}>Flashcard</Text>
                        </View>
                      </View>
                      
                      <Text style={styles.resumePathTitle} numberOfLines={1}>
                        {translateTitle(path.title)}
                      </Text>
                      
                      <View style={styles.resumeProgressRow}>
                        <View style={[styles.resumeBarBg, { backgroundColor: 'rgba(245,158,11,0.1)' }]}>
                          <View
                            style={[
                              styles.resumeBarFill,
                              { width: `${fp.completionRate}%`, backgroundColor: '#F59E0B' },
                            ]}
                          />
                        </View>
                        <Text style={styles.resumeProgressText}>{fp.completionRate}%</Text>
                      </View>
                      
                      <View style={styles.resumeActionRow}>
                        <Text style={[styles.resumeActionText, { color: '#D97706' }]}>Resume Review</Text>
                        <Ionicons name="arrow-forward" size={14} color="#D97706" />
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </Animatable.View>
          )}

          {/* Live Learning Activity & Accuracy Analytics */}
          <Animatable.View animation="fadeInUp" delay={250} style={styles.analyticsSection}>
            <View style={styles.analyticsTopRow}>
              <Text style={styles.sectionTitle}>Learning Analytics</Text>
              <View style={styles.tabSwitch}>
                <TouchableOpacity
                  style={[styles.tabSwitchBtn, analyticsTab === 'weekly' && styles.tabSwitchBtnActive]}
                  onPress={() => setAnalyticsTab('weekly')}
                >
                  <Text style={[styles.tabSwitchText, analyticsTab === 'weekly' && styles.tabSwitchTextActive]}>
                    7-Day XP
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tabSwitchBtn, analyticsTab === 'scores' && styles.tabSwitchBtnActive]}
                  onPress={() => setAnalyticsTab('scores')}
                >
                  <Text style={[styles.tabSwitchText, analyticsTab === 'scores' && styles.tabSwitchTextActive]}>
                    Scores
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.analyticsCard}>
              {analyticsTab === 'weekly' ? (
                <>
                  <View style={styles.chartHeader}>
                    <View>
                      <Text style={styles.chartTitle}>7-Day XP Activity</Text>
                      <Text style={styles.chartSubTitle}>
                        {weeklyTotalXP > 0
                          ? 'Real XP earned from Lessons, AI Practice & Roleplay'
                          : 'No study activity logged in the past 7 days'}
                      </Text>
                    </View>
                    <View style={[styles.avgScoreBadge, { backgroundColor: weeklyTotalXP > 0 ? '#E0F2FE' : '#F1F5F9' }]}>
                      <Ionicons name="trending-up" size={14} color={weeklyTotalXP > 0 ? '#0284C7' : '#64748B'} style={{ marginRight: 4 }} />
                      <Text style={[styles.avgScoreText, { color: weeklyTotalXP > 0 ? '#0284C7' : '#64748B' }]}>
                        +{weeklyTotalXP} XP
                      </Text>
                    </View>
                  </View>

                  <View style={styles.weeklyBarRow}>
                    {weeklyActivity.map((day) => {
                      const pct = day.xp > 0 ? Math.max(14, Math.round((day.xp / maxDailyXP) * 100)) : 4;
                      return (
                        <View key={day.key} style={styles.weeklyBarCol}>
                          <Text style={[styles.weeklyXpValue, day.xp === 0 && { opacity: 0 }]}>
                            {day.xp}
                          </Text>
                          <View style={styles.weeklyTrack}>
                            <LinearGradient
                              colors={day.xp > 0 ? ['#38BDF8', '#0284C7'] : ['#E2E8F0', '#E2E8F0']}
                              style={[styles.weeklyFill, { height: `${pct}%` }]}
                            />
                          </View>
                          <Text style={[styles.weeklyDayLabel, day.isToday && styles.weeklyDayToday]}>
                            {day.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  {weeklyTotalXP === 0 ? (
                    <View style={styles.emptyActionBox}>
                      <Text style={styles.emptyHistoryText}>
                        Complete 1 AI Practice sign or Lesson to record your first bar.
                      </Text>
                      <TouchableOpacity
                        style={styles.emptyCtaBtn}
                        onPress={() => navigation.navigate('Practice')}
                      >
                        <Text style={styles.emptyCtaText}>Start AI Practice</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </>
              ) : (
                <>
                  <View style={styles.chartHeader}>
                    <View>
                      <Text style={styles.chartTitle}>Quiz & AI Camera Accuracy</Text>
                      <Text style={styles.chartSubTitle}>
                        {hasScores
                          ? `Real average across ${scoreEntries.length} recorded attempts`
                          : 'No quiz or AI camera attempts recorded yet'}
                      </Text>
                    </View>
                    <View style={[styles.avgScoreBadge, { backgroundColor: hasScores ? 'rgba(34,197,94,0.12)' : '#F1F5F9' }]}>
                      <Ionicons name="analytics" size={14} color={hasScores ? '#16A34A' : '#64748B'} style={{ marginRight: 4 }} />
                      <Text style={[styles.avgScoreText, { color: hasScores ? '#16A34A' : '#64748B' }]}>
                        {hasScores ? `${avgScore}% Avg` : '--'}
                      </Text>
                    </View>
                  </View>

                  {hasScores ? (
                    <>
                      <View style={styles.lollipopChart}>
                        {scoreEntries.map((item, idx) => {
                          const clamped = Math.max(8, Math.min(100, item.score));
                          const barHeight = `${clamped}%`;
                          return (
                            <View key={`${item.name}-${idx}`} style={styles.lollipopColumn}>
                              <View style={[styles.lollipopTooltip, { bottom: barHeight, transform: [{ translateY: -14 }] } as any]}>
                                <Text style={styles.lollipopTooltipText}>{item.score}%</Text>
                              </View>
                              <View style={styles.lollipopLineBg}>
                                <View style={[styles.lollipopLineActive, { height: barHeight } as any]} />
                              </View>
                              <View style={[styles.lollipopDot, { bottom: barHeight } as any]} />
                              <Text style={styles.lollipopLabel} numberOfLines={1}>
                                {item.name.slice(0, 5)}
                              </Text>
                            </View>
                          );
                        })}
                      </View>

                      <View style={styles.quizHistoryContainer}>
                        <Text style={styles.historySectionTitle}>Recent Scores</Text>
                        {scoreEntries.map((item, idx) => {
                          const passed = item.score >= 60;
                          return (
                            <View key={`row-${idx}`} style={styles.historyRow}>
                              <View style={[styles.historyStatusIcon, { backgroundColor: passed ? 'rgba(34,197,94,0.12)' : 'rgba(239, 68, 68, 0.08)' }]}>
                                <Ionicons
                                  name={passed ? 'checkmark-circle' : 'alert-circle'}
                                  size={18}
                                  color={passed ? '#16A34A' : '#EF4444'}
                                />
                              </View>
                              <View style={styles.historyInfo}>
                                <Text style={styles.historyName}>{item.name}</Text>
                                <Text style={styles.historyStatusText}>{item.kind}</Text>
                              </View>
                              <Text style={[styles.historyScoreText, { color: passed ? '#16A34A' : '#EF4444' }]}>
                                {item.score}%
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </>
                  ) : (
                    <View style={styles.emptyActionBox}>
                      <Ionicons name="stats-chart-outline" size={30} color="#94A3B8" style={{ marginBottom: 6 }} />
                      <Text style={styles.emptyHistoryText}>
                        Your live AI Camera confidence and Quiz scores will appear here.
                      </Text>
                      <TouchableOpacity
                        style={styles.emptyCtaBtn}
                        onPress={() => navigation.navigate('Practice')}
                      >
                        <Text style={styles.emptyCtaText}>Open AI Practice</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
            </View>
          </Animatable.View>

          {/* Community Leaderboards (3 Modes: Total XP, Day Streak, Signs Mastered) */}
          <Animatable.View animation="fadeInUp" delay={275} style={styles.leaderboardSection}>
            <View style={styles.leaderboardHeaderRow}>
              <View>
                <Text style={[styles.sectionTitle, { marginBottom: 2 }]}>Leaderboards</Text>
                <Text style={styles.leaderboardSub}>Tap any learner to inspect achievements</Text>
              </View>
              {currentUserRank ? (
                <View style={styles.rankSummaryPill}>
                  <Ionicons name="trophy-outline" size={13} color="#0284C7" />
                  <Text style={styles.rankSummaryText}>Rank #{currentUserRank}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.leaderboardTabsRow}>
              {(
                [
                  { key: 'xp', label: 'Total XP', icon: 'star-outline' },
                  { key: 'streak', label: 'Day Streak', icon: 'flame-outline' },
                  { key: 'signs', label: 'Signs Mastered', icon: 'ribbon-outline' },
                ] as const
              ).map((tab) => {
                const active = leaderboardTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.leaderboardTabPill, active && styles.leaderboardTabPillActive]}
                    onPress={() => setLeaderboardTab(tab.key)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Show ${tab.label} leaderboard`}
                  >
                    <Ionicons
                      name={tab.icon}
                      size={13}
                      color={active ? '#0284C7' : '#64748B'}
                    />
                    <Text
                      style={[
                        styles.leaderboardTabText,
                        active && styles.leaderboardTabTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.leaderboardCard}>
              {leaderboardLoading && leaderboardEntries.length === 0 ? (
                <View style={styles.leaderboardLoading}>
                  <ActivityIndicator size="small" color="#0EA5E9" />
                  <Text style={styles.leaderboardLoadingText}>Loading rankings...</Text>
                </View>
              ) : (
                (showAllLeaderboard
                  ? leaderboardEntries
                  : leaderboardEntries.slice(0, 5)
                ).map((entry, idx) => {
                  const rank = idx + 1;
                  const medalColor =
                    rank === 1
                      ? '#F59E0B'
                      : rank === 2
                        ? '#64748B'
                        : rank === 3
                          ? '#D97706'
                          : '#94A3B8';
                  const entryLevel = Math.floor(entry.totalXP / 100) + 1;
                  const metricIcon: keyof typeof Ionicons.glyphMap =
                    leaderboardTab === 'streak'
                      ? 'flame'
                      : leaderboardTab === 'signs'
                        ? 'hand-left'
                        : 'star';
                  const metricValue =
                    leaderboardTab === 'streak'
                      ? `${entry.streakDays}d`
                      : leaderboardTab === 'signs'
                        ? `${entry.signsLearned} signs`
                        : `${entry.totalXP} XP`;
                  return (
                    <TouchableOpacity
                      key={entry.uid}
                      onPress={() => handleOpenMemberProfile(entry)}
                      activeOpacity={0.78}
                      accessibilityRole="button"
                      accessibilityLabel={`Rank ${rank} ${entry.displayName}, Level ${entryLevel}, ${metricValue}`}
                      accessibilityHint="Opens learner achievement badges"
                      style={[
                        styles.leaderboardRow,
                        entry.isCurrentUser && styles.leaderboardRowSelf,
                        idx > 0 && styles.leaderboardRowBorder,
                      ]}
                    >
                      <View
                        style={[
                          styles.rankBadge,
                          rank <= 3 && {
                            backgroundColor: medalColor + '18',
                            borderColor: medalColor + '55',
                          },
                        ]}
                      >
                        {rank <= 3 ? (
                          <Ionicons name="medal" size={14} color={medalColor} />
                        ) : (
                          <Text style={styles.rankNumber}>{rank}</Text>
                        )}
                      </View>

                      <UserAvatar
                        photoURL={entry.photoURL}
                        displayName={entry.displayName}
                        size={38}
                        ringWidth={entry.isCurrentUser ? 2 : 0}
                      />

                      <View style={{ flex: 1 }}>
                        <View style={styles.leaderboardNameRow}>
                          <Text
                            style={[
                              styles.leaderboardName,
                              entry.isCurrentUser && { color: '#0284C7' },
                            ]}
                            numberOfLines={1}
                          >
                            {entry.displayName}
                          </Text>
                          {entry.isCurrentUser ? (
                            <View style={styles.youPill}>
                              <Text style={styles.youPillText}>You</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.leaderboardMeta}>
                          Level {entryLevel} · Tap for badges
                        </Text>
                      </View>

                      <View style={styles.leaderboardXpBadge}>
                        <Ionicons name={metricIcon} size={12} color="#0284C7" />
                        <Text style={styles.leaderboardXpText}>{metricValue}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}

              {leaderboardEntries.length > 5 ? (
                <TouchableOpacity
                  style={styles.leaderboardToggleBtn}
                  onPress={() => setShowAllLeaderboard((prev) => !prev)}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showAllLeaderboard
                      ? 'Show Top 5'
                      : `View All ${leaderboardEntries.length} Learners`
                  }
                >
                  <Text style={styles.leaderboardToggleText}>
                    {showAllLeaderboard
                      ? 'Show Top 5'
                      : `View All ${leaderboardEntries.length} Learners`}
                  </Text>
                  <Ionicons
                    name={showAllLeaderboard ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color="#0284C7"
                  />
                </TouchableOpacity>
              ) : null}
            </View>
          </Animatable.View>

          {/* Settings */}
          <Animatable.View animation="fadeInUp" delay={300}>
            <Text style={styles.sectionTitle}>Settings</Text>
            <View style={styles.settingsCard}>
              {settingsList.map((item, index) => (
                <View key={item.label}>
                  <TouchableOpacity
                    style={styles.settingItem}
                    onPress={() => {
                      if (item.action === 'logout') {
                        handleLogout();
                      } else {
                        navigation.navigate(item.action);
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.settingIconBg, item.color === COLORS.error && styles.settingIconError]}>
                      <Ionicons
                        name={item.icon}
                        size={20}
                        color={item.color || COLORS.primary}
                      />
                    </View>
                    <Text style={[styles.settingLabel, item.color && { color: item.color }]}>
                      {item.label}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} style={{ marginLeft: 'auto' }} />
                  </TouchableOpacity>
                  {index < settingsList.length - 1 && <View style={styles.divider} />}
                </View>
              ))}
            </View>
          </Animatable.View>

          <Text style={styles.versionText}>SignBridge v1.0.0</Text>
        </ScrollView>
      </SafeAreaView>

      {/* Elegant glassmorphic profile modal popup overlay supporting Email and Phone */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBlurContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
              {/* Profile Image Preview + Preset Picker */}
              <View style={styles.modalAvatarContainer}>
                <UserAvatar
                  photoURL={editPhoto}
                  displayName={editName || displayName}
                  size={88}
                  ringWidth={3}
                />
                <View style={styles.photoPickerActionsRow}>
                  <TouchableOpacity
                    style={styles.galleryPickBtn}
                    onPress={handlePickFromGallery}
                    activeOpacity={0.82}
                  >
                    <Ionicons name="images-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.galleryPickBtnText}>Gallery</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cameraPickBtn}
                    onPress={handleTakePhoto}
                    activeOpacity={0.82}
                  >
                    <Ionicons name="camera-outline" size={16} color="#0284C7" />
                    <Text style={styles.cameraPickBtnText}>Take Photo</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.avatarPreviewText}>Or tap a preset or paste an image link</Text>
                <View style={styles.presetAvatarRow}>
                  {PRESET_AVATARS.map((preset) => {
                    const selected = editPhoto.trim() === preset.key;
                    return (
                      <TouchableOpacity
                        key={preset.key}
                        style={[styles.presetThumbBtn, selected && styles.presetThumbBtnActive]}
                        onPress={() => setEditPhoto(preset.key)}
                        activeOpacity={0.8}
                      >
                        <Image source={preset.source} style={styles.presetThumbImg} resizeMode="cover" />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Display Name Input */}
              <Text style={styles.inputLabel}>Display Name</Text>
              <View style={styles.modalInputWrapper}>
                <Ionicons name="person-outline" size={20} color={COLORS.primary} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Enter display name"
                  placeholderTextColor={COLORS.textSecondary}
                  value={editName}
                  onChangeText={setEditName}
                  autoCorrect={false}
                />
              </View>

              {/* Email Address Input */}
              <Text style={styles.inputLabel}>Email Address</Text>
              <View style={styles.modalInputWrapper}>
                <Ionicons name="mail-outline" size={20} color={COLORS.primary} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Enter email address"
                  placeholderTextColor={COLORS.textSecondary}
                  value={editEmail}
                  onChangeText={setEditEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />
              </View>

              {/* Phone Number Input */}
              <Text style={styles.inputLabel}>Phone Number</Text>
              <View style={styles.modalInputWrapper}>
                <Ionicons name="call-outline" size={20} color={COLORS.primary} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Add phone number"
                  placeholderTextColor={COLORS.textSecondary}
                  value={editPhone}
                  onChangeText={setEditPhone}
                  keyboardType="phone-pad"
                  autoCorrect={false}
                />
              </View>

              {/* Display Avatar Link Input */}
              <Text style={styles.inputLabel}>Avatar Image URL (Optional)</Text>
              <View style={styles.modalInputWrapper}>
                <Ionicons name="image-outline" size={20} color={COLORS.primary} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Paste profile photo URL or upload above"
                  placeholderTextColor={COLORS.textSecondary}
                  value={editPhoto.startsWith('data:') ? 'Custom gallery photo selected' : editPhoto}
                  onChangeText={setEditPhoto}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {editPhoto.startsWith('data:') ? (
                  <TouchableOpacity onPress={() => setEditPhoto('')}>
                    <Ionicons name="close-circle" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                ) : null}
              </View>
              <Text style={styles.inputHint}>Upload directly from your gallery above or paste any PNG/JPG image link.</Text>

              {/* Save & Cancel CTAs */}
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.modalSaveBtn}
                onPress={handleSaveProfile}
                disabled={saving}
              >
                <LinearGradient
                  colors={saving ? ['#A8D5E8', '#A8D5E8'] : ['#2DC7FF', '#00A3E0']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={styles.saveBtnGradient}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.modalSaveText}>Save Changes</Text>
                      <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" style={{ marginLeft: 6 }} />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
            </View>
        </View>
      </Modal>

      {/* Leaderboard Member Achievements Modal */}
      <Modal
        animationType="slide"
        transparent
        visible={Boolean(selectedMember)}
        onRequestClose={() => setSelectedMember(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBlurContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Learner Achievements</Text>
              <TouchableOpacity
                onPress={() => setSelectedMember(null)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {selectedMember ? (() => {
              const memberProg: UserProgress = selectedMemberProgress ?? {
                uid: selectedMember.uid,
                completedLessons: [],
                completedPaths: Array.from(
                  { length: selectedMember.unitsCount },
                  (_, i) => `u_${i}`,
                ),
                totalXP: selectedMember.totalXP,
                streakDays: selectedMember.streakDays,
                lastPracticeDate: '',
                lessonXP: {},
                quizScores: {},
                practicedSigns: Array.from(
                  { length: selectedMember.practicedCount },
                  (_, i) => `s_${i}`,
                ),
                completedRoleplays: Array.from(
                  { length: selectedMember.roleplaysCount },
                  (_, i) => `r_${i}`,
                ),
              };
              const effectiveSignsCount = selectedMemberProgress
                ? Math.max(
                    selectedMember.signsLearned,
                    (selectedMemberProgress.completedLessons?.length || 0) +
                      (selectedMemberProgress.practicedSigns?.length || 0),
                  )
                : selectedMember.signsLearned;
              const memberLevel = Math.floor(memberProg.totalXP / 100) + 1;
              const memberRank =
                leaderboardEntries.findIndex((e) => e.uid === selectedMember.uid) + 1;
              const memberBadges = ACHIEVEMENTS_DATA.map((ach) => ({
                ...ach,
                ...ach.check(memberProg, effectiveSignsCount),
              }));

              return (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 16 }}
                >
                  <View style={styles.memberModalHero}>
                    <UserAvatar
                      photoURL={selectedMember.photoURL}
                      displayName={selectedMember.displayName}
                      size={74}
                      ringWidth={3}
                    />
                    <Text style={styles.memberModalName}>{selectedMember.displayName}</Text>
                    <View style={styles.memberModalPills}>
                      <View style={styles.rankSummaryPill}>
                        <Ionicons name="trophy-outline" size={12} color="#0284C7" />
                        <Text style={styles.rankSummaryText}>
                          Rank #{memberRank > 0 ? memberRank : 1}
                        </Text>
                      </View>
                      <View style={styles.memberLevelPill}>
                        <Text style={styles.memberLevelText}>Level {memberLevel}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.memberStatsRow}>
                    <View style={styles.memberStatBox}>
                      <Text style={styles.memberStatVal}>{memberProg.totalXP}</Text>
                      <Text style={styles.memberStatLbl}>Total XP</Text>
                    </View>
                    <View style={styles.memberStatBox}>
                      <Text style={styles.memberStatVal}>{memberProg.streakDays}d</Text>
                      <Text style={styles.memberStatLbl}>Day Streak</Text>
                    </View>
                    <View style={styles.memberStatBox}>
                      <Text style={styles.memberStatVal}>{effectiveSignsCount}</Text>
                      <Text style={styles.memberStatLbl}>Signs</Text>
                    </View>
                  </View>

                  {loadingMemberModal ? (
                    <ActivityIndicator
                      size="small"
                      color="#0EA5E9"
                      style={{ marginVertical: 12 }}
                    />
                  ) : null}

                  <Text style={styles.memberGridHeading}>Badges & Milestones</Text>
                  <View style={styles.memberBadgesGrid}>
                    {memberBadges.map((badge) => (
                      <View
                        key={badge.id}
                        style={[
                          styles.memberBadgeCard,
                          badge.earned && { borderColor: badge.accent },
                          !badge.earned && { opacity: 0.55 },
                        ]}
                      >
                        <View
                          style={[
                            styles.memberBadgeIcon,
                            {
                              backgroundColor: badge.earned
                                ? `${badge.accent}20`
                                : '#F1F5F9',
                            },
                          ]}
                        >
                          <Ionicons
                            name={badge.iconName}
                            size={20}
                            color={badge.earned ? badge.accent : '#94A3B8'}
                          />
                        </View>
                        <Text style={styles.memberBadgeTitle} numberOfLines={2}>
                          {badge.label}
                        </Text>
                        <Text
                          style={[
                            styles.memberBadgeStatus,
                            badge.earned && { color: badge.accent },
                          ]}
                        >
                          {badge.earned ? 'Unlocked' : badge.progressLabel}
                        </Text>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              );
            })() : null}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  blobTop: {
    position: 'absolute',
    top: -80,
    left: -80,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(45,199,255,0.12)',
  },
  scrollContent: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
    paddingBottom: 28,
  },
  // Profile Header with Cover Banner
  profileHeader: {
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  coverCard: {
    width: '100%',
    height: 120,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  coverBannerImage: {
    width: '100%',
    height: '100%',
  },
  coverTopOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coverLevelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  coverLevelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  coverEditChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  coverEditText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  avatarOverlapWrap: {
    marginTop: -46,
    marginBottom: 10,
    borderRadius: 50,
    padding: 3,
    backgroundColor: '#FFFFFF',
    ...SHADOWS.glass,
  },
  avatarRing: {
    width: 90,
    height: 90,
    borderRadius: 45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#E8F8FF',
  },
  avatarFallbackBox: {
    width: 82,
    height: 82,
    borderRadius: 41,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0284C7',
  },
  profileName: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    fontWeight: 'bold',
  },
  contactDetails: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: SPACING.md,
    gap: 2,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileEmail: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
  },
  profilePhone: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
  },
  editProfileBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.pill,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(45,199,255,0.08)',
  },
  editProfileText: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: 'bold',
  },
  aiChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 9,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: COLORS.primary,
    ...SHADOWS.glass,
  },
  aiChatBtnText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  // Stats
  statsWrapper: {
    marginBottom: SPACING.lg,
  },
  statsCard: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    ...SHADOWS.soft,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  statBorderRight: {
    borderRightWidth: 1,
    borderRightColor: 'rgba(200,220,235,0.6)',
  },
  statValue: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    fontSize: 22,
    fontWeight: 'bold',
  },
  statLabel: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  sectionTitle: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    marginBottom: SPACING.md,
    fontWeight: 'bold',
  },
  // Achievements
  achievementCard: {
    width: 110,
    minHeight: 142,
    marginRight: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'visible',
    ...SHADOWS.soft,
  },
  achievementLocked: {
    opacity: 0.65,
  },
  achievementBlur: {
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.2)',
    backgroundColor: '#ffffff',
    borderRadius: BORDER_RADIUS.lg,
    flex: 1,
  },
  achievementIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  achievementLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },

  achievementProgress: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 4,
  },

  // Analytics Section
  analyticsSection: {
    marginBottom: SPACING.lg,
  },
  analyticsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    padding: 3,
  },
  tabSwitchBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tabSwitchBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabSwitchText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  tabSwitchTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  weeklyBarRow: {
    height: 150,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 4,
    paddingTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  weeklyBarCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    paddingBottom: 6,
  },
  weeklyXpValue: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0284C7',
    marginBottom: 4,
  },
  weeklyTrack: {
    width: 18,
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 9,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  weeklyFill: {
    width: '100%',
    borderRadius: 9,
  },
  weeklyDayLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
    fontWeight: '600',
  },
  weeklyDayToday: {
    color: '#0284C7',
    fontWeight: '800',
  },
  emptyActionBox: {
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 4,
    gap: 8,
  },
  emptyCtaBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#0EA5E9',
  },
  emptyCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  presetAvatarRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  presetThumbBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  presetThumbBtnActive: {
    borderColor: '#0EA5E9',
  },
  presetThumbImg: {
    width: '100%',
    height: '100%',
  },
  analyticsCard: {
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    padding: SPACING.md,
    ...SHADOWS.soft,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  chartTitle: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 15,
  },
  chartSubTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 2,
  },
  avgScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BORDER_RADIUS.pill,
  },
  avgScoreText: {
    fontSize: 11,
    fontWeight: 'bold',
  },

  // Lollipop Bar Chart Container
  lollipopChart: {
    height: 170,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    paddingBottom: 24,
    paddingTop: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(200, 220, 235, 0.4)',
    marginHorizontal: 4,
  },
  lollipopColumn: {
    alignItems: 'center',
    width: 44,
    height: '100%',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  lollipopLineBg: {
    position: 'absolute',
    width: 4,
    height: '100%',
    backgroundColor: 'rgba(45,199,255,0.1)',
    borderRadius: 2,
    bottom: 0,
    alignSelf: 'center',
  },
  lollipopLineActive: {
    width: '100%',
    backgroundColor: 'rgba(45,199,255,0.4)',
    borderRadius: 2,
    position: 'absolute',
    bottom: 0,
  },
  lollipopDot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2DC7FF',
    alignSelf: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    ...SHADOWS.glass,
    shadowColor: '#2DC7FF',
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  lollipopTooltip: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: 'rgba(45,199,255,0.3)',
    ...SHADOWS.sm,
  },
  lollipopTooltipText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  lollipopLabel: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    position: 'absolute',
    bottom: -18,
  },

  // History List styles
  quizHistoryContainer: {
    marginTop: SPACING.md,
  },
  historySectionTitle: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 12,
    marginBottom: SPACING.sm,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(200, 220, 235, 0.3)',
  },
  historyStatusIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  historyInfo: {
    flex: 1,
  },
  historyName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  historyStatusText: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  historyScoreText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyHistoryState: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  emptyHistoryText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  // Settings
  settingsCard: {
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    ...SHADOWS.soft,
    marginBottom: SPACING.lg,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
  },
  settingIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(45,199,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  settingIconError: {
    backgroundColor: 'rgba(186,26,26,0.08)',
  },
  settingLabel: {
    ...TYPOGRAPHY.bodyLarge,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(200,220,235,0.6)',
    marginHorizontal: SPACING.md,
  },
  versionText: {
    textAlign: 'center',
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    fontSize: 12,
    opacity: 0.6,
    marginTop: SPACING.sm,
  },

  // Modal Glassmorphic styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalBlurContainer: {
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    maxHeight: '85%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 22,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalScrollContent: {
    paddingBottom: SPACING.xl,
  },
  modalAvatarContainer: {
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  modalAvatarRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    ...SHADOWS.glass,
  },
  modalAvatarImage: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E8F8FF',
  },
  avatarPreviewText: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  inputLabel: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    fontWeight: 'bold',
    marginTop: SPACING.md,
    marginBottom: 6,
    fontSize: 13,
  },
  modalInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.pill,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
  },
  modalInput: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
    flex: 1,
  },
  inputHint: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  modalSaveBtn: {
    marginTop: SPACING.xl,
    borderRadius: BORDER_RADIUS.pill,
    overflow: 'hidden',
    ...SHADOWS.glass,
  },
  saveBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    minHeight: 52,
  },
  modalSaveText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  
  // Resume Study styles
  resumeSection: {
    marginBottom: SPACING.lg,
  },
  resumeGrid: {
    gap: 12,
  },
  resumeCard: {
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    ...SHADOWS.soft,
  },
  resumeCardBlur: {
    padding: SPACING.md,
    overflow: 'hidden',
  },
  resumeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  resumeIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resumeBadge: {
    backgroundColor: 'rgba(45,199,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.pill,
  },
  resumeBadgeText: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.primary,
    fontSize: 10,
  },
  resumePathTitle: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  resumeProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  resumeBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(45,199,255,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  resumeBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  resumeProgressText: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  resumeActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  resumeActionText: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  photoPickerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
    marginBottom: 8,
  },
  galleryPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#0284C7',
  },
  galleryPickBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cameraPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  cameraPickBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
  },
  leaderboardSection: {
    marginBottom: SPACING.lg,
  },
  leaderboardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  leaderboardSub: {
    fontSize: 12,
    color: '#64748B',
  },
  rankSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  rankSummaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  leaderboardCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  leaderboardLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  leaderboardLoadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  leaderboardRowSelf: {
    backgroundColor: '#F0F9FF',
  },
  leaderboardRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  leaderboardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  leaderboardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  youPill: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  youPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  leaderboardMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  leaderboardXpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  leaderboardXpText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  leaderboardToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  leaderboardToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  leaderboardTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  leaderboardTabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  leaderboardTabPillActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0EA5E9',
  },
  leaderboardTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  leaderboardTabTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  memberModalHero: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  memberModalName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
  },
  memberModalPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberLevelPill: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  memberLevelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  memberStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  memberStatBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 11,
    alignItems: 'center',
  },
  memberStatVal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  memberStatLbl: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  memberGridHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  memberBadgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  memberBadgeCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 5,
  },
  memberBadgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberBadgeTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  memberBadgeStatus: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
  },
});
