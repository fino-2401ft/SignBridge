import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVPlaybackStatus, ResizeMode, Video } from 'expo-av';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../theme/theme';
import { Lesson, Sign, UnitGuide } from '../types/data.types';
import { learningService } from '../services/learning.service';
import { getSignById } from '../services/dictionary.service';
import { enrichSign, getUnitGuide } from '../data/aslCurriculum';
import { useProgress } from '../hooks/useProgress';
import { getVideoAsset } from '../utils/videoMap';
import { getAvatarSignMotion } from '../data/avatarMotionCatalog';
import { SignAvatarPlayer } from '../components/avatar/SignAvatarPlayer';
import FlashCard from '../components/lesson/FlashCard';
import QuizCard, { QuizQuestion } from '../components/lesson/QuizCard';
import LessonComplete from '../components/lesson/LessonComplete';

// ─── Types ────────────────────────────────────────────────────────────────────
type Phase = 'concept' | 'learn' | 'quiz' | 'complete';

interface IntroModule {
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  demoHeading: string;
  demoCaption: string;
  demoSigns: readonly { id: string; label: string; cue: string }[];
  sections: readonly {
    icon: keyof typeof Ionicons.glyphMap;
    heading: string;
    text: string;
  }[];
  parameters?: readonly {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    detail: string;
  }[];
  grammarCompare?: {
    english: string;
    gloss: string;
    note: string;
  };
  toolkit?: readonly {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    detail: string;
  }[];
}

// ─── Intro Reading Modules (Multimedia, Anti-AI-Slop) ────────────────────────
const INTRO_SLIDES: readonly IntroModule[] = [
  {
    badge: 'MODULE 1 · FOUNDATIONS',
    icon: 'videocam-outline',
    title: 'Welcome to American Sign Language',
    subtitle:
      'Watch real signers and interactive 3D motion to see how ASL expresses complete ideas visually.',
    demoHeading: 'Live ASL Sign Preview',
    demoCaption: 'Tap a sign pill to compare live human demonstration and 3D Sign Avatar.',
    demoSigns: [
      { id: 'hello', label: 'Hello', cue: 'Flat B-hand salutes cleanly outward from the forehead' },
      { id: 'morning', label: 'Morning', cue: 'Flat palm rises from elbow crease like the morning sun' },
      { id: 'thankyou', label: 'Thank You', cue: 'Fingertips touch the chin and sweep warmly forward' },
      { id: 'water', label: 'Water', cue: 'W-hand taps gently twice at the chin' },
    ],
    sections: [
      {
        icon: 'eye-outline',
        heading: 'Visual-Spatial Language',
        text: 'ASL is a complete natural language using handshapes, motion, facial grammar, and space in front of the signer rather than spoken sound.',
      },
      {
        icon: 'git-branch-outline',
        heading: 'Independent Syntax',
        text: 'ASL is not word-for-word English on the hands. It follows its own concise grammatical order optimized for visual clarity.',
      },
      {
        icon: 'people-outline',
        heading: 'Vibrant Community',
        text: 'Used by 500,000+ native signers across North America, learning ASL opens direct connection with Deaf culture and accessible communication.',
      },
    ],
  },
  {
    badge: 'MODULE 2 · STRUCTURE & GRAMMAR',
    icon: 'layers-outline',
    title: 'The 5 Parameters & Sentence Flow',
    subtitle:
      'Every ASL sign is built from 5 visual components, then sequenced by Time, Topic, and Comment.',
    demoHeading: 'Parameters in Motion',
    demoCaption: 'Notice handshape, palm orientation, and motion path in these core words.',
    demoSigns: [
      { id: 'home', label: 'Home', cue: 'Flat O-hand moves smoothly from cheek to jaw' },
      { id: 'go', label: 'Go', cue: 'Index fingers point and arc forward together' },
      { id: 'like', label: 'Like', cue: 'Thumb and middle finger pull forward off the chest' },
    ],
    parameters: [
      { icon: 'hand-left-outline', title: 'Handshape', detail: 'Finger configuration at start' },
      { icon: 'locate-outline', title: 'Location', detail: 'Face, chin, chest, or neutral space' },
      { icon: 'swap-horizontal-outline', title: 'Movement', detail: 'Tap, arc, twist, or hold path' },
      { icon: 'compass-outline', title: 'Orientation', detail: 'Where your palm faces' },
      { icon: 'happy-outline', title: 'Facial NMM', detail: 'Eyebrows & nods mark grammar' },
    ],
    grammarCompare: {
      english: 'I will go home tomorrow morning.',
      gloss: 'TOMORROW · MORNING · HOME · GO',
      note: 'Time markers come first, topic (HOME) follows, and filler words like "will", "to", and "am" are omitted.',
    },
    sections: [],
  },
  {
    badge: 'MODULE 3 · YOUR TOOLKIT & ETIQUETTE',
    icon: 'compass-outline',
    title: 'How SignBridge Trains You',
    subtitle:
      'Combine structured lessons, offline AI camera coaching, and Deaf culture etiquette from day one.',
    demoHeading: 'Everyday Polite Signs',
    demoCaption: 'Start with clear eye contact and relaxed signing speed.',
    demoSigns: [
      { id: 'please', label: 'Please', cue: 'Flat palm circles smoothly over the center of the chest' },
      { id: 'yes', label: 'Yes', cue: 'S-fist nods gently forward at the wrist' },
      { id: 'no', label: 'No', cue: 'Index and middle fingers tap closed onto the thumb' },
    ],
    toolkit: [
      { icon: 'book-outline', title: 'Guided Units', detail: 'Video + 3D breakdown & quizzes' },
      { icon: 'videocam-outline', title: 'Offline AI Coach', detail: 'Real-time skeleton tracking' },
      { icon: 'chatbubbles-outline', title: 'Live Roleplay', detail: 'Turn-based dialogues' },
      { icon: 'swap-horizontal-outline', title: 'Two-Way Bridge', detail: 'Sign to Voice & Voice to ASL' },
    ],
    sections: [
      {
        icon: 'eye-outline',
        heading: 'Maintain Eye Contact',
        text: 'Watch the signer’s face—not just their hands. Grammatical cues like raised eyebrows live on the face.',
      },
      {
        icon: 'hand-right-outline',
        heading: 'Getting Attention Respectfully',
        text: 'A gentle tap on the shoulder or a small wave in someone’s line of sight is the respectful way to begin.',
      },
      {
        icon: 'sparkles-outline',
        heading: 'Clarity Over Speed',
        text: 'Consistent handshapes and clean pauses between signs help both human partners and the SignBridge AI recognize you accurately.',
      },
    ],
  },
];

