import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVPlaybackStatus, ResizeMode, Video } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';
import { useRunOnJS, useSharedValue } from 'react-native-worklets-core';

import { ROLEPLAY_THUMBNAILS } from '../assets/illustrations';
import { ROLEPLAY_SCENARIOS, RoleplayScenario } from '../data/roleplayScenarios';
import { getSignsByCategory } from '../services/dictionary.service';
import { getVideoAsset } from '../utils/videoMap';
import { FLOATS_PER_FRAME, trimIdleHandFrames } from '../ml/islrContract';
import { useOnDeviceIslr } from '../ml/useOnDeviceIslr';
import { LiveCameraHud, type LiveCameraHudHandle } from '../components/camera/LiveCameraHud';
import { Sign } from '../types/data.types';
import { COMPLETED_ROLEPLAY_STORAGE_KEY } from './RoleplayHubScreen';
import { useProgress } from '../hooks/useProgress';

type ReplyMode = 'camera' | 'gloss';
type CaptureState =
  | { kind: 'idle' }
  | { kind: 'waiting_hand' }
  | { kind: 'recording'; progress: number; frameCount: number }
  | { kind: 'evaluating' }
  | { kind: 'feedback'; passed: boolean; message: string };

const RECORD_DURATION_MS = 2200;
const MAX_FRAMES = 80;
const MIN_EARLY_STOP_FRAMES = 10;

function normalizeToken(val: string): string {
  return val.toLowerCase().replace(/^asl_/, '').replace(/[^a-z0-9]/g, '');
}

function remapDemoPredictedLabel(label: string): string {
  return label.trim().toLowerCase() === 'hesheit' ? 'go' : label;
}

