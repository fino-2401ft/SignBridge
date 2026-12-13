import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { ROLEPLAY_THUMBNAILS } from '../assets/illustrations';

import { ROLEPLAY_SCENARIOS, RoleplayScenario } from '../data/roleplayScenarios';
import { getSignsByCategory } from '../services/dictionary.service';
import {
  GlossTutorResult,
  translateToAslGloss,
} from '../services/aiGlossTutor.service';
import { VERIFIED_DEMO_SIGN_IDS } from '../services/communityDeck.service';

export const COMPLETED_ROLEPLAY_STORAGE_KEY = '@signbridge/completed_roleplays_v1';

export interface RoleplayHubScreenProps {
  embedded?: boolean;
}

export const RoleplayHubScreen: React.FC<RoleplayHubScreenProps> = ({
  embedded = false,
}) => {
  const navigation = useNavigation<any>();
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [availableSignIds, setAvailableSignIds] = useState<string[]>([
    ...VERIFIED_DEMO_SIGN_IDS,
  ]);

  // AI Gloss Tutor state
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorResult, setTutorResult] = useState<GlossTutorResult | null>(null);
  const [tutorError, setTutorError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      AsyncStorage.getItem(COMPLETED_ROLEPLAY_STORAGE_KEY)
        .then((raw) => {
          if (!mounted || !raw) return;
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            setCompletedIds(parsed.filter((v): v is string => typeof v === 'string'));
          }
        })
        .catch(() => {});
      return () => {
        mounted = false;
      };
    }, []),
  );

  useEffect(() => {
    let mounted = true;
    getSignsByCategory()
      .then((signs) => {
        if (!mounted || signs.length === 0) return;
        setAvailableSignIds(signs.map((s) => s.id));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleAskTutor = async () => {
    setTutorError(null);
    setTutorLoading(true);
    try {
      const response = await translateToAslGloss(tutorInput, availableSignIds);
      if (response.ok) {
        setTutorResult(response.result);
      } else {
        setTutorResult(null);
        setTutorError(response.error);
      }
    } finally {
      setTutorLoading(false);
    }
  };

  const handleStartScenario = (scenario: RoleplayScenario) => {
    navigation.navigate('RoleplaySession', { scenarioId: scenario.id });
  };

  const scrollBody = (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
        {/* Scenario Cards */}
        <Text style={styles.sectionLabel}>Scenarios</Text>
        {ROLEPLAY_SCENARIOS.map((scenario) => {
          const isCompleted = completedIds.includes(scenario.id);
          const isBeginner = scenario.difficulty === 'Beginner';
          return (
            <View key={scenario.id} style={styles.card}>
              <View style={styles.cardHeaderRow}>
                {ROLEPLAY_THUMBNAILS[scenario.id] ? (
                  <Image
                    source={ROLEPLAY_THUMBNAILS[scenario.id]}
                    style={styles.scenarioThumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.iconBox}>
                    <Ionicons name={scenario.iconName} size={22} color="#0284C7" />
                  </View>
                )}

                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {scenario.title}
                    </Text>
                    {isCompleted ? (
                      <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                    ) : null}
                  </View>
                  <Text style={styles.cardSubtitle} numberOfLines={2}>
                    {scenario.subtitle}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <View
                  style={[
                    styles.pill,
                    isBeginner ? styles.pillEmerald : styles.pillSky,
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: isBeginner ? '#047857' : '#0284C7' },
                    ]}
                  >
                    {scenario.difficulty}
                  </Text>
                </View>

                <View style={styles.pillNeutral}>
                  <Ionicons name="chatbubbles-outline" size={12} color="#475569" />
                  <Text style={styles.pillNeutralText}>
                    {scenario.turns.length} turns
                  </Text>
                </View>

                <View style={styles.pillNeutral}>
                  <Ionicons name="sparkles-outline" size={12} color="#0284C7" />
                  <Text style={[styles.pillNeutralText, { color: '#0284C7' }]}>
                    +{scenario.xpReward} XP
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.startBtn}
                onPress={() => handleStartScenario(scenario)}
                activeOpacity={0.85}
              >
                <Text style={styles.startBtnText}>
                  {isCompleted ? 'Replay Scenario' : 'Start Scenario'}
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          );
        })}

        {/* AI Gloss Tutor */}
        <Text style={[styles.sectionLabel, { marginTop: 8 }]}>AI Gloss Tutor</Text>
        <View style={styles.card}>
          <View style={styles.tutorHeader}>
            <View style={styles.tutorIcon}>
              <Ionicons name="language-outline" size={19} color="#0284C7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Ask AI Gloss Tutor</Text>
              <Text style={styles.cardSubtitle}>
                Type any English or Vietnamese sentence to get natural ASL Gloss and facial
                expression cues.
              </Text>
            </View>
          </View>

          <TextInput
            style={styles.tutorInput}
            placeholder="e.g., Good morning, I would like water please"
            placeholderTextColor="#94A3B8"
            value={tutorInput}
            onChangeText={setTutorInput}
            multiline
          />

          <TouchableOpacity
            style={[
              styles.tutorSubmitBtn,
              (!tutorInput.trim() || tutorLoading) && styles.btnDisabled,
            ]}
            onPress={handleAskTutor}
            disabled={!tutorInput.trim() || tutorLoading}
            activeOpacity={0.85}
          >
            {tutorLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="sparkles-outline" size={16} color="#FFFFFF" />
            )}
            <Text style={styles.startBtnText}>
              {tutorLoading ? 'Translating...' : 'Translate to ASL Gloss'}
            </Text>
          </TouchableOpacity>

          {tutorError ? (
            <View style={styles.errorBox}>
              <Ionicons name="cloud-offline-outline" size={16} color="#B91C1C" />
              <Text style={styles.errorText}>{tutorError}</Text>
            </View>
          ) : null}

          {tutorResult ? (
            <View style={styles.tutorOutputCard}>
              <Text style={styles.outputLabel}>ASL GLOSS ORDER</Text>
              <Text style={styles.glossHeadline}>{tutorResult.aslGloss}</Text>

              {tutorResult.tokens.length > 0 ? (
                <View style={styles.tokensWrap}>
                  {tutorResult.tokens.map((tok, idx) => (
                    <View
                      key={`${tok.signId}-${idx}`}
                      style={[
                        styles.tokenChip,
                        tok.available ? styles.tokenAvail : styles.tokenMissing,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tokenChipText,
                          { color: tok.available ? '#047857' : '#475569' },
                        ]}
                      >
                        {tok.gloss}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.coachBlock}>
                <Text style={styles.coachHeading}>Facial Expression (NMM)</Text>
                <Text style={styles.coachBody}>{tutorResult.facialExpression}</Text>
              </View>

              <View style={styles.coachBlock}>
                <Text style={styles.coachHeading}>Grammar Note</Text>
                <Text style={styles.coachBody}>{tutorResult.grammarNote}</Text>
              </View>
            </View>
          ) : null}
      </View>
    </ScrollView>
  );

  if (embedded) {
    return <View style={styles.embeddedWrap}>{scrollBody}</View>;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Interactive Roleplay</Text>
          <Text style={styles.headerSubtitle}>
            Practice real-world ASL dialogues turn by turn
          </Text>
        </View>
      </View>

      {scrollBody}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  embeddedWrap: {
    flex: 1,
    marginHorizontal: -16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#475569',
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scenarioThumb: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#475569',
    marginTop: 3,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillEmerald: {
    backgroundColor: '#ECFDF5',
  },
  pillSky: {
    backgroundColor: '#E0F2FE',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pillNeutral: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  pillNeutralText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  startBtn: {
    height: 42,
    borderRadius: 10,
    backgroundColor: '#0EA5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  tutorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  tutorIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tutorInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 62,
    fontSize: 14,
    color: '#0F172A',
    textAlignVertical: 'top',
  },
  tutorSubmitBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: {
    backgroundColor: '#94A3B8',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#B91C1C',
  },
  tutorOutputCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
  },
  outputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0284C7',
    letterSpacing: 0.6,
  },
  glossHeadline: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  tokensWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tokenChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tokenAvail: {
    backgroundColor: '#ECFDF5',
  },
  tokenMissing: {
    backgroundColor: '#F1F5F9',
  },
  tokenChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  coachBlock: {
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  coachHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  coachBody: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    lineHeight: 18,
  },
});

