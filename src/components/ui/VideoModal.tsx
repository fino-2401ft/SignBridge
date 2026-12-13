import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal,
  Dimensions, Animated, TouchableWithoutFeedback, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Sign } from '../../types/data.types';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../../theme/theme';
import { getVideoAsset } from '../../utils/videoMap';
import VideoPlayerCard from './VideoPlayerCard';
import { getAvatarSignMotion } from '../../data/avatarMotionCatalog';
import { SignAvatarPlayer } from '../avatar/SignAvatarPlayer';
import type { BridgePlaybackSpeed } from '../../types/bridge.types';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const AVATAR_SPEEDS: readonly BridgePlaybackSpeed[] = [1, 0.75, 0.5, 0.25];

function formatSpeed(speed: BridgePlaybackSpeed): string {
  return speed === 1 ? '1.0x' : `${speed}x`;
}

// ─── Props ───────────────────────────────────────────────────────────────────
interface VideoModalProps {
  sign: Sign | null;
  visible: boolean;
  onClose: () => void;
  /** called when user taps "Đã học xong" — used in learn context */
  onComplete?: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function VideoModal({ sign, visible, onClose, onComplete }: VideoModalProps) {
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const [choice, setChoice] = useState<'video' | 'avatar' | null>(null);
  const [pass, setPass] = useState(0);
  const [avatarPlaying, setAvatarPlaying] = useState(true);
  const [avatarCompleted, setAvatarCompleted] = useState(false);
  const [avatarSpeed, setAvatarSpeed] = useState<BridgePlaybackSpeed>(1);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [loop, setLoop] = useState(true);
  const [zoom, setZoom] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [scrub, setScrub] = useState({ progress: 0, token: 0 });
  const trackWidthRef = useRef(0);
  const lastScrubTimeRef = useRef(0);

  const seekSignal = useMemo(() => ({ index: 0, token: pass }), [pass]);

  const handleAvatarProgress = useCallback((next: number) => {
    setAvatarProgress((prev) => {
      if (next !== 0 && next !== 1 && Math.abs(next - prev) < 0.01) {
        return prev;
      }
      return next;
    });
  }, []);

  const handleScrubTouch = useCallback((locationX: number, force = false) => {
    const w = trackWidthRef.current;
    if (w <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / w));
    setAvatarProgress(ratio);
    if (ratio < 1) setAvatarCompleted(false);
    const now = Date.now();
    if (!force && now - lastScrubTimeRef.current < 40) return;
    lastScrubTimeRef.current = now;
    setScrub((prev) => ({ progress: ratio, token: prev.token + 1 }));
  }, []);

  const sequence = useMemo(() => {
    if (!sign) return [];
    const motion = getAvatarSignMotion(sign.id) ?? getAvatarSignMotion(sign.title);
    return motion ? [motion] : [];
  }, [sign]);

  const handleShow = () => {
    setChoice(null);
    setPass(0);
    setAvatarPlaying(true);
    setAvatarCompleted(false);
    setAvatarProgress(0);
    setScrub({ progress: 0, token: 0 });
    Animated.spring(scaleAnim, {
      toValue: 1, tension: 100, friction: 8, useNativeDriver: true,
    }).start();
  };

  const handleToggleAvatarPlay = useCallback(() => {
    if (avatarCompleted) {
      setAvatarCompleted(false);
      setAvatarProgress(0);
      setAvatarPlaying(true);
      setPass((n) => n + 1);
      return;
    }
    setAvatarPlaying((prev) => !prev);
  }, [avatarCompleted]);

  const handleReplayAvatar = useCallback(() => {
    setAvatarCompleted(false);
    setAvatarProgress(0);
    setAvatarPlaying(true);
    setPass((n) => n + 1);
  }, []);

  const handleCycleSpeed = useCallback(() => {
    setAvatarSpeed((prev) => {
      const idx = AVATAR_SPEEDS.indexOf(prev);
      return AVATAR_SPEEDS[(idx + 1) % AVATAR_SPEEDS.length];
    });
  }, []);

  const handleClose = useCallback(() => {
    Animated.timing(scaleAnim, {
      toValue: 0.9, duration: 150, useNativeDriver: true,
    }).start(onClose);
  }, [onClose, scaleAnim]);

  if (!sign) return null;

  const localAsset = getVideoAsset(sign.id);
  const cloudUrl = sign.videoURL || undefined;
  const showAvatar = sequence.length > 0 && (choice === 'avatar' || (!choice && !localAsset && !cloudUrl));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      onShow={handleShow}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>

