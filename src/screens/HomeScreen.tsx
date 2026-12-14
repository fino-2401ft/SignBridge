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
import { UserAvatar } from '../components/common/UserAvatar';
import { resolveSignThumbnail } from '../utils/signThumbMap';

const { width } = Dimensions.get('window');

const QUICK_ACTIONS = [
  { id: '1', icon: 'albums' as const, label: 'Creator Studio', subtitle: 'Build decks', color: '#0284C7', bg: '#E0F2FE', screen: 'CreatorStudio' },
  { id: '2', icon: 'videocam' as const, label: 'AI Practice', subtitle: 'Camera coach', color: '#0EA5E9', bg: '#E0F7FF', screen: 'Practice' },
  { id: '3', icon: 'chatbubbles' as const, label: 'Roleplay', subtitle: 'Real dialogs', color: '#059669', bg: '#ECFDF5', screen: 'RoleplayHub' },
  { id: '4', icon: 'scan' as const, label: 'Translate', subtitle: 'Sign to text', color: '#6366F1', bg: '#EEF2FF', screen: 'Translate' },
];

const DAILY_SIGNS = [
  { id: 'hello', word: 'Hello', category: 'Greetings', accent: '#0EA5E9', tint: '#E0F2FE' },
  { id: 'thankyou', word: 'Thank You', category: 'Polite', accent: '#10B981', tint: '#ECFDF5' },
  { id: 'please', word: 'Please', category: 'Greetings', accent: '#0284C7', tint: '#F0F9FF' },
  { id: 'blue', word: 'Blue', category: 'Colors', accent: '#2563EB', tint: '#EFF6FF' },
  { id: 'home', word: 'Home', category: 'Daily Life', accent: '#D97706', tint: '#FFFBEB' },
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
              onPress={() => navigation.navigate('Profile')}
              activeOpacity={0.8}
            >
              <UserAvatar
                photoURL={user?.photoURL}
                displayName={displayName}
                size={44}
                ringWidth={2.5}
              />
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
                  accessibilityRole="button"
                  accessibilityLabel="Continue Learning"
                  accessibilityHint="Opens the ASL learning path units"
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

          {/* Featured ASL Dictionary Card */}
          <Animatable.View animation="fadeInUp" delay={200} style={styles.feedBlock}>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => navigation.navigate('Dictionary')}
              style={styles.dictCardWrap}
              accessibilityRole="button"
              accessibilityLabel="ASL Dictionary: Search any sign or phrase"
              accessibilityHint="Opens the visual ASL dictionary with videos and avatars"
            >
              <LinearGradient
                colors={['#FFFFFF', '#F0F9FF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.dictFeaturedCard}
              >
                <View style={styles.dictTopRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.dictEyebrow}>
                      <Ionicons name="book-outline" size={12} color="#0284C7" />
                      <Text style={styles.dictEyebrowText}>VISUAL ASL LIBRARY</Text>
                    </View>
                    <Text style={styles.dictTitle}>ASL Dictionary</Text>
                    <Text style={styles.dictSubtitle}>
                      Explore real human sign videos and interactive 3D avatars
                    </Text>
                  </View>

                  <View style={styles.dictThumbStack}>
                    {(['hello', 'morning', 'thankyou'] as const).map((id, idx) => {
                      const src = resolveSignThumbnail(id);
                      if (!src) return null;
                      return (
                        <Image
                          key={id}
                          source={src}
                          style={[
                            styles.dictStackThumb,
                            idx > 0 && { marginLeft: -18 },
                            { zIndex: 3 - idx },
                          ]}
                          resizeMode="cover"
                        />
                      );
                    })}
                  </View>
                </View>

                <View style={styles.dictSearchBarCta}>
                  <Ionicons name="search-outline" size={17} color="#0284C7" />
                  <Text style={styles.dictSearchPlaceholder}>
                    Search any sign or phrase...
                  </Text>
                  <View style={styles.dictBrowsePill}>
                    <Text style={styles.dictBrowseText}>Browse</Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>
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
                    accessibilityRole="button"
                    accessibilityLabel={`${action.label}: ${action.subtitle}`}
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

          {/* Daily Signs with Real Video Thumbnails */}
          <Animatable.View animation="fadeInUp" delay={360} style={{ width: '100%', maxWidth: 600, alignSelf: 'center' }}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Daily Signs</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Dictionary')}
                accessibilityRole="button"
                accessibilityLabel="See all daily signs in ASL Dictionary"
              >
                <Text style={styles.seeAll}>Browse All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              {DAILY_SIGNS.map((sign, index) => {
                const thumbSource = resolveSignThumbnail(sign.id);
                return (
                  <Animatable.View key={sign.id} animation="fadeInRight" delay={400 + index * 60}>
                    <TouchableOpacity
                      style={styles.signCard}
                      activeOpacity={0.85}
                      onPress={() => navigation.navigate('Dictionary')}
                    >
                      <View style={styles.signThumbWrap}>
                        {thumbSource ? (
                          <Image source={thumbSource} style={styles.signThumbImg} resizeMode="cover" />
                        ) : (
                          <View style={[styles.signIconWrap, { backgroundColor: sign.tint }]}>
                            <Ionicons name="hand-left-outline" size={24} color={sign.accent} />
                          </View>
                        )}
                        <View style={styles.signPlayDot}>
                          <Ionicons name="play" size={11} color="#FFFFFF" style={{ marginLeft: 1 }} />
                        </View>
                      </View>
                      <View style={styles.signCardBody}>
                        <Text style={styles.signWord} numberOfLines={1}>{sign.word}</Text>
                        <View style={[styles.signCategoryBadge, { backgroundColor: sign.tint }]}>
                          <Text style={[styles.signCategoryText, { color: sign.accent }]}>{sign.category}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  </Animatable.View>
                );
              })}
            </ScrollView>
          </Animatable.View>

          {/* Daily AI Camera Challenge Banner */}
          {(() => {
            const dailyDone = Math.min(3, progress?.practicedSigns?.length || 0);
            const dailyPct = Math.round((dailyDone / 3) * 100);
            return (
              <Animatable.View animation="fadeInUp" delay={440} style={styles.feedBlock}>
                <View style={styles.goalCard}>
                  <View style={styles.goalHeaderRow}>
                    <View style={styles.goalIconBox}>
                      <Ionicons name="trophy-outline" size={20} color="#D97706" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.goalTitle}>Daily Camera Goal</Text>
                      <Text style={styles.goalSub}>
                        {dailyDone >= 3
                          ? 'Goal completed — keep your streak going!'
                          : `Practice ${3 - dailyDone} more AI-ready signs today`}
                      </Text>
                    </View>
                    <Text style={styles.goalCount}>{dailyDone}/3</Text>
                  </View>
                  <View style={styles.goalTrack}>
                    <View style={[styles.goalFill, { width: `${Math.max(8, dailyPct)}%` }]} />
                  </View>
                  <TouchableOpacity
                    style={styles.goalBtn}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate('Practice')}
                  >
                    <Ionicons name="videocam-outline" size={15} color="#FFFFFF" />
                    <Text style={styles.goalBtnText}>Open AI Practice</Text>
                  </TouchableOpacity>
                </View>
              </Animatable.View>
            );
          })()}

          {/* Featured Interactive Roleplay Card */}
          <Animatable.View animation="fadeInUp" delay={480} style={styles.feedBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Interactive Roleplay</Text>
              <TouchableOpacity onPress={() => navigation.navigate('RoleplayHub')}>
                <Text style={styles.seeAll}>All Scenarios</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.roleplayFeaturedCard}>
              <View style={styles.roleplayFeaturedTop}>
                <Image
                  source={ILLUSTRATIONS.roleplayCoffee}
                  style={styles.roleplayFeaturedThumb}
                  resizeMode="cover"
                />
                <View style={{ flex: 1 }}>
                  <View style={styles.roleplayEyebrow}>
                    <Ionicons name="chatbubbles-outline" size={12} color="#0284C7" />
                    <Text style={styles.roleplayEyebrowText}>REAL-WORLD DIALOGUE</Text>
                  </View>
                  <Text style={styles.roleplayFeaturedTitle}>
                    Practice Real-World Conversations
                  </Text>
                  <Text style={styles.roleplayFeaturedSub} numberOfLines={3}>
                    Reply turn-by-turn with offline AI Camera or Gloss Builder, guided by AI Gloss Tutor.
                  </Text>
                </View>
              </View>

              <View style={styles.roleplayMetaRow}>
                <View style={styles.roleplayMetaPill}>
                  <Ionicons name="albums-outline" size={12} color="#475569" />
                  <Text style={styles.roleplayMetaText}>3 Scenarios</Text>
                </View>
                <View style={styles.roleplayMetaPill}>
                  <Ionicons name="hardware-chip-outline" size={12} color="#0284C7" />
                  <Text style={[styles.roleplayMetaText, { color: '#0284C7' }]}>
                    AI Camera & Tutor
                  </Text>
                </View>
                <View style={[styles.roleplayMetaPill, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                  <Ionicons name="sparkles-outline" size={12} color="#059669" />
                  <Text style={[styles.roleplayMetaText, { color: '#047857' }]}>+25 XP</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.roleplayCtaBtn}
                activeOpacity={0.86}
                onPress={() => navigation.navigate('RoleplayHub')}
                accessibilityRole="button"
                accessibilityLabel="Start Roleplay"
                accessibilityHint="Opens interactive real-world ASL dialogue scenarios"
              >
                <Text style={styles.roleplayCtaText}>Start Roleplay</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </Animatable.View>

          {/* Creator Studio Promo + ASL Grammar Bite */}
          <Animatable.View animation="fadeInUp" delay={520} style={styles.feedBlock}>
            <TouchableOpacity
              style={styles.studioPromoCard}
              activeOpacity={0.86}
              onPress={() => navigation.navigate('CreatorStudio')}
              accessibilityRole="button"
              accessibilityLabel="Creator Studio: Build custom ASL flashcards or save community decks"
            >
              <Image
                source={ILLUSTRATIONS.studioHub}
                style={styles.studioPromoThumb}
                resizeMode="cover"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.studioPromoTitle}>Creator Studio</Text>
                <Text style={styles.studioPromoSub} numberOfLines={2}>
                  Build custom ASL flashcards or save community decks to practice offline.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#0284C7" />
            </TouchableOpacity>

            <View style={styles.tipBanner}>
              <View style={styles.tipIcon}>
                <Ionicons name="bulb-outline" size={18} color="#0284C7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tipTitle}>ASL Grammar Tip</Text>
                <Text style={styles.tipBody}>
                  Raise your eyebrows for Yes/No questions, and furrow them slightly for Wh- questions (Who, What, Where).
                </Text>
              </View>
            </View>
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
    width: 148,
    marginRight: 10,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.soft,
  },
  signThumbWrap: {
    width: '100%',
    height: 92,
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  signThumbImg: {
    width: '100%',
    height: '100%',
  },
  signPlayDot: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signCardBody: {
    padding: 10,
    alignItems: 'flex-start',
  },
  signIconWrap: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signWord: {
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 4,
    fontWeight: '700',
  },
  signCategoryBadge: {
    backgroundColor: 'rgba(45,199,255,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.pill,
  },
  signCategoryText: {
    fontSize: 10,
    fontWeight: '700',
  },
  feedBlock: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    marginBottom: 14,
    gap: 10,
  },
  goalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.soft,
    gap: 10,
  },
  goalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  goalIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  goalSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 1,
  },
  goalCount: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D97706',
  },
  goalTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#F59E0B',
  },
  goalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0EA5E9',
    borderRadius: 12,
    paddingVertical: 10,
  },
  goalBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  roleplayFeaturedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.soft,
    gap: 12,
  },
  roleplayFeaturedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  roleplayFeaturedThumb: {
    width: 78,
    height: 78,
    borderRadius: 16,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  roleplayEyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 5,
  },
  roleplayEyebrowText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.4,
  },
  roleplayFeaturedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 21,
  },
  roleplayFeaturedSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
    lineHeight: 17,
  },
  roleplayMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleplayMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleplayMetaText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  roleplayCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0EA5E9',
    borderRadius: 14,
    paddingVertical: 12,
  },
  roleplayCtaText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  studioPromoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.soft,
  },
  studioPromoThumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#EFF8FF',
  },
  studioPromoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  studioPromoSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    lineHeight: 16,
  },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F0F9FF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  tipIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tipTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
  },
  tipBody: {
    fontSize: 12,
    color: '#334155',
    marginTop: 2,
    lineHeight: 17,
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
  dictCardWrap: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    ...SHADOWS.soft,
  },
  dictFeaturedCard: {
    padding: 16,
    gap: 14,
  },
  dictTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dictEyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 6,
  },
  dictEyebrowText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.4,
  },
  dictTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  dictSubtitle: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 17,
    marginTop: 3,
  },
  dictThumbStack: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
  },
  dictStackThumb: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#E0F2FE',
  },
  dictSearchBarCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
  },
  dictSearchPlaceholder: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  dictBrowsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0284C7',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  dictBrowseText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
