import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { useAuthStore } from '../store/authStore';
import { useProgress } from '../hooks/useProgress';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../theme/theme';
import { learningService } from '../services/learning.service';
import { ILLUSTRATIONS } from '../assets/illustrations';

const { width } = Dimensions.get('window');
const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';

const QUICK_ACTIONS = [
  { id: '1', icon: 'book' as const, label: 'Dictionary', subtitle: 'Browse ASL signs', color: '#0284C7', bg: '#E0F2FE', screen: 'Dictionary' },
  { id: '2', icon: 'videocam' as const, label: 'AI Practice', subtitle: 'Live camera coach', color: '#0EA5E9', bg: '#E0F7FF', screen: 'Practice' },
  { id: '3', icon: 'chatbubbles' as const, label: 'Roleplay', subtitle: 'Real-world dialogs', color: '#059669', bg: '#ECFDF5', screen: 'RoleplayHub' },
  { id: '4', icon: 'scan' as const, label: 'Translate', subtitle: 'Sign to text live', color: '#6366F1', bg: '#EEF2FF', screen: 'Translate' },
];

const DAILY_SIGNS = [
  { id: '1', iconName: 'hand-left-outline' as const, word: 'Hello', category: 'Greetings', accent: '#0EA5E9', tint: '#E0F2FE' },
  { id: '2', iconName: 'heart-outline' as const, word: 'Thank You', category: 'Polite', accent: '#10B981', tint: '#ECFDF5' },
  { id: '3', iconName: 'water-outline' as const, word: 'Water', category: 'Daily Life', accent: '#0284C7', tint: '#F0F9FF' },
];