              {/* ── Header ─────────────────────────────────────── */}
              <View style={styles.header}>
                <View style={styles.emojiWrap}>
                  <Ionicons name="school-outline" size={24} color="#2DC7FF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{sign.title}</Text>
                  <View style={styles.pills}>
                    <Pill label={sign.category} color={COLORS.primary} />
                    <Pill label={sign.difficulty} color={getDiffColor(sign.difficulty)} />
                  </View>
                </View>
                <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
                  <Ionicons name="close" size={18} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* ── Mode Segmented Control (Video | Sign Avatar) ───── */}
              {sequence.length > 0 ? (
                <View style={styles.segmentWrap}>
                  <View style={styles.segmentBar}>
                    <TouchableOpacity
                      style={[
                        styles.segmentTab,
                        !showAvatar && styles.segmentTabActive,
                        !localAsset && !cloudUrl && styles.segmentTabDisabled,
                      ]}
                      disabled={!localAsset && !cloudUrl}
                      onPress={() => setChoice('video')}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="videocam-outline"
                        size={14}
                        color={!showAvatar ? '#0284C7' : '#64748B'}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          !showAvatar && styles.segmentTextActive,
                        ]}
                      >
                        Video
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.segmentTab, showAvatar && styles.segmentTabActive]}
                      onPress={() => {
                        setChoice('avatar');
                        setAvatarCompleted(false);
                        setAvatarProgress(0);
                        setAvatarPlaying(true);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="body-outline"
                        size={14}
                        color={showAvatar ? '#0284C7' : '#64748B'}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          showAvatar && styles.segmentTextActive,
                        ]}
                      >
                        Sign Avatar
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              <View style={[styles.playerWrap, showAvatar && styles.avatarStage]}>
                {showAvatar ? (
                  visible ? (
                    <>
                      <SignAvatarPlayer
                        key={sign.id}
                        sequence={sequence}
                        playing={avatarPlaying}
                        speed={avatarSpeed}
                        showSkeleton={showSkeleton}
                        loop={loop}
                        zoom={zoom}
                        seekSignal={seekSignal}
                        scrubSignal={scrub}
                        onProgress={handleAvatarProgress}
                        onComplete={() => {
                          setAvatarPlaying(false);
                          setAvatarCompleted(true);
                          setAvatarProgress(1);
                        }}
                      />

                      {/* Top-Right Compact Stage Pills (Loop & Zoom) */}
                      <View style={styles.stageTopPills}>
                        <TouchableOpacity
                          style={[styles.stagePillBtn, loop && styles.stagePillBtnActive]}
                          onPress={() => setLoop((v) => !v)}
                          activeOpacity={0.8}
                        >
                          <Ionicons
                            name="repeat-outline"
                            size={13}
                            color={loop ? '#0284C7' : '#475569'}
                          />
                          <Text
                            style={[
                              styles.stagePillText,
                              loop && styles.stagePillTextActive,
                            ]}
                          >
                            Loop
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.stagePillBtn, zoom && styles.stagePillBtnActive]}
                          onPress={() => setZoom((v) => !v)}
                          activeOpacity={0.8}
                        >
                          <Ionicons
                            name="scan-outline"
                            size={13}
                            color={zoom ? '#0284C7' : '#475569'}
                          />
                          <Text
                            style={[
                              styles.stagePillText,
                              zoom && styles.stagePillTextActive,
                            ]}
                          >
                            Zoom
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Bottom Floating Overlay Controls */}
                      <View style={styles.overlayControls}>
                        <TouchableOpacity
                          style={styles.overlayPlayBtn}
                          onPress={handleToggleAvatarPlay}
                          activeOpacity={0.8}
                          accessibilityLabel={
                            avatarCompleted ? 'Replay sign' : avatarPlaying ? 'Pause' : 'Play'
                          }
                        >
                          <Ionicons
                            name={
                              avatarCompleted
                                ? 'refresh'
                                : avatarPlaying
                                  ? 'pause'
                                  : 'play'
                            }
                            size={16}
                            color="#FFFFFF"
                          />
                        </TouchableOpacity>

                        {!avatarCompleted ? (
                          <TouchableOpacity
                            style={styles.overlayIconBtn}
                            onPress={handleReplayAvatar}
                            activeOpacity={0.8}
                            accessibilityLabel="Replay sign"
                          >
                            <Ionicons name="refresh" size={14} color="#0F172A" />
                          </TouchableOpacity>
                        ) : null}

                        <View
                          style={styles.overlayScrubberHitbox}
                          onLayout={(e) => {
                            trackWidthRef.current = e.nativeEvent.layout.width;
                          }}
                          onStartShouldSetResponder={() => true}
                          onMoveShouldSetResponder={() => true}
                          onResponderTerminationRequest={() => false}
                          onResponderGrant={(e) => handleScrubTouch(e.nativeEvent.locationX, true)}
                          onResponderMove={(e) => handleScrubTouch(e.nativeEvent.locationX)}
                          onResponderRelease={(e) => handleScrubTouch(e.nativeEvent.locationX, true)}
                        >
                          <View style={styles.overlayProgressTrack}>
                            <View
                              style={[
                                styles.overlayProgressFill,
                                { width: `${Math.round(avatarProgress * 100)}%` },
                              ]}
                            />
                          </View>
                          <View
                            pointerEvents="none"
                            style={[
                              styles.overlayScrubThumb,
                              { left: `${Math.round(avatarProgress * 100)}%` },
                            ]}
                          />
                        </View>

                        <TouchableOpacity
                          style={styles.overlayChip}
                          onPress={handleCycleSpeed}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.overlayChipText}>
                            {formatSpeed(avatarSpeed)}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.overlayChip,
                            showSkeleton && styles.overlayChipActive,
                          ]}
                          onPress={() => setShowSkeleton((v) => !v)}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.overlayChipText,
                              showSkeleton && styles.overlayChipTextActive,
                            ]}
                          >
                            Skeleton
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  ) : null
                ) : <VideoPlayerCard
                  source={localAsset}
                  sourceUrl={cloudUrl}
                  height={SCREEN_W * 0.52}
                  guideText={sign.description}
                />}
              </View>

              {/* ── Description ───────────────────────────────── */}
              <ScrollView
                style={styles.descWrap}
                contentContainerStyle={{ paddingBottom: 24 }}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.descLabel}>Description</Text>
                <Text style={styles.desc}>{sign.description}</Text>
              </ScrollView>

              {/* ── Complete button (nếu có context học) ──── */}
              {onComplete && (
                <TouchableOpacity
                  style={styles.completeBtn}
                  onPress={() => { handleClose(); onComplete?.(); }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.completeBtnText}>Completed!</Text>
                </TouchableOpacity>
              )}

            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────
