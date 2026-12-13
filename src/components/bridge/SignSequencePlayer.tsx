import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ResizeMode, Video } from 'expo-av';
import type { BridgePlaybackSpeed, HearingReplyMessage } from '../../types/bridge.types';
import { getVideoAsset } from '../../utils/videoMap';
import { buildAvatarSequence, getAvatarSignMotion } from '../../data/avatarMotionCatalog';
import { SignAvatarPlayer } from '../avatar/SignAvatarPlayer';

const SPEEDS: readonly BridgePlaybackSpeed[] = [1, 0.75, 0.5, 0.25];

function formatSpeed(speed: BridgePlaybackSpeed): string {
  return speed === 1 ? '1.0x' : `${speed}x`;
}

export function BridgeButton({
  label,
  onPress,
  selected = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        selected && styles.selected,
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

export function SignSequencePlayer({
  message,
  initialFlip,
  onClose,
}: {
  message: HearingReplyMessage;
  initialFlip: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [pass, setPass] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<BridgePlaybackSpeed>(1);
  const [flipped, flip] = useState(initialFlip);
  const [failed, setFailed] = useState(false);
  const [explicitVideo, setExplicitVideo] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [loop, setLoop] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [stageProgress, setStageProgress] = useState(0);
  const [scrub, setScrub] = useState({ progress: 0, token: 0 });
  const trackWidthRef = useRef(0);
  const lastScrubTimeRef = useRef(0);
  const hasAnyAvatar = useMemo(
    () => message.tokens.some((t) => t.hasAvatarMotion),
    [message.tokens],
  );
  const hasAnyVideo = useMemo(
    () => message.tokens.some((t) => Boolean(getVideoAsset(t.signId)) || Boolean(t.remoteUri)),
    [message.tokens],
  );
  const [avatar, setAvatar] = useState(() => !hasAnyVideo && hasAnyAvatar);

  const token = message.tokens[index];
  const end = index >= message.tokens.length;
  const source =
    token &&
    (getVideoAsset(token.signId) || (token.remoteUri ? { uri: token.remoteUri } : null));
  const hasSource = Boolean(source);
  const useMotion = Boolean(token?.hasAvatarMotion && (avatar || !hasSource || failed));

  let start = index;
  let stop = index;
  if (avatar && token?.hasAvatarMotion) {
    while (start > 0 && message.tokens[start - 1].hasAvatarMotion) start--;
    while (stop < message.tokens.length && message.tokens[stop].hasAvatarMotion) stop++;
  } else if (useMotion && token) {
    stop = index + 1;
  }

  const avatarSequence = useMemo(
    () =>
      avatar && token?.hasAvatarMotion
        ? buildAvatarSequence(message.tokens.slice(start, stop))
        : [],
    [avatar, message.tokens, start, stop, Boolean(token?.hasAvatarMotion)],
  );

  const singleFallbackClip = useMemo(() => {
    if (!token || avatar || (hasSource && !failed)) return [];
    const motion = getAvatarSignMotion(token.signId) ?? getAvatarSignMotion(token.gloss);
    return motion ? [{ ...motion, nmmOverride: token.nmm }] : [];
  }, [token, avatar, hasSource, failed]);

  const sequence = avatar ? avatarSequence : singleFallbackClip;
  const seekSignal = useMemo(() => ({ index: index - start, token: pass }), [index, start, pass]);

  const spokenWords = useMemo(
    () => message.spokenEnglish.trim().split(/\s+/).filter(Boolean),
    [message.spokenEnglish],
  );
  const highlightedCount = end
    ? spokenWords.length
    : Math.max(1, Math.ceil(stageProgress * spokenWords.length));

  function seek(i: number) {
    setIndex(i);
    setPass((n) => n + 1);
    setFailed(false);
    setPlaying(true);
    setStageProgress(
      message.tokens.length > 0 ? Math.min(1, Math.max(0, i / message.tokens.length)) : 0,
    );
  }

  useEffect(() => {
    if (!playing || end || useMotion || (hasSource && !failed)) return;
    const timer = setTimeout(() => setIndex((i) => (i === index ? i + 1 : i)), 750 / speed);
    return () => clearTimeout(timer);
  }, [playing, end, useMotion, hasSource, failed, index, speed, pass]);

  useEffect(() => {
    setFailed(false);
    if (end) {
      setStageProgress(1);
    } else if (!useMotion && message.tokens.length > 0) {
      setStageProgress(index / message.tokens.length);
    }
  }, [index, end, useMotion, message.tokens.length]);

  const cycleSpeed = () => {
    setSpeed((prev) => {
      const idx = SPEEDS.indexOf(prev);
      return SPEEDS[(idx + 1) % SPEEDS.length];
    });
  };

  const handleScrubTouch = useCallback(
    (locationX: number, force = false) => {
      const w = trackWidthRef.current;
      if (w <= 0) return;
      const ratio = Math.max(0, Math.min(1, locationX / w));
      setStageProgress(ratio);
      if (!useMotion) return;
      const now = Date.now();
      if (!force && now - lastScrubTimeRef.current < 40) return;
      lastScrubTimeRef.current = now;
      const total = Math.max(1, message.tokens.length);
      const span = Math.max(1, stop - start);
      const localRatio = Math.max(0, Math.min(1, (ratio * total - start) / span));
      setScrub((prev) => ({ progress: localRatio, token: prev.token + 1 }));
    },
    [message.tokens.length, start, stop, useMotion],
  );

  return (
    <View style={[styles.player, flipped && styles.flipped]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topHeader}>
          <Text style={styles.heading}>Partner view</Text>
          <BridgeButton
            label="Flip 180°"
            selected={flipped}
            onPress={() => flip((v) => !v)}
          />
          <BridgeButton label="Close" onPress={onClose} />
        </View>

        {/* Clean 2-Tab Segmented Control: Video | Sign Avatar */}
        {hasAnyAvatar ? (
          <View style={styles.segmentBar}>
            <TouchableOpacity
              style={[
                styles.segmentTab,
                !avatar && styles.segmentTabActive,
                !hasAnyVideo && styles.segmentTabDisabled,
              ]}
              disabled={!hasAnyVideo}
              onPress={() => {
                setExplicitVideo(true);
                setAvatar(false);
                seek(end ? 0 : index);
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name="videocam-outline"
                size={15}
                color={!avatar ? '#0284C7' : '#64748B'}
              />
              <Text style={[styles.segmentText, !avatar && styles.segmentTextActive]}>
                Video
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.segmentTab, avatar && styles.segmentTabActive]}
              onPress={() => {
                setAvatar(true);
                seek(end ? 0 : index);
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name="body-outline"
                size={15}
                color={avatar ? '#0284C7' : '#64748B'}
              />
              <Text style={[styles.segmentText, avatar && styles.segmentTextActive]}>
                Sign Avatar
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.nmmBadge}>
          <Text style={styles.nmmText}>
            {token?.nmm.label || message.facialExpression || 'Neutral expression'}
          </Text>
        </View>

        {/* Main Viewport with Unified Floating Overlay Bar */}
        <View style={styles.stage}>
          {useMotion ? (
            <SignAvatarPlayer
              key={(avatar ? 'seq:' : 'one:') + start + ':' + stop}
              sequence={sequence}
              startIndex={index - start}
              seekSignal={seekSignal}
              scrubSignal={scrub}
              playing={playing}
              speed={speed}
              showSkeleton={showSkeleton}
              loop={avatar && loop}
              zoom={zoom}
              onTokenChange={(i) => setIndex(start + i)}
              onProgress={(localProgress) => {
                const total = Math.max(1, message.tokens.length);
                const overall = Math.max(
                  0,
                  Math.min(1, (start + localProgress * Math.max(1, stop - start)) / total),
                );
                setStageProgress((prev) =>
                  overall !== 0 && overall !== 1 && Math.abs(overall - prev) < 0.01 ? prev : overall,
                );
              }}
              onComplete={() => setIndex(stop)}
            />
          ) : source && !failed ? (
            <Video
              key={index + '-' + pass}
              source={source}
              style={StyleSheet.absoluteFill}
              isMuted
              useNativeControls={false}
              resizeMode={ResizeMode.CONTAIN}
              rate={speed}
              shouldPlay={playing}
              onError={() => {
                setFailed(true);
                if (!explicitVideo && token?.hasAvatarMotion) setAvatar(true);
              }}
              onPlaybackStatusUpdate={(status) => {
                if (!status.isLoaded) return;
                if (status.durationMillis && status.durationMillis > 0 && message.tokens.length > 0) {
                  const clipFrac = status.positionMillis / status.durationMillis;
                  setStageProgress(
                    Math.max(0, Math.min(1, (index + clipFrac) / message.tokens.length)),
                  );
                }
                if (status.didJustFinish) {
                  setIndex((i) => (i === index ? i + 1 : i));
                }
              }}
            />
          ) : (
            <>
              <Text style={styles.word}>{end ? 'Sequence complete' : token.gloss}</Text>
              {!end ? (
                <Text style={styles.label}>
                  {token.isFingerspelled
                    ? 'Letter ' + token.gloss + ' (Visual Guide)'
                    : 'Video unavailable'}
                </Text>
              ) : null}
            </>
          )}

          {/* Top-Right Compact Stage Pills (Loop & Zoom) */}
          {useMotion ? (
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
                <Text style={[styles.stagePillText, loop && styles.stagePillTextActive]}>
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
                <Text style={[styles.stagePillText, zoom && styles.stagePillTextActive]}>
                  Zoom
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Bottom Floating Overlay Controls */}
          <View style={styles.overlayControls}>
            <TouchableOpacity
              style={styles.overlayPlayBtn}
              onPress={() => (end ? seek(0) : setPlaying((p) => !p))}
              activeOpacity={0.85}
              accessibilityLabel={end ? 'Replay' : playing ? 'Pause' : 'Play'}
            >
              <Ionicons
                name={end ? 'refresh' : playing ? 'pause' : 'play'}
                size={16}
                color="#FFFFFF"
              />
            </TouchableOpacity>

            {!end ? (
              <TouchableOpacity
                style={styles.overlayIconBtn}
                onPress={() => seek(0)}
                activeOpacity={0.8}
                accessibilityLabel="Replay sequence"
              >
                <Ionicons name="refresh" size={14} color="#0F172A" />
              </TouchableOpacity>
            ) : null}

            <View
              style={styles.overlayScrubberHitbox}
              onLayout={(e) => {
                trackWidthRef.current = e.nativeEvent.layout.width;
              }}
              onStartShouldSetResponder={() => useMotion}
              onMoveShouldSetResponder={() => useMotion}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(e) => handleScrubTouch(e.nativeEvent.locationX, true)}
              onResponderMove={(e) => handleScrubTouch(e.nativeEvent.locationX)}
              onResponderRelease={(e) => handleScrubTouch(e.nativeEvent.locationX, true)}
            >
              <View style={styles.overlayProgressTrack}>
                <View
                  style={[
                    styles.overlayProgressFill,
                    { width: `${Math.round(stageProgress * 100)}%` },
                  ]}
                />
              </View>
              {useMotion ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.overlayScrubThumb,
                    { left: `${Math.round(stageProgress * 100)}%` },
                  ]}
                />
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.overlayChip}
              onPress={cycleSpeed}
              activeOpacity={0.8}
            >
              <Text style={styles.overlayChipText}>{formatSpeed(speed)}</Text>
            </TouchableOpacity>

            {useMotion ? (
              <TouchableOpacity
                style={[styles.overlayChip, showSkeleton && styles.overlayChipActive]}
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
            ) : null}
          </View>
        </View>

        {/* Progressive Full-Sentence Display */}
        {spokenWords.length > 0 ? (
          <View style={[styles.sentenceCard, end && styles.sentenceCardDone]}>
            <View style={styles.sentenceCardHeader}>
              <Text style={styles.sentenceCardLabel}>
                {end ? 'Translation complete' : 'Translating sentence'}
              </Text>
              <View style={[styles.sentenceStatusPill, end && styles.sentenceStatusPillDone]}>
                <Text
                  style={[
                    styles.sentenceStatusText,
                    end && styles.sentenceStatusTextDone,
                  ]}
                >
                  {end ? 'Complete' : `${Math.round(stageProgress * 100)}%`}
                </Text>
              </View>
            </View>
            <Text style={styles.sentenceParagraph}>
              {spokenWords.map((word, wi) => {
                const isDone = end;
                const isCurrent = !end && wi === highlightedCount - 1;
                const isRevealed = !end && wi < highlightedCount - 1;
                return (
                  <Text
                    key={`${wi}-${word}`}
                    style={
                      isDone
                        ? styles.wordDone
                        : isCurrent
                          ? styles.wordActive
                          : isRevealed
                            ? styles.wordRevealed
                            : styles.wordPending
                    }
                  >
                    {word}
                    {wi < spokenWords.length - 1 ? ' ' : ''}
                  </Text>
                );
              })}
            </Text>
          </View>
        ) : null}

        {/* Gloss Timeline Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.timelineRow}
        >
          {message.tokens.map((t, i) => (
            <BridgeButton
              key={i}
              label={t.gloss}
              selected={index === i}
              onPress={() => seek(i)}
            />
          ))}
        </ScrollView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  player: { flex: 1, backgroundColor: '#FFFFFF' },
  flipped: { transform: [{ rotate: '180deg' }] },
  content: { padding: 18, gap: 12, flexGrow: 1, justifyContent: 'center' },
  topHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { fontSize: 20, fontWeight: '700', color: '#0F172A', flex: 1 },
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
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentTabDisabled: { opacity: 0.4 },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  segmentTextActive: { color: '#0284C7', fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nmmBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E0F2FE',
    borderColor: '#BAE6FD',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  nmmText: { fontSize: 12, fontWeight: '700', color: '#0369A1' },
  sentenceCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  sentenceCardDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  sentenceCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sentenceCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sentenceStatusPill: {
    backgroundColor: '#E0F2FE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sentenceStatusPillDone: {
    backgroundColor: '#D1FAE5',
  },
  sentenceStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  sentenceStatusTextDone: {
    color: '#059669',
  },
  sentenceParagraph: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
  },
  wordPending: {
    color: '#94A3B8',
  },
  wordRevealed: {
    color: '#0F172A',
    fontWeight: '700',
  },
  wordActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
  wordDone: {
    color: '#065F46',
    fontWeight: '700',
  },
  stage: {
    height: 290,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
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
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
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
  word: { fontSize: 30, fontWeight: '700', color: '#0F172A' },
  label: { color: '#0C4A6E', fontWeight: '600' },
  button: {
    minHeight: 38,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  selected: { backgroundColor: '#E0F2FE', borderColor: '#0EA5E9', borderWidth: 1 },
});
