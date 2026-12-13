import React, { useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Sign } from '../../types/data.types';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../../theme/theme';
import { getVideoAsset } from '../../utils/videoMap';
import VideoPlayerCard from '../ui/VideoPlayerCard';

const { width } = Dimensions.get('window');

// ─── Props ───────────────────────────────────────────────────────────────────
interface FlashCardProps {
  sign: Sign;
  lessonIndex: number;
  totalLessons: number;
  /** legacy prop – keep for compatibility with VideoModal flow */
  onWatchVideo?: () => void;
  onNext: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
const FlashCard: React.FC<FlashCardProps> = ({
  sign, lessonIndex, totalLessons, onNext,
}) => {
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    // Reset & re-animate on sign change
    fadeAnim.setValue(0);
    slideAnim.setValue(30);
    scaleAnim.setValue(0.95);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 350, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 8, useNativeDriver: true }),
    ]).start();
  }, [sign.id]);

  // Local video asset (bundled)
  const localAsset = getVideoAsset(sign.id);
  // Cloud URL fallback
  const cloudUrl   = sign.videoURL || undefined;
  const hasVideo   = !!localAsset || !!cloudUrl;

  const isLast = lessonIndex >= totalLessons - 1;

  return (
    <Animated.View
      style={[
        styles.cardWrapper,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] },
      ]}
    >
      <View style={styles.card}>

        {/* ── Category + AI Support + Difficulty row ────────────── */}
        <View style={styles.topRow}>
          <View style={styles.categoryTag}>
            <Text style={styles.categoryText}>{sign.category}</Text>
          </View>
          <View style={styles.topRightBadges}>
            <View style={[styles.aiBadge, sign.aiCameraSupported ? styles.aiBadgeSupported : styles.aiBadgeVideoOnly]}>
              <Ionicons
                name={sign.aiCameraSupported ? 'videocam' : 'play-circle-outline'}
                size={12}
                color={sign.aiCameraSupported ? '#0284C7' : '#64748B'}
              />
              <Text style={[styles.aiBadgeText, { color: sign.aiCameraSupported ? '#0284C7' : '#64748B' }]}>
                {sign.aiCameraSupported ? 'AI Camera Ready' : 'Video Guide'}
              </Text>
            </View>
            <View style={[styles.diffBadge, getDifficultyStyle(sign.difficulty)]}>
              <Text style={styles.diffText}>{sign.difficulty}</Text>
            </View>
          </View>
        </View>

        {/* ── Icon + Title ─────────────────────────────────────── */}
        <Ionicons name="school-outline" size={44} color="#2DC7FF" style={{ marginBottom: 6 }} />
        <Text style={styles.title}>{sign.title}</Text>

        {/* ── Video player (inline) ───────────────────────── */}
        <View style={styles.playerWrap}>
          {hasVideo ? (
            <VideoPlayerCard
              source={localAsset}
              sourceUrl={cloudUrl}
              height={width * 0.52}
              guideText={sign.description}
              autoPlay={false}
            />
          ) : (
            <View style={styles.noVideoBox}>
              <Ionicons name="videocam-off-outline" size={28} color={COLORS.textSecondary} />
              <Text style={styles.noVideoText}>Video coming soon — follow the hand guide below</Text>
            </View>
          )}
        </View>

        {/* ── 5-Parameter ASL Breakdown ──────────────────────── */}
        {sign.parameters ? (
          <View style={styles.paramsBox}>
            <View style={styles.paramsHeader}>
              <Ionicons name="hand-left-outline" size={16} color="#0284C7" />
              <Text style={styles.paramsTitle}>ASL Technique Guide</Text>
            </View>
            <View style={styles.paramRow}>
              <Text style={styles.paramLabel}>Handshape</Text>
              <Text style={styles.paramValue}>{sign.parameters.handshape}</Text>
            </View>
            <View style={styles.paramRow}>
              <Text style={styles.paramLabel}>Location</Text>
              <Text style={styles.paramValue}>{sign.parameters.location}</Text>
            </View>
            <View style={styles.paramRow}>
              <Text style={styles.paramLabel}>Movement</Text>
              <Text style={styles.paramValue}>{sign.parameters.movement}</Text>
            </View>
            {!!sign.parameters.nms && (
              <View style={styles.paramRow}>
                <Text style={styles.paramLabel}>Facial / NMS</Text>
                <Text style={styles.paramValue}>{sign.parameters.nms}</Text>
              </View>
            )}
          </View>
        ) : !hasVideo ? (
          <View style={styles.descBox}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
            <Text style={styles.desc}>{sign.description}</Text>
          </View>
        ) : null}

        {/* ── Common Mistake ─────────────────────────────────── */}
        {!!sign.commonMistake && (
          <View style={styles.mistakeBox}>
            <Ionicons name="warning-outline" size={16} color="#B45309" style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.mistakeLabel}>Common Mistake</Text>
              <Text style={styles.mistakeText}>{sign.commonMistake}</Text>
            </View>
          </View>
        )}

        {/* ── Example Sentence ───────────────────────────────── */}
        {!!sign.exampleSentence && (
          <View style={styles.exampleBox}>
            <Text style={styles.exampleLabel}>ASL SENTENCE EXAMPLE</Text>
            <Text style={styles.exampleGloss}>{sign.exampleSentence.aslGloss}</Text>
            <Text style={styles.exampleVi}>{sign.exampleSentence.english}</Text>
          </View>
        )}

        {/* ── "Hoàn thành" button ───────────────────────────── */}
        <TouchableOpacity style={styles.doneBtn} onPress={onNext} activeOpacity={0.85}>
          <LinearGradient
            colors={isLast ? ['#22C55E', '#16A34A'] : ['#1A1C1C', '#333']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.doneBtnGrad}
          >
            <Ionicons
              name={isLast ? 'checkmark-circle' : 'arrow-forward'}
              size={20}
              color="#FFF"
            />
            <Text style={styles.doneBtnText}>
              {isLast ? 'Completed — Go to Quiz' : 'Completed! →'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* ── Progress dots ─────────────────────────────────── */}
        <View style={styles.dotsRow}>
          {Array.from({ length: Math.min(totalLessons, 12) }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === lessonIndex && styles.dotActive,
                i < lessonIndex  && styles.dotDone,
              ]}
            />
          ))}
          {totalLessons > 12 && (
            <Text style={styles.dotsMore}>+{totalLessons - 12}</Text>
          )}
        </View>

      </View>
    </Animated.View>
  );
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getDifficultyStyle(difficulty: string) {
  switch (difficulty) {
    case 'Easy':   return { backgroundColor: 'rgba(34,197,94,0.15)',  borderColor: 'rgba(34,197,94,0.3)'  };
    case 'Medium': return { backgroundColor: 'rgba(251,191,36,0.15)', borderColor: 'rgba(251,191,36,0.3)' };
    case 'Hard':   return { backgroundColor: 'rgba(239,68,68,0.15)',  borderColor: 'rgba(239,68,68,0.3)'  };
    default:       return { backgroundColor: 'rgba(100,100,100,0.1)', borderColor: 'rgba(100,100,100,0.2)' };
  }
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  cardWrapper: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    ...SHADOWS.soft,
  },
  card: {
    padding: 16,
    paddingTop: 18,
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(45, 199, 255, 0.2)',
    backgroundColor: '#FFFFFF',
  },

  // Top row: category + AI support + difficulty
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: SPACING.sm,
    gap: 6,
  },
  topRightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
  },
  aiBadgeSupported: {
    backgroundColor: 'rgba(14,165,233,0.1)',
    borderColor: 'rgba(14,165,233,0.3)',
  },
  aiBadgeVideoOnly: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  categoryTag: {
    backgroundColor: 'rgba(45,199,255,0.12)',
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(45,199,255,0.25)',
  },
  categoryText: {
    ...TYPOGRAPHY.labelMedium,
    color: COLORS.primary,
    fontSize: 12,
  },
  diffBadge: {
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderWidth: 1,
  },
  diffText: { fontSize: 12, fontWeight: '600', color: COLORS.text },

  // Emoji + title
  emoji: { fontSize: 72, marginBottom: 6 },
  title: {
    ...TYPOGRAPHY.headlineLarge,
    color: COLORS.text,
    fontSize: 26,
    marginBottom: 2,
    textAlign: 'center',
  },
  viMeaning: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0284C7',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },

  // ASL 5-parameter breakdown
  paramsBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  paramsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  paramsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  paramRow: {
    gap: 2,
  },
  paramLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  paramValue: {
    fontSize: 13,
    color: '#1E293B',
    lineHeight: 19,
  },
  mistakeBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 10,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  mistakeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  mistakeText: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
  },
  exampleBox: {
    width: '100%',
    backgroundColor: '#F0F9FF',
    borderRadius: 14,
    padding: 12,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  exampleLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0369A1',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  exampleGloss: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  exampleVi: {
    fontSize: 13,
    color: '#334155',
  },

  // Video player
  playerWrap: {
    width: '100%',
    marginBottom: SPACING.sm,
  },

  // No-video fallback
  noVideoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: SPACING.sm,
    opacity: 0.6,
  },
  noVideoText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },

  // Description (only when no video)
  descBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(45,199,255,0.06)',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: 'rgba(45,199,255,0.15)',
    width: '100%',
  },
  desc: {
    flex: 1,
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },

  // Done button
  doneBtn: {
    width: '100%',
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    ...SHADOWS.sm,
  },
  doneBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  doneBtnText: {
    color: '#FFF',
    fontFamily: 'Poppins-Bold',
    fontSize: 15,
  },

  // Progress dots
  dotsRow: {
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingBottom: 4,
  },
  dot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  dotActive: { backgroundColor: COLORS.primary, width: 20, borderRadius: 4 },
  dotDone:   { backgroundColor: 'rgba(34,197,94,0.55)' },
  dotsMore: {
    ...TYPOGRAPHY.labelSmall,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
});

export default FlashCard;