function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: color + '20', borderColor: color + '50' }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

function getDiffColor(d: string) {
  switch (d) {
    case 'Easy': return '#22C55E';
    case 'Medium': return '#F59E0B';
    case 'Hard': return '#EF4444';
    default: return COLORS.textSecondary;
  }
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.sm,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.lg,
    width: SCREEN_W - 32,
    maxHeight: SCREEN_H * 0.9,
    overflow: 'hidden',
    ...SHADOWS.glass,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  emojiWrap: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: COLORS.surfaceHighlight,
    justifyContent: 'center', alignItems: 'center',
  },
  emoji: { fontSize: 24 },
  title: { ...TYPOGRAPHY.headlineMedium, color: COLORS.text, fontSize: 20, lineHeight: 26 },
  pills: { flexDirection: 'row', gap: 6, marginTop: 4 },
  pill: {
    paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm, borderWidth: 1,
  },
  pillText: { ...TYPOGRAPHY.labelSmall, fontWeight: '600', fontSize: 10 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: COLORS.surfaceHighlight,
    justifyContent: 'center', alignItems: 'center',
  },

  // Segmented switcher & overlay controls
  segmentWrap: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 9,
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOWS.sm,
  },
  segmentTabDisabled: {
    opacity: 0.4,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  avatarStage: {
    height: SCREEN_W * 0.72,
    backgroundColor: '#F8FAFC',
    padding: 0,
    paddingBottom: 0,
    position: 'relative',
  },
  overlayControls: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.sm,
  },
  overlayPlayBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0EA5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageTopPills: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stagePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.sm,
  },
  stagePillBtnActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#7DD3FC',
  },
  stagePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  stagePillTextActive: {
    color: '#0284C7',
  },
  overlayScrubberHitbox: {
    flex: 1,
    height: 24,
    justifyContent: 'center',
    position: 'relative',
  },
  overlayProgressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  overlayProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#0EA5E9',
  },
  overlayScrubThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0EA5E9',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginLeft: -6,
    top: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  overlayChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  overlayChipActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#7DD3FC',
  },
  overlayChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  overlayChipTextActive: {
    color: '#0284C7',
  },
  playerWrap: {
    padding: SPACING.sm,
    paddingBottom: 4,
    backgroundColor: '#0D1117',
  },

  // Description
  descWrap: {
    padding: SPACING.sm,
    maxHeight: 110,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  descLabel: { ...TYPOGRAPHY.labelLarge, color: COLORS.text, marginBottom: 6 },
  desc: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, lineHeight: 20 },

  // Complete button
  completeBtn: {
    margin: SPACING.sm,
    marginTop: 4,
    backgroundColor: '#22C55E',
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  completeBtnText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFF',
    fontSize: 15,
  },
});
