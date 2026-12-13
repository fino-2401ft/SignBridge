import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrameProcessor } from 'react-native-vision-camera';
import { useRunOnJS, useSharedValue } from 'react-native-worklets-core';

import { FLOATS_PER_FRAME } from '../ml/islrContract';
import type { OnDeviceIslrHook } from '../ml/useOnDeviceIslr';
import type { LiveCameraHudHandle } from '../components/camera/LiveCameraHud';

export type FreeGesturePhase = 'idle' | 'waiting' | 'signing' | 'cooldown';

interface WristSample {
  leftX: number | null;
  leftY: number | null;
  rightX: number | null;
  rightY: number | null;
  tsMs: number;
}

export interface FreeSignMatch {
  label: string;
  confidence: number;
  latencyMs: number;
}

interface UseFreeSignDetectorOptions {
  active: boolean;
  paused: boolean;
  modelState: OnDeviceIslrHook['modelState'];
  pluginReady: boolean;
  extractLandmarks: OnDeviceIslrHook['extractLandmarks'];
  evaluateSequence: OnDeviceIslrHook['evaluateSequence'];
  liveHudRef: RefObject<LiveCameraHudHandle | null>;
}

const START_VELOCITY_THRESHOLD = 0.22;
const STOP_VELOCITY_THRESHOLD = 0.14;
const STOP_PAUSE_MS = 450;
const COOLDOWN_MS = 750;
const MIN_SIGN_FRAMES = 8;
const MAX_SIGN_FRAMES = 45;
const DUPLICATE_WORD_WINDOW_MS = 1500;

function computeWristVelocity(
  prev: WristSample | null,
  leftPts: readonly number[],
  rightPts: readonly number[],
  nowMs: number,
): { velocity: number; current: WristSample } {
  const leftX = leftPts.length >= 2 && Number.isFinite(leftPts[0]) ? leftPts[0] : null;
  const leftY = leftPts.length >= 2 && Number.isFinite(leftPts[1]) ? leftPts[1] : null;
  const rightX = rightPts.length >= 2 && Number.isFinite(rightPts[0]) ? rightPts[0] : null;
  const rightY = rightPts.length >= 2 && Number.isFinite(rightPts[1]) ? rightPts[1] : null;

  const current: WristSample = { leftX, leftY, rightX, rightY, tsMs: nowMs };
  if (!prev) {
    return { velocity: 0, current };
  }

  const dtSec = Math.max(0.016, (nowMs - prev.tsMs) / 1000);
  let maxDist = 0;

  if (leftX !== null && leftY !== null && prev.leftX !== null && prev.leftY !== null) {
    maxDist = Math.max(maxDist, Math.hypot(leftX - prev.leftX, leftY - prev.leftY));
  }
  if (rightX !== null && rightY !== null && prev.rightX !== null && prev.rightY !== null) {
    maxDist = Math.max(maxDist, Math.hypot(rightX - prev.rightX, rightY - prev.rightY));
  }

  return { velocity: maxDist / dtSec, current };
}

