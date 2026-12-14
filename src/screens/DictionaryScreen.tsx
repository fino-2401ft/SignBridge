import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Animatable from 'react-native-animatable';

import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../theme/theme';
import { Sign } from '../types/data.types';
import { useSignsList } from '../hooks/useDictionary';
import VideoModal from '../components/ui/VideoModal';
import { parseSentenceToASLGloss } from '../utils/aslGrammarParser';
import SentencePlayerModal from '../components/ui/SentencePlayerModal';
import { resolveSignThumbnail } from '../utils/signThumbMap';
import { getVideoAsset } from '../utils/videoMap';
import { hasAvatarSign, hasStudioAvatarSign } from '../data/avatarMotionCatalog';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  'All': 'sparkles-outline',
  'AI Avatar': 'body-outline',
  'Alphabet': 'text-outline',
  'Greetings': 'hand-left-outline',
  'Basics': 'chatbubble-outline',
  'Daily': 'sunny-outline',
  'Family': 'people-outline',
  'Numbers': 'grid-outline',
  'Colors': 'color-palette-outline',
  'School': 'school-outline',
  'Work': 'briefcase-outline',
};

export const DictionaryScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(undefined);
  const [selectedSign, setSelectedSign] = useState<Sign | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [sentenceModalVisible, setSentenceModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // Dynamic grid setup for premium responsiveness on tablets/phones
  const numColumns = useMemo(() => {
    return SCREEN_WIDTH > 768 ? 4 : SCREEN_WIDTH > 480 ? 3 : 2;
  }, []);

  const cardWidth = useMemo(() => {
    const gaps = SPACING.sm * 2 + 12 * (numColumns - 1);
    return (SCREEN_WIDTH - gaps) / numColumns;
  }, [numColumns]);

  // 1. Fetch all signs once (using useSignsList(undefined))
  const { signs, loading, error, reload } = useSignsList(undefined);

  // Compute matched ASL Gloss signs for multi-word queries
  const matchedPhraseData = useMemo(() => {
    return parseSentenceToASLGloss(query, signs);
  }, [query, signs]);

  // 2. Extract unique categories client-side from loaded signs
  const categories = useMemo(() => {
    const list = signs.map((s) => s.category);
    return [...new Set(list)].sort();
  }, [signs]);

  // 3. Filter signs by selectedCategory and query client-side, prioritizing sharpest Video + 3D Avatar signs first
  const displayedSigns = useMemo(() => {
    const getMediaTier = (sign: Sign): number => {
      const hasLocalVideo = Boolean(getVideoAsset(sign.id));
      const hasAnyVideo = hasLocalVideo || Boolean(sign.videoURL);
      const hasStudio3d = hasStudioAvatarSign(sign.id) || hasStudioAvatarSign(sign.title);
      const hasAny3d = hasAvatarSign(sign.id) || hasAvatarSign(sign.title);
      if (hasLocalVideo && hasStudio3d) return 0;
      if (hasLocalVideo && hasAny3d) return 1;
      if (hasAnyVideo) return 2;
      if (hasAny3d) return 3;
      return 4;
    };

    let filtered = [...signs];

    // Filter by category or AI Avatar quick filter
    if (selectedCategory === 'AI Avatar') {
      filtered = filtered.filter((s) => hasAvatarSign(s.id) || hasAvatarSign(s.title));
    } else if (selectedCategory) {
      filtered = filtered.filter(
        (s) => s.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    // Filter by search query
    if (query.trim()) {
      const lower = query.toLowerCase().trim();
      filtered = filtered.filter(
        (s) =>
          s.title.toLowerCase().includes(lower) ||
          s.category.toLowerCase().includes(lower) ||
          s.keywords?.some((k) => k.toLowerCase().includes(lower)) ||
          s.description?.toLowerCase().includes(lower)
      );
    }

    // Sort by media quality (Local Video + 36kf Studio 3D first, no-video/no-3D last), then alphabetically
    return filtered.sort((a, b) => {
      const tierDiff = getMediaTier(a) - getMediaTier(b);
      if (tierDiff !== 0) return tierDiff;
      return a.title.localeCompare(b.title);
    });
  }, [signs, selectedCategory, query]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const openModal = (sign: Sign) => {
    setSelectedSign(sign);
    setModalVisible(true);
  };

  // ── Render header + search + category filter ───────────────────
  const renderHeader = () => (
    <>
      {/* Page Header */}
      <View style={styles.pageHeader}>
        <View style={styles.titleBarRow}>
          {navigation.canGoBack() ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color="#0F172A" />
            </TouchableOpacity>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>ASL Dictionary</Text>
            <Text style={styles.pageSubtitle}>
              Explore ASL videos & interactive 3D avatars
            </Text>
          </View>
        </View>

        {/* Search Bar */}
        <View
          style={[
            styles.searchBar,
            isSearchFocused && styles.searchBarFocused
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={isSearchFocused ? '#0284C7' : '#64748B'}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search signs or phrases..."
            placeholderTextColor="#64748B"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            accessibilityLabel="Search ASL signs or phrases"
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search query"
            >
              <Ionicons name="close-circle" size={18} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {/* Sentence Visualizer Prompt Card */}
        {matchedPhraseData.matchedSigns.length >= 2 && (
          <Animatable.View animation="fadeIn" duration={350} style={styles.phraseCardWrapper}>
            <TouchableOpacity
              style={styles.phraseCard}
              onPress={() => setSentenceModalVisible(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Play ASL Sentence Sequence"
            >
              <View style={styles.phraseCardLeft}>
                <View style={styles.phraseIconCircle}>
                  <Ionicons name="film-outline" size={20} color="#0284C7" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.phraseCardTitle}>Play ASL Sentence Sequence</Text>
                  <Text style={styles.phraseCardSubtitle}>
                    Gloss: {matchedPhraseData.parsedGloss.map(w => w.toUpperCase()).join(' -> ')}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#0284C7" style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </Animatable.View>
        )}
      </View>

      {/* Category Filter */}
      <FlatList
        horizontal
        data={['All', 'AI Avatar', ...categories]}
        keyExtractor={item => item}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
        renderItem={({ item }) => {
          const active = (item === 'All' && !selectedCategory) || item === selectedCategory;
          return (
            <TouchableOpacity
              style={[styles.categoryChip, active && styles.categoryChipActive]}
              onPress={() => setSelectedCategory(item === 'All' ? undefined : item)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Filter dictionary by ${item}`}
            >
              <Ionicons
                name={CATEGORY_ICONS[item] ?? 'bookmark-outline'}
                size={14}
                color={active ? '#FFFFFF' : '#0284C7'}
              />
              <Text style={[styles.categoryLabel, active && styles.categoryLabelActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </>
  );

  const renderSignCard = ({ item, index }: { item: Sign; index: number }) => {
    const thumbSource = resolveSignThumbnail(item.id, item.videoURL);
    const hasVideo = Boolean(getVideoAsset(item.id) || item.videoURL);
    const hasAvatar = hasAvatarSign(item.id) || hasAvatarSign(item.title);
    const diffColor = getDiffColor(item.difficulty);
    const catIcon = CATEGORY_ICONS[item.category] ?? 'hand-left-outline';

    let badgeLabel: string | null = null;
    let badgeBg = '#0EA5E9';
    let badgeIcon: keyof typeof Ionicons.glyphMap = 'body-outline';
    if (hasVideo && hasAvatar) {
      badgeLabel = 'Video + AI';
      badgeBg = '#0284C7';
      badgeIcon = 'sparkles';
    } else if (hasAvatar) {
      badgeLabel = 'Sign Avatar';
      badgeBg = '#0EA5E9';
      badgeIcon = 'body';
    } else if (hasVideo) {
      badgeLabel = 'Video';
      badgeBg = '#334155';
      badgeIcon = 'videocam';
    }

    return (
      <Animatable.View animation="fadeInUp" delay={Math.min(index, 8) * 28} useNativeDriver>
        <TouchableOpacity
          style={[styles.card, { width: cardWidth }]}
          onPress={() => openModal(item)}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel={`Open sign ${item.title}${badgeLabel ? `, ${badgeLabel}` : ''}`}
        >
          <View style={[styles.thumbWrap, { height: cardWidth * 0.625 }]}>
            {thumbSource ? (
              <Image source={thumbSource} style={styles.thumb} resizeMode="cover" />
            ) : (
              <LinearGradient
                colors={['#F0F9FF', '#E0F2FE']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.thumbFallback}
              >
                <View style={styles.thumbIconBadge}>
                  <Ionicons name={catIcon} size={24} color="#0284C7" />
                </View>
              </LinearGradient>
            )}

            <LinearGradient
              colors={['transparent', 'rgba(15, 23, 42, 0.45)']}
              style={styles.thumbScrim}
              pointerEvents="none"
            />

            {badgeLabel ? (
              <View style={[styles.capBadge, { backgroundColor: badgeBg }]}>
                <Ionicons name={badgeIcon} size={10} color="#FFFFFF" />
                <Text style={styles.capBadgeText}>{badgeLabel}</Text>
              </View>
            ) : null}

            <View style={styles.playPill}>
              <Ionicons name="play" size={12} color="#FFFFFF" style={{ marginLeft: 1 }} />
            </View>
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
            <View style={styles.cardMetaRow}>
              <Text style={styles.cardCategory} numberOfLines={1}>{item.category}</Text>
              <View style={styles.diffInline}>
                <View style={[styles.diffDot, { backgroundColor: diffColor }]} />
                <Text style={styles.diffLabel}>{item.difficulty}</Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Animatable.View>
    );
  };

  // ── Empty / Error States ───────────────────────────────────────
  const ListEmpty = () => (
    <View style={styles.emptyWrap}>
      {loading ? (
        <>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.emptyText}>Loading dictionary...</Text>
        </>
      ) : error ? (
        <>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={reload}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </>
      ) : query.trim() ? (
        <>
          <Ionicons name="search-outline" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyText}>No results found for "{query}"</Text>
        </>
      ) : (
        <>
          <Ionicons name="folder-open-outline" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyText}>No signs in database. Please seed Firestore!</Text>
        </>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <FlatList
          key={numColumns}
          data={displayedSigns}
          keyExtractor={item => item.id}
          numColumns={numColumns}
          columnWrapperStyle={styles.row}
          renderItem={renderSignCard}
          ListHeaderComponent={renderHeader()}
          ListEmptyComponent={ListEmpty}
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom, 16) + 20 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={['#0EA5E9']}
              tintColor="#0EA5E9"
            />
          }
        />
      </SafeAreaView>

      <VideoModal
        sign={selectedSign}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />

      <SentencePlayerModal
        visible={sentenceModalVisible}
        onClose={() => setSentenceModalVisible(false)}
        originalPhrase={query}
        matchedSigns={matchedPhraseData.matchedSigns}
      />
    </View>
  );
};

// ── Helpers ────────────────────────────────────────────────────────
function getDiffColor(d: string) {
  switch (d) {
    case 'Easy': return '#22C55E';
    case 'Medium': return '#F59E0B';
    case 'Hard': return '#EF4444';
    default: return COLORS.textSecondary;
  }
}

// ── Styles ─────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  listContent: { paddingBottom: 32 },
  titleBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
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

  // Header
  pageHeader: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
  },
  pageTitle: {
    ...TYPOGRAPHY.headlineMedium,
    color: '#0F172A',
    fontWeight: '700',
    marginBottom: 2,
  },
  pageSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: '#64748B',
    fontWeight: '500',
  },

  // Search
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  searchBarFocused: {
    borderColor: '#0EA5E9',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    ...TYPOGRAPHY.bodyMedium,
    color: '#0F172A',
    padding: 0,
  },

  // Category chips
  categoryList: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs + 2,
    gap: 8,
    marginBottom: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryChipActive: {
    backgroundColor: '#0EA5E9',
    borderColor: '#0284C7',
  },
  categoryLabel: {
    ...TYPOGRAPHY.labelMedium,
    color: '#475569',
    fontWeight: '600',
  },
  categoryLabelActive: { color: '#FFFFFF', fontWeight: '700' },

  // Grid
  row: {
    paddingHorizontal: SPACING.sm,
    gap: 12,
    marginBottom: 12,
  },

  // Card
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  thumbWrap: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    position: 'relative',
    overflow: 'hidden',
  },
  thumbFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  thumbScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  capBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  capBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  playPill: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  cardContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  diffInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  diffDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  diffLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  cardTitle: {
    ...TYPOGRAPHY.labelLarge,
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 14,
  },
  cardCategory: {
    ...TYPOGRAPHY.labelSmall,
    color: '#64748B',
    marginTop: 1,
  },

  // Empty/Error
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 80,
    gap: 12,
  },
  emptyIcon: { fontSize: 48 },
  emptyText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: BORDER_RADIUS.md,
  },
  retryText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFF',
  },
  phraseCardWrapper: {
    marginTop: 12,
    width: '100%',
  },
  phraseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(45, 199, 255, 0.25)',
    ...SHADOWS.soft,
  },
  phraseCardLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  phraseIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(45, 199, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  phraseCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  phraseCardSubtitle: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: 2,
  },
});