// ─── Quiz helpers ─────────────────────────────────────────────────────────────
function buildQuizOptions(correct: Sign, allSigns: Sign[]): Sign[] {
  // Get wrong options from the same signs pool (different id)
  const pool = allSigns.filter(s => s.id !== correct.id);
  const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 3);
  return [correct, ...shuffled].sort(() => Math.random() - 0.5);
}

function buildQuizQuestions(
  lessons: Lesson[],
  signsMap: Record<string, Sign>,
  unitGuide: UnitGuide | null
): QuizQuestion[] {
  const allSigns = Object.values(signsMap);
  const questions: QuizQuestion[] = [];

  lessons.forEach((lesson) => {
    const sign = signsMap[lesson.signId];
    if (!sign) return;
    questions.push({
      mode: 'video-to-word',
      sign,
      options: buildQuizOptions(
        sign,
        allSigns.length >= 4 ? allSigns : (lessons.map(l => signsMap[l.signId]).filter(Boolean) as Sign[])
      ),
    });
  });

  // Add up to 2 technique-recall questions (meaning -> handshape & movement)
  const signsWithParams = allSigns.filter(s => !!s.parameters);
  if (signsWithParams.length >= 4) {
    const techTargets = [...signsWithParams].sort(() => Math.random() - 0.5).slice(0, 2);
    techTargets.forEach((target) => {
      const distractors = signsWithParams
        .filter(s => s.id !== target.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      const formatTechnique = (s: Sign) =>
        `${s.parameters!.handshape} · ${s.parameters!.movement}`;
      const techOpts = [
        { id: target.id, label: formatTechnique(target), isCorrect: true },
        ...distractors.map(d => ({ id: d.id, label: formatTechnique(d), isCorrect: false })),
      ].sort(() => Math.random() - 0.5);

      questions.push({
        mode: 'meaning-to-technique',
        sign: target,
        options: [],
        techniqueOptions: techOpts,
      });
    });
  }

  // Add 1 ASL sentence-order builder task at the end if defined for this unit
  if (unitGuide?.sentenceBuilderTask && allSigns.length > 0) {
    const task = unitGuide.sentenceBuilderTask;
    const shuffledGlosses = [...task.correctGlossOrder].sort(() => Math.random() - 0.5);
    questions.push({
      mode: 'sentence-order',
      sign: allSigns[0],
      options: [],
      sentenceTask: {
        vietnamesePrompt: task.vietnamesePrompt,
        correctGlossOrder: task.correctGlossOrder,
        shuffledGlosses,
        hint: task.hint,
      },
    });
  }

  return questions;
}

// ─── Component ────────────────────────────────────────────────────────────────
export const LessonScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { pathId, pathTitle } = route.params || {};

  const isIntro = pathId === 'intro';
  const { completeLesson, completePath, recordQuizScore, progress } = useProgress();

  // Data state
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [signsMap, setSignsMap] = useState<Record<string, Sign>>({});
  const [loading, setLoading] = useState(true);

  // Phase state machine
  const unitGuide = getUnitGuide(pathId);
  const [phase, setPhase] = useState<Phase>('learn');
  const [conceptIndex, setConceptIndex] = useState(0);
  const [learnIndex, setLearnIndex] = useState(0);
  const [introDemoSignId, setIntroDemoSignId] = useState<string>('hello');
  const [introMediaMode, setIntroMediaMode] = useState<'video' | 'avatar'>('video');
  const [introVideoError, setIntroVideoError] = useState(false);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);

  // Exit warn dialog
  const handleExit = useCallback(() => {
    Alert.alert(
      "Exit Lesson?",
      "Your progress will not be saved.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Exit", style: "destructive", onPress: () => navigation.goBack() }
      ]
    );
  }, [navigation]);

  // ── Fetch data ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pathId) { setLoading(false); return; }

    (async () => {
      try {
        const fetchedLessons = await learningService.getLessonsForPath(pathId);
        // Study all lessons in the path (e.g. 13 letters for split ASL Alphabet, 3-7 for others)
        setLessons(fetchedLessons);

        const map: Record<string, Sign> = {};
        await Promise.all(
          fetchedLessons.map(async (lesson: Lesson) => {
            const sign = await getSignById(lesson.signId);
            if (sign) map[lesson.signId] = enrichSign(sign);
          })
        );
        setSignsMap(map);
        if (!isIntro && unitGuide && unitGuide.slides.length > 0) {
          setConceptIndex(0);
          setPhase('concept');
        }
      } catch (err) {
        console.error('LessonScreen load error:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [pathId]);

  // ── Phase: Concept handlers ───────────────────────────────────────────────
  const handleConceptNext = useCallback(() => {
    if (unitGuide && conceptIndex < unitGuide.slides.length - 1) {
      setConceptIndex(prev => prev + 1);
    } else {
      setLearnIndex(0);
      setPhase('learn');
    }
  }, [unitGuide, conceptIndex]);

  const handleSkipConcept = useCallback(() => {
    setLearnIndex(0);
    setPhase('learn');
  }, []);

  useEffect(() => {
    if (!isIntro) return;
    const mod = INTRO_SLIDES[learnIndex];
    if (mod?.demoSigns?.length) {
      setIntroDemoSignId(mod.demoSigns[0].id);
      setIntroVideoError(false);
    }
  }, [isIntro, learnIndex]);

  // ── Phase: Learn handlers ─────────────────────────────────────────────────
  const handleLearnNext = useCallback(async () => {
    if (isIntro) {
      // Intro path: advance slides, no quiz
      if (learnIndex < INTRO_SLIDES.length - 1) {
        setLearnIndex(prev => prev + 1);
      } else {
        // Mark all intro lessons complete
        let earnedXP = 0;
        for (const lesson of lessons) {
          const alreadyDone = progress?.completedLessons?.includes(lesson.id);
          if (!alreadyDone) {
            await completeLesson(lesson.id, pathId, 30);
            earnedXP += 30;
          }
        }
        await completePath(pathId);
        setXpEarned(earnedXP);
        setPhase('complete');
      }
      return;
    }
    if (learnIndex < lessons.length - 1) {
      setLearnIndex(prev => prev + 1);
    } else {
      // Build quiz questions and transition
      const questions = buildQuizQuestions(lessons, signsMap, unitGuide);
      setQuizQuestions(questions);
      setQuizIndex(0);
      setCorrectCount(0);
      setPhase('quiz');
    }
  }, [learnIndex, lessons, signsMap, unitGuide, isIntro, progress, completeLesson, completePath, pathId]);

  // handleOpenVideo removed — FlashCard handles video inline

  // ── Phase: Quiz handlers ──────────────────────────────────────────────────
  const handleQuizAnswer = useCallback(async (isCorrect: boolean) => {
    const newCorrect = correctCount + (isCorrect ? 1 : 0);

    if (quizIndex < quizQuestions.length - 1) {
      setCorrectCount(newCorrect);
      setQuizIndex(prev => prev + 1);
    } else {
      // Quiz finished — save score and mark lessons complete
      const finalCorrect = newCorrect;
      const scorePercent = Math.round((finalCorrect / quizQuestions.length) * 100);

      setCorrectCount(finalCorrect);

      let earnedXP = 0;
      for (const lesson of lessons) {
        const alreadyDone = progress?.completedLessons?.includes(lesson.id);
        if (!alreadyDone) {
          await completeLesson(lesson.id, pathId, lesson.xpReward);
          earnedXP += lesson.xpReward;
        }
      }

      // Save quiz scores per-lesson (use pathId as key)
      await recordQuizScore(pathId, scorePercent);

      // Mark path complete if all lessons done
      const allDone = lessons.every(l => progress?.completedLessons?.includes(l.id) || true);
      if (allDone) await completePath(pathId);

      setXpEarned(earnedXP);
      setPhase('complete');
    }
  }, [correctCount, quizIndex, quizQuestions.length, lessons, pathId, progress, completeLesson, recordQuizScore, completePath]);

  // ── Phase: Complete handlers ───────────────────────────────────────────────
  const handleContinue = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handlePracticeCamera = useCallback(() => {
    navigation.navigate('MainApp', { screen: 'Practice' });
  }, [navigation]);

  const handleRetakeQuiz = useCallback(() => {
    const questions = buildQuizQuestions(lessons, signsMap, unitGuide);
    setQuizQuestions(questions);
    setQuizIndex(0);
    setCorrectCount(0);
    setPhase('quiz');
  }, [lessons, signsMap, unitGuide]);

  // ── Progress bar ───────────────────────────────────────────────────────────
  const getProgressPercent = () => {
    const total = isIntro ? INTRO_SLIDES.length : lessons.length;
    if (phase === 'concept') {
      const slideTotal = unitGuide?.slides.length || 1;
      return ((conceptIndex + 1) / slideTotal) * 15;
    }
    if (phase === 'learn') {
      if (isIntro) return ((learnIndex + 1) / total) * 100;
      return 15 + ((learnIndex + 1) / total) * 35;
    }
    if (phase === 'quiz') return 50 + ((quizIndex + 1) / (quizQuestions.length || 1)) * 50;
    return 100;
  };

  // ── Render: Loading ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']} style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </LinearGradient>
    );
  }

  if (lessons.length === 0) {
    return (
      <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']} style={styles.container}>
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No lessons found.</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
            <Text style={styles.backLinkText}>← Go Back</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  const currentSign = signsMap[lessons[learnIndex]?.signId];

  return (
    <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']} style={styles.container}>
      <View style={styles.blobTL} />
      <View style={styles.blobBR} />

      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        {/* ── Top Header ── */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleExit} style={styles.closeBtn}>
            <Ionicons name="close" size={26} color={COLORS.text} />
          </TouchableOpacity>

          {/* Progress bar: 0–50% = learn, 50–100% = quiz */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBg}>
              <LinearGradient
                colors={phase === 'complete' ? ['#22C55E', '#16A34A'] : ['#2DC7FF', '#00A3E0']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={[styles.progressFill, { width: `${getProgressPercent()}%` }]}
              />
            </View>
            {/* Phase label */}
            <Text style={styles.phaseLabel}>
              {isIntro
                ? `${learnIndex + 1} of ${INTRO_SLIDES.length}`
                : phase === 'concept'
                  ? `Concept ${conceptIndex + 1}/${unitGuide?.slides.length || 1}`
                  : phase === 'learn'
                    ? `Learn ${learnIndex + 1}/${lessons.length}`
                    : phase === 'quiz'
                      ? `Quiz ${quizIndex + 1}/${quizQuestions.length}`
                      : 'Complete!'}
            </Text>
          </View>
        </View>

        {/* ── Main Content ── */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Stage 1: Concept / Grammar Guide ── */}
          {!isIntro && phase === 'concept' && unitGuide && unitGuide.slides[conceptIndex] && (() => {
            const slide = unitGuide.slides[conceptIndex];
            const isLastSlide = conceptIndex >= unitGuide.slides.length - 1;
            return (
              <View style={styles.introCard}>
                <View style={styles.conceptHeaderRow}>
                  <View style={styles.conceptBadgePill}>
                    <Ionicons name="bulb-outline" size={14} color="#0284C7" />
                    <Text style={styles.conceptBadgeText}>{slide.badge}</Text>
                  </View>
                  <TouchableOpacity onPress={handleSkipConcept} activeOpacity={0.7}>
                    <Text style={styles.skipConceptText}>Skip →</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.conceptUnitTitle}>{unitGuide.unitTitleVi}</Text>
                <Text style={styles.conceptGoal}>{unitGuide.goal}</Text>

                <View style={styles.conceptDivider} />

                <Text style={styles.conceptSlideTitle}>{slide.title}</Text>
                <Text style={styles.conceptSummary}>{slide.summary}</Text>

                {slide.keyPoints.map((kp, idx) => (
                  <View key={idx} style={styles.introSection}>
                    <View style={[styles.introSectionBar, { backgroundColor: COLORS.primary }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.introSectionHeading}>{kp.heading}</Text>
                      <Text style={styles.introSectionText}>{kp.detail}</Text>
                    </View>
                  </View>
                ))}

                {!!slide.aslExample && (
                  <View style={styles.conceptExampleBox}>
                    <Text style={styles.conceptExampleLabel}>EXAMPLE</Text>
                    <Text style={styles.conceptExampleGloss}>{slide.aslExample.aslGloss}</Text>
                    <Text style={styles.conceptExampleVi}>{slide.aslExample.english}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.introNextBtn, { backgroundColor: COLORS.primary }]}
                  onPress={handleConceptNext}
                  activeOpacity={0.85}
                >
                  <Text style={styles.introNextBtnText}>
                    {isLastSlide ? 'Start Vocabulary →' : 'Next →'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })()}

          {/* ── Intro Reading & Video Showcase Mode ── */}
          {isIntro && phase === 'learn' && (() => {
            const slide = INTRO_SLIDES[learnIndex];
            const activeDemo =
              slide.demoSigns.find((d) => d.id === introDemoSignId) ??
              slide.demoSigns[0];
            const demoVideoAsset = getVideoAsset(activeDemo.id);
            const demoAvatarMotion = getAvatarSignMotion(activeDemo.id);
            const canShowVideo = Boolean(demoVideoAsset) && !introVideoError;
            const effectiveMode =
              introMediaMode === 'avatar' && demoAvatarMotion
                ? 'avatar'
                : canShowVideo
                  ? 'video'
                  : demoAvatarMotion
                    ? 'avatar'
                    : 'video';

            return (
              <View style={styles.introCard}>
                <View style={styles.introTopBadgeRow}>
                  <View style={styles.conceptBadgePill}>
                    <Ionicons name={slide.icon} size={14} color="#0284C7" />
                    <Text style={styles.conceptBadgeText}>{slide.badge}</Text>
                  </View>
                  <Text style={styles.introStepHint}>
                    {learnIndex + 1} / {INTRO_SLIDES.length}
                  </Text>
                </View>

                <Text style={styles.introModuleTitle}>{slide.title}</Text>
                <Text style={styles.introModuleSubtitle}>{slide.subtitle}</Text>

                {/* Embedded Interactive ASL Video + 3D Avatar Showcase */}
                <View style={styles.introDemoBox}>
                  <View style={styles.introDemoHeader}>
                    <Text style={styles.introDemoHeading}>{slide.demoHeading}</Text>
                    <View style={styles.introModeToggle}>
                      <TouchableOpacity
                        style={[
                          styles.introModeBtn,
                          effectiveMode === 'video' && styles.introModeBtnActive,
                        ]}
                        onPress={() => setIntroMediaMode('video')}
                        disabled={!canShowVideo}
                      >
                        <Ionicons
                          name="videocam-outline"
                          size={13}
                          color={effectiveMode === 'video' ? '#0284C7' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.introModeText,
                            effectiveMode === 'video' && styles.introModeTextActive,
                          ]}
                        >
                          Video
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.introModeBtn,
                          effectiveMode === 'avatar' && styles.introModeBtnActive,
                        ]}
                        onPress={() => setIntroMediaMode('avatar')}
                        disabled={!demoAvatarMotion}
                      >
                        <Ionicons
                          name="body-outline"
                          size={13}
                          color={effectiveMode === 'avatar' ? '#0284C7' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.introModeText,
                            effectiveMode === 'avatar' && styles.introModeTextActive,
                          ]}
                        >
                          3D Avatar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.introPlayerFrame}>
                    {effectiveMode === 'avatar' && demoAvatarMotion ? (
                      <SignAvatarPlayer
                        key={`intro-av-${activeDemo.id}`}
                        sequence={[demoAvatarMotion]}
                        playing
                        loop
                        showSkeleton
                      />
                    ) : demoVideoAsset ? (
                      <Video
                        key={`intro-vid-${activeDemo.id}`}
                        source={demoVideoAsset}
                        style={styles.introVideo}
                        resizeMode={ResizeMode.CONTAIN}
                        shouldPlay
                        isLooping
                        isMuted
                        onPlaybackStatusUpdate={(st: AVPlaybackStatus) => {
                          if (!st.isLoaded && 'error' in st && st.error) {
                            setIntroVideoError(true);
                          }
                        }}
                      />
                    ) : (
                      <View style={styles.introVideoPlaceholder}>
                        <Ionicons name="videocam-off-outline" size={28} color="#94A3B8" />
                        <Text style={styles.introDemoCaption}>Preview unavailable</Text>
                      </View>
                    )}

                    <View style={styles.introSignOverlayPill}>
                      <Text style={styles.introSignOverlayText}>{activeDemo.label}</Text>
                    </View>
                  </View>

                  <View style={styles.introDemoPillsRow}>
                    {slide.demoSigns.map((item) => {
                      const active = item.id === activeDemo.id;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={[
                            styles.introDemoPill,
                            active && styles.introDemoPillActive,
                          ]}
                          onPress={() => {
                            setIntroDemoSignId(item.id);
                            setIntroVideoError(false);
                          }}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.introDemoPillText,
                              active && styles.introDemoPillTextActive,
                            ]}
                          >
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={styles.introDemoCue}>{activeDemo.cue}</Text>
                </View>

                {slide.parameters ? (
                  <View style={styles.paramsGrid}>
                    {slide.parameters.map((param) => (
                      <View key={param.title} style={styles.paramTile}>
                        <View style={styles.paramIconBox}>
                          <Ionicons name={param.icon} size={16} color="#0284C7" />
                        </View>
                        <Text style={styles.paramTitle}>{param.title}</Text>
                        <Text style={styles.paramDetail}>{param.detail}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {slide.grammarCompare ? (
                  <View style={styles.grammarCompareBox}>
                    <Text style={styles.conceptExampleLabel}>ENGLISH VS. ASL GLOSS</Text>
                    <Text style={styles.grammarEnglishText}>
                      English: "{slide.grammarCompare.english}"
                    </Text>
                    <Text style={styles.conceptExampleGloss}>
                      ASL: {slide.grammarCompare.gloss}
                    </Text>
                    <Text style={styles.conceptExampleVi}>{slide.grammarCompare.note}</Text>
                  </View>
                ) : null}

                {slide.toolkit ? (
                  <View style={styles.paramsGrid}>
                    {slide.toolkit.map((tool) => (
                      <View key={tool.title} style={styles.paramTile}>
                        <View style={styles.paramIconBox}>
                          <Ionicons name={tool.icon} size={16} color="#0284C7" />
                        </View>
                        <Text style={styles.paramTitle}>{tool.title}</Text>
                        <Text style={styles.paramDetail}>{tool.detail}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {slide.sections.map((sec, idx) => (
                  <View key={idx} style={styles.introSectionCard}>
                    <View style={styles.introSectionIconBox}>
                      <Ionicons name={sec.icon} size={17} color="#0284C7" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.introSectionHeading}>{sec.heading}</Text>
                      <Text style={styles.introSectionText}>{sec.text}</Text>
                    </View>
                  </View>
                ))}

                <TouchableOpacity
                  style={styles.introNextBtnPrimary}
                  onPress={handleLearnNext}
                  activeOpacity={0.85}
                >
                  <Text style={styles.introNextBtnText}>
                    {learnIndex < INTRO_SLIDES.length - 1
                      ? 'Continue to Next Module'
                      : 'Complete Introduction'}
                  </Text>
                  <Ionicons
                    name={
                      learnIndex < INTRO_SLIDES.length - 1
                        ? 'arrow-forward'
                        : 'checkmark-circle'
                    }
                    size={18}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>
            );
          })()}

          {/* ── Regular Lesson (FlashCard) ── */}
          {!isIntro && phase === 'learn' && currentSign && (
            <FlashCard
              sign={currentSign}
              lessonIndex={learnIndex}
              totalLessons={lessons.length}
              onNext={handleLearnNext}
            />
          )}

          {phase === 'quiz' && quizQuestions.length > 0 && (
            <QuizCard
              question={quizQuestions[quizIndex]}
              questionIndex={quizIndex}
              totalQuestions={quizQuestions.length}
              onAnswer={handleQuizAnswer}
            />
          )}

          {phase === 'complete' && (
            <LessonComplete
              pathTitle={pathTitle || 'Lesson'}
              totalLessons={lessons.length}
              xpEarned={xpEarned}
              correctAnswers={correctCount}
              totalQuestions={quizQuestions.length}
              streakDays={progress?.streakDays || 0}
              hasAiPractice={Object.values(signsMap).some(s => !!s.aiCameraSupported)}
              onPracticeCamera={handlePracticeCamera}
              onContinue={handleContinue}
              onRetakeQuiz={handleRetakeQuiz}
            />
          )}
        </ScrollView>
      </SafeAreaView>

    </LinearGradient>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  blobTL: {
    position: 'absolute', top: -80, left: -60,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(45,199,255,0.1)',
  },
  blobBR: {
    position: 'absolute', bottom: -60, right: -60,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(45,199,255,0.07)',
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { ...TYPOGRAPHY.bodyMedium, color: COLORS.textSecondary },
  backLink: { marginTop: SPACING.md },
  backLinkText: { ...TYPOGRAPHY.labelLarge, color: COLORS.primary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 12,
  },
  closeBtn: { padding: 4 },
  progressContainer: { flex: 1 },
  progressBg: {
    height: 10,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: { height: '100%', borderRadius: 5 },
  phaseLabel: {
    ...TYPOGRAPHY.labelMedium,
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 32,
  },

  // ── Intro Slide Styles ────────────────────────────────────────────────────
  introCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(45,199,255,0.12)',
    ...SHADOWS.soft,
  },
  introEmojiWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  introEmoji: {
    fontSize: 36,
  },
  introCardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: SPACING.lg,
    letterSpacing: -0.3,
  },
  introSection: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
    alignItems: 'flex-start',
  },
  introSectionBar: {
    width: 3,
    borderRadius: 2,
    alignSelf: 'stretch',
    marginTop: 2,
  },
  introSectionHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  introSectionText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 21,
  },
  introNextBtn: {
    borderRadius: BORDER_RADIUS.pill,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: SPACING.lg,
    ...SHADOWS.glass,
  },
  introNextBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
  conceptHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  conceptBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0F9FF',
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  conceptBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  skipConceptText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  conceptUnitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
    marginBottom: 2,
  },
  conceptGoal: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  conceptDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 14,
  },
  conceptSlideTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  conceptSummary: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 21,
    marginBottom: 14,
  },
  conceptExampleBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginTop: 4,
  },
  conceptExampleLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0369A1',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  conceptExampleGloss: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  conceptExampleVi: {
    fontSize: 13,
    color: '#334155',
  },
  introTopBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  introStepHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  introModuleTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  introModuleSubtitle: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 14,
  },
  introDemoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  introDemoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  introDemoHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  introModeToggle: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    padding: 2,
  },
  introModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  introModeBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  introModeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  introModeTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  introPlayerFrame: {
    height: 190,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  introVideo: {
    width: '100%',
    height: '100%',
  },
  introVideoPlaceholder: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  introSignOverlayPill: {
    position: 'absolute',
    left: 10,
    top: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  introSignOverlayText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  introDemoPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  introDemoPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  introDemoPillActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0EA5E9',
  },
  introDemoPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  introDemoPillTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  introDemoCaption: {
    fontSize: 12,
    color: '#64748B',
  },
  introDemoCue: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  paramsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  paramTile: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    gap: 4,
  },
  paramIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paramTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  paramDetail: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16,
  },
  grammarCompareBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    gap: 4,
    marginBottom: 12,
  },
  grammarEnglishText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  introSectionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 11,
    marginBottom: 9,
  },
  introSectionIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  introNextBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    borderRadius: 999,
    paddingVertical: 14,
    marginTop: 8,
  },
});
