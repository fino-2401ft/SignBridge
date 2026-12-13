import React, { useCallback, useEffect, useRef, useState } from 'react';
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
} from 'react-native-vision-camera';

import { BORDER_RADIUS, COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../theme/theme';
import { useOnDeviceIslr } from '../ml/useOnDeviceIslr';
import { LiveCameraHud, type LiveCameraHudHandle } from '../components/camera/LiveCameraHud';
import { useFreeSignDetector } from '../hooks/useFreeSignDetector';
import { useLiveBridge } from '../hooks/useLiveBridge';
import { BridgeConversationList } from '../components/bridge/BridgeConversationList';
import { SignSequencePlayer } from '../components/bridge/SignSequencePlayer';
import { glossToOfflineEnglish, type SignTone } from '../utils/aslToEnglishGrammar';

const TONE_OPTIONS: readonly { value: SignTone; label: string }[] = [
  { value: 'statement', label: 'Statement' },
  { value: 'question', label: 'Question ?' },
  { value: 'negative', label: 'Negative' },
];

const REPLY_STARTERS = [
  'Wait please, hot drink or food?',
  'Here, give water please',
  'Hungry? Food or sleep home?',
  'Tomorrow night, bye!',
] as const;

export const TranslationScreen: React.FC = () => {
  const isFocused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setForeground(state !== 'background'),
    );
    return () => subscription.remove();
  }, []);

  const [replyModalOpen, setReplyModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [clearedBannerId, setClearedBannerId] = useState<string | null>(null);
  const [tone, setTone] = useState<SignTone>('statement');
  const [livePreview, setLivePreview] = useState<{
    key: string;
    text: string;
    provider: 'gemini' | 'openrouter' | 'offline_fallback';
    refining: boolean;
  } | null>(null);

  const bridge = useLiveBridge(isFocused, true, () =>
    setReplyModalOpen(false),
  );

  const paused =
    !foreground ||
    replyModalOpen ||
    historyModalOpen ||
    bridge.mic !== 'idle' ||
    Boolean(bridge.partner);

  const { hasPermission, requestPermission } = useCameraPermission();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(facing);
  const format = useCameraFormat(device, [
    { videoResolution: { width: 640, height: 480 } },
    { fps: 30 },
  ]);
  const [cameraErrorText, setCameraErrorText] = useState<string | null>(null);

  const { modelState, modelError, pluginReady, extractLandmarks, evaluateSequence } =
    useOnDeviceIslr();
  const liveHudRef = useRef<LiveCameraHudHandle | null>(null);

  const detector = useFreeSignDetector({
    active: isFocused && foreground,
    paused,
    modelState,
    pluginReady,
    extractLandmarks,
    evaluateSequence,
    liveHudRef,
  });

  const activeSignedBanner =
    bridge.latestSignedMessage && bridge.latestSignedMessage.id !== clearedBannerId
      ? bridge.latestSignedMessage
      : null;

  const sentenceKey = `${tone}|${detector.sentenceWords.join(' ')}`;

  useEffect(() => {
    if (!detector.sentenceWords.length) {
      setLivePreview(null);
      return;
    }
    const wordsSnapshot = [...detector.sentenceWords];
    const currentKey = `${tone}|${wordsSnapshot.join(' ')}`;
    const offlineText = glossToOfflineEnglish(wordsSnapshot, tone);
    const readyToRefine = detector.gesturePhase !== 'signing';

    setLivePreview({
      key: currentKey,
      text: offlineText,
      provider: 'offline_fallback',
      refining: readyToRefine,
    });

    if (!readyToRefine) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      void bridge.previewSignedSentence(wordsSnapshot, tone).then((result) => {
        if (cancelled) return;
        setLivePreview((prev) =>
          prev && prev.key === currentKey
            ? {
                key: currentKey,
                text: result.naturalEnglish,
                provider: result.provider,
                refining: false,
              }
            : prev,
        );
      });
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [detector.sentenceWords, detector.gesturePhase, tone, bridge.messages.length, bridge.previewSignedSentence]);

  const handleClear = useCallback(() => {
    detector.handleClear();
    setTone('statement');
    setLivePreview(null);
    if (bridge.latestSignedMessage) {
      setClearedBannerId(bridge.latestSignedMessage.id);
    }
  }, [detector, bridge.latestSignedMessage]);

  const handleSpeak = useCallback(() => {
    if (!detector.sentenceWords.length || paused) return;
    const words = [...detector.sentenceWords];
    const currentKey = `${tone}|${words.join(' ')}`;
    const precomputed =
      livePreview && livePreview.key === currentKey && !livePreview.refining
        ? { naturalEnglish: livePreview.text, provider: livePreview.provider }
        : undefined;
    setClearedBannerId(null);
    detector.handleClear();
    setTone('statement');
    setLivePreview(null);
    void bridge.sendSigned(words, { tone, precomputed });
  }, [detector, paused, bridge, tone, livePreview]);

  const handleCloseReplySheet = useCallback(() => {
    if (bridge.mic === 'processing' || bridge.mic === 'starting') return;
    if (bridge.mic === 'recording') {
      void bridge.toggleMic();
    }
    setReplyModalOpen(false);
  }, [bridge]);

  const mobileCameraActive =
    isFocused && !paused && hasPermission && Boolean(device);

  const hasAnyOutput = detector.sentenceWords.length > 0 || Boolean(activeSignedBanner);

  return (
    <LinearGradient colors={['#FFFFFF', '#F8FAFC']} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Live Translator</Text>
            <Text style={styles.subtitle}>Offline ASL camera · Two-way bridge</Text>
          </View>

          <TouchableOpacity
            style={styles.historyBtn}
            onPress={() => setHistoryModalOpen(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="chatbubbles-outline" size={16} color="#0284C7" />
            <Text style={styles.historyBtnText}>History</Text>
            {bridge.messages.length > 0 ? (
              <View style={styles.historyBadge}>
                <Text style={styles.historyBadgeText}>{bridge.messages.length}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Large Center Camera Stage */}
        <View style={styles.cameraCard}>
          {!hasPermission ? (
            <View style={styles.centeredFallback}>
              <Ionicons name="camera-outline" size={42} color={COLORS.primary} />
              <Text style={styles.fallbackTitle}>Camera Permission Required</Text>
              <Text style={styles.fallbackBody}>
                Allow camera access to run offline hand tracking and live ASL translation.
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
                frameProcessor={detector.frameProcessor}
                onError={(err) => setCameraErrorText(err.message)}
              />

              <LiveCameraHud
                ref={liveHudRef}
                facing={facing}
                active={mobileCameraActive}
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

        {/* Compact Live Output & Controls */}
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
            {detector.sentenceWords.length > 0 ? (
              <View style={styles.previewWrap}>
                <View style={styles.previewSentenceRow}>
                  <Text style={styles.sentenceText}>
                    {(livePreview && livePreview.key === sentenceKey
                      ? livePreview.text
                      : glossToOfflineEnglish(detector.sentenceWords, tone)) ||
                      detector.sentenceWords.join(' ')}
                  </Text>
                  <View
                    style={[
                      styles.sourceBadge,
                      livePreview?.provider && livePreview.provider !== 'offline_fallback'
                        ? styles.sourceBadgeAi
                        : styles.sourceBadgeOffline,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourceBadgeText,
                        livePreview?.provider && livePreview.provider !== 'offline_fallback'
                          ? styles.sourceBadgeTextAi
                          : styles.sourceBadgeTextOffline,
                      ]}
                    >
                      {livePreview?.refining
                        ? 'Refining...'
                        : livePreview?.provider && livePreview.provider !== 'offline_fallback'
                          ? 'AI Context'
                          : 'Offline Grammar'}
                    </Text>
                  </View>
                </View>

                <View style={styles.glossTray}>
                  {detector.sentenceWords.map((word, index) => (
                    <View key={`${word}-${index}`} style={styles.glossChip}>
                      <Text style={styles.glossChipText}>{word}</Text>
                    </View>
                  ))}
                  <TouchableOpacity
                    style={styles.undoInlineChip}
                    onPress={detector.handleUndo}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="backspace-outline" size={12} color="#475569" />
                    <Text style={styles.undoInlineText}>Undo</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : activeSignedBanner ? (
              <View style={styles.spokenBannerRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.sentenceText}>
                    {activeSignedBanner.naturalEnglish}
                  </Text>
                  <Text style={styles.bannerGlossCaption}>
                    {activeSignedBanner.rawGloss.join(' · ').toUpperCase()}
                    {activeSignedBanner.voiceStatus
                      ? ` · ${activeSignedBanner.voiceStatus}`
                      : ''}
                  </Text>
                </View>
                {activeSignedBanner.audioUri ? (
                  <TouchableOpacity
                    style={styles.inlineReplayBtn}
                    onPress={() =>
                      activeSignedBanner.audioUri &&
                      bridge.replay(activeSignedBanner.audioUri)
                    }
                    activeOpacity={0.8}
                  >
                    <Ionicons name="volume-high" size={16} color="#0284C7" />
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <Text style={styles.sentencePlaceholder}>
                Tap Start and sign in ASL — words appear here.
              </Text>
            )}
          </ScrollView>

          {(detector.isTranslating || detector.sentenceWords.length > 0) ? (
            <View style={styles.toneBar}>
              {TONE_OPTIONS.map((item) => {
                const activeTone = tone === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.tonePill, activeTone && styles.tonePillActive]}
                    onPress={() => setTone(item.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.tonePillText, activeTone && styles.tonePillTextActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[
                styles.toggleBtn,
                detector.isTranslating ? styles.toggleBtnStop : styles.toggleBtnStart,
              ]}
              disabled={paused}
              onPress={detector.handleToggleTranslation}
              activeOpacity={0.85}
            >
              <Ionicons
                name={detector.isTranslating ? 'pause' : 'play'}
                size={16}
                color="#FFFFFF"
              />
              <Text style={styles.toggleBtnText}>
                {detector.isTranslating ? 'Stop' : 'Start'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryActionBtn, !hasAnyOutput && styles.disabledBtn]}
              onPress={handleClear}
              disabled={!hasAnyOutput}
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
                detector.sentenceWords.length === 0 && styles.disabledBtn,
              ]}
              onPress={handleSpeak}
              disabled={detector.sentenceWords.length === 0 || paused}
              activeOpacity={0.8}
            >
              <Ionicons name="volume-high-outline" size={17} color="#0284C7" />
              <Text style={[styles.secondaryActionLabel, { color: '#0284C7' }]}>
                Speak
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.replyPrimaryBtn}
              onPress={() => setReplyModalOpen(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={17} color="#FFFFFF" />
              <Text style={styles.replyPrimaryText}>Reply</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Partner Reply Bottom Sheet */}
        <Modal
          visible={replyModalOpen}
          transparent
          animationType="slide"
          onRequestClose={handleCloseReplySheet}
        >
          <KeyboardAvoidingView
            style={styles.sheetBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <TouchableOpacity
              style={styles.sheetDismissArea}
              activeOpacity={1}
              onPress={handleCloseReplySheet}
            />
            <View style={styles.sheetCard}>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetTitle}>Reply to Signer</Text>
                  <Text style={styles.sheetSub}>
                    Type or record voice — signs play automatically on screen
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={handleCloseReplySheet}
                  activeOpacity={0.75}
                >
                  <Ionicons name="close" size={20} color="#475569" />
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.starterRow}
              >
                {REPLY_STARTERS.map((phrase) => (
                  <TouchableOpacity
                    key={phrase}
                    style={styles.starterChip}
                    onPress={() => bridge.setDraft(phrase)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.starterChipText}>{phrase}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={styles.composerInput}
                value={bridge.draft}
                onChangeText={bridge.setDraft}
                accessibilityLabel="Reply message"
                placeholder="Type in English or Vietnamese..."
                placeholderTextColor="#94A3B8"
                maxLength={500}
                returnKeyType="send"
                onSubmitEditing={() => {
                  void bridge.sendText();
                }}
              />

              <View style={styles.sheetActions}>
                <TouchableOpacity
                  style={[
                    styles.sendSignsBtn,
                    (bridge.busy ||
                      bridge.mic !== 'idle' ||
                      !bridge.draft.trim()) &&
                      styles.disabledBtn,
                  ]}
                  onPress={bridge.sendText}
                  disabled={
                    bridge.busy || bridge.mic !== 'idle' || !bridge.draft.trim()
                  }
                  activeOpacity={0.85}
                >
                  <Ionicons name="send" size={16} color="#FFFFFF" />
                  <Text style={styles.sendSignsText}>
                    {bridge.busy ? 'Translating...' : 'Send & Show Signs'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.micBtn,
                    bridge.mic === 'recording' && styles.micBtnRecording,
                    (bridge.busy ||
                      bridge.mic === 'starting' ||
                      bridge.mic === 'processing') &&
                      styles.disabledBtn,
                  ]}
                  onPress={bridge.toggleMic}
                  disabled={
                    bridge.busy ||
                    bridge.mic === 'starting' ||
                    bridge.mic === 'processing'
                  }
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={bridge.mic === 'recording' ? 'stop-circle' : 'mic-outline'}
                    size={18}
                    color={bridge.mic === 'recording' ? '#FFFFFF' : '#0284C7'}
                  />
                  <Text
                    style={[
                      styles.micBtnText,
                      bridge.mic === 'recording' && { color: '#FFFFFF' },
                    ]}
                  >
                    {bridge.mic === 'recording'
                      ? `Stop (${bridge.seconds}/10s)`
                      : bridge.mic === 'starting'
                        ? 'Opening...'
                        : bridge.mic === 'processing'
                          ? 'Translating...'
                          : 'Record Voice'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text accessibilityLiveRegion="polite" style={styles.voiceHint}>
                {bridge.notice ||
                  'Voice recording stops automatically at 10 seconds.'}
              </Text>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Conversation History Modal */}
        <Modal
          visible={historyModalOpen}
          animationType="slide"
          onRequestClose={() => setHistoryModalOpen(false)}
        >
          <SafeAreaView style={styles.historyModalSafe} edges={['top', 'bottom']}>
            <View style={styles.historyModalHeader}>
              <Text style={styles.historyModalTitle}>Conversation History</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setHistoryModalOpen(false)}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView
              contentContainerStyle={styles.historyScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <BridgeConversationList
                messages={bridge.messages}
                onReplay={bridge.replay}
                onPlay={(msg, flipped) => {
                  setHistoryModalOpen(false);
                  bridge.openPartner(msg, flipped);
                }}
                onStarter={(text) => {
                  setHistoryModalOpen(false);
                  bridge.setDraft(text);
                  setReplyModalOpen(true);
                }}
                busy={bridge.mic !== 'idle'}
              />
            </ScrollView>
          </SafeAreaView>
        </Modal>

        {/* Partner Sign Sequence Modal (Video | Avatar 250 + Flip 180°) */}
        {bridge.partner ? (
          <Modal
            visible
            animationType="fade"
            onRequestClose={bridge.closePartner}
          >
            <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
              <SignSequencePlayer
                message={bridge.partner.message}
                initialFlip={bridge.partner.flipped}
                onClose={bridge.closePartner}
              />
            </SafeAreaView>
          </Modal>
        ) : null}
      </SafeAreaView>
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
    color: '#0F172A',
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: '#475569',
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...SHADOWS.sm,
  },
  historyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  historyBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0EA5E9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  historyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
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
    maxHeight: 118,
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sentenceBoxContent: {
    padding: 10,
    justifyContent: 'center',
  },
  previewWrap: {
    gap: 7,
  },
  previewSentenceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  sourceBadge: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    marginTop: 2,
  },
  sourceBadgeAi: {
    backgroundColor: '#E0F2FE',
    borderColor: '#7DD3FC',
  },
  sourceBadgeOffline: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  sourceBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sourceBadgeTextAi: {
    color: '#0284C7',
  },
  sourceBadgeTextOffline: {
    color: '#475569',
  },
  glossTray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  glossChip: {
    backgroundColor: '#E0F2FE',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  glossChipText: {
    color: '#0369A1',
    fontSize: 12,
    fontWeight: '700',
  },
  undoInlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  undoInlineText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  toneBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tonePill: {
    flex: 1,
    height: 28,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tonePillActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0EA5E9',
  },
  tonePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  tonePillTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  spokenBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerGlossCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  inlineReplayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sentenceText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 20,
  },
  sentencePlaceholder: {
    fontSize: 13,
    color: '#94A3B8',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  toggleBtn: {
    flex: 1.05,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  toggleBtnStart: {
    backgroundColor: '#0284C7',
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
    flex: 0.85,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  secondaryActionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.text,
  },
  replyPrimaryBtn: {
    flex: 1.15,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0EA5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  replyPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  // Reply Bottom Sheet
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetDismissArea: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  starterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  starterChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  starterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  composerInput: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
  },
  sendSignsBtn: {
    flex: 1.2,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#0EA5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sendSignsText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  micBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  micBtnRecording: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  micBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
  },
  voiceHint: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  // History Modal
  historyModalSafe: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  historyModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  historyModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  historyScrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
});
