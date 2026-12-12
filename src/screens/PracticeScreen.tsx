import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';
import { useRunOnJS, useSharedValue } from 'react-native-worklets-core';

import { BORDER_RADIUS, COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../theme/theme';
import { useCameraDevices } from 'react-native-vision-camera';
import { CustomDeckLaunchParam, LearningPath, Lesson, Sign } from '../types/data.types';
import { learningService } from '../services/learning.service';
import { getSignsByCategory } from '../services/dictionary.service';
import { enrichSign } from '../data/aslCurriculum';
import { useProgress } from '../hooks/useProgress';
import { FLOATS_PER_FRAME, trimIdleHandFrames } from '../ml/islrContract';
import { useOnDeviceIslr } from '../ml/useOnDeviceIslr';
import { LiveCameraHud, type LiveCameraHudHandle } from '../components/camera/LiveCameraHud';
import VideoModal from '../components/ui/VideoModal';

type PracticeState =
  | { kind: 'idle' }
  | { kind: 'countdown'; secondsLeft: 3 | 2 | 1 }
  | { kind: 'recording'; progress: number; frameCount: number }
  | { kind: 'evaluating' }
  | {
      kind: 'feedback';
      matched: boolean;
      predictedLabel: string | null;
      confidence: number;
      headline: string;
      detail: string;
    };

const RECORDING_DURATION_MS = 2500;
const MAX_RECORDED_FRAMES = 90;

function normalizeSignToken(value: string): string {
  return value.toLowerCase().replace(/^asl_/, '').replace(/[^a-z0-9]/g, '');
}

function matchesTargetSign(predictedLabel: string, sign: Sign): boolean {
  const pred = normalizeSignToken(predictedLabel);
  if (!pred) return false;
  return (
    pred === normalizeSignToken(sign.id) ||
    pred === normalizeSignToken(sign.title)
  );
}

function isVideoOnlyPath(path: LearningPath, signs: readonly Sign[]): boolean {
  const id = path.id.toLowerCase();
  if (id.startsWith('alphabet') || id === 'numbers') {
    return true;
  }
  return signs.length > 0 && signs.every((s) => !s.aiCameraSupported);
}

export const PracticeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const customDeck: CustomDeckLaunchParam | undefined = route.params?.customDeck;
  const { hasPermission, requestPermission } = useCameraPermission();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(facing);
  const format = useCameraFormat(device, [
    { videoResolution: { width: 640, height: 480 } },
    { fps: 30 },
  ]);

  const { progress, recordPracticeSuccess } = useProgress();
  const { modelState, modelError, pluginReady, extractLandmarks, evaluateSequence } =
    useOnDeviceIslr();

  // Curriculum & queue state
  const [loadingData, setLoadingData] = useState(true);
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [unitQueuesByPath, setUnitQueuesByPath] = useState<Record<string, Sign[]>>({});
  const [selectedPath, setSelectedPath] = useState<LearningPath | null>(null);
  const [signsMap, setSignsMap] = useState<Record<string, Sign>>({});
  const [practiceQueue, setPracticeQueue] = useState<Sign[]>([]);
  const [currentSignIndex, setCurrentSignIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [xpEarned, setXpEarned] = useState(0);

  // Modals
  const [unitModalVisible, setUnitModalVisible] = useState(false);
  const [videoModalVisible, setVideoModalVisible] = useState(false);

  // Practice state machine & camera telemetry (isolated from screen re-renders via LiveCameraHud ref)
  const [practiceState, setPracticeState] = useState<PracticeState>({ kind: 'idle' });
  const [cameraErrorText, setCameraErrorText] = useState<string | null>(null);

  const liveHudRef = useRef<LiveCameraHudHandle | null>(null);
  const persistedSessionSignsRef = useRef<Set<string>>(new Set());
  const isRecordingSV = useSharedValue(false);
  const recordedFramesRef = useRef<Float32Array[]>([]);
  const fpsCounterRef = useRef<{ frames: number; windowStart: number; fps: number }>({
    frames: 0,
    windowStart: Date.now(),
    fps: 0,
  });
  const practiceStateKindRef = useRef<PracticeState['kind']>('idle');

  useEffect(() => {
    practiceStateKindRef.current = practiceState.kind;
  }, [practiceState.kind]);

  const currentSign: Sign | null = useMemo(
    () => practiceQueue[currentSignIndex] ?? null,
    [practiceQueue, currentSignIndex],
  );

  // Load learning paths and sign dictionary once on mount
  useEffect(() => {
    let mounted = true;
    const loadInitial = async () => {
      try {
        setLoadingData(true);
        const [fetchedPaths, fetchedSigns] = await Promise.all([
          learningService.getLearningPaths(),
          getSignsByCategory(),
        ]);
        if (!mounted) return;

        const map: Record<string, Sign> = {};
        for (const s of fetchedSigns) {
          map[s.id] = enrichSign(s);
        }
        setSignsMap(map);

        const nonIntroPaths = fetchedPaths.filter(
          (p) => !p.id.toLowerCase().includes('intro') && p.lessonCount > 0,
        );
        const usablePaths = nonIntroPaths.length > 0 ? nonIntroPaths : fetchedPaths;

        // Preload lessons for each practice unit so we can group AI-ready vs Video-Only units accurately
        const lessonLists = await Promise.all(
          usablePaths.map((p) =>
            learningService.getLessonsForPath(p.id).catch(() => [] as Lesson[]),
          ),
        );
        if (!mounted) return;

        const queuesByPath: Record<string, Sign[]> = {};
        usablePaths.forEach((p, idx) => {
          const seen = new Set<string>();
          const unitSigns: Sign[] = [];
          for (const lesson of lessonLists[idx] ?? []) {
            if (!lesson.signId || seen.has(lesson.signId)) continue;
            const sign = map[lesson.signId];
            if (sign) {
              seen.add(lesson.signId);
              unitSigns.push(sign);
            }
          }
          queuesByPath[p.id] = unitSigns;
        });

        setUnitQueuesByPath(queuesByPath);
        setPaths(usablePaths);
        const firstAiUnit =
          usablePaths.find((p) => !isVideoOnlyPath(p, queuesByPath[p.id] ?? [])) ??
          usablePaths[0] ??
          null;
        setSelectedPath(firstAiUnit);
      } catch (err) {
        console.error('[PracticeScreen] Failed to load practice data:', err);
      } finally {
        if (mounted) {
          setLoadingData(false);
        }
      }
    };
    loadInitial();
    return () => {
      mounted = false;
    };
  }, []);

  const { aiReadyUnits, videoOnlyUnits } = useMemo(() => {
    const ai: LearningPath[] = [];
    const videoOnly: LearningPath[] = [];
    for (const p of paths) {
      const unitSigns = unitQueuesByPath[p.id] ?? [];
      if (isVideoOnlyPath(p, unitSigns)) {
        videoOnly.push(p);
      } else {
        ai.push(p);
      }
    }
    return { aiReadyUnits: ai, videoOnlyUnits: videoOnly };
  }, [paths, unitQueuesByPath]);

  const isUnitLocked = useCallback(
    (path: LearningPath): boolean => {
      const orderedIdx = paths.findIndex((p) => p.id === path.id);
      if (orderedIdx <= 0) {
        return false; // Unit 1 is unlocked by default
      }
      const completedPaths = progress?.completedPaths ?? [];
      const completedLessons = progress?.completedLessons ?? [];
      const prevPath = paths[orderedIdx - 1];

      const isCompleted = completedPaths.includes(path.id);
      const isStartedInLearn = completedLessons.some((lid) =>
        lid.startsWith(`${path.id}_`),
      );
      const isPrevCompleted = prevPath ? completedPaths.includes(prevPath.id) : false;

      return !(isCompleted || isStartedInLearn || isPrevCompleted);
    },
    [paths, progress],
  );

  // Load Custom Deck queue when launched from Creator Studio
  useEffect(() => {
    if (!customDeck || !customDeck.signIds || customDeck.signIds.length === 0) return;
    if (Object.keys(signsMap).length === 0) return;

    const customQueue: Sign[] = customDeck.signIds
      .map((id) => signsMap[id])
      .filter((s): s is Sign => Boolean(s));

    if (customQueue.length > 0) {
      setPracticeQueue(customQueue);
      setCurrentSignIndex(0);
      setPracticeState({ kind: 'idle' });
      isRecordingSV.value = false;
      recordedFramesRef.current = [];
    }
  }, [customDeck, signsMap, isRecordingSV]);

  // Build practice queue whenever selectedPath changes (skipped while practicing a Custom Deck)
  useEffect(() => {
    if (customDeck && customDeck.signIds?.length > 0) return;
    if (!selectedPath) return;
    const preloaded = unitQueuesByPath[selectedPath.id];
    if (preloaded && preloaded.length > 0) {
      setPracticeQueue(preloaded);
      setCurrentSignIndex(0);
      setPracticeState({ kind: 'idle' });
      isRecordingSV.value = false;
      recordedFramesRef.current = [];
      return;
    }

    let mounted = true;
    const loadUnitQueue = async () => {
      try {
        const lessons: Lesson[] = await learningService.getLessonsForPath(selectedPath.id);
        if (!mounted) return;
        const seen = new Set<string>();
        const queue: Sign[] = [];
        for (const lesson of lessons) {
          if (!lesson.signId || seen.has(lesson.signId)) continue;
          const sign = signsMap[lesson.signId];
          if (sign) {
            seen.add(lesson.signId);
            queue.push(sign);
          }
        }
        if (queue.length === 0) {
          const fallback = Object.values(signsMap)
            .filter((s) => s.aiCameraSupported)
            .slice(0, 12);
          setPracticeQueue(fallback);
        } else {
          setPracticeQueue(queue);
        }
        setCurrentSignIndex(0);
        setPracticeState({ kind: 'idle' });
        isRecordingSV.value = false;
        recordedFramesRef.current = [];
      } catch (err) {
        console.error('[PracticeScreen] Failed to load lessons for path:', err);
      }
    };
    loadUnitQueue();
    return () => {
      mounted = false;
    };
  }, [selectedPath, signsMap, unitQueuesByPath, isRecordingSV]);

  // Reset state machine when screen loses focus or target sign changes
  useEffect(() => {
    if (!isFocused) {
      isRecordingSV.value = false;
      recordedFramesRef.current = [];
      liveHudRef.current?.reset();
      setPracticeState({ kind: 'idle' });
    }
  }, [isFocused, isRecordingSV]);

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

      if (
        capturedCoords !== null &&
        capturedCoords.length === FLOATS_PER_FRAME &&
        practiceStateKindRef.current === 'recording' &&
        recordedFramesRef.current.length < MAX_RECORDED_FRAMES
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

  // State machine timers: Countdown (3 -> 2 -> 1) -> Recording (2.5s) -> Evaluating
  useEffect(() => {
    if (practiceState.kind !== 'countdown') return;
    const timer = setTimeout(() => {
      if (practiceState.secondsLeft > 1) {
        setPracticeState({
          kind: 'countdown',
          secondsLeft: (practiceState.secondsLeft - 1) as 2 | 1,
        });
      } else {
        recordedFramesRef.current = [];
        isRecordingSV.value = true;
        setPracticeState({ kind: 'recording', progress: 0, frameCount: 0 });
      }
    }, 850);
    return () => clearTimeout(timer);
  }, [practiceState, isRecordingSV]);

  useEffect(() => {
    if (practiceState.kind !== 'recording') return;
    const startMs = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startMs;
      const pct = Math.min(1, elapsed / RECORDING_DURATION_MS);
      setPracticeState({
        kind: 'recording',
        progress: pct,
        frameCount: recordedFramesRef.current.length,
      });

      if (elapsed >= RECORDING_DURATION_MS) {
        clearInterval(interval);
        isRecordingSV.value = false;
        setPracticeState({ kind: 'evaluating' });
      }
    }, 60);

    return () => clearInterval(interval);
  }, [practiceState.kind, isRecordingSV]);

  useEffect(() => {
    if (practiceState.kind !== 'evaluating' || !currentSign) return;

    const frames = recordedFramesRef.current;
    if (frames.length === 0) {
      setPracticeState({
        kind: 'feedback',
        matched: false,
        predictedLabel: null,
        confidence: 0,
        headline: 'No frames captured',
        detail: 'Camera frame stream was idle. Ensure good lighting and try again.',
      });
      return;
    }

    const trimmedFrames = trimIdleHandFrames(frames);
    const result = evaluateSequence(trimmedFrames, {
      minConfidence: 0.42,
      minMargin: 0.08,
    });
    if (!result) {
      setPracticeState({
        kind: 'feedback',
        matched: false,
        predictedLabel: null,
        confidence: 0,
        headline: 'Model still loading',
        detail: 'Offline TFLite model is initializing. Wait a moment and retry.',
      });
      return;
    }

    if (result.accepted) {
      const confPct = Math.round(result.prediction.confidence * 100);
      if (matchesTargetSign(result.prediction.label, currentSign)) {
        setPracticeState({
          kind: 'feedback',
          matched: true,
          predictedLabel: result.prediction.label,
          confidence: result.prediction.confidence,
          headline: `Great job! +10 XP (${confPct}%)`,
          detail: `Recognized "${currentSign.title}" offline in ${result.prediction.latencyMs} ms.`,
        });
        setCompletedIds((prev) =>
          prev.includes(currentSign.id) ? prev : [...prev, currentSign.id],
        );
        setXpEarned((prev) => prev + 10);
        if (!persistedSessionSignsRef.current.has(currentSign.id)) {
          persistedSessionSignsRef.current.add(currentSign.id);
          void recordPracticeSuccess(currentSign.id, currentSign.title, confPct, 10);
        }
      } else {
        setPracticeState({
          kind: 'feedback',
          matched: false,
          predictedLabel: result.prediction.label,
          confidence: result.prediction.confidence,
          headline: `Detected "${result.prediction.label}" (${confPct}%)`,
          detail: `Target was "${currentSign.title}". Check the reference video and try again.`,
        });
      }
      return;
    }

    // Rejected by quality gate
    const confPct = Math.round(result.confidence * 100);
    let detail = `Confidence ${confPct}%. Watch the reference video and perform the sign clearly.`;
    if (result.reason === 'no_hands') {
      detail = 'No hands detected during recording. Keep your hands centered in the camera frame.';
    } else if (result.reason === 'low_motion') {
      detail = 'Very little hand movement detected. Perform the complete sign motion smoothly.';
    } else if (result.reason === 'low_margin' && result.bestGuess) {
      detail = `Close! Motion was ambiguous near "${result.bestGuess.label}". Emphasize the handshape clearly.`;
    }

    setPracticeState({
      kind: 'feedback',
      matched: false,
      predictedLabel: result.bestGuess?.label ?? null,
      confidence: result.confidence,
      headline: 'Try again',
      detail,
    });
  }, [practiceState.kind, currentSign, evaluateSequence]);

  const handleStartPractice = useCallback(() => {
    if (!currentSign?.aiCameraSupported) return;
    if (modelState !== 'loaded' || !pluginReady) return;
    setCameraErrorText(null);
    recordedFramesRef.current = [];
    isRecordingSV.value = false;
    setPracticeState({ kind: 'countdown', secondsLeft: 3 });
  }, [currentSign, modelState, pluginReady, isRecordingSV]);

  const handleReset = useCallback(() => {
    isRecordingSV.value = false;
    recordedFramesRef.current = [];
    setPracticeState({ kind: 'idle' });
  }, [isRecordingSV]);

  const handleNext = useCallback(() => {
    if (practiceQueue.length === 0) return;
    handleReset();
    setCurrentSignIndex((prev) => (prev + 1) % practiceQueue.length);
  }, [practiceQueue.length, handleReset]);

  const handleMarkVideoPracticed = useCallback(() => {
    if (!currentSign) return;
    setCompletedIds((prev) =>
      prev.includes(currentSign.id) ? prev : [...prev, currentSign.id],
    );
    handleNext();
  }, [currentSign, handleNext]);

  const aiReadyForCurrent = Boolean(currentSign?.aiCameraSupported);
  const cameraActive =
    isFocused &&
    hasPermission &&
    Boolean(device) &&
    aiReadyForCurrent &&
    !videoModalVisible &&
    !unitModalVisible;

  const hudStatusText =
    practiceState.kind === 'countdown'
      ? `Starting in ${practiceState.secondsLeft}...`
      : practiceState.kind === 'recording'
        ? `Recording (${practiceState.frameCount} frames)`
        : practiceState.kind === 'evaluating'
          ? 'Evaluating...'
          : modelState === 'loading'
            ? 'Loading AI Model...'
            : 'Offline AI Ready';

  if (loadingData) {
    return (
      <LinearGradient colors={['#FFFFFF', '#F4FBFC']} style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading practice curriculum...</Text>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F2FAFD']} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Top Bar */}
        <View style={styles.headerRow}>
          {customDeck ? (
            <TouchableOpacity
              style={[styles.unitPill, styles.customDeckPill]}
              onPress={() => navigation.setParams({ customDeck: undefined })}
              activeOpacity={0.8}
            >
              <Ionicons name="albums-outline" size={16} color="#0284C7" />
              <Text style={styles.unitPillText} numberOfLines={1}>
                Deck: {customDeck.title}
              </Text>
              <Text style={styles.exitDeckLabel}>Exit</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.unitPill}
              onPress={() => setUnitModalVisible(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="layers-outline" size={16} color={COLORS.primary} />
              <Text style={styles.unitPillText} numberOfLines={1}>
                {selectedPath?.title || 'Select Unit'}
              </Text>
              <Ionicons name="chevron-down" size={14} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}

          <View style={styles.statsBadge}>
            <Ionicons name="sparkles" size={14} color="#0284C7" />
            <Text style={styles.statsBadgeText}>+{xpEarned} XP</Text>
          </View>
        </View>

        {/* Target Word Card */}
        {currentSign ? (
          <View style={styles.targetCard}>
            <View style={styles.targetInfo}>
              <View style={styles.targetTagRow}>
                <Text style={styles.counterLabel}>
                  Sign {currentSignIndex + 1} of {practiceQueue.length}
                </Text>
                <View
                  style={[
                    styles.modeBadge,
                    aiReadyForCurrent ? styles.modeBadgeAi : styles.modeBadgeVideo,
                  ]}
                >
                  <Ionicons
                    name={aiReadyForCurrent ? 'hardware-chip-outline' : 'videocam-outline'}
                    size={12}
                    color={aiReadyForCurrent ? '#0369A1' : '#92400E'}
                  />
                  <Text
                    style={[
                      styles.modeBadgeText,
                      { color: aiReadyForCurrent ? '#0369A1' : '#92400E' },
                    ]}
                  >
                    {aiReadyForCurrent ? 'AI Camera Ready' : 'Video Practice Mode'}
                  </Text>
                </View>
              </View>

              <Text style={styles.targetTitle}>{currentSign.title}</Text>
              {currentSign.parameters ? (
                <Text style={styles.targetTip} numberOfLines={1}>
                  {currentSign.parameters.handshape} · {currentSign.parameters.location}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.videoHelpBtn}
              onPress={() => setVideoModalVisible(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="play-circle" size={26} color={COLORS.primary} />
              <Text style={styles.videoHelpText}>Guide</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Camera / Video Fallback Stage */}
        <View style={styles.cameraCard}>
          {!currentSign ? (
            <View style={styles.centeredFallback}>
              <Ionicons name="albums-outline" size={40} color={COLORS.textSecondary} />
              <Text style={styles.fallbackTitle}>No Signs in This Unit</Text>
              <Text style={styles.fallbackBody}>
                Select another unit above to practice ASL signs.
              </Text>
            </View>
          ) : !aiReadyForCurrent ? (
            <View style={styles.centeredFallback}>
              <View style={styles.videoModeIconCircle}>
                <Ionicons name="videocam" size={34} color="#D97706" />
              </View>
              <Text style={styles.fallbackTitle}>Video Practice Mode</Text>
              <Text style={styles.fallbackBody}>
                "{currentSign.title}" is not yet included in the 250-word offline AI camera
                vocabulary. Practice alongside the reference video instead.
              </Text>
              <View style={styles.videoFallbackActions}>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => setVideoModalVisible(true)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="play" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Watch Reference Video</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={handleMarkVideoPracticed}
                  activeOpacity={0.85}
                >
                  <Ionicons name="checkmark-circle-outline" size={16} color={COLORS.primaryContainer} />
                  <Text style={styles.secondaryBtnText}>Mark Practiced & Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : !hasPermission ? (
            <View style={styles.centeredFallback}>
              <Ionicons name="camera-outline" size={42} color={COLORS.primary} />
              <Text style={styles.fallbackTitle}>Camera Permission Required</Text>
              <Text style={styles.fallbackBody}>
                SignBridge runs hand tracking completely offline on your device to score your signing.
              </Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={requestPermission}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Grant Camera Access</Text>
              </TouchableOpacity>
            </View>
          ) : !device ? (
            <View style={styles.centeredFallback}>
              <Ionicons name="alert-circle-outline" size={42} color={COLORS.error} />
              <Text style={styles.fallbackTitle}>Camera Unavailable</Text>
              <Text style={styles.fallbackBody}>
                No {facing} camera sensor was detected on this device.
              </Text>
            </View>
          ) : (
            <View style={styles.cameraContainer}>
              <Camera
                style={StyleSheet.absoluteFill}
                device={device}
                format={format}
                fps={30}
                isActive={cameraActive}
                pixelFormat="yuv"
                resizeMode="cover"
                frameProcessor={frameProcessor}
                onError={(err) => setCameraErrorText(err.message)}
              />

              <LiveCameraHud
                ref={liveHudRef}
                facing={facing}
                active={cameraActive}
                statusText={hudStatusText}
              />

              {/* Flip camera quick toggle */}
              <TouchableOpacity
                style={styles.flipBtn}
                onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
                activeOpacity={0.8}
              >
                <Ionicons name="camera-reverse-outline" size={18} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Countdown overlay */}
              {practiceState.kind === 'countdown' ? (
                <View style={styles.centerOverlay} pointerEvents="none">
                  <View style={styles.countdownCircle}>
                    <Text style={styles.countdownNumber}>{practiceState.secondsLeft}</Text>
                    <Text style={styles.countdownHint}>Get ready</Text>
                  </View>
                </View>
              ) : null}

              {/* Recording progress bar */}
              {practiceState.kind === 'recording' ? (
                <View style={styles.recordingOverlay} pointerEvents="none">
                  <View style={styles.recBadge}>
                    <View style={styles.recDot} />
                    <Text style={styles.recText}>Sign "{currentSign.title}" now</Text>
                  </View>
                  <View style={styles.recProgressTrack}>
                    <View
                      style={[
                        styles.recProgressFill,
                        { width: `${Math.round(practiceState.progress * 100)}%` },
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              {/* Evaluating spinner */}
              {practiceState.kind === 'evaluating' ? (
                <View style={styles.centerOverlay} pointerEvents="none">
                  <View style={styles.evaluatingCard}>
                    <ActivityIndicator size="large" color="#38BDF8" />
                    <Text style={styles.evaluatingText}>Analyzing landmarks...</Text>
                  </View>
                </View>
              ) : null}

              {/* Feedback overlay */}
              {practiceState.kind === 'feedback' ? (
                <View style={styles.feedbackBannerContainer} pointerEvents="none">
                  <View
                    style={[
                      styles.feedbackCard,
                      practiceState.matched ? styles.feedbackSuccess : styles.feedbackRetry,
                    ]}
                  >
                    <Ionicons
                      name={practiceState.matched ? 'checkmark-circle' : 'refresh-circle'}
                      size={24}
                      color={practiceState.matched ? '#10B981' : '#F59E0B'}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.feedbackHeadline}>{practiceState.headline}</Text>
                      <Text style={styles.feedbackDetail}>{practiceState.detail}</Text>
                    </View>
                  </View>
                </View>
              ) : null}

              {cameraErrorText || modelError ? (
                <View style={styles.errorToast}>
                  <Text style={styles.errorToastText}>
                    {cameraErrorText || modelError?.message}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {/* Bottom Controls */}
        <View style={[styles.controlsBar, { marginBottom: 12 }]}>
          <TouchableOpacity
            style={styles.iconActionBtn}
            onPress={handleReset}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={20} color={COLORS.textSecondary} />
            <Text style={styles.iconActionLabel}>Reset</Text>
          </TouchableOpacity>

          {aiReadyForCurrent ? (
            <TouchableOpacity
              style={[
                styles.mainRecordBtn,
                (practiceState.kind === 'countdown' ||
                  practiceState.kind === 'recording' ||
                  practiceState.kind === 'evaluating' ||
                  modelState !== 'loaded' ||
                  !pluginReady) &&
                  styles.mainRecordBtnDisabled,
              ]}
              onPress={handleStartPractice}
              disabled={
                practiceState.kind === 'countdown' ||
                practiceState.kind === 'recording' ||
                practiceState.kind === 'evaluating' ||
                modelState !== 'loaded' ||
                !pluginReady
              }
              activeOpacity={0.85}
            >
              <Ionicons
                name={
                  practiceState.kind === 'recording'
                    ? 'radio-button-on'
                    : practiceState.kind === 'feedback' && practiceState.matched
                      ? 'repeat'
                      : 'videocam'
                }
                size={20}
                color="#FFFFFF"
              />
              <Text style={styles.mainRecordText}>
                {modelState === 'loading'
                  ? 'Loading AI Model...'
                  : practiceState.kind === 'countdown'
                    ? `Starting (${practiceState.secondsLeft})`
                    : practiceState.kind === 'recording'
                      ? 'Recording...'
                      : practiceState.kind === 'evaluating'
                        ? 'Scoring...'
                        : practiceState.kind === 'feedback'
                          ? 'Try Again'
                          : 'Start Practice'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.mainRecordBtn}
              onPress={() => setVideoModalVisible(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="play-circle-outline" size={20} color="#FFFFFF" />
              <Text style={styles.mainRecordText}>Open Video</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.iconActionBtn}
            onPress={handleNext}
            activeOpacity={0.8}
          >
            <Ionicons name="play-skip-forward" size={20} color={COLORS.primaryContainer} />
            <Text style={styles.iconActionLabel}>Next</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Unit Selector Modal */}
      <Modal
        visible={unitModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUnitModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Practice Unit</Text>
              <TouchableOpacity onPress={() => setUnitModalVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.unitSectionLabel}>AI Camera Ready Units</Text>
              {aiReadyUnits.map((path) => {
                const isSelected = selectedPath?.id === path.id;
                const locked = isUnitLocked(path);
                const unitSigns = unitQueuesByPath[path.id] ?? [];
                const aiCount = unitSigns.filter((s) => s.aiCameraSupported).length;
                return (
                  <TouchableOpacity
                    key={path.id}
                    disabled={locked}
                    activeOpacity={locked ? 1 : 0.8}
                    style={[
                      styles.unitOption,
                      isSelected && !locked && styles.unitOptionSelected,
                      locked && styles.unitOptionLocked,
                    ]}
                    onPress={() => {
                      if (locked) return;
                      setSelectedPath(path);
                      setUnitModalVisible(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={styles.unitTitleRow}>
                        <Text
                          style={[
                            styles.unitOptionTitle,
                            isSelected && !locked && { color: COLORS.primaryContainer },
                            locked && styles.unitOptionTitleLocked,
                          ]}
                          numberOfLines={1}
                        >
                          {path.title}
                        </Text>
                        {!locked && unitSigns.length > 0 ? (
                          <View style={styles.aiTagPill}>
                            <Text style={styles.aiTagText}>
                              {aiCount === unitSigns.length
                                ? '100% AI Ready'
                                : `${aiCount}/${unitSigns.length} AI`}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.unitOptionSub} numberOfLines={2}>
                        {locked
                          ? 'Complete previous unit in Learn to unlock'
                          : `${path.lessonCount} lessons · ${path.description}`}
                      </Text>
                    </View>
                    {locked ? (
                      <Ionicons name="lock-closed" size={18} color="#94A3B8" />
                    ) : isSelected ? (
                      <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}

              {videoOnlyUnits.length > 0 ? (
                <>
                  <Text style={[styles.unitSectionLabel, { marginTop: 10 }]}>
                    Video-Only Units
                  </Text>
                  {videoOnlyUnits.map((path) => {
                    const isSelected = selectedPath?.id === path.id;
                    const locked = isUnitLocked(path);
                    return (
                      <TouchableOpacity
                        key={path.id}
                        disabled={locked}
                        activeOpacity={locked ? 1 : 0.8}
                        style={[
                          styles.unitOption,
                          isSelected && !locked && styles.unitOptionSelected,
                          locked && styles.unitOptionLocked,
                        ]}
                        onPress={() => {
                          if (locked) return;
                          setSelectedPath(path);
                          setUnitModalVisible(false);
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <View style={styles.unitTitleRow}>
                            <Text
                              style={[
                                styles.unitOptionTitle,
                                isSelected && !locked && { color: COLORS.primaryContainer },
                                locked && styles.unitOptionTitleLocked,
                              ]}
                              numberOfLines={1}
                            >
                              {path.title}
                            </Text>
                            <View style={styles.videoTagPill}>
                              <Text style={styles.videoTagText}>Video Guide</Text>
                            </View>
                          </View>
                          <Text style={styles.unitOptionSub} numberOfLines={2}>
                            {locked
                              ? 'Complete previous unit in Learn to unlock'
                              : `${path.lessonCount} lessons · Practice via reference video`}
                          </Text>
                        </View>
                        {locked ? (
                          <Ionicons name="lock-closed" size={18} color="#94A3B8" />
                        ) : isSelected ? (
                          <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <VideoModal
        sign={currentSign}
        visible={videoModalVisible}
        onClose={() => setVideoModalVisible(false)}
        onComplete={() => {
          setVideoModalVisible(false);
          if (currentSign && !completedIds.includes(currentSign.id)) {
            setCompletedIds((prev) => [...prev, currentSign.id]);
          }
        }}
      />
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: SPACING.sm,
  },
  loadingScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
    gap: 10,
  },
  unitPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.pill,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.sm,
  },
  unitPillText: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    flex: 1,
  },
  customDeckPill: {
    borderColor: '#7DD3FC',
    backgroundColor: '#F0F9FF',
  },
  exitDeckLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    paddingLeft: 4,
  },
  statsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.pill,
  },
  statsBadgeText: {
    ...TYPOGRAPHY.labelMedium,
    color: '#0369A1',
  },
  targetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    gap: 10,
    ...SHADOWS.soft,
  },
  targetInfo: {
    flex: 1,
  },
  targetTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  counterLabel: {
    ...TYPOGRAPHY.labelMedium,
    color: COLORS.textSecondary,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.pill,
  },
  modeBadgeAi: {
    backgroundColor: '#E0F2FE',
  },
  modeBadgeVideo: {
    backgroundColor: '#FEF3C7',
  },
  modeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  targetTitle: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    fontWeight: '700',
  },
  targetTip: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  videoHelpBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  videoHelpText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primaryContainer,
    marginTop: 2,
  },
  cameraCard: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  cameraContainer: {
    flex: 1,
  },
  flipBtn: {
    position: 'absolute',
    right: 12,
    top: 48,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  centerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countdownCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 3,
    borderColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  countdownNumber: {
    fontSize: 44,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  countdownHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#BAE6FD',
  },
  recordingOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 52,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  recBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  recText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  recProgressTrack: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  recProgressFill: {
    height: '100%',
    backgroundColor: '#38BDF8',
    borderRadius: 3,
  },
  evaluatingCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    paddingHorizontal: 22,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    gap: 10,
  },
  evaluatingText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  feedbackBannerContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 48,
  },
  feedbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  feedbackSuccess: {
    backgroundColor: 'rgba(6, 78, 59, 0.92)',
    borderColor: '#34D399',
  },
  feedbackRetry: {
    backgroundColor: 'rgba(120, 53, 15, 0.92)',
    borderColor: '#FBBF24',
  },
  feedbackHeadline: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  feedbackDetail: {
    color: '#E2E8F0',
    fontSize: 12,
    marginTop: 2,
  },
  errorToast: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 48,
    backgroundColor: 'rgba(185, 28, 28, 0.9)',
    padding: 8,
    borderRadius: 10,
  },
  errorToastText: {
    color: '#FFFFFF',
    fontSize: 12,
    textAlign: 'center',
  },
  centeredFallback: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  videoModeIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackTitle: {
    ...TYPOGRAPHY.headlineMedium,
    fontSize: 20,
    color: COLORS.text,
    textAlign: 'center',
    fontWeight: '700',
  },
  fallbackBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  videoFallbackActions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.pill,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.pill,
  },
  secondaryBtnText: {
    color: COLORS.primaryContainer,
    fontSize: 14,
    fontWeight: '700',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconActionBtn: {
    width: 66,
    height: 50,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconActionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  mainRecordBtn: {
    flex: 1,
    height: 50,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.soft,
  },
  mainRecordBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  mainRecordText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.lg,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    ...TYPOGRAPHY.headlineMedium,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  unitSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  unitOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  unitOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#F0F9FF',
  },
  unitOptionLocked: {
    opacity: 0.55,
    backgroundColor: '#F8FAFC',
  },
  unitTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unitOptionTitle: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    flexShrink: 1,
  },
  unitOptionTitleLocked: {
    color: COLORS.textSecondary,
  },
  aiTagPill: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.pill,
  },
  aiTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0369A1',
  },
  videoTagPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.pill,
  },
  videoTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  unitOptionSub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
