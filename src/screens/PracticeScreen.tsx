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
import { RoleplayHubScreen } from './RoleplayHubScreen';
import { FreeSignPractice } from '../components/practice/FreeSignPractice';

type PracticeTab = 'units' | 'roleplay' | 'free';

type PracticeState =
  | { kind: 'paused' }
  | { kind: 'listening' }
  | { kind: 'capturing'; progress: number; frameCount: number }
  | { kind: 'evaluating' }
  | {
      kind: 'feedback';
      matched: boolean;
      predictedLabel: string | null;
      confidence: number;
      headline: string;
      detail: string;
    };

const AUTO_CAPTURE_MAX_MS = 2200;
const AUTO_PAUSE_END_MS = 500;
const AUTO_MIN_SIGN_FRAMES = 10;
const AUTO_MAX_CAPTURE_FRAMES = 65;
const AUTO_STILL_DELTA = 0.014;
const MAX_RECORDED_FRAMES = 90;

function extractPrimaryWrist(
  leftHandPoints: number[],
  rightHandPoints: number[],
): { x: number; y: number } | null {
  if (rightHandPoints.length >= 2) {
    return { x: rightHandPoints[0], y: rightHandPoints[1] };
  }
  if (leftHandPoints.length >= 2) {
    return { x: leftHandPoints[0], y: leftHandPoints[1] };
  }
  return null;
}

function normalizeSignToken(value: string): string {
  return value.toLowerCase().replace(/^asl_/, '').replace(/[^a-z0-9]/g, '');
}