export function formatFreeSignWord(rawLabel: string): string {
  const clean = rawLabel.trim();
  if (!clean) return '';
  if (clean.toLowerCase() === 'tv') return 'TV';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function useFreeSignDetector({
  active,
  paused,
  modelState,
  pluginReady,
  extractLandmarks,
  evaluateSequence,
  liveHudRef,
}: UseFreeSignDetectorOptions) {
  const [isTranslating, setIsTranslating] = useState(false);
  const [gesturePhase, setGesturePhase] = useState<FreeGesturePhase>('idle');
  const [sentenceWords, setSentenceWords] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState('Tap Start to sign offline');
  const [lastMatch, setLastMatch] = useState<FreeSignMatch | null>(null);

  const captureCoordsSV = useSharedValue(false);
  const isTranslatingRef = useRef(false);
  const gesturePhaseRef = useRef<FreeGesturePhase>('idle');
  const prevWristRef = useRef<WristSample | null>(null);
  const gestureFramesRef = useRef<Float32Array[]>([]);
  const pauseStartMsRef = useRef<number | null>(null);
  const cooldownUntilMsRef = useRef<number>(0);
  const lastCommittedRef = useRef<{ word: string; tsMs: number } | null>(null);
  const fpsCounterRef = useRef<{ frames: number; windowStart: number; fps: number }>({
    frames: 0,
    windowStart: Date.now(),
    fps: 0,
  });

  useEffect(() => {
    isTranslatingRef.current = isTranslating && active && !paused;
  }, [isTranslating, active, paused]);

  const setPhase = useCallback((next: FreeGesturePhase) => {
    gesturePhaseRef.current = next;
    setGesturePhase(next);
  }, []);

  useEffect(() => {
    captureCoordsSV.value =
      active &&
      !paused &&
      isTranslating &&
      gesturePhase !== 'cooldown' &&
      modelState === 'loaded';
  }, [active, paused, isTranslating, gesturePhase, modelState, captureCoordsSV]);

  useEffect(() => {
    if (!active) {
      setIsTranslating(false);
      setPhase('idle');
      gestureFramesRef.current = [];
      pauseStartMsRef.current = null;
      prevWristRef.current = null;
      liveHudRef.current?.reset();
      return;
    }

    if (paused) {
      setPhase(isTranslating ? 'waiting' : 'idle');
      if (isTranslating) {
        setStatusMessage('Camera paused');
      }
      gestureFramesRef.current = [];
      pauseStartMsRef.current = null;
      prevWristRef.current = null;
      liveHudRef.current?.reset();
      return;
    }

    if (isTranslating) {
      setPhase('waiting');
      setStatusMessage('Waiting for sign...');
    }
  }, [active, paused, isTranslating, liveHudRef, setPhase]);

  const commitCapturedGesture = useCallback(
    (nowMs: number) => {
      const frames = gestureFramesRef.current;
      gestureFramesRef.current = [];
      pauseStartMsRef.current = null;

      if (frames.length < MIN_SIGN_FRAMES) {
        setPhase('waiting');
        setStatusMessage('Waiting for sign...');
        return;
      }

      const evaluation = evaluateSequence(frames, {
        minConfidence: 0.45,
        minMargin: 0.08,
        minHandPresentRatio: 0.2,
        minMotionScore: 0.01,
      });
      if (evaluation && evaluation.accepted) {
        const mappedLabel =
          evaluation.prediction.label.trim().toLowerCase() === 'hesheit'
            ? 'go'
            : evaluation.prediction.label;
        const formatted = formatFreeSignWord(mappedLabel);
        const last = lastCommittedRef.current;
        const isDuplicateRepeat =
          last !== null &&
          last.word.toLowerCase() === formatted.toLowerCase() &&
          nowMs - last.tsMs < DUPLICATE_WORD_WINDOW_MS;

        if (!isDuplicateRepeat && formatted) {
          lastCommittedRef.current = { word: formatted, tsMs: nowMs };
          setSentenceWords((prev) => [...prev, formatted]);
          setLastMatch({
            label: formatted,
            confidence: evaluation.prediction.confidence,
            latencyMs: evaluation.prediction.latencyMs,
          });
          setStatusMessage(
            `Added "${formatted}" (${Math.round(evaluation.prediction.confidence * 100)}%)`,
          );
        } else {
          setStatusMessage('Waiting for next sign...');
        }
      } else if (evaluation) {
        if (evaluation.reason === 'low_motion') {
          setStatusMessage('Too still — sign with fuller motion');
        } else if (evaluation.reason === 'no_hands') {
          setStatusMessage('No hands detected — bring hands into frame');
        } else {
          setStatusMessage('Sign unclear — hold handshape clearly');
        }
      }

      cooldownUntilMsRef.current = nowMs + COOLDOWN_MS;
      setPhase('cooldown');
    },
    [evaluateSequence, setPhase],
  );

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

      if (!isTranslatingRef.current) {
        return;
      }

      const { velocity, current } = computeWristVelocity(
        prevWristRef.current,
        leftHandPoints,
        rightHandPoints,
        now,
      );
      prevWristRef.current = current;

      const phase = gesturePhaseRef.current;
      const hasHands = hasLeftHand || hasRightHand;

      if (phase === 'cooldown') {
        if (now >= cooldownUntilMsRef.current) {
          setPhase('waiting');
          setStatusMessage('Waiting for sign...');
        }
        return;
      }

      if (phase === 'waiting') {
        if (hasHands && velocity >= START_VELOCITY_THRESHOLD) {
          gestureFramesRef.current = [];
          pauseStartMsRef.current = null;
          if (capturedCoords && capturedCoords.length === FLOATS_PER_FRAME) {
            gestureFramesRef.current.push(new Float32Array(capturedCoords));
          }
          setPhase('signing');
          setStatusMessage('Signing detected...');
        }
        return;
      }

      if (phase === 'signing') {
        if (capturedCoords && capturedCoords.length === FLOATS_PER_FRAME) {
          gestureFramesRef.current.push(new Float32Array(capturedCoords));
        }

        const enoughFrames = gestureFramesRef.current.length >= MIN_SIGN_FRAMES;
        if (gestureFramesRef.current.length >= MAX_SIGN_FRAMES) {
          commitCapturedGesture(now);
          return;
        }

        if (!hasHands || velocity < STOP_VELOCITY_THRESHOLD) {
          if (pauseStartMsRef.current === null) {
            pauseStartMsRef.current = now;
          } else if (enoughFrames && now - pauseStartMsRef.current >= STOP_PAUSE_MS) {
            commitCapturedGesture(now);
          } else if (!hasHands && now - pauseStartMsRef.current >= STOP_PAUSE_MS && !enoughFrames) {
            gestureFramesRef.current = [];
            pauseStartMsRef.current = null;
            setPhase('waiting');
            setStatusMessage('Waiting for sign...');
          }
        } else {
          pauseStartMsRef.current = null;
        }
      }
    },
    [commitCapturedGesture, liveHudRef, setPhase],
  );

  const frameProcessor = useFrameProcessor(
    (frame) => {
      'worklet';
      const buf = new Float32Array(FLOATS_PER_FRAME);
      const meta = extractLandmarks(frame, buf);
      if (!meta) return;

      const shouldCapture = captureCoordsSV.value && (meta.hasLeftHand || meta.hasRightHand);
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
    [extractLandmarks, captureCoordsSV, handleWorkletFrame],
  );

  const handleToggleTranslation = useCallback(() => {
    if (isTranslating) {
      setIsTranslating(false);
      setPhase('idle');
      gestureFramesRef.current = [];
      pauseStartMsRef.current = null;
      setStatusMessage('Tap Start to sign offline');
      return;
    }

    if (modelState !== 'loaded' || !pluginReady) {
      setStatusMessage('Offline AI is loading. Try again shortly.');
      return;
    }

    gestureFramesRef.current = [];
    pauseStartMsRef.current = null;
    prevWristRef.current = null;
    liveHudRef.current?.reset();
    setPhase('waiting');
    setStatusMessage('Waiting for sign...');
    setIsTranslating(true);
  }, [isTranslating, modelState, pluginReady, liveHudRef, setPhase]);

  const handleUndo = useCallback(() => {
    setSentenceWords((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setSentenceWords([]);
    setLastMatch(null);
    lastCommittedRef.current = null;
    if (isTranslating) {
      setStatusMessage('Waiting for sign...');
    }
  }, [isTranslating]);

  const sentenceText = useMemo(() => sentenceWords.join(' '), [sentenceWords]);

  const hudStatusText = !isTranslating
    ? 'Preview Ready'
    : gesturePhase === 'signing'
      ? 'Signing...'
      : gesturePhase === 'cooldown'
        ? 'Recognized'
        : 'Waiting for sign...';

  return {
    isTranslating,
    gesturePhase,
    sentenceWords,
    sentenceText,
    statusMessage,
    hudStatusText,
    lastMatch,
    frameProcessor,
    handleToggleTranslation,
    handleUndo,
    handleClear,
  };
}

