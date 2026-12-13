import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
} from 'react-native-vision-camera';

import { BORDER_RADIUS, COLORS, SHADOWS, TYPOGRAPHY } from '../../theme/theme';
import type { OnDeviceIslrHook } from '../../ml/useOnDeviceIslr';
import { LiveCameraHud, type LiveCameraHudHandle } from '../camera/LiveCameraHud';
import { useFreeSignDetector } from '../../hooks/useFreeSignDetector';
import { naturalizeAslGloss } from '../../services/bridgeAi.service';
import {
  speakTextWithGeminiTts,
  stopActiveAudioPlayback,
} from '../../services/bridgeAudio.service';

interface FreeSignPracticeProps {
  isFocused: boolean;
  modelState: OnDeviceIslrHook['modelState'];
  modelError?: Error;
  pluginReady: boolean;
  extractLandmarks: OnDeviceIslrHook['extractLandmarks'];
  evaluateSequence: OnDeviceIslrHook['evaluateSequence'];
}

export const FreeSignPractice: React.FC<FreeSignPracticeProps> = ({
  isFocused,
  modelState,
  modelError,
  pluginReady,
  extractLandmarks,
  evaluateSequence,
}) => {
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setForeground(state !== 'background'),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    return () => {
      void stopActiveAudioPlayback().catch(() => undefined);
    };
  }, []);

  const { hasPermission, requestPermission } = useCameraPermission();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(facing);
  const format = useCameraFormat(device, [
    { videoResolution: { width: 640, height: 480 } },
    { fps: 30 },
  ]);
  const [cameraErrorText, setCameraErrorText] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [spokenSentence, setSpokenSentence] = useState('');
  const [voiceNote, setVoiceNote] = useState('');

  const liveHudRef = useRef<LiveCameraHudHandle | null>(null);
  const active = isFocused && foreground;

  const detector = useFreeSignDetector({
    active,
    paused: false,
    modelState,
    pluginReady,
    extractLandmarks,
    evaluateSequence,
    liveHudRef,
  });

  const handleClearAll = useCallback(() => {
    detector.handleClear();
    setSpokenSentence('');
    setVoiceNote('');
  }, [detector]);

  const handleSpeak = useCallback(async () => {
    if (!detector.sentenceWords.length || speaking) return;
    setSpeaking(true);
    setVoiceNote('');
    try {
      const natural = await naturalizeAslGloss(detector.sentenceWords);
      setSpokenSentence(natural.naturalEnglish);
      const result = await speakTextWithGeminiTts(natural.naturalEnglish);
      if (result.reason) {
        setVoiceNote(result.reason);
      }
    } finally {
      setSpeaking(false);
    }
  }, [detector.sentenceWords, speaking]);

  const cameraActive = active && hasPermission && Boolean(device);

  return (
    <View style={styles.root}>
      {/* Info Strip */}
      <View style={styles.infoBanner}>
        <Ionicons name="sparkles-outline" size={16} color="#0284C7" />
        <Text style={styles.infoText}>
          Free practice across all 250 ISLR signs offline — pause briefly after each sign.
        </Text>
      </View>

      {/* Large Camera Stage */}
      <View style={styles.cameraCard}>
        {!hasPermission ? (
          <View style={styles.centeredFallback}>
            <Ionicons name="camera-outline" size={42} color={COLORS.primary} />
            <Text style={styles.fallbackTitle}>Camera Permission Required</Text>
            <Text style={styles.fallbackBody}>
              Allow camera access to practice any of the 250 ASL signs offline.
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
              isActive={cameraActive}
              pixelFormat="yuv"
              resizeMode="cover"
              frameProcessor={detector.frameProcessor}
              onError={(err) => setCameraErrorText(err.message)}
            />

            <LiveCameraHud
              ref={liveHudRef}
              facing={facing}
              active={cameraActive}
              statusText={detector.hudStatusText}
            />

            <TouchableOpacity
              style={styles.flipPillBtn}
              onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-reverse-outline" size={16} color="#FFFFFF" />
              <Text style={styles.flipPillText}>
                {facing === 'front' ? 'Front' : 'Back'}
              </Text>
            </TouchableOpacity>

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

      {/* Bottom Free-Sign Transcript & Controls */}
      <View style={styles.transcriptPanel}>
        <View style={styles.statusHeader}>
          <View style={styles.statusLeft}>
            <View
              style={[
                styles.phaseDot,
                {
                  backgroundColor: !detector.isTranslating
                    ? '#94A3B8'
                    : detector.gesturePhase === 'signing'
                      ? '#EF4444'
                      : detector.gesturePhase === 'cooldown'
                        ? '#10B981'
                        : '#38BDF8',
                },
              ]}
            />
            <Text style={styles.statusText} numberOfLines={1}>
              {detector.statusMessage}
            </Text>
          </View>

          {detector.lastMatch ? (
            <View style={styles.confidenceChip}>
              <Text style={styles.confidenceChipText}>
                {detector.lastMatch.label} · {Math.round(detector.lastMatch.confidence * 100)}%
              </Text>
            </View>
          ) : null}
        </View>

        <ScrollView
          style={styles.sentenceBox}
          contentContainerStyle={styles.sentenceBoxContent}
          showsVerticalScrollIndicator={false}
        >
          {detector.sentenceText ? (
            <Text style={styles.sentenceText}>{detector.sentenceText}</Text>
          ) : (
            <Text style={styles.sentencePlaceholder}>
              Recognized ASL words will appear here...
            </Text>
          )}
          {spokenSentence ? (
            <Text style={styles.spokenCaption}>
              {spokenSentence}
              {voiceNote ? ` · ${voiceNote}` : ''}
            </Text>
          ) : null}
        </ScrollView>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              detector.isTranslating ? styles.toggleBtnStop : styles.toggleBtnStart,
            ]}
            onPress={detector.handleToggleTranslation}
            activeOpacity={0.85}
          >
            <Ionicons
              name={detector.isTranslating ? 'pause' : 'play'}
              size={17}
              color="#FFFFFF"
            />
            <Text style={styles.toggleBtnText}>
              {detector.isTranslating ? 'Stop' : 'Start'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryActionBtn,
              detector.sentenceWords.length === 0 && styles.disabledBtn,
            ]}
            onPress={detector.handleUndo}
            disabled={detector.sentenceWords.length === 0}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-undo-outline" size={17} color={COLORS.text} />
            <Text style={styles.secondaryActionLabel}>Undo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryActionBtn,
              detector.sentenceWords.length === 0 && !spokenSentence && styles.disabledBtn,
            ]}
            onPress={handleClearAll}
            disabled={detector.sentenceWords.length === 0 && !spokenSentence}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={17} color={COLORS.error} />
            <Text style={[styles.secondaryActionLabel, { color: COLORS.error }]}>
              Clear
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryActionBtn,
              (detector.sentenceWords.length === 0 || speaking) && styles.disabledBtn,
            ]}
            onPress={() => void handleSpeak()}
            disabled={detector.sentenceWords.length === 0 || speaking}
            activeOpacity={0.8}
          >
            <Ionicons name="volume-high-outline" size={17} color="#0284C7" />
            <Text style={[styles.secondaryActionLabel, { color: '#0284C7' }]}>
              {speaking ? '...' : 'Speak'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#0369A1',
    fontWeight: '600',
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
  flipPillBtn: {
    position: 'absolute',
    right: 12,
    top: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  flipPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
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
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
    marginBottom: 10,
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
    maxHeight: 88,
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sentenceBoxContent: {
    padding: 10,
    justifyContent: 'center',
    gap: 4,
  },
  sentenceText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  spokenCaption: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284C7',
  },
  sentencePlaceholder: {
    fontSize: 13,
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
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toggleBtnStart: {
    backgroundColor: '#0EA5E9',
  },
  toggleBtnStop: {
    backgroundColor: '#EF4444',
  },
  toggleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 0.9,
    height: 44,
    borderRadius: 12,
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
    fontWeight: '700',
    color: COLORS.text,
  },
});