function remapDemoPredictedLabel(label: string): string {
  return label.trim().toLowerCase() === 'hesheit' ? 'go' : label;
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

  const [practiceTab, setPracticeTab] = useState<PracticeTab>('units');
  useEffect(() => {
    if (customDeck) {
      setPracticeTab('units');
    }
  }, [customDeck]);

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

  // Practice state machine & camera telemetry (auto-detect hands-free by default; user can Pause/Start anytime)
  const [isAutoListening, setIsAutoListening] = useState(true);
  const [practiceState, setPracticeState] = useState<PracticeState>({ kind: 'listening' });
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
  const practiceStateKindRef = useRef<PracticeState['kind']>('listening');
  const isAutoListeningRef = useRef(true);
  const captureStartMsRef = useRef<number | null>(null);
  const stillOrMissingSinceMsRef = useRef<number | null>(null);
  const prevWristRef = useRef<{ x: number; y: number } | null>(null);
  const lastUiProgressTsRef = useRef<number>(0);
  const autoResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    practiceStateKindRef.current = practiceState.kind;
  }, [practiceState.kind]);

  useEffect(() => {
    isAutoListeningRef.current = isAutoListening;
  }, [isAutoListening]);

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
      const unlockedPaths = progress?.unlockedPaths ?? [];
      const completedLessons = progress?.completedLessons ?? [];
      const prevPath = paths[orderedIdx - 1];

      const isCompleted = completedPaths.includes(path.id);
      const isXpUnlocked = unlockedPaths.includes(path.id);
      const isStartedInLearn = completedLessons.some((lid) =>
        lid.startsWith(`${path.id}_`),
      );
      const isPrevCompleted = prevPath ? completedPaths.includes(prevPath.id) : false;

      return !(isCompleted || isXpUnlocked || isStartedInLearn || isPrevCompleted);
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
      recordedFramesRef.current = [];
      captureStartMsRef.current = null;
      stillOrMissingSinceMsRef.current = null;
      prevWristRef.current = null;
      setPracticeState({ kind: isAutoListeningRef.current ? 'listening' : 'paused' });
    }
  }, [customDeck, signsMap]);

  // Build practice queue whenever selectedPath changes (skipped while practicing a Custom Deck)
  useEffect(() => {
    if (customDeck && customDeck.signIds?.length > 0) return;
    if (!selectedPath) return;
    const preloaded = unitQueuesByPath[selectedPath.id];
    if (preloaded && preloaded.length > 0) {
      setPracticeQueue(preloaded);
      setCurrentSignIndex(0);
      recordedFramesRef.current = [];
      captureStartMsRef.current = null;
      stillOrMissingSinceMsRef.current = null;
      prevWristRef.current = null;
      setPracticeState({ kind: isAutoListeningRef.current ? 'listening' : 'paused' });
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
        recordedFramesRef.current = [];
        captureStartMsRef.current = null;
        stillOrMissingSinceMsRef.current = null;
        prevWristRef.current = null;
        setPracticeState({ kind: isAutoListeningRef.current ? 'listening' : 'paused' });
      } catch (err) {
        console.error('[PracticeScreen] Failed to load lessons for path:', err);
      }
    };
    loadUnitQueue();
    return () => {
      mounted = false;
    };
  }, [selectedPath, signsMap, unitQueuesByPath]);

  // Reset state machine when screen loses focus
  useEffect(() => {
    if (!isFocused) {
      if (autoResumeTimerRef.current) {
        clearTimeout(autoResumeTimerRef.current);
        autoResumeTimerRef.current = null;
      }
      isRecordingSV.value = false;
      recordedFramesRef.current = [];
      captureStartMsRef.current = null;
      stillOrMissingSinceMsRef.current = null;
      prevWristRef.current = null;
      liveHudRef.current?.reset();
      setPracticeState({ kind: isAutoListeningRef.current ? 'listening' : 'paused' });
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
      const elapsedFps = now - tracker.windowStart;
      if (elapsedFps >= 500) {
        tracker.fps = (tracker.frames * 1000) / elapsedFps;
        tracker.frames = 0;
        tracker.windowStart = now;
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

      if (!isAutoListeningRef.current) return;

      const handsPresent = hasLeftHand || hasRightHand;
      const wrist = extractPrimaryWrist(leftHandPoints, rightHandPoints);
      const kind = practiceStateKindRef.current;

      if (kind === 'listening') {
        if (
          handsPresent &&
          capturedCoords !== null &&
          capturedCoords.length === FLOATS_PER_FRAME
        ) {
          recordedFramesRef.current = [new Float32Array(capturedCoords)];
          captureStartMsRef.current = now;
          stillOrMissingSinceMsRef.current = null;
          prevWristRef.current = wrist;
          lastUiProgressTsRef.current = now;
          practiceStateKindRef.current = 'capturing';
          setPracticeState({ kind: 'capturing', progress: 0, frameCount: 1 });
        }
        return;
      }

      if (kind === 'capturing') {
        if (
          capturedCoords !== null &&
          capturedCoords.length === FLOATS_PER_FRAME &&
          recordedFramesRef.current.length < MAX_RECORDED_FRAMES
        ) {
          recordedFramesRef.current.push(new Float32Array(capturedCoords));
        }

        const captureElapsed = now - (captureStartMsRef.current ?? now);
        let isStillOrMissing = !handsPresent;
        if (handsPresent && wrist && prevWristRef.current) {
          const dx = wrist.x - prevWristRef.current.x;
          const dy = wrist.y - prevWristRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist < AUTO_STILL_DELTA) {
            isStillOrMissing = true;
          }
        }
        if (wrist) {
          prevWristRef.current = wrist;
        }

        if (isStillOrMissing) {
          if (stillOrMissingSinceMsRef.current === null) {
            stillOrMissingSinceMsRef.current = now;
          }
        } else {
          stillOrMissingSinceMsRef.current = null;
        }

        const frameCount = recordedFramesRef.current.length;
        const pausedAfterSign =
          frameCount >= AUTO_MIN_SIGN_FRAMES &&
          stillOrMissingSinceMsRef.current !== null &&
          now - stillOrMissingSinceMsRef.current >= AUTO_PAUSE_END_MS;

        if (
          pausedAfterSign ||
          captureElapsed >= AUTO_CAPTURE_MAX_MS ||
          frameCount >= AUTO_MAX_CAPTURE_FRAMES
        ) {
          isRecordingSV.value = false;
          practiceStateKindRef.current = 'evaluating';
          setPracticeState({ kind: 'evaluating' });
          return;
        }

        if (now - lastUiProgressTsRef.current >= 90) {
          lastUiProgressTsRef.current = now;
          setPracticeState({
            kind: 'capturing',
            progress: Math.min(1, captureElapsed / AUTO_CAPTURE_MAX_MS),
            frameCount,
          });
        }
      }
    },
    [isRecordingSV],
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

  // Auto-resume listening after feedback so user never needs to tap Retry / Start
  useEffect(() => {
    if (practiceState.kind !== 'feedback' || !isAutoListening) return;
    const delayMs = practiceState.matched ? 1800 : 1350;
    autoResumeTimerRef.current = setTimeout(() => {
      autoResumeTimerRef.current = null;
      if (!isAutoListeningRef.current) return;
      recordedFramesRef.current = [];
      captureStartMsRef.current = null;
      stillOrMissingSinceMsRef.current = null;
      prevWristRef.current = null;
      practiceStateKindRef.current = 'listening';
      setPracticeState({ kind: 'listening' });
    }, delayMs);

    return () => {
      if (autoResumeTimerRef.current) {
        clearTimeout(autoResumeTimerRef.current);
        autoResumeTimerRef.current = null;
      }
    };
  }, [practiceState, isAutoListening]);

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
      minConfidence: 0.45,
      minMargin: 0.08,
      minHandPresentRatio: 0.2,
      minMotionScore: 0.01,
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

    const markMatchedSuccess = (label: string, confidence: number, latencyMs: number) => {
      const confPct = Math.round(confidence * 100);
      setPracticeState({
        kind: 'feedback',
        matched: true,
        predictedLabel: label,
        confidence,
        headline: `Great job! +10 XP (${confPct}%)`,
        detail: `Recognized "${currentSign.title}" offline${latencyMs > 0 ? ` in ${latencyMs} ms` : ''}.`,
      });
      setCompletedIds((prev) =>
        prev.includes(currentSign.id) ? prev : [...prev, currentSign.id],
      );
      setXpEarned((prev) => prev + 10);
      if (!persistedSessionSignsRef.current.has(currentSign.id)) {
        persistedSessionSignsRef.current.add(currentSign.id);
        void recordPracticeSuccess(currentSign.id, currentSign.title, confPct, 10);
      }
    };

    if (result.accepted) {
      const topLabel = remapDemoPredictedLabel(result.prediction.label);
      const top2Match = result.prediction.top3
        .slice(0, 2)
        .map((entry) => ({ ...entry, label: remapDemoPredictedLabel(entry.label) }))
        .find((entry) => matchesTargetSign(entry.label, currentSign) && entry.confidence >= 0.25);
      if (matchesTargetSign(topLabel, currentSign)) {
        markMatchedSuccess(
          topLabel,
          result.prediction.confidence,
          result.prediction.latencyMs,
        );
      } else if (top2Match) {
        markMatchedSuccess(top2Match.label, top2Match.confidence, result.prediction.latencyMs);
      } else {
        const confPct = Math.round(result.prediction.confidence * 100);
        setPracticeState({
          kind: 'feedback',
          matched: false,
          predictedLabel: topLabel,
          confidence: result.prediction.confidence,
          headline: `Detected "${topLabel}" (${confPct}%)`,
          detail: `Target was "${currentSign.title}". Check the reference video and try again.`,
        });
      }
      return;
    }

    // Demo-friendly Top-2 fallback for genuine hand motion attempts (e.g. similar chin signs or hot/night/tomorrow)
    if (result.reason !== 'no_hands' && result.reason !== 'low_motion') {
      const top2Match = result.top3
        .slice(0, 2)
        .map((entry) => ({ ...entry, label: remapDemoPredictedLabel(entry.label) }))
        .find((entry) => matchesTargetSign(entry.label, currentSign) && entry.confidence >= 0.25);
      if (top2Match) {
        markMatchedSuccess(top2Match.label, top2Match.confidence, 0);
        return;
      }
    }

    // Rejected by quality gate
    const confPct = Math.round(result.confidence * 100);
    const bestGuessLabel = result.bestGuess?.label
      ? remapDemoPredictedLabel(result.bestGuess.label)
      : null;
    let detail = `Confidence ${confPct}%. Watch the reference video and perform the sign clearly.`;
    if (result.reason === 'no_hands') {
      detail = 'No hands detected during recording. Keep your hands centered in the camera frame.';
    } else if (result.reason === 'low_motion') {
      detail = 'Very little hand movement detected. Perform the complete sign motion smoothly.';
    } else if (result.reason === 'low_margin' && bestGuessLabel) {
      detail = `Close! Motion was ambiguous near "${bestGuessLabel}". Emphasize the handshape clearly.`;
    }

    setPracticeState({
      kind: 'feedback',
      matched: false,
      predictedLabel: bestGuessLabel,
      confidence: result.confidence,
      headline: 'Try again',
      detail,
    });
  }, [practiceState.kind, currentSign, evaluateSequence]);

  const handleToggleAutoListen = useCallback(() => {
    if (!currentSign?.aiCameraSupported) return;
    if (autoResumeTimerRef.current) {
      clearTimeout(autoResumeTimerRef.current);
      autoResumeTimerRef.current = null;
    }
    recordedFramesRef.current = [];
    captureStartMsRef.current = null;
    stillOrMissingSinceMsRef.current = null;
    prevWristRef.current = null;

    if (isAutoListeningRef.current) {
      isAutoListeningRef.current = false;
      setIsAutoListening(false);
      isRecordingSV.value = false;
      practiceStateKindRef.current = 'paused';
      setPracticeState({ kind: 'paused' });
    } else {
      setCameraErrorText(null);
      isAutoListeningRef.current = true;
      setIsAutoListening(true);
      practiceStateKindRef.current = 'listening';
      setPracticeState({ kind: 'listening' });
    }
  }, [currentSign, isRecordingSV]);

  const handleReset = useCallback(() => {
    if (autoResumeTimerRef.current) {
      clearTimeout(autoResumeTimerRef.current);
      autoResumeTimerRef.current = null;
    }
    recordedFramesRef.current = [];
    captureStartMsRef.current = null;
    stillOrMissingSinceMsRef.current = null;
    prevWristRef.current = null;
    const nextKind = isAutoListeningRef.current ? 'listening' : 'paused';
    practiceStateKindRef.current = nextKind;
    setPracticeState({ kind: nextKind });
  }, []);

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
    practiceTab === 'units' &&
    hasPermission &&
    Boolean(device) &&
    aiReadyForCurrent &&
    !videoModalVisible &&
    !unitModalVisible;

  useEffect(() => {
    isRecordingSV.value =
      cameraActive &&
      isAutoListening &&
      modelState === 'loaded' &&
      pluginReady &&
      (practiceState.kind === 'listening' || practiceState.kind === 'capturing');
  }, [cameraActive, isAutoListening, modelState, pluginReady, practiceState.kind, isRecordingSV]);

  const hudStatusText =
    modelState === 'loading'
      ? 'Loading AI Model...'
      : !isAutoListening || practiceState.kind === 'paused'
        ? 'Paused'
        : practiceState.kind === 'capturing'
          ? `Detecting sign (${practiceState.frameCount}f)`
          : practiceState.kind === 'evaluating'
            ? 'Checking sign...'
            : 'Auto-Detect Active';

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
        {/* 3-Mode Top Switcher */}
        <View style={styles.practiceModeBar}>
          {(
            [
              { key: 'units', label: 'Units', icon: 'layers-outline' },
              { key: 'roleplay', label: 'Roleplay', icon: 'chatbubbles-outline' },
              { key: 'free', label: 'Free', icon: 'sparkles-outline' },
            ] as const
          ).map((item) => {
            const activeTab = practiceTab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.practiceModeTab, activeTab && styles.practiceModeTabActive]}
                onPress={() => {
                  if (activeTab) return;
                  if (item.key !== 'units') handleReset();
                  setPracticeTab(item.key);
                }}
                activeOpacity={0.82}
              >
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={activeTab ? '#0284C7' : '#64748B'}
                />
                <Text
                  style={[
                    styles.practiceModeText,
                    activeTab && styles.practiceModeTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {practiceTab === 'roleplay' ? (
          <RoleplayHubScreen embedded />
        ) : practiceTab === 'free' ? (
          <FreeSignPractice
            isFocused={isFocused}
            modelState={modelState}
            modelError={modelError}
            pluginReady={pluginReady}
            extractLandmarks={extractLandmarks}
            evaluateSequence={evaluateSequence}
          />
        ) : (
          <>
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

              {/* Auto-capturing progress bar */}
              {practiceState.kind === 'capturing' ? (
                <View style={styles.recordingOverlay} pointerEvents="none">
                  <View style={styles.recBadge}>
                    <View style={styles.recDot} />
                    <Text style={styles.recText}>Signing "{currentSign.title}"...</Text>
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
                isAutoListening && styles.mainPauseBtn,
                (modelState !== 'loaded' || !pluginReady) &&
                  styles.mainRecordBtnDisabled,
              ]}
              onPress={handleToggleAutoListen}
              disabled={modelState !== 'loaded' || !pluginReady}
              activeOpacity={0.85}
            >
              <Ionicons
                name={isAutoListening ? 'pause-circle' : 'play-circle'}
                size={20}
                color="#FFFFFF"
              />
              <Text style={styles.mainRecordText}>
                {modelState === 'loading'
                  ? 'Loading AI Model...'
                  : isAutoListening
                    ? 'Pause'
                    : 'Start'}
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
          </>
        )}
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
  practiceModeBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginTop: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  practiceModeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
  },
  practiceModeTabActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOWS.sm,
  },
  practiceModeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  practiceModeTextActive: {
    color: '#0284C7',
    fontWeight: '700',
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
  mainPauseBtn: {
    backgroundColor: '#475569',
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
