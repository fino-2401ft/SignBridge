import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';
import { useRunOnJS, useSharedValue } from 'react-native-worklets-core';

import { BORDER_RADIUS, COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../theme/theme';
import { FLOATS_PER_FRAME } from '../ml/islrContract';
import { useOnDeviceIslr } from '../ml/useOnDeviceIslr';
import { LiveCameraHud, type LiveCameraHudHandle } from '../components/camera/LiveCameraHud';

import { useLiveBridge } from '../hooks/useLiveBridge';
import { BridgeConversationList } from '../components/bridge/BridgeConversationList';
import { BridgeButton, SignSequencePlayer } from '../components/bridge/SignSequencePlayer';
import { speakTextWithGeminiTts } from '../services/bridgeAudio.service';

type CameraMode = 'mobile' | 'pc';
type GesturePhase = 'idle' | 'waiting' | 'signing' | 'cooldown';

interface WristSample {
  leftX: number | null;
  leftY: number | null;
  rightX: number | null;
  rightY: number | null;
  tsMs: number;
}

interface LastRecognition {
  label: string;
  confidence: number;
  latencyMs: number;
}

// Wrist velocity & segmentation tuning (normalized screen coords per second)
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

function formatSignWord(rawLabel: string): string {
  const clean = rawLabel.trim();
  if (!clean) return '';
  if (clean.toLowerCase() === 'tv') return 'TV';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export const TranslationScreen: React.FC = () => {

  const isFocused = useIsFocused();
  const [live, setLive] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state !== 'background'));
    return () => subscription.remove();
  }, []);
  const bridge = useLiveBridge(isFocused && foreground, live);
  const paused = !foreground || bridge.mic !== 'idle' || !!bridge.partner;
  const liveScroll = useRef<ScrollView>(null);
  const lastScrolledMessage = useRef(0);
  const { hasPermission, requestPermission } = useCameraPermission();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(facing);
  const format = useCameraFormat(device, [
    { videoResolution: { width: 640, height: 480 } },
    { fps: 30 },
  ]);

  const { modelState, modelError, pluginReady, extractLandmarks, evaluateSequence } =
    useOnDeviceIslr();

  const [cameraMode, setCameraMode] = useState<CameraMode>('mobile');
  const [isTranslating, setIsTranslating] = useState(false);
  const [gesturePhase, setGesturePhase] = useState<GesturePhase>('idle');
  const [sentenceWords, setSentenceWords] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState('Tap Start to translate offline');
  const [lastMatch, setLastMatch] = useState<LastRecognition | null>(null);
  const [cameraErrorText, setCameraErrorText] = useState<string | null>(null);

  // Secondary PC Webcam WebSocket fallback state
  const [pcHost, setPcHost] = useState('192.168.1.5:8000');
  const wsRef = useRef<WebSocket | null>(null);

  // Gesture detector & HUD refs (avoid per-frame full-screen React re-renders)
  const liveHudRef = useRef<LiveCameraHudHandle | null>(null);
  const captureCoordsSV = useSharedValue(false);
  const isTranslatingRef = useRef(false);
  const cameraModeRef = useRef<CameraMode>('mobile');
  const gesturePhaseRef = useRef<GesturePhase>('idle');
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
    isTranslatingRef.current = isTranslating && !paused;
  }, [isTranslating, paused]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  const setPhase = useCallback((next: GesturePhase) => {
    gesturePhaseRef.current = next;
    setGesturePhase(next);
  }, []);

  // Sync shared value telling worklet whether to copy 1629 floats
  useEffect(() => {
    captureCoordsSV.value =
      isFocused && !paused &&
      cameraMode === 'mobile' &&
      isTranslating &&
      gesturePhase !== 'cooldown' &&
      modelState === 'loaded';
  }, [isFocused, paused, cameraMode, isTranslating, gesturePhase, modelState, captureCoordsSV]);

  // Reset translation stream cleanly when leaving screen or switching mode
  useEffect(() => {
    if (!isFocused || paused) {
      if (!isFocused || !foreground) setIsTranslating(false);
      setPhase(isFocused && paused && foreground ? 'waiting' : 'idle');
      if (isFocused && paused && foreground && isTranslating) {
        setStatusMessage('Camera paused for audio/video');
      }
      gestureFramesRef.current = [];
      pauseStartMsRef.current = null;
      prevWristRef.current = null;
      liveHudRef.current?.reset();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    } else if (isTranslating && cameraMode === 'mobile') {
      setStatusMessage('Waiting for sign...');
    }
  }, [isFocused, foreground, paused, isTranslating, cameraMode, setPhase]);

  // Optional PC Webcam WebSocket stream (only active when cameraMode === 'pc' && isTranslating)
  useEffect(() => {
    if (cameraMode !== 'pc' || !isTranslating || !isFocused) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    const wsUrl = `ws://${pcHost.trim()}/ws/translate`;
    setStatusMessage(`Connecting to PC server (${pcHost.trim()})...`);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatusMessage('Connected to PC webcam stream');
      ws.send(JSON.stringify({ action: 'start_pc_camera' }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          word?: string;
          confidence?: number;
        };
        if (data.word) {
          const formatted = formatSignWord(data.word);
          setSentenceWords((prev) => [...prev, formatted]);
          setLastMatch({
            label: formatted,
            confidence: typeof data.confidence === 'number' ? data.confidence : 0,
            latencyMs: 0,
          });
        }
      } catch {
        // Ignore malformed payloads
      }
    };

    ws.onerror = () => {
      setStatusMessage('PC WebSocket connection failed. Check host IP.');
    };

    ws.onclose = () => {
      if (cameraModeRef.current === 'pc' && isTranslatingRef.current) {
        setStatusMessage('PC webcam stream disconnected');
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [cameraMode, isTranslating, isFocused, pcHost]);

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

      const evaluation = evaluateSequence(frames);
      if (evaluation && evaluation.accepted) {
        const formatted = formatSignWord(evaluation.prediction.label);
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

      if (!isTranslatingRef.current || cameraModeRef.current !== 'mobile') {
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
            // Cancelled too early before a full sign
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
    [commitCapturedGesture, setPhase],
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
      setStatusMessage(
        cameraMode === 'mobile' ? 'Tap Start to translate offline' : 'PC webcam paused',
      );
      return;
    }

    if (cameraMode === 'mobile') {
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
    }
    setIsTranslating(true);
  }, [isTranslating, cameraMode, modelState, pluginReady, setPhase]);

  const handleUndo = useCallback(() => {
    setSentenceWords((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setSentenceWords([]);
    setLastMatch(null);
    lastCommittedRef.current = null;
    if (isTranslating && cameraMode === 'mobile') {
      setStatusMessage('Waiting for sign...');
    }
  }, [isTranslating, cameraMode]);

  const sentenceText = useMemo(() => sentenceWords.join(' '), [sentenceWords]);

  function handleSendAndSpeak() {
    if (!sentenceWords.length || paused) return;
    if (live) {
      void bridge.sendSigned(sentenceWords);
      handleClear();
    } else {
      void speakTextWithGeminiTts(sentenceText).then(result => {
        if (result.reason) setStatusMessage(result.reason);
      });
    }
  }

  const handleSwitchMode = useCallback(
    (mode: CameraMode) => {
      if (mode === cameraMode) return;
      setIsTranslating(false);
      setPhase('idle');
      gestureFramesRef.current = [];
      setCameraMode(mode);
      setStatusMessage(
        mode === 'mobile' ? 'Tap Start to translate offline' : 'Ready for PC webcam stream',
      );
    },
    [cameraMode, setPhase],
  );

  const mobileCameraActive =
    isFocused && !paused && cameraMode === 'mobile' && hasPermission && Boolean(device);

  const hudStatusText =
    !isTranslating
      ? 'Preview Ready'
      : gesturePhase === 'signing'
        ? 'Signing...'
        : gesturePhase === 'cooldown'
          ? 'Recognized'
          : 'Waiting for sign...';

  const capturePanel = (<>
        {/* Camera Stage */}
        <View style={[styles.cameraCard, live && {flex:0, height:204}]}>
          {cameraMode === 'mobile' ? (
            !hasPermission ? (
              <View style={styles.centeredFallback}>
                <Ionicons name="camera-outline" size={42} color={COLORS.primary} />
                <Text style={styles.fallbackTitle}>Camera Permission Required</Text>
                <Text style={styles.fallbackBody}>
                  Allow camera access to run offline hand tracking and sign translation.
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
                  No {facing} camera sensor was found on this device.
                </Text>
              </View>
            ) : (
              <View style={styles.cameraContainer}>
                <Camera
                  style={StyleSheet.absoluteFill}
                  device={device}
                  format={format}
                  fps={30}
                  isActive={mobileCameraActive}
                  pixelFormat="yuv"
                  resizeMode="cover"
                  frameProcessor={frameProcessor}
                  onError={(err) => setCameraErrorText(err.message)}
                />

                <LiveCameraHud
                  ref={liveHudRef}
                  facing={facing}
                  active={mobileCameraActive}
                  statusText={hudStatusText}
                />

                <TouchableOpacity
                  style={styles.flipBtn}
                  onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
                  activeOpacity={0.8}
                >
                  <Ionicons name="camera-reverse-outline" size={18} color="#FFFFFF" />
                </TouchableOpacity>

                {cameraErrorText || modelError ? (
                  <View style={styles.errorToast}>
                    <Text style={styles.errorToastText}>
                      {cameraErrorText || modelError?.message}
                    </Text>
                  </View>
                ) : null}
              </View>
            )
          ) : (
            <View style={styles.pcCard}>
              <Ionicons name="desktop-outline" size={40} color={COLORS.primary} />
              <Text style={styles.fallbackTitle}>PC Webcam Server</Text>
              <Text style={styles.fallbackBody}>
                Stream sign predictions from your desktop server over local Wi-Fi.
              </Text>
              <TextInput
                style={styles.hostInput}
                value={pcHost}
                onChangeText={setPcHost}
                placeholder="192.168.1.5:8000"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          )}
        </View>

        {/* Bottom Translation Panel */}
        <View style={[styles.transcriptPanel, { marginBottom: 12 }]}>
          <View style={styles.statusHeader}>
            <View style={styles.statusLeft}>
              <View
                style={[
                  styles.phaseDot,
                  {
                    backgroundColor: !isTranslating
                      ? '#94A3B8'
                      : gesturePhase === 'signing'
                        ? '#EF4444'
                        : gesturePhase === 'cooldown'
                          ? '#10B981'
                          : '#38BDF8',
                  },
                ]}
              />
              <Text style={styles.statusText} numberOfLines={1}>
                {statusMessage}
              </Text>
            </View>

            {lastMatch ? (
              <View style={styles.confidenceChip}>
                <Text style={styles.confidenceChipText}>
                  {lastMatch.label} · {Math.round(lastMatch.confidence * 100)}%
                </Text>
              </View>
            ) : null}
          </View>

          <ScrollView
            nestedScrollEnabled style={styles.sentenceBox}
            contentContainerStyle={styles.sentenceBoxContent}
            showsVerticalScrollIndicator={false}
          >
            {live && sentenceWords.length ? (
              <View style={styles.glossTray}>
                {sentenceWords.map((word, index) => <Text key={index} style={styles.glossChip}>{word}</Text>)}
              </View>
            ) : sentenceText ? (
              <Text style={styles.sentenceText}>{sentenceText}</Text>
            ) : (
              <Text style={styles.sentencePlaceholder}>
                Recognized ASL words will appear here...
              </Text>
            )}
          </ScrollView>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[
                styles.toggleBtn,
                isTranslating ? styles.toggleBtnStop : styles.toggleBtnStart,
              ]}
              disabled={paused}
              onPress={handleToggleTranslation}
              activeOpacity={0.85}
            >
              <Ionicons
                name={isTranslating ? 'pause' : 'play'}
                size={18}
                color="#FFFFFF"
              />
              <Text style={styles.toggleBtnText}>
                {isTranslating ? 'Stop' : 'Start'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryActionBtn, sentenceWords.length === 0 && styles.disabledBtn]}
              onPress={handleUndo}
              disabled={sentenceWords.length === 0}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-undo-outline" size={18} color={COLORS.text} />
              <Text style={styles.secondaryActionLabel}>Undo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryActionBtn, sentenceWords.length === 0 && styles.disabledBtn]}
              onPress={handleClear}
              disabled={sentenceWords.length === 0}
              activeOpacity={0.8}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.error} />
              <Text style={[styles.secondaryActionLabel, { color: COLORS.error }]}>
                Clear
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryActionBtn, sentenceWords.length === 0 && styles.disabledBtn]}
              onPress={handleSendAndSpeak}
              disabled={sentenceWords.length === 0 || paused}
              activeOpacity={0.8}
            >
              <Ionicons name="volume-high-outline" size={18} color={COLORS.primaryContainer} />
              <Text style={[styles.secondaryActionLabel, { color: COLORS.primaryContainer }]}>
                {live ? 'Send & Speak' : 'Speak'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
  </>);
  return (
    <LinearGradient colors={['#FFFFFF', '#F8FAFC']} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header & Mode Switch */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{live ? 'Live Bridge' : 'Quick Sign'}</Text>
            <Text style={styles.subtitle}>
              {live ? 'Sign, speak or type' : cameraMode === 'mobile' ? 'Offline phone camera' : 'PC Webcam Companion'}
            </Text>
          </View>

          <View style={styles.modeSwitcher}>
            {['Live Bridge', 'Quick Sign'].map((label, index) => {
              const selected = live === (index === 0);
              return (
                <TouchableOpacity
                  key={label}
                  style={[styles.modeTab, selected && styles.modeTabActive]}
                  onPress={() => {
                    if (selected) return;
                    handleSwitchMode('mobile');
                    setIsTranslating(false);
                    setPhase('idle');
                    gestureFramesRef.current = [];
                    setLive(index === 0);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.modeTabText, selected && styles.modeTabTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        {!live && <View style={[styles.modeSwitcher, {alignSelf:'flex-start', marginBottom:8}]}>
            <TouchableOpacity
              style={[styles.modeTab, cameraMode === 'mobile' && styles.modeTabActive]}
              onPress={() => handleSwitchMode('mobile')}
            >
              <Text
                style={[
                  styles.modeTabText,
                  cameraMode === 'mobile' && styles.modeTabTextActive,
                ]}
              >
                Phone AI
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeTab, cameraMode === 'pc' && styles.modeTabActive]}
              onPress={() => handleSwitchMode('pc')}
            >
              <Text
                style={[styles.modeTabText, cameraMode === 'pc' && styles.modeTabTextActive]}
              >
                PC Cam
              </Text>
            </TouchableOpacity>
        </View>}
        {live ? (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              ref={liveScroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 24 }}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => {
                if (lastScrolledMessage.current === bridge.messages.length) return;
                lastScrolledMessage.current = bridge.messages.length;
                liveScroll.current?.scrollToEnd({ animated: true });
              }}
            >
              {capturePanel}
              <BridgeConversationList
                messages={bridge.messages}
                onReplay={bridge.replay}
                onPlay={bridge.openPartner}
                onStarter={(text) => {
                  bridge.setDraft(text);
                  setTimeout(() => liveScroll.current?.scrollToEnd({ animated: true }), 80);
                }}
                busy={paused}
              />
              <Text style={styles.composerLabel}>Hearing reply</Text>
              <TextInput
                style={styles.composerInput}
                value={bridge.draft}
                onChangeText={bridge.setDraft}
                accessibilityLabel="Hearing reply"
                placeholder="Type a reply"
                placeholderTextColor="#64748B"
                maxLength={500}
                returnKeyType="send"
                onFocus={() =>
                  setTimeout(() => liveScroll.current?.scrollToEnd({ animated: true }), 120)
                }
                onSubmitEditing={() => {
                  void bridge.sendText();
                }}
              />
              <View style={styles.composerActions}>
                <BridgeButton
                  label={bridge.busy ? 'Sending...' : 'Send reply'}
                  onPress={bridge.sendText}
                  selected
                  disabled={bridge.busy || paused || !bridge.draft.trim()}
                />
                <BridgeButton
                  label={
                    bridge.mic === 'recording'
                      ? 'Stop (' + bridge.seconds + '/10s)'
                      : bridge.mic === 'starting'
                        ? 'Opening mic...'
                        : bridge.mic === 'processing'
                          ? 'Translating...'
                          : 'Record voice'
                  }
                  onPress={bridge.toggleMic}
                  disabled={
                    bridge.busy || bridge.mic === 'starting' || bridge.mic === 'processing'
                  }
                />
              </View>
              <Text accessibilityLiveRegion="polite" style={styles.voiceHint}>
                {bridge.notice ||
                  'Voice replies are sent to Gemini. Recording stops after 10 seconds.'}
              </Text>
            </ScrollView>
          </KeyboardAvoidingView>
        ) : (
          capturePanel
        )}
        {bridge.partner && <Modal visible animationType="fade" onRequestClose={bridge.closePartner}>
          <SafeAreaView style={{flex:1, backgroundColor:'#FFFFFF'}}>
            <SignSequencePlayer message={bridge.partner.message} initialFlip={bridge.partner.flipped} onClose={bridge.closePartner}/>
          </SafeAreaView>
        </Modal>}
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  glossTray: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  glossChip: { color: '#075985', backgroundColor: '#E0F2FE', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  composerLabel:{fontSize:16,fontWeight:'700',color:'#0F172A',marginBottom:6},
  composerInput:{backgroundColor:'#FFFFFF',borderColor:'#E2E8F0',borderWidth:1,borderRadius:12,padding:12,color:'#0F172A'},
  composerActions:{flexDirection:'row',gap:8,marginTop:8},
  voiceHint:{fontSize:12,color:'#475569',marginVertical:6},
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
    gap: 10,
  },
  title: {
    ...TYPOGRAPHY.headlineMedium,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  modeSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: BORDER_RADIUS.pill,
    padding: 3,
  },
  modeTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.pill,
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOWS.sm,
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  modeTabTextActive: {
    color: COLORS.primaryContainer,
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
  pcCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  fallbackTitle: {
    ...TYPOGRAPHY.headlineMedium,
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  fallbackBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  hostInput: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.pill,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  transcriptPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    ...SHADOWS.soft,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  statusLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  phaseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    ...TYPOGRAPHY.labelMedium,
    color: COLORS.textSecondary,
    flex: 1,
  },
  confidenceChip: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.pill,
  },
  confidenceChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369A1',
  },
  sentenceBox: {
    minHeight: 54,
    maxHeight: 84,
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sentenceBoxContent: {
    padding: 10,
    justifyContent: 'center',
  },
  sentenceText: {
    ...TYPOGRAPHY.bodyLarge,
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  sentencePlaceholder: {
    ...TYPOGRAPHY.bodyMedium,
    fontSize: 14,
    color: '#94A3B8',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleBtn: {
    flex: 1.2,
    height: 44,
    borderRadius: BORDER_RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toggleBtnStart: {
    backgroundColor: COLORS.primary,
  },
  toggleBtnStop: {
    backgroundColor: '#EF4444',
  },
  toggleBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 1,
    height: 44,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  secondaryActionLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.text,
  },
});