export default function HomeScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { progress } = useProgress();
  const [paths, setPaths] = useState<any[]>([]);

  // Fetch learning paths to calculate completed ones for review
  useEffect(() => {
    (async () => {
      try {
        const fetchedPaths = await learningService.getLearningPaths();
        setPaths(fetchedPaths);
      } catch (err) {
        console.error("Failed to load paths in HomeScreen:", err);
      }
    })();
  }, []);

  const streak = progress?.streakDays || 0;
  const xp = progress?.totalXP || 0;
  // A simple level calculation: every 100 XP is a level.
  const level = Math.floor(xp / 100) + 1;
  const xpToNextLevel = 100 - (xp % 100);
  const progressPercent = (xp % 100);

  // Filter paths completed by the user
  const completedPaths = paths.filter(p => progress?.completedPaths?.includes(p.id));

  const translateTitle = (title: string) => {
    const t = title.toLowerCase();
    if (t.includes('bảng chữ cái') || t.includes('alphabet')) return 'ASL Alphabet';
    if (t.includes('chào hỏi') || t.includes('greeting')) return 'Greetings & Meetings';
    if (t.includes('giao tiếp')) return 'Essential Comm';
    if (t.includes('màu sắc') || t.includes('color')) return 'ASL Colors';
    if (t.includes('chữ số') || t.includes('number')) return 'ASL Numbers';
    return title;
  };

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'ASL Explorer';

  return (
    <LinearGradient
      colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']}
      style={styles.container}
    >
      {/* Decorative blobs */}
      <View style={styles.blobTop} />
      <View style={styles.blobRight} />

      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 12) + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <Animatable.View animation="fadeInDown" delay={50} style={styles.header}>
            <View style={{ flex: 1, marginRight: SPACING.md }}>
              <Text style={styles.greeting}>Good morning,</Text>
              <Text 
                style={styles.userName}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {displayName}
              </Text>
            </View>

            {/* Bell Icon Notification Trigger */}
            <TouchableOpacity
              style={styles.bellButton}
              onPress={() => navigation.navigate('Notifications')}
              activeOpacity={0.7}
            >
              <View style={styles.bellBlur}>
                <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
              </View>
            </TouchableOpacity>

            {/* AI Assistant Chat Trigger */}
            <TouchableOpacity
              style={styles.bellButton}
              onPress={() => navigation.navigate('HelpSupport')}
              activeOpacity={0.7}
            >
              <View style={styles.bellBlur}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color={COLORS.primary} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileAvatar}
              onPress={() => navigation.navigate('Profile')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#2DC7FF', '#00A3E0']}
                style={styles.avatarGradientRing}
              >
                <Image
                  source={{ uri: user?.photoURL || DEFAULT_AVATAR }}
                  style={styles.homeAvatarImage}
                />
              </LinearGradient>
            </TouchableOpacity>
          </Animatable.View>

          {/* Completed Lessons Section (Review finished units side-by-side above progress card) */}
          {completedPaths.length > 0 && (
            <Animatable.View animation="fadeInDown" delay={100} style={styles.reviewSection}>
              <Text style={styles.reviewTitle}>Review Completed Units</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.reviewScroll}>
                {completedPaths.map(path => (
                  <TouchableOpacity
                    key={path.id}
                    style={styles.reviewBadge}
                    onPress={() => navigation.navigate('Learn')}
                    activeOpacity={0.85}
                  >
                    <View style={styles.reviewBlur}>
                      <Ionicons name="repeat" size={14} color={COLORS.primary} style={{ marginRight: 6 }} />
                      <Text style={styles.reviewBadgeText}>{translateTitle(path.title)}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </Animatable.View>
          )}

          {/* Hero Progress Card */}
          <Animatable.View animation="fadeInUp" delay={150}>
            <View style={styles.progressCard}>
              <LinearGradient
                colors={['#FFFFFF', '#F0F9FF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.progressCardInner}
              >
                <View style={styles.heroRow}>
                  <View style={styles.heroLeft}>
                    <View style={styles.streakRow}>
                      <View style={styles.levelPill}>
                        <Text style={styles.levelPillText}>Level {level}</Text>
                      </View>
                      <View style={styles.streakBadge}>
                        <Ionicons name="flame" size={14} color="#F97316" style={{ marginRight: 4 }} />
                        <Text style={styles.streakText}>{streak}d streak</Text>
                      </View>
                    </View>
                    <Text style={styles.heroTitle}>{xp} Total XP</Text>
                    <Text style={styles.progressSubtitle}>{xpToNextLevel} XP to Level {level + 1}</Text>
                    <View style={styles.progressBarBg}>
                      <LinearGradient
                        colors={['#2DC7FF', '#0284C7']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[styles.progressBarFill, { width: `${Math.max(progressPercent, 6)}%` }]}
                      />
                    </View>
                  </View>

                  <Image
                    source={ILLUSTRATIONS.homeHeroAsl}
                    style={styles.heroArtwork}
                    resizeMode="cover"
                  />
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('Learn')}
                >
                  <LinearGradient
                    colors={['#2DC7FF', '#00A3E0']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.continueButton}
                  >
                    <Text style={styles.continueButtonText}>Continue Learning</Text>
                    <Ionicons name="arrow-forward" size={17} color="#FFFFFF" style={{ marginLeft: 8 }} />
                  </LinearGradient>
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </Animatable.View>

          {/* Quick Actions (Compact Horizontal Cards) */}
          <Animatable.View animation="fadeInUp" delay={250}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              {QUICK_ACTIONS.map((action, index) => (
                <Animatable.View
                  key={action.id}
                  animation="fadeInUp"
                  delay={280 + index * 60}
                  style={styles.actionCardWrapper}
                >
                  <TouchableOpacity
                    style={styles.actionCard}
                    activeOpacity={0.82}
                    onPress={() => navigation.navigate(action.screen)}
                  >
                    <View style={styles.actionBlur}>
                      <View style={[styles.actionIconCircle, { backgroundColor: action.bg }]}>
                        <Ionicons name={action.icon} size={20} color={action.color} />
                      </View>
                      <View style={styles.actionTextCol}>
                        <Text style={styles.actionLabel} numberOfLines={1}>{action.label}</Text>
                        <Text style={styles.actionSubLabel} numberOfLines={1}>{action.subtitle}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                </Animatable.View>
              ))}
            </View>
          </Animatable.View>

          {/* Daily Signs */}
          <Animatable.View animation="fadeInUp" delay={400} style={{ width: '100%', maxWidth: 600, alignSelf: 'center' }}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Daily Signs</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Dictionary')}>
                <Text style={styles.seeAll}>Browse All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {DAILY_SIGNS.map((sign, index) => (
                <Animatable.View key={sign.id} animation="fadeInRight" delay={450 + index * 80}>
                  <TouchableOpacity
                    style={styles.signCard}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate('Dictionary')}
                  >
                    <View style={styles.signBlur}>
                      <View style={[styles.signIconWrap, { backgroundColor: sign.tint }]}>
                        <Ionicons name={sign.iconName} size={24} color={sign.accent} />
                      </View>
                      <Text style={styles.signWord}>{sign.word}</Text>
                      <View style={[styles.signCategoryBadge, { backgroundColor: sign.tint }]}>
                        <Text style={[styles.signCategoryText, { color: sign.accent }]}>{sign.category}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                </Animatable.View>
              ))}
            </ScrollView>
          </Animatable.View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  blobTop: {
    position: 'absolute',
    top: -100,
    left: -60,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(45,199,255,0.12)',
  },
  blobRight: {
    position: 'absolute',
    top: 200,
    right: -80,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(45,199,255,0.08)',
  },
  scrollContent: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.md,
    marginBottom: SPACING.md,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  greeting: {
    ...TYPOGRAPHY.bodyLarge,
    color: COLORS.textSecondary,
    fontSize: 15,
  },
  userName: {
    ...TYPOGRAPHY.headlineLarge,
    color: COLORS.text,
    fontSize: 24,
    fontWeight: 'bold',
  },
  profileAvatar: {
    borderRadius: 24,
    overflow: 'hidden',
    ...SHADOWS.glass,
  },
  avatarGradientRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeAvatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E8F8FF',
  },

  // Completed Lessons section above main progress card
  reviewSection: {
    marginBottom: SPACING.md,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  reviewTitle: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.textSecondary,
    fontWeight: 'bold',
    marginBottom: 8,
    fontSize: 12,
  },
  reviewScroll: {
    flexDirection: 'row',
  },
  reviewBadge: {
    borderRadius: BORDER_RADIUS.pill,
    overflow: 'hidden',
    marginRight: 10,
    ...SHADOWS.soft,
  },
  reviewBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    borderRadius: BORDER_RADIUS.pill,
  },
  reviewBadgeText: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 11,
  },

  // Progress Card
  progressCard: {
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(14, 165, 233, 0.2)',
    backgroundColor: '#ffffff',
    ...SHADOWS.glass,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  progressCardInner: {
    padding: 16,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  heroLeft: {
    flex: 1,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  levelPill: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.pill,
  },
  levelPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.text,
  },
  heroArtwork: {
    width: 88,
    height: 88,
    borderRadius: 18,
    backgroundColor: '#EFF8FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  progressSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 10,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,150,0,0.12)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.pill,
  },
  streakText: {
    fontSize: 12,
    color: '#EA580C',
    fontWeight: '700',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(45,199,255,0.16)',
    borderRadius: BORDER_RADIUS.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: BORDER_RADIUS.pill,
  },
  continueButton: {
    borderRadius: BORDER_RADIUS.pill,
    paddingVertical: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    ...SHADOWS.glass,
  },
  continueButtonText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  // Section
  sectionTitle: {
    fontSize: 17,
    color: COLORS.text,
    marginBottom: 10,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  seeAll: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: 'bold',
  },
  // Compact Quick Actions Grid
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
    marginBottom: 8,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  actionCardWrapper: {
    width: '50%',
    paddingHorizontal: 5,
    marginBottom: 10,
  },
  actionCard: {
    borderRadius: 16,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  actionBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  actionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextCol: {
    flex: 1,
  },
  actionLabel: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '700',
  },
  actionSubLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  // Daily Signs
  signCard: {
    width: 126,
    marginRight: 10,
    borderRadius: 16,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  signBlur: {
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
  },
  signIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  signWord: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    marginBottom: 6,
    fontWeight: 'bold',
  },
  signCategoryBadge: {
    backgroundColor: 'rgba(45,199,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.pill,
  },
  signCategoryText: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: 'bold',
  },
  bellButton: {
    borderRadius: 20,
    marginRight: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    ...SHADOWS.soft,
  },
  bellBlur: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
  },
});
