import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode } from 'expo-av';
import { Sign } from '../../types/data.types';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../../theme/theme';
import { getVideoAsset } from '../../utils/videoMap';

const { width } = Dimensions.get('window');

export type QuizMode = 'video-to-word' | 'meaning-to-technique' | 'sentence-order';

export interface TechniqueOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface SentenceOrderTask {
  vietnamesePrompt: string;
  correctGlossOrder: string[];
  shuffledGlosses: string[];
  hint: string;
}

export interface QuizQuestion {
  mode?: QuizMode;
  sign: Sign;           // The correct answer
  options: Sign[];      // 4 options including correct one (shuffled)
  techniqueOptions?: TechniqueOption[];
  sentenceTask?: SentenceOrderTask;
}

interface QuizCardProps {
  question: QuizQuestion;
  questionIndex: number;
  totalQuestions: number;
  onAnswer: (isCorrect: boolean) => void;
}

type AnswerState = 'unanswered' | 'correct' | 'wrong';

const QuizCard: React.FC<QuizCardProps> = ({
  question, questionIndex, totalQuestions, onAnswer,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answerState, setAnswerState] = useState<AnswerState>('unanswered');
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const mode: QuizMode = question.mode || 'video-to-word';

  useEffect(() => {
    setSelectedId(null);
    setAnswerState('unanswered');
    setVideoLoaded(false);
    setPickedIndices([]);
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [questionIndex, question.sign.id, mode]);

  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleSelect = (sign: Sign) => {
    if (answerState !== 'unanswered') return;

    const isCorrect = sign.id === question.sign.id;
    setSelectedId(sign.id);
    setAnswerState(isCorrect ? 'correct' : 'wrong');

    if (!isCorrect) {
      triggerShake();
    }

    // Auto-advance after a short delay
    setTimeout(() => {
      fadeAnim.setValue(0);
      onAnswer(isCorrect);
    }, 1500);
  };

  const handleSelectTechnique = (opt: TechniqueOption) => {
    if (answerState !== 'unanswered') return;
    setSelectedId(opt.id);
    setAnswerState(opt.isCorrect ? 'correct' : 'wrong');
    if (!opt.isCorrect) triggerShake();
    setTimeout(() => {
      fadeAnim.setValue(0);
      onAnswer(opt.isCorrect);
    }, 1700);
  };

  const handleCheckSentence = () => {
    if (answerState !== 'unanswered' || !question.sentenceTask) return;
    const picked = pickedIndices.map(i => question.sentenceTask!.shuffledGlosses[i]);
    const isCorrect = picked.join(' ') === question.sentenceTask.correctGlossOrder.join(' ');
    setAnswerState(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect) triggerShake();
  };

  const getOptionStyle = (sign: Sign) => {
    if (selectedId === null) return styles.optionDefault;
    if (sign.id === question.sign.id) return styles.optionCorrect;
    if (sign.id === selectedId) return styles.optionWrong;
    return styles.optionDimmed;
  };

  const getOptionTextStyle = (sign: Sign): any => {
    if (selectedId === null) return styles.optionText;
    if (sign.id === question.sign.id) return [styles.optionText, { color: '#16A34A', fontWeight: 'bold' }];
    if (sign.id === selectedId) return [styles.optionText, { color: '#DC2626', fontWeight: 'bold' }];
    return [styles.optionText, { opacity: 0.5 }];
  };

  // Resolve video source
  const localAsset = getVideoAsset(question.sign.id);
  const cloudUrl = question.sign.videoURL || undefined;
  const videoSource = cloudUrl ? { uri: cloudUrl } : localAsset;

  return (
    <Animated.View
      style={[
        styles.container,
        { opacity: fadeAnim, transform: [{ translateX: shakeAnim }] },
      ]}
    >
      {/* Question Header */}
      <View style={styles.questionHeader}>
        <Text style={styles.questionCounter}>Question {questionIndex + 1} / {totalQuestions}</Text>
        <Text style={styles.questionType}>
          {mode === 'sentence-order'
            ? 'ASL Grammar'
            : mode === 'meaning-to-technique'
              ? 'Sign Technique'
              : 'Sign Recognition'}
        </Text>
      </View>

      {mode === 'video-to-word' && (
        <>
          {/* Looping Gesture Video Card */}
          <View style={styles.videoCard}>
            {videoSource ? (
              <>
                <Video
                  source={videoSource}
                  style={styles.video}
                  resizeMode={ResizeMode.COVER}
                  isLooping
                  shouldPlay
                  useNativeControls={false}
                  onLoad={() => setVideoLoaded(true)}
                />
                {!videoLoaded && (
                  <View style={styles.loaderWrap}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                  </View>
                )}
              </>
            ) : (
              <View style={styles.noVideo}>
                <Ionicons name="videocam-off-outline" size={40} color="rgba(0,0,0,0.3)" />
                <Text style={styles.noVideoText}>No gesture video available</Text>
              </View>
            )}
          </View>

          <Text style={styles.promptText}>Select the correct sign for the gesture above:</Text>

          <View style={styles.optionsContainer}>
            {question.options.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[styles.optionBtn, getOptionStyle(option)]}
                onPress={() => handleSelect(option)}
                activeOpacity={0.85}
                disabled={answerState !== 'unanswered'}
              >
                <Text style={getOptionTextStyle(option)}>{option.title}</Text>

                {selectedId !== null && option.id === question.sign.id && (
                  <Ionicons name="checkmark-circle" size={22} color="#16A34A" style={styles.optionIcon} />
                )}
                {selectedId === option.id && option.id !== question.sign.id && (
                  <Ionicons name="close-circle" size={22} color="#DC2626" style={styles.optionIcon} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {mode === 'meaning-to-technique' && question.techniqueOptions && (
        <>
          <View style={styles.techniquePromptCard}>
            <Text style={styles.techniqueBadge}>ACTIVE RECALL</Text>
            <Text style={styles.techniqueWord}>{question.sign.title}</Text>
            <Text style={styles.techniqueQuestion}>
              Which handshape and movement correctly form this sign?
            </Text>
          </View>

          <View style={styles.optionsContainer}>
            {question.techniqueOptions.map((opt) => {
              const btnStyle =
                selectedId === null
                  ? styles.optionDefault
                  : opt.isCorrect
                    ? styles.optionCorrect
                    : opt.id === selectedId
                      ? styles.optionWrong
                      : styles.optionDimmed;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.techniqueOptionBtn, btnStyle]}
                  onPress={() => handleSelectTechnique(opt)}
                  activeOpacity={0.85}
                  disabled={answerState !== 'unanswered'}
                >
                  <Text style={styles.techniqueOptionText}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}

      {mode === 'sentence-order' && question.sentenceTask && (
        <>
          <View style={styles.techniquePromptCard}>
            <Text style={styles.techniqueBadge}>ASL SENTENCE BUILDER</Text>
            <Text style={styles.sentencePromptVi}>"{question.sentenceTask.vietnamesePrompt}"</Text>
            <Text style={styles.techniqueQuestion}>
              Tap the ASL Gloss cards in order (Time → Topic → Action):
            </Text>
          </View>

          {/* Answer slot */}
          <View style={styles.sentenceTray}>
            {pickedIndices.length === 0 ? (
              <Text style={styles.sentencePlaceholder}>Tap the word chips below to build the sentence...</Text>
            ) : (
              <View style={styles.chipsWrap}>
                {pickedIndices.map((shuffledIdx, orderIdx) => (
                  <TouchableOpacity
                    key={`${shuffledIdx}-${orderIdx}`}
                    style={styles.pickedChip}
                    disabled={answerState !== 'unanswered'}
                    onPress={() =>
                      setPickedIndices(prev => prev.filter((_, idx) => idx !== orderIdx))
                    }
                  >
                    <Text style={styles.pickedChipText}>
                      {question.sentenceTask!.shuffledGlosses[shuffledIdx]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Word bank */}
          <View style={styles.chipsWrap}>
            {question.sentenceTask.shuffledGlosses.map((word, idx) => {
              const used = pickedIndices.includes(idx);
              return (
                <TouchableOpacity
                  key={`${word}-${idx}`}
                  style={[styles.bankChip, used && styles.bankChipUsed]}
                  disabled={used || answerState !== 'unanswered'}
                  onPress={() => setPickedIndices(prev => [...prev, idx])}
                >
                  <Text style={[styles.bankChipText, used && styles.bankChipTextUsed]}>{word}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {answerState === 'unanswered' ? (
            <View style={styles.sentenceActions}>
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={() => setPickedIndices([])}
                disabled={pickedIndices.length === 0}
              >
                <Text style={styles.clearBtnText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.checkBtn,
                  pickedIndices.length !== question.sentenceTask.correctGlossOrder.length && styles.checkBtnDisabled,
                ]}
                disabled={pickedIndices.length !== question.sentenceTask.correctGlossOrder.length}
                onPress={handleCheckSentence}
              >
                <Text style={styles.checkBtnText}>Check</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.sentenceHintBox}>
              <Text style={styles.sentenceCorrectOrder}>
                Correct order: {question.sentenceTask.correctGlossOrder.join('  →  ')}
              </Text>
              <Text style={styles.sentenceHintText}>{question.sentenceTask.hint}</Text>
              <TouchableOpacity
                style={styles.nextAfterSentenceBtn}
                onPress={() => {
                  const ok = answerState === 'correct';
                  fadeAnim.setValue(0);
                  onAnswer(ok);
                }}
              >
                <Text style={styles.checkBtnText}>Continue →</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      )}

      {/* Feedback bar */}
      {answerState !== 'unanswered' && (
        <Animated.View style={[
          styles.feedback,
          answerState === 'correct' ? styles.feedbackCorrect : styles.feedbackWrong,
        ]}>
          <Ionicons
            name={answerState === 'correct' ? 'checkmark-circle-outline' : 'close-circle-outline'}
            size={22}
            color={answerState === 'correct' ? '#16A34A' : '#DC2626'}
          />
          <Text style={[styles.feedbackText, { color: answerState === 'correct' ? '#16A34A' : '#DC2626' }]}>
            {answerState === 'correct'
              ? 'Correct! Well done!'
              : mode === 'sentence-order'
                ? 'Not quite right — check the ASL grammar hint above.'
                : `Not quite! The correct sign is "${question.sign.title}"`}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'center',
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  questionCounter: {
    ...TYPOGRAPHY.labelMedium,
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  questionType: {
    ...TYPOGRAPHY.labelMedium,
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: 'bold',
  },
  videoCard: {
    width: '100%',
    height: width * 0.58,
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: '#0D1117',
    marginBottom: SPACING.md,
    ...SHADOWS.glass,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loaderWrap: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0D1117',
  },
  noVideo: {
    alignItems: 'center',
    gap: 8,
  },
  noVideoText: {
    ...TYPOGRAPHY.bodySmall,
    color: 'rgba(255,255,255,0.4)',
  },
  promptText: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    fontSize: 15,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  optionsContainer: {
    width: '100%',
    gap: SPACING.sm,
  },
  optionBtn: {
    width: '100%',
    borderRadius: BORDER_RADIUS.pill,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    borderWidth: 2,
    position: 'relative',
    ...SHADOWS.sm,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  optionDefault: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  optionCorrect: {
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderColor: '#22C55E',
  },
  optionWrong: {
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderColor: '#EF4444',
  },
  optionDimmed: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    elevation: 0,
  },
  optionText: {
    fontFamily: 'Inter',
    fontSize: 15,
    color: COLORS.text,
    textAlign: 'center',
    fontWeight: '600',
  },
  optionIcon: {
    position: 'absolute',
    right: 20,
  },
  feedback: {
    marginTop: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
  },
  feedbackCorrect: {
    backgroundColor: 'rgba(34,197,94,0.1)',
    borderColor: 'rgba(34,197,94,0.25)',
  },
  feedbackWrong: {
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderColor: 'rgba(239,68,68,0.2)',
  },
  feedbackText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  techniquePromptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(45,199,255,0.22)',
    alignItems: 'center',
    ...SHADOWS.soft,
  },
  techniqueBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0284C7',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  techniqueWord: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  techniqueVi: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0284C7',
    marginTop: 2,
  },
  techniqueQuestion: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  techniqueOptionBtn: {
    width: '100%',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    ...SHADOWS.sm,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  techniqueOptionText: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 20,
    fontWeight: '500',
  },
  sentencePromptVi: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginVertical: 4,
  },
  sentenceTray: {
    minHeight: 68,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    padding: 12,
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  sentencePlaceholder: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  pickedChip: {
    backgroundColor: '#0284C7',
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pickedChipText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  bankChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    ...SHADOWS.sm,
  },
  bankChipUsed: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    elevation: 0,
  },
  bankChipText: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 14,
  },
  bankChipTextUsed: {
    color: '#CBD5E1',
  },
  sentenceActions: {
    flexDirection: 'row',
    gap: 10,
  },
  clearBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  clearBtnText: {
    color: '#475569',
    fontWeight: '700',
    fontSize: 14,
  },
  checkBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  checkBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  checkBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  sentenceHintBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    gap: 8,
  },
  sentenceCorrectOrder: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0369A1',
  },
  sentenceHintText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  nextAfterSentenceBtn: {
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    marginTop: 4,
  },
});

export default QuizCard;