export const RoleplaySessionScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const isFocused = useIsFocused();
  const { recordRoleplayCompletion } = useProgress();
  const [earnedXpSummary, setEarnedXpSummary] = useState(0);

  const scenarioId: string | undefined = route.params?.scenarioId;
  const scenario: RoleplayScenario = useMemo(
    () =>
      ROLEPLAY_SCENARIOS.find((s) => s.id === scenarioId) ?? ROLEPLAY_SCENARIOS[0],
    [scenarioId],
  );

  // Dictionary video map for NPC playback
  const [signsMap, setSignsMap] = useState<Record<string, Sign>>({});
  const [signsLoading, setSignsLoading] = useState(true);
  const [npcBuffering, setNpcBuffering] = useState(false);
  const [turnIndex, setTurnIndex] = useState(0);
  const [npcClipIndex, setNpcClipIndex] = useState(0);
  const [replyMode, setReplyMode] = useState<ReplyMode>('camera');
  const [showHint, setShowHint] = useState(false);

  // Completion & scoring state
  const [hasStarted, setHasStarted] = useState(false);
  const [turnsPassed, setTurnsPassed] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  // Gloss builder state
  const [selectedGloss, setSelectedGloss] = useState<string[]>([]);
  const [glossFeedback, setGlossFeedback] = useState<{
    passed: boolean;
    message: string;
  } | null>(null);

  // Camera & on-device ISLR
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const format = useCameraFormat(device, [
    { videoResolution: { width: 640, height: 480 } },
    { fps: 30 },
  ]);
  const { modelState, pluginReady, extractLandmarks, evaluateSequence } =
    useOnDeviceIslr();

  const [captureState, setCaptureState] = useState<CaptureState>({ kind: 'idle' });
  const liveHudRef = useRef<LiveCameraHudHandle | null>(null);
  const isRecordingSV = useSharedValue(false);
  const recordedFramesRef = useRef<Float32Array[]>([]);
  const captureKindRef = useRef<CaptureState['kind']>('idle');
  const fpsCounterRef = useRef<{ frames: number; windowStart: number; fps: number }>({
    frames: 0,
    windowStart: Date.now(),
    fps: 0,
  });
  const npcVideoRef = useRef<Video | null>(null);

  useEffect(() => {
    captureKindRef.current = captureState.kind;
  }, [captureState.kind]);

  useEffect(() => {
    let mounted = true;
    getSignsByCategory()
      .then((signs) => {
        if (!mounted) return;
        const map: Record<string, Sign> = {};
        for (const s of signs) {
          map[s.id.toLowerCase()] = s;
        }
        setSignsMap(map);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setSignsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const currentTurn = scenario.turns[turnIndex] ?? scenario.turns[0];
  const acceptedSet = useMemo(() => {
    const ids = currentTurn.acceptedSignIds ?? [currentTurn.targetSignId];
    return new Set(ids.map((id) => normalizeToken(id)));
  }, [currentTurn]);

  const keyPracticeSigns = useMemo(() => {
    const raw = scenario.turns.flatMap((t) => [t.targetSignId, ...t.npcSignIds]);
    return Array.from(new Set(raw.map((id) => id.trim().toUpperCase()).filter(Boolean)));
  }, [scenario.turns]);

  useEffect(() => {
    setHasStarted(false);
    setTurnIndex(0);
    setTurnsPassed(0);
    setEarnedXpSummary(0);
    setSessionCompleted(false);
  }, [scenario.id]);

  useEffect(() => {
    setNpcClipIndex(0);
    setNpcBuffering(false);
    setShowHint(false);
    setSelectedGloss([]);
    setGlossFeedback(null);
    isRecordingSV.value = false;
    recordedFramesRef.current = [];
    setCaptureState({ kind: 'idle' });
  }, [turnIndex, scenario.id, isRecordingSV]);

  useEffect(() => {
    if (!isFocused) {
      isRecordingSV.value = false;
      recordedFramesRef.current = [];
      liveHudRef.current?.reset();
      setCaptureState({ kind: 'idle' });
    }
  }, [isFocused, isRecordingSV]);

  const activeNpcSignId =
    currentTurn.npcSignIds[npcClipIndex] ?? currentTurn.npcSignIds[0];

  // Prefer instant offline local .mp4 when bundled, fallback to verified Cloudinary URL (morning, water)
  const activeNpcSource = useMemo(() => {
    const localAsset = getVideoAsset(activeNpcSignId);
    if (localAsset) return localAsset;
    const cloudUrl = signsMap[activeNpcSignId.toLowerCase()]?.videoURL;
    if (cloudUrl) return { uri: cloudUrl };
    return null;
  }, [activeNpcSignId, signsMap]);

  const handleNpcPlaybackStatus = useCallback(
    (status: AVPlaybackStatus) => {
      if (!status.isLoaded) return;
      setNpcBuffering(Boolean(status.isBuffering && !status.isPlaying));
      if (status.didJustFinish && currentTurn.npcSignIds.length > 1) {
        setNpcClipIndex((prev) => (prev + 1) % currentTurn.npcSignIds.length);
      }
    },
    [currentTurn.npcSignIds.length],
  );

  const handleReplayNpc = useCallback(async () => {
    setNpcClipIndex(0);
    try {
      await npcVideoRef.current?.replayAsync();
    } catch {
      // Ignore if unmounted
    }
  }, []);

  const handleWorkletFrame = useRunOnJS(
    (
      hasLeftHand: boolean,
      hasRightHand: boolean,
      luma: number,
      isMirrored: boolean,
      frameWidth: number,
      frameHeight: number,
      leftHandPoints: number[],
      rightHandPoints: number[],
      capturedCoords: number[] | null,
    ) => {
      const now = Date.now();
      const tracker = fpsCounterRef.current;
      tracker.frames += 1;
      const elapsed = now - tracker.windowStart;
      if (elapsed >= 500) {
        tracker.fps = (tracker.frames * 1000) / elapsed;
        tracker.frames = 0;
        tracker.windowStart = now;
      }

      const hasHands = hasLeftHand || hasRightHand;
      const currentKind = captureKindRef.current;

      // Hands-free trigger: start recording automatically as soon as user brings hand into frame
      if (currentKind === 'waiting_hand' && hasHands) {
        recordedFramesRef.current = [];
        if (capturedCoords !== null && capturedCoords.length === FLOATS_PER_FRAME) {
          recordedFramesRef.current.push(new Float32Array(capturedCoords));
        }
        captureKindRef.current = 'recording';
        setCaptureState({
          kind: 'recording',
          progress: 0,
          frameCount: recordedFramesRef.current.length,
        });
      } else if (
        currentKind === 'recording' &&
        capturedCoords !== null &&
        capturedCoords.length === FLOATS_PER_FRAME &&
        recordedFramesRef.current.length < MAX_FRAMES
      ) {
        recordedFramesRef.current.push(new Float32Array(capturedCoords));
      }

      liveHudRef.current?.updateSnapshot({
        hasFrame: true,
        hasLeftHand,
        hasRightHand,
        luma,
        isMirrored,
        frameWidth,
        frameHeight,
        leftHandPoints,
        rightHandPoints,
        fps: tracker.fps,
      });
    },
    [],
  );

  const frameProcessor = useFrameProcessor(
    (frame) => {
      'worklet';
      const buf = new Float32Array(FLOATS_PER_FRAME);
      const meta = extractLandmarks(frame, buf);
      if (!meta) return;

      const shouldCapture = isRecordingSV.value;
      handleWorkletFrame(
        meta.hasLeftHand,
        meta.hasRightHand,
        meta.luma,
        meta.isMirrored,
        meta.frameWidth,
        meta.frameHeight,
        meta.leftHandPoints,
        meta.rightHandPoints,
        shouldCapture ? Array.from(buf) : null,
      );
    },
    [extractLandmarks, isRecordingSV, handleWorkletFrame],
  );

  useEffect(() => {
    if (captureState.kind !== 'recording') return;
    const startMs = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - startMs;
      const pct = Math.min(1, elapsed / RECORD_DURATION_MS);
      setCaptureState({
        kind: 'recording',
        progress: pct,
        frameCount: recordedFramesRef.current.length,
      });
      if (elapsed >= RECORD_DURATION_MS) {
        clearInterval(timer);
        isRecordingSV.value = false;
        setCaptureState({ kind: 'evaluating' });
      }
    }, 60);
    return () => clearInterval(timer);
  }, [captureState.kind, isRecordingSV]);

  useEffect(() => {
    if (captureState.kind !== 'evaluating') return;
    const rawFrames = recordedFramesRef.current;
    if (rawFrames.length === 0) {
      setCaptureState({
        kind: 'feedback',
        passed: false,
        message: 'No frames captured. Bring your hands into frame and retry.',
      });
      return;
    }

    const trimmed = trimIdleHandFrames(rawFrames);
    // Use Practice-tuned thresholds for known prompt replies
    const result = evaluateSequence(trimmed, {
      minConfidence: 0.40,
      minMargin: 0.08,
    });
    if (!result) {
      setCaptureState({
        kind: 'feedback',
        passed: false,
        message: 'Offline AI model is still initializing. Try again shortly.',
      });
      return;
    }

    if (result.accepted) {
      const mappedLabel = remapDemoPredictedLabel(result.prediction.label);
      const normPred = normalizeToken(mappedLabel);
      const confPct = Math.round(result.prediction.confidence * 100);
      if (acceptedSet.has(normPred)) {
        setTurnsPassed((prev) => prev + 1);
        setCaptureState({
          kind: 'feedback',
          passed: true,
          message: `Great reply! Recognized "${mappedLabel}" (${confPct}%).`,
        });
      } else {
        setCaptureState({
          kind: 'feedback',
          passed: false,
          message: `Detected "${mappedLabel}" (${confPct}%). Expected "${currentTurn.targetSignId.toUpperCase()}".`,
        });
      }
      return;
    }

    const bestLabel = result.bestGuess?.label
      ? remapDemoPredictedLabel(result.bestGuess.label)
      : undefined;
    const bestPct = Math.round(result.confidence * 100);
    setCaptureState({
      kind: 'feedback',
      passed: false,
      message:
        result.reason === 'no_hands'
          ? 'No hands detected. Keep hands centered and try again.'
          : result.reason === 'low_motion'
            ? 'Too little motion detected. Perform the full sign smoothly.'
            : bestLabel
              ? `Closest guess was "${bestLabel}" (${bestPct}%). Tap "Need a hint?" or try again.`
              : `Not clear enough (${bestPct}%). Tap "Need a hint?" or try again.`,
    });
  }, [captureState.kind, evaluateSequence, acceptedSet, currentTurn.targetSignId]);

  const handleStartWaitingForHand = () => {
    if (modelState !== 'loaded' || !pluginReady) return;
    recordedFramesRef.current = [];
    isRecordingSV.value = true;
    captureKindRef.current = 'waiting_hand';
    setCaptureState({ kind: 'waiting_hand' });
  };

  const handleCancelCapture = () => {
    isRecordingSV.value = false;
    recordedFramesRef.current = [];
    captureKindRef.current = 'idle';
    setCaptureState({ kind: 'idle' });
  };

  const handleFinishEarly = () => {
    isRecordingSV.value = false;
    setCaptureState({ kind: 'evaluating' });
  };

  const handleCheckGloss = () => {
    if (selectedGloss.length === 0) return;
    const matchesOrder =
      selectedGloss.length === currentTurn.expectedGlossOrder.length &&
      selectedGloss.every(
        (tok, idx) => tok === currentTurn.expectedGlossOrder[idx],
      );

    if (matchesOrder) {
      setTurnsPassed((prev) => prev + 1);
      setGlossFeedback({
        passed: true,
        message: `Clean ASL order: ${selectedGloss.join(' ')}`,
      });
    } else {
      setGlossFeedback({
        passed: false,
        message: `Expected: ${currentTurn.expectedGlossOrder.join(' → ')}. Adjust chip order or check the hint.`,
      });
    }
  };

  const handleAdvanceTurn = async () => {
    if (turnIndex + 1 < scenario.turns.length) {
      setTurnIndex((prev) => prev + 1);
      return;
    }

    const ratio = scenario.turns.length > 0 ? turnsPassed / scenario.turns.length : 0;
    const earnedXp = turnsPassed >= scenario.turns.length
      ? scenario.xpReward
      : Math.round(ratio * scenario.xpReward);
    setEarnedXpSummary(earnedXp);
    setSessionCompleted(true);

    if (earnedXp > 0) {
      void recordRoleplayCompletion(scenario.id, earnedXp);
    }

    try {
      if (turnsPassed > 0) {
        const raw = await AsyncStorage.getItem(COMPLETED_ROLEPLAY_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as unknown) : [];
        const existing = Array.isArray(parsed)
          ? parsed.filter((v): v is string => typeof v === 'string')
          : [];
        if (!existing.includes(scenario.id)) {
          await AsyncStorage.setItem(
            COMPLETED_ROLEPLAY_STORAGE_KEY,
            JSON.stringify([...existing, scenario.id]),
          );
        }
      }
    } catch {
      // Non-blocking persistence
    }
  };

  const handleRestartScenario = () => {
    setTurnIndex(0);
    setTurnsPassed(0);
    setEarnedXpSummary(0);
    setSessionCompleted(false);
  };

  const turnPassedCurrent =
    (captureState.kind === 'feedback' && captureState.passed) ||
    Boolean(glossFeedback?.passed);

  const cameraActive =
    isFocused &&
    hasStarted &&
    !sessionCompleted &&
    replyMode === 'camera' &&
    hasPermission &&
    Boolean(device);

  if (!hasStarted && !sessionCompleted) {
    const heroImage = ROLEPLAY_THUMBNAILS[scenario.id];
    const isBeginner = scenario.difficulty === 'Beginner';

    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.75}
          >
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Scenario Briefing</Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.introScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.introCard}>
            {heroImage ? (
              <Image
                source={heroImage}
                style={styles.introBanner}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.introBannerFallback}>
                <Ionicons name={scenario.iconName} size={40} color="#0284C7" />
              </View>
            )}

            <View style={styles.introPillsRow}>
              <View
                style={[
                  styles.introPill,
                  isBeginner ? styles.introPillEmerald : styles.introPillSky,
                ]}
              >
                <Text
                  style={[
                    styles.introPillText,
                    { color: isBeginner ? '#047857' : '#0284C7' },
                  ]}
                >
                  {scenario.difficulty}
                </Text>
              </View>
              <View style={styles.introPillNeutral}>
                <Ionicons name="chatbubbles-outline" size={13} color="#475569" />
                <Text style={styles.introPillNeutralText}>
                  {scenario.turns.length} Turns
                </Text>
              </View>
              <View style={styles.introPillNeutral}>
                <Ionicons name="sparkles-outline" size={13} color="#0284C7" />
                <Text style={[styles.introPillNeutralText, { color: '#0284C7' }]}>
                  +{scenario.xpReward} XP
                </Text>
              </View>
            </View>

            <Text style={styles.introTitle}>{scenario.title}</Text>
            <Text style={styles.introSubtitle}>{scenario.subtitle}</Text>

            <View style={styles.introSection}>
              <Text style={styles.introSectionLabel}>KEY SIGNS IN THIS SCENE</Text>
              <View style={styles.chipsWrap}>
                {keyPracticeSigns.map((signWord) => (
                  <View key={signWord} style={styles.introSignChip}>
                    <Text style={styles.introSignChipText}>{signWord}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.introSection}>
              <Text style={styles.introSectionLabel}>HOW IT WORKS</Text>
              <View style={styles.introStepsList}>
                <View style={styles.introStepRow}>
                  <View style={styles.introStepIcon}>
                    <Ionicons name="videocam-outline" size={16} color="#0284C7" />
                  </View>
                  <Text style={styles.introStepText}>
                    Watch your partner sign each line with synchronized ASL gloss.
                  </Text>
                </View>
                <View style={styles.introStepRow}>
                  <View style={styles.introStepIcon}>
                    <Ionicons name="hand-left-outline" size={16} color="#0284C7" />
                  </View>
                  <Text style={styles.introStepText}>
                    Reply using the offline AI Camera or arrange chips in Gloss Builder.
                  </Text>
                </View>
                <View style={styles.introStepRow}>
                  <View style={styles.introStepIcon}>
                    <Ionicons name="trophy-outline" size={16} color="#0284C7" />
                  </View>
                  <Text style={styles.introStepText}>
                    Complete all {scenario.turns.length} turns to unlock your XP reward.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>

        <View style={styles.introFooter}>
          <TouchableOpacity
            style={styles.introStartBtn}
            onPress={() => setHasStarted(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.introStartBtnText}>OK, Start Roleplay</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (sessionCompleted) {
    const accuracyPct = Math.round(
      (Math.min(turnsPassed, scenario.turns.length) / scenario.turns.length) * 100,
    );
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconCircle}>
              <Ionicons name="checkmark-done" size={32} color="#10B981" />
            </View>
            <Text style={styles.summaryTitle}>Scenario Complete</Text>
            <Text style={styles.summarySubtitle}>{scenario.title}</Text>

            <View style={styles.summaryStatsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>
                  {Math.min(turnsPassed, scenario.turns.length)}/{scenario.turns.length}
                </Text>
                <Text style={styles.statLabel}>Turns Passed</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{accuracyPct}%</Text>
                <Text style={styles.statLabel}>Accuracy</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#0284C7' }]}>
                  +{earnedXpSummary}
                </Text>
                <Text style={styles.statLabel}>XP Earned</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleRestartScenario}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh" size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Try Again</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryBtnText}>Back to Scenarios</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Progress Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <Ionicons name="close" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {scenario.title}
          </Text>
          <View style={styles.progressSegmentsRow}>
            {scenario.turns.map((t, idx) => (
              <View
                key={t.id}
                style={[
                  styles.progressSegment,
                  idx <= turnIndex && styles.progressSegmentActive,
                ]}
              />
            ))}
          </View>
        </View>

        <Text style={styles.turnCounter}>
          Turn {turnIndex + 1}/{scenario.turns.length}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* NPC Dialogue Stage */}
        <View style={styles.card}>
          <View style={styles.npcHeaderRow}>
            <View style={styles.npcTag}>
              <Ionicons name="person-circle-outline" size={15} color="#0284C7" />
              <Text style={styles.npcTagText}>
                Partner Signs ({npcClipIndex + 1}/{currentTurn.npcSignIds.length}) ·{' '}
                {currentTurn.stepTitle}
              </Text>
            </View>
            <TouchableOpacity style={styles.replayBtn} onPress={handleReplayNpc}>
              <Ionicons name="refresh" size={14} color="#0284C7" />
              <Text style={styles.replayText}>Replay All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.npcVideoBox}>
            {activeNpcSource ? (
              <Video
                ref={npcVideoRef}
                key={`${currentTurn.id}-${activeNpcSignId}-${npcClipIndex}`}
                source={activeNpcSource}
                style={StyleSheet.absoluteFill}
                resizeMode={ResizeMode.COVER}
                shouldPlay
                isMuted
                isLooping={currentTurn.npcSignIds.length === 1}
                onPlaybackStatusUpdate={handleNpcPlaybackStatus}
                onError={() => {
                  if (currentTurn.npcSignIds.length > 1) {
                    setNpcClipIndex((prev) => (prev + 1) % currentTurn.npcSignIds.length);
                  }
                }}
              />
            ) : signsLoading ? (
              <View style={styles.videoPlaceholder}>
                <ActivityIndicator size="small" color="#0EA5E9" />
                <Text style={styles.helperText}>Loading reference video...</Text>
              </View>
            ) : (
              <View style={styles.videoPlaceholder}>
                <Ionicons name="videocam-off-outline" size={28} color="#94A3B8" />
                <Text style={styles.helperText}>
                  Video unavailable offline for "{activeNpcSignId}"
                </Text>
              </View>
            )}

            {npcBuffering ? (
              <View style={styles.bufferingBadge}>
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            ) : null}

            {/* Interactive word pills bottom overlay (tap any sign to replay it) */}
            <View style={styles.npcClipPills}>
              {currentTurn.npcSignIds.map((sid, idx) => (
                <TouchableOpacity
                  key={`${sid}-${idx}`}
                  onPress={() => setNpcClipIndex(idx)}
                  activeOpacity={0.85}
                  style={[
                    styles.npcClipPill,
                    idx === npcClipIndex && styles.npcClipPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.npcClipPillText,
                      idx === npcClipIndex && styles.npcClipPillTextActive,
                    ]}
                  >
                    {idx + 1}. {sid.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Text style={styles.npcSubtitle}>{currentTurn.npcEnglishLine}</Text>
          <View style={styles.glossPill}>
            <Text style={styles.glossPillText}>ASL Gloss: {currentTurn.npcAslGloss}</Text>
          </View>
        </View>

        {/* User Reply Stage */}
        <View style={styles.card}>
          <Text style={styles.replyPrompt}>{currentTurn.userPrompt}</Text>

          {/* Clean 2-Mode Switcher */}
          <View style={styles.modeTrack}>
            <TouchableOpacity
              style={[
                styles.modeTab,
                replyMode === 'camera' && styles.modeTabActive,
              ]}
              onPress={() => setReplyMode('camera')}
            >
              <Ionicons
                name="videocam-outline"
                size={15}
                color={replyMode === 'camera' ? '#0284C7' : '#475569'}
              />
              <Text
                style={[
                  styles.modeTabText,
                  replyMode === 'camera' && styles.modeTabTextActive,
                ]}
              >
                Sign with Camera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeTab, replyMode === 'gloss' && styles.modeTabActive]}
              onPress={() => setReplyMode('gloss')}
            >
              <Ionicons
                name="grid-outline"
                size={15}
                color={replyMode === 'gloss' ? '#0284C7' : '#475569'}
              />
              <Text
                style={[
                  styles.modeTabText,
                  replyMode === 'gloss' && styles.modeTabTextActive,
                ]}
              >
                Build Gloss
              </Text>
            </TouchableOpacity>
          </View>

          {replyMode === 'camera' ? (
            <View style={{ gap: 10 }}>
              <View style={styles.cameraStage}>
                {!hasPermission ? (
                  <View style={styles.cameraFallback}>
                    <Ionicons name="camera-outline" size={32} color="#0EA5E9" />
                    <Text style={styles.helperText}>
                      Allow camera permission to sign your reply offline.
                    </Text>
                    <TouchableOpacity
                      style={styles.smallPrimaryBtn}
                      onPress={requestPermission}
                    >
                      <Text style={styles.smallPrimaryBtnText}>Grant Permission</Text>
                    </TouchableOpacity>
                  </View>
                ) : !device ? (
                  <View style={styles.cameraFallback}>
                    <Text style={styles.helperText}>Front camera unavailable.</Text>
                  </View>
                ) : (
                  <View style={StyleSheet.absoluteFill}>
                    <Camera
                      style={StyleSheet.absoluteFill}
                      device={device}
                      format={format}
                      fps={30}
                      isActive={cameraActive}
                      pixelFormat="yuv"
                      resizeMode="cover"
                      frameProcessor={frameProcessor}
                    />
                    <LiveCameraHud
                      ref={liveHudRef}
                      facing="front"
                      active={cameraActive}
                      statusText={
                        captureState.kind === 'waiting_hand'
                          ? 'Raise hand to begin...'
                          : captureState.kind === 'recording'
                            ? `Recording (${captureState.frameCount})`
                            : captureState.kind === 'evaluating'
                              ? 'Evaluating...'
                              : 'Offline AI'
                      }
                    />

                    {captureState.kind === 'waiting_hand' ? (
                      <View style={styles.waitingBanner} pointerEvents="none">
                        <Ionicons name="hand-left-outline" size={16} color="#FFFFFF" />
                        <Text style={styles.waitingBannerText}>
                          Bring your hand into frame to auto-start
                        </Text>
                      </View>
                    ) : null}

                    {captureState.kind === 'recording' ? (
                      <View style={styles.recBarWrap}>
                        <View style={styles.recBarTrack}>
                          <View
                            style={[
                              styles.recBarFill,
                              { width: `${Math.round(captureState.progress * 100)}%` },
                            ]}
                          />
                        </View>
                      </View>
                    ) : null}
                  </View>
                )}
              </View>

              {captureState.kind === 'feedback' ? (
                <View
                  style={[
                    styles.feedbackBox,
                    captureState.passed ? styles.feedbackSuccess : styles.feedbackWarn,
                  ]}
                >
                  <Ionicons
                    name={captureState.passed ? 'checkmark-circle' : 'alert-circle'}
                    size={18}
                    color={captureState.passed ? '#047857' : '#B45309'}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: captureState.passed ? '#047857' : '#B45309' },
                    ]}
                  >
                    {captureState.message}
                  </Text>
                </View>
              ) : null}

              {captureState.kind === 'waiting_hand' ? (
                <TouchableOpacity
                  style={styles.cancelCaptureBtn}
                  onPress={handleCancelCapture}
                  activeOpacity={0.85}
                >
                  <Ionicons name="close-circle-outline" size={17} color="#0F172A" />
                  <Text style={styles.cancelCaptureText}>Cancel Waiting</Text>
                </TouchableOpacity>
              ) : captureState.kind === 'recording' &&
                captureState.frameCount >= MIN_EARLY_STOP_FRAMES ? (
                <TouchableOpacity
                  style={styles.doneEarlyBtn}
                  onPress={handleFinishEarly}
                  activeOpacity={0.85}
                >
                  <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Done Signing</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    (captureState.kind === 'recording' ||
                      captureState.kind === 'evaluating' ||
                      modelState !== 'loaded' ||
                      !pluginReady) &&
                      styles.btnDisabled,
                  ]}
                  onPress={handleStartWaitingForHand}
                  disabled={
                    captureState.kind === 'recording' ||
                    captureState.kind === 'evaluating' ||
                    modelState !== 'loaded' ||
                    !pluginReady
                  }
                  activeOpacity={0.85}
                >
                  {captureState.kind === 'evaluating' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="videocam" size={17} color="#FFFFFF" />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {modelState !== 'loaded'
                      ? 'Loading AI Model...'
                      : captureState.kind === 'recording'
                        ? 'Recording Sign...'
                        : captureState.kind === 'evaluating'
                          ? 'Evaluating...'
                          : captureState.kind === 'feedback'
                            ? 'Try Again (Auto-Start)'
                            : 'Start Signing (Auto-Start)'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <View style={styles.answerDropzone}>
                {selectedGloss.length === 0 ? (
                  <Text style={styles.helperText}>
                    Tap gloss chips below to form your ASL reply...
                  </Text>
                ) : (
                  <View style={styles.chipsWrap}>
                    {selectedGloss.map((tok, idx) => (
                      <TouchableOpacity
                        key={`sel-${tok}-${idx}`}
                        style={styles.selectedChip}
                        onPress={() =>
                          setSelectedGloss((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Text style={styles.selectedChipText}>{tok}</Text>
                        <Ionicons name="close" size={13} color="#0284C7" />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.chipsWrap}>
                {currentTurn.glossChipPool.map((tok) => {
                  const used = selectedGloss.includes(tok);
                  return (
                    <TouchableOpacity
                      key={`pool-${tok}`}
                      disabled={used}
                      style={[styles.poolChip, used && styles.poolChipUsed]}
                      onPress={() => {
                        setGlossFeedback(null);
                        setSelectedGloss((prev) => [...prev, tok]);
                      }}
                    >
                      <Text
                        style={[
                          styles.poolChipText,
                          used && { color: '#94A3B8' },
                        ]}
                      >
                        {tok}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {glossFeedback ? (
                <View
                  style={[
                    styles.feedbackBox,
                    glossFeedback.passed ? styles.feedbackSuccess : styles.feedbackWarn,
                  ]}
                >
                  <Ionicons
                    name={glossFeedback.passed ? 'checkmark-circle' : 'alert-circle'}
                    size={18}
                    color={glossFeedback.passed ? '#047857' : '#B45309'}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: glossFeedback.passed ? '#047857' : '#B45309' },
                    ]}
                  >
                    {glossFeedback.message}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  selectedGloss.length === 0 && styles.btnDisabled,
                ]}
                onPress={handleCheckGloss}
                disabled={selectedGloss.length === 0}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Check ASL Reply</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Inline Helper & Next Turn */}
          <View style={styles.footerActions}>
            <TouchableOpacity
              style={styles.hintToggleBtn}
              onPress={() => setShowHint((v) => !v)}
            >
              <Ionicons name="bulb-outline" size={15} color="#0284C7" />
              <Text style={styles.hintToggleText}>
                {showHint ? 'Hide Hint' : 'Need a hint?'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.nextTurnBtn,
                !turnPassedCurrent && styles.nextTurnBtnOutline,
              ]}
              onPress={handleAdvanceTurn}
            >
              <Text
                style={[
                  styles.nextTurnText,
                  !turnPassedCurrent && { color: '#475569' },
                ]}
              >
                {turnIndex + 1 === scenario.turns.length
                  ? 'Finish'
                  : turnPassedCurrent
                    ? 'Next Turn'
                    : 'Skip Turn'}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={15}
                color={turnPassedCurrent ? '#FFFFFF' : '#475569'}
              />
            </TouchableOpacity>
          </View>

          {showHint ? (
            <View style={styles.hintBox}>
              <Text style={styles.hintTitle}>AI Coach NMM & Handshape Tip</Text>
              <Text style={styles.hintBody}>{currentTurn.hintNmm}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  progressSegmentsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 5,
  },
  progressSegment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
  },
  progressSegmentActive: {
    backgroundColor: '#0EA5E9',
  },
  turnCounter: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  npcHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  npcTag: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  npcTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    flexShrink: 1,
  },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  replayText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  npcVideoBox: {
    height: 175,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  bufferingBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    padding: 6,
    borderRadius: 999,
  },
  videoPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  npcClipPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 8,
  },
  npcClipPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
  },
  npcClipPillActive: {
    backgroundColor: '#0EA5E9',
  },
  npcClipPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  npcClipPillTextActive: {
    color: '#FFFFFF',
  },
  npcSubtitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  glossPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  glossPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  replyPrompt: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  modeTrack: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  modeTabTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  cameraStage: {
    width: '100%',
    height: 330,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cameraFallback: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  waitingBanner: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 44,
    backgroundColor: 'rgba(14, 165, 233, 0.92)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  waitingBannerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  recBarWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 40,
  },
  recBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  recBarFill: {
    height: '100%',
    backgroundColor: '#0EA5E9',
  },
  smallPrimaryBtn: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  smallPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  answerDropzone: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    padding: 10,
    justifyContent: 'center',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#0EA5E9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  selectedChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  poolChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  poolChipUsed: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  poolChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  feedbackWarn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0EA5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  doneEarlyBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cancelCaptureBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cancelCaptureText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  btnDisabled: {
    backgroundColor: '#94A3B8',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  hintToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
  },
  hintToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284C7',
  },
  nextTurnBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#10B981',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  nextTurnBtnOutline: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  nextTurnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  hintBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: 10,
    gap: 3,
  },
  hintTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  hintBody: {
    fontSize: 12,
    color: '#0F172A',
    lineHeight: 18,
  },
  helperText: {
    fontSize: 12,
    color: '#475569',
    textAlign: 'center',
  },
  summaryContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
    alignItems: 'center',
  },
  summaryIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  summarySubtitle: {
    fontSize: 14,
    color: '#475569',
  },
  summaryStatsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
  },
  secondaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  introScrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  introCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  introBanner: {
    width: '100%',
    height: 170,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  introBannerFallback: {
    width: '100%',
    height: 140,
    borderRadius: 12,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  introPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  introPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  introPillEmerald: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  introPillSky: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  introPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  introPillNeutral: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  introPillNeutralText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  introTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  introSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#475569',
  },
  introSection: {
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  introSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#64748B',
  },
  introSignChip: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  introSignChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  introStepsList: {
    gap: 10,
  },
  introStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  introStepIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  introStepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#334155',
  },
  introFooter: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  introStartBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  introStartBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
