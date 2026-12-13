import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

import { useAuthStore } from '../store/authStore';
import { getSignsByCategory } from '../services/dictionary.service';
import {
  autoGenerateExercises,
  communityDeckService,
  VERIFIED_DEMO_SET,
} from '../services/communityDeck.service';
import { hasAvatarSign, hasStudioAvatarSign } from '../data/avatarMotionCatalog';
import { getVideoAsset } from '../utils/videoMap';
import { CustomExercise, Sign } from '../types/data.types';

const SUGGESTED_TAGS = ['Beginner', 'Daily', 'Conversation', 'Family', 'Colors'] as const;
const MIN_SIGNS = 1;
const SEARCH_FILLER_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with',
  'and', 'or', 'is', 'am', 'are', 'was', 'were', 'be', 'my',
]);

export const DeckEditorScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const deckId: string | undefined = route.params?.deckId;
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [allSigns, setAllSigns] = useState<Sign[]>([]);
  const [signsMap, setSignsMap] = useState<Record<string, Sign>>({});

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Daily']);
  const [selectedSignIds, setSelectedSignIds] = useState<string[]>([]);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [signSearch, setSignSearch] = useState('');

  // Custom question modal
  const [modalVisible, setModalVisible] = useState(false);
  const [questionType, setQuestionType] = useState<'multiple_choice' | 'gloss_order'>(
    'multiple_choice',
  );
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [questionTokensInput, setQuestionTokensInput] = useState('');

  useEffect(() => {
    let mounted = true;
    const loadEditorData = async () => {
      try {
        setLoading(true);
        const [fetchedSigns, existingDeck] = await Promise.all([
          getSignsByCategory(),
          deckId ? communityDeckService.getDeckById(deckId) : Promise.resolve(null),
        ]);
        if (!mounted) return;

        // Sort: Video + Studio 3D + Verified AI first, then local video / AI ready, then remote / 3D, then remaining
        const getSignScore = (s: Sign): number => {
          const hasLocalVideo = Boolean(getVideoAsset(s.id));
          const hasAnyVideo = hasLocalVideo || Boolean(s.videoURL);
          const isVerified = VERIFIED_DEMO_SET.has(s.id.toLowerCase());
          const hasStudio3d = hasStudioAvatarSign(s.id) || hasStudioAvatarSign(s.title);
          return (
            (hasLocalVideo ? 16 : hasAnyVideo ? 4 : 0) +
            (isVerified ? 8 : s.aiCameraSupported ? 4 : 0) +
            (hasStudio3d ? 2 : hasAvatarSign(s.id) ? 1 : 0)
          );
        };
        const sorted = [...fetchedSigns].sort((a, b) => {
          const scoreDiff = getSignScore(b) - getSignScore(a);
          if (scoreDiff !== 0) return scoreDiff;
          return a.title.localeCompare(b.title);
        });

        const map: Record<string, Sign> = {};
        for (const s of sorted) {
          map[s.id] = s;
        }
        setAllSigns(sorted);
        setSignsMap(map);

        if (existingDeck) {
          setTitle(existingDeck.title);
          setDescription(existingDeck.description);
          setIsPublic(existingDeck.isPublic);
          setSelectedTags(existingDeck.tags.length > 0 ? existingDeck.tags : ['Daily']);
          setSelectedSignIds(existingDeck.signIds);
          setCustomExercises(
            existingDeck.exercises.filter((ex) => ex.id.startsWith('custom_')),
          );
        }
      } catch (err) {
        console.error('[DeckEditor] Failed to load editor data:', err);
        Alert.alert('Load Error', 'Could not load dictionary signs for this editor.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadEditorData();
    return () => {
      mounted = false;
    };
  }, [deckId]);

  const filteredSigns = useMemo(() => {
    const q = signSearch.trim().toLowerCase();
    if (!q) return allSigns;

    const directMatches = allSigns.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q),
    );
    if (!q.includes(' ') && directMatches.length > 0) {
      return directMatches;
    }

    const rawTokens = q
      .split(/[\s,.;!?]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const meaningfulTokens = rawTokens.filter(
      (t) => !SEARCH_FILLER_WORDS.has(t) && t.length >= 2,
    );
    const tokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
    if (tokens.length === 0) return allSigns;

    const scored = allSigns
      .map((s) => {
        const titleLower = s.title.toLowerCase();
        const idLower = s.id.toLowerCase();
        const catLower = s.category.toLowerCase();
        let relevance = 0;
        for (const tok of tokens) {
          if (titleLower === tok || idLower === tok) {
            relevance += 10;
          } else if (titleLower.includes(tok) || idLower.includes(tok)) {
            relevance += 4;
          } else if (catLower.includes(tok)) {
            relevance += 1;
          }
        }
        return { sign: s, relevance };
      })
      .filter((entry) => entry.relevance > 0)
      .sort((a, b) => b.relevance - a.relevance);

    return scored.map((entry) => entry.sign);
  }, [allSigns, signSearch]);

  const generatedExercises = useMemo(
    () => autoGenerateExercises(selectedSignIds, signsMap),
    [selectedSignIds, signsMap],
  );

  const previewExercises = useMemo(
    () => [...generatedExercises, ...customExercises],
    [generatedExercises, customExercises],
  );

  const aiReadyCount = useMemo(
    () => selectedSignIds.filter((id) => signsMap[id]?.aiCameraSupported).length,
    [selectedSignIds, signsMap],
  );

  const handleToggleSign = (signId: string) => {
    setSelectedSignIds((prev) =>
      prev.includes(signId)
        ? prev.filter((id) => id !== signId)
        : [...prev, signId],
    );
  };

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), tag];
      }
      return [...prev, tag];
    });
  };

  const handleAddCustomQuestion = () => {
    const cleanPrompt = questionPrompt.trim();
    if (!cleanPrompt) {
      Alert.alert('Prompt Required', 'Enter a short prompt for your custom exercise.');
      return;
    }

    const targetSignId = selectedSignIds[0] || 'hello';
    if (questionType === 'gloss_order') {
      const tokens = questionTokensInput
        .trim()
        .split(/\s+/)
        .map((t) => t.toUpperCase())
        .filter(Boolean);
      if (tokens.length < 2) {
        Alert.alert(
          'Gloss Tokens Required',
          'Enter at least 2 ASL Gloss words separated by spaces (for example: MORNING DRINK WATER).',
        );
        return;
      }
      setCustomExercises((prev) => [
        ...prev,
        {
          id: `custom_${Date.now()}`,
          type: 'gloss_order',
          prompt: cleanPrompt,
          targetSignId,
          glossTokens: tokens,
        },
      ]);
    } else {
      const options = questionTokensInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (options.length < 2) {
        Alert.alert(
          'Options Required',
          'Enter 2 to 4 answer choices separated by commas (put the correct answer first).',
        );
        return;
      }
      setCustomExercises((prev) => [
        ...prev,
        {
          id: `custom_${Date.now()}`,
          type: 'multiple_choice',
          prompt: cleanPrompt,
          targetSignId,
          options: options.slice(0, 4),
        },
      ]);
    }

    setQuestionPrompt('');
    setQuestionTokensInput('');
    setModalVisible(false);
  };

  const canSave =
    title.trim().length > 0 &&
    selectedSignIds.length >= MIN_SIGNS &&
    !saving;

  const handleSaveDeck = async () => {
    if (!user?.uid) {
      Alert.alert('Sign In Required', 'Please sign in before saving custom decks.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Enter a title for your deck.');
      return;
    }
    if (selectedSignIds.length < MIN_SIGNS) {
      Alert.alert(
        'Select More Signs',
        `Choose at least ${MIN_SIGNS} signs before saving your deck.`,
      );
      return;
    }

    setSaving(true);
    try {
      const authorName =
        user.displayName || user.email?.split('@')[0] || 'ASL Learner';

      if (deckId) {
        await communityDeckService.updateDeck(deckId, user.uid, {
          title,
          description,
          isPublic,
          tags: selectedTags,
          signIds: selectedSignIds,
          exercises: previewExercises,
        });
      } else {
        await communityDeckService.createDeck({
          title,
          description,
          authorId: user.uid,
          authorName,
          isPublic,
          tags: selectedTags,
          signIds: selectedSignIds,
          exercises: previewExercises,
        });
      }
      navigation.goBack();
    } catch (err) {
      console.error('[DeckEditor] Save failed:', err);
      Alert.alert('Save Failed', 'Could not save this deck. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#0EA5E9" />
        <Text style={styles.helperText}>Loading Creator Studio editor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <Ionicons name="close" size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {deckId ? 'Edit Deck' : 'Create Custom Deck'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Step 1: Details */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Deck Details</Text>

          <Text style={styles.inputLabel}>Deck Title</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Morning Routine Essentials"
            placeholderTextColor="#94A3B8"
            value={title}
            onChangeText={setTitle}
            maxLength={60}
          />

          <Text style={styles.inputLabel}>Short Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe what learners will practice..."
            placeholderTextColor="#94A3B8"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={160}
          />

          <Text style={styles.inputLabel}>Category Tags (up to 3)</Text>
          <View style={styles.tagsWrap}>
            {SUGGESTED_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <TouchableOpacity
                  key={tag}
                  style={[styles.tagChip, active && styles.tagChipActive]}
                  onPress={() => handleToggleTag(tag)}
                >
                  <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>
                    {tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Publish to Community</Text>
              <Text style={styles.helperText}>
                {isPublic
                  ? 'Visible in the Community tab for all learners'
                  : 'Private — visible only inside your My Decks tab'}
              </Text>
            </View>
            <Switch
              value={isPublic}
              onValueChange={setIsPublic}
              trackColor={{ false: '#CBD5E1', true: '#7DD3FC' }}
              thumbColor={isPublic ? '#0284C7' : '#FFFFFF'}
            />
          </View>
        </View>

        {/* Step 2: Sign Picker */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>2. Pick Signs</Text>
            <View
              style={[
                styles.countPill,
                selectedSignIds.length >= MIN_SIGNS
                  ? styles.countPillReady
                  : styles.countPillNeed,
              ]}
            >
              <Text
                style={[
                  styles.countPillText,
                  {
                    color:
                      selectedSignIds.length >= MIN_SIGNS ? '#047857' : '#B45309',
                  },
                ]}
              >
                {selectedSignIds.length} Selected · {aiReadyCount} AI Ready
              </Text>
            </View>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={17} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search signs or type a sentence (e.g., go home sleep)..."
              placeholderTextColor="#94A3B8"
              value={signSearch}
              onChangeText={setSignSearch}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.signListContainer}>
            {filteredSigns.map((sign) => {
              const selected = selectedSignIds.includes(sign.id);
              const isVerifiedDemo = VERIFIED_DEMO_SET.has(sign.id.toLowerCase());
              const isAi = Boolean(sign.aiCameraSupported);

              return (
                <TouchableOpacity
                  key={sign.id}
                  style={[styles.signRow, selected && styles.signRowSelected]}
                  onPress={() => handleToggleSign(sign.id)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.signTitleRow}>
                      <Text style={styles.signTitle}>{sign.title}</Text>
                      <View
                        style={[
                          styles.badgePill,
                          isAi ? styles.badgeAi : styles.badgeVideo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: isAi ? '#047857' : '#B45309' },
                          ]}
                        >
                          {isVerifiedDemo
                            ? 'Verified AI'
                            : isAi
                              ? 'AI Ready'
                              : 'Video Guide'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.signCategory}>{sign.category}</Text>
                  </View>

                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'add-circle-outline'}
                    size={22}
                    color={selected ? '#0EA5E9' : '#94A3B8'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Step 3: Exercises Preview */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>
              3. Exercises Preview ({previewExercises.length})
            </Text>
            <TouchableOpacity
              style={styles.addQuestionBtn}
              onPress={() => setModalVisible(true)}
            >
              <Ionicons name="add-outline" size={16} color="#0284C7" />
              <Text style={styles.addQuestionText}>Add Question</Text>
            </TouchableOpacity>
          </View>

          {previewExercises.length === 0 ? (
            <Text style={styles.helperText}>
              Select signs above to auto-generate AI camera practice and review
              exercises.
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {previewExercises.map((ex) => {
                const isCustom = ex.id.startsWith('custom_');
                return (
                  <View key={ex.id} style={styles.exerciseRow}>
                    <Ionicons
                      name={
                        ex.type === 'camera_practice'
                          ? 'videocam-outline'
                          : ex.type === 'gloss_order'
                            ? 'reorder-three-outline'
                            : 'list-outline'
                      }
                      size={17}
                      color={ex.type === 'camera_practice' ? '#047857' : '#0284C7'}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.exercisePrompt} numberOfLines={2}>
                        {ex.prompt}
                      </Text>
                      <Text style={styles.exerciseMeta}>
                        {ex.type === 'camera_practice'
                          ? 'Offline AI Camera'
                          : ex.type === 'gloss_order'
                            ? `Gloss Order · ${(ex.glossTokens || []).join(' ')}`
                            : `Multiple Choice · ${(ex.options || []).length} options`}
                      </Text>
                    </View>
                    {isCustom ? (
                      <TouchableOpacity
                        onPress={() =>
                          setCustomExercises((prev) =>
                            prev.filter((c) => c.id !== ex.id),
                          )
                        }
                      >
                        <Ionicons name="close-circle" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Save Bar */}
      <View style={styles.footerBar}>
        <TouchableOpacity
          style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
          onPress={handleSaveDeck}
          disabled={!canSave}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
          )}
          <Text style={styles.saveBtnText}>
            {saving ? 'Saving...' : deckId ? 'Save Changes' : 'Save Deck'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Custom Exercise Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Add Custom Question</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={styles.tagsWrap}>
              <TouchableOpacity
                style={[
                  styles.tagChip,
                  questionType === 'multiple_choice' && styles.tagChipActive,
                ]}
                onPress={() => setQuestionType('multiple_choice')}
              >
                <Text
                  style={[
                    styles.tagChipText,
                    questionType === 'multiple_choice' && styles.tagChipTextActive,
                  ]}
                >
                  Multiple Choice
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tagChip,
                  questionType === 'gloss_order' && styles.tagChipActive,
                ]}
                onPress={() => setQuestionType('gloss_order')}
              >
                <Text
                  style={[
                    styles.tagChipText,
                    questionType === 'gloss_order' && styles.tagChipTextActive,
                  ]}
                >
                  ASL Gloss Order
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Question Prompt</Text>
            <TextInput
              style={styles.input}
              placeholder={
                questionType === 'gloss_order'
                  ? 'e.g., Arrange: Drink water in the morning'
                  : 'e.g., Which sign touches the chin with an open hand?'
              }
              placeholderTextColor="#94A3B8"
              value={questionPrompt}
              onChangeText={setQuestionPrompt}
            />

            <Text style={styles.inputLabel}>
              {questionType === 'gloss_order'
                ? 'Correct ASL Gloss Tokens (space separated)'
                : 'Options (comma separated, correct answer first)'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder={
                questionType === 'gloss_order'
                  ? 'MORNING DRINK WATER'
                  : 'Mom, Dad, Brother, Child'
              }
              placeholderTextColor="#94A3B8"
              value={questionTokensInput}
              onChangeText={setQuestionTokensInput}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleAddCustomQuestion}
              activeOpacity={0.85}
            >
              <Text style={styles.saveBtnText}>Add Exercise</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginTop: 2,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tagChipActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0EA5E9',
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  tagChipTextActive: {
    color: '#0284C7',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  helperText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillReady: {
    backgroundColor: '#ECFDF5',
  },
  countPillNeed: {
    backgroundColor: '#FFFBEB',
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  signListContainer: {
    gap: 8,
  },
  signRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  signRowSelected: {
    backgroundColor: '#F0F9FF',
    borderColor: '#0EA5E9',
  },
  signTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  signTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeAi: {
    backgroundColor: '#ECFDF5',
  },
  badgeVideo: {
    backgroundColor: '#FFFBEB',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  signCategory: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  addQuestionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addQuestionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284C7',
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  exercisePrompt: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  exerciseMeta: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
  },
  footerBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0EA5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
});

