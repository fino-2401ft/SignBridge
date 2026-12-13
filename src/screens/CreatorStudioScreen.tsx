import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { useAuthStore } from '../store/authStore';
import { communityDeckService } from '../services/communityDeck.service';
import { CommunityDeck, CustomDeckLaunchParam } from '../types/data.types';

type StudioTab = 'my' | 'community';
type CommunityFilter = 'all' | 'ai_ready';

export const CreatorStudioScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<StudioTab>('my');
  const [myDecks, setMyDecks] = useState<CommunityDeck[]>([]);
  const [publicDecks, setPublicDecks] = useState<CommunityDeck[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [communityFilter, setCommunityFilter] = useState<CommunityFilter>('all');
  const [savingDeckId, setSavingDeckId] = useState<string | null>(null);

  const loadDecks = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoading(true);
      try {
        const [mine, pub] = await Promise.all([
          user?.uid ? communityDeckService.getMyDecks(user.uid) : Promise.resolve([]),
          communityDeckService.getPublicDecks(),
        ]);
        setMyDecks(mine);
        setPublicDecks(pub);
      } catch (err) {
        console.error('[CreatorStudio] Failed to load decks:', err);
        Alert.alert('Load Failed', 'Could not load Creator Studio decks. Please check your connection.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.uid],
  );

  useFocusEffect(
    useCallback(() => {
      loadDecks(false);
    }, [loadDecks]),
  );

  const filteredPublicDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicDecks.filter((deck) => {
      if (communityFilter === 'ai_ready') {
        const fullyAi = deck.signIds.length > 0 && deck.aiReadyCount === deck.signIds.length;
        if (!fullyAi) return false;
      }
      if (!q) return true;
      return (
        deck.title.toLowerCase().includes(q) ||
        deck.description.toLowerCase().includes(q) ||
        deck.authorName.toLowerCase().includes(q) ||
        deck.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [publicDecks, searchQuery, communityFilter]);

  const handlePracticeDeck = useCallback(
    (deck: CommunityDeck) => {
      if (deck.signIds.length === 0) {
        Alert.alert('Empty Deck', 'Add at least 3 signs before practicing this deck.');
        return;
      }
      communityDeckService.incrementPracticeCount(deck.id);
      const customDeck: CustomDeckLaunchParam = {
        deckId: deck.id,
        title: deck.title,
        signIds: deck.signIds,
      };
      navigation.navigate('MainApp', {
        screen: 'Practice',
        params: { customDeck },
      });
    },
    [navigation],
  );

  const handleDeleteDeck = useCallback(
    (deck: CommunityDeck) => {
      if (!user?.uid) return;
      Alert.alert(
        'Delete Deck',
        `Are you sure you want to delete "${deck.title}"? This action cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await communityDeckService.deleteDeck(deck.id, user.uid);
                setMyDecks((prev) => prev.filter((d) => d.id !== deck.id));
                setPublicDecks((prev) => prev.filter((d) => d.id !== deck.id));
              } catch (err) {
                console.error('[CreatorStudio] Delete error:', err);
                Alert.alert('Error', 'Could not delete this deck.');
              }
            },
          },
        ],
      );
    },
    [user?.uid],
  );

  const handleSaveToMyDecks = useCallback(
    async (deck: CommunityDeck) => {
      if (!user?.uid) {
        Alert.alert('Sign In Required', 'Please sign in to save community decks.');
        return;
      }
      setSavingDeckId(deck.id);
      try {
        const myName =
          user.displayName || user.email?.split('@')[0] || 'ASL Learner';
        const cloned = await communityDeckService.cloneDeckToMyDecks(
          deck,
          user.uid,
          myName,
        );
        setMyDecks((prev) => [cloned, ...prev]);
        Alert.alert(
          'Saved to My Decks',
          `"${cloned.title}" has been added to your private My Decks tab.`,
        );
      } catch (err) {
        console.error('[CreatorStudio] Save to My Decks failed:', err);
        Alert.alert('Save Failed', 'Could not save this deck. Please try again.');
      } finally {
        setSavingDeckId(null);
      }
    },
    [user?.uid, user?.displayName, user?.email],
  );

  const handleToggleLike = useCallback(
    async (deck: CommunityDeck) => {
      if (!user?.uid) {
        Alert.alert('Sign In Required', 'Sign in to like community decks.');
        return;
      }
      const alreadyLiked = deck.likedBy.includes(user.uid);
      // Optimistic UI update
      setPublicDecks((prev) =>
        prev.map((d) => {
          if (d.id !== deck.id) return d;
          const nextLikedBy = alreadyLiked
            ? d.likedBy.filter((id) => id !== user.uid)
            : [...d.likedBy, user.uid];
          return {
            ...d,
            likedBy: nextLikedBy,
            likesCount: Math.max(0, d.likesCount + (alreadyLiked ? -1 : 1)),
          };
        }),
      );

      try {
        await communityDeckService.toggleLikeDeck(deck.id, user.uid);
      } catch (err) {
        console.error('[CreatorStudio] Toggle like failed:', err);
        loadDecks(true);
      }
    },
    [user?.uid, loadDecks],
  );

  const renderMyDeckCard = ({ item }: { item: CommunityDeck }) => {
    const allAi = item.signIds.length > 0 && item.aiReadyCount === item.signIds.length;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <View
            style={[
              styles.statusPill,
              item.isPublic ? styles.pillPublic : styles.pillPrivate,
            ]}
          >
            <Ionicons
              name={item.isPublic ? 'globe-outline' : 'lock-closed-outline'}
              size={12}
              color={item.isPublic ? '#047857' : '#475569'}
            />
            <Text
              style={[
                styles.statusPillText,
                { color: item.isPublic ? '#047857' : '#475569' },
              ]}
            >
              {item.isPublic ? 'Public' : 'Private'}
            </Text>
          </View>
        </View>

        {item.description ? (
          <Text style={styles.cardDescription} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.metaChip}>
            <Ionicons name="layers-outline" size={13} color="#475569" />
            <Text style={styles.metaText}>{item.signIds.length} signs</Text>
          </View>
          <View
            style={[
              styles.metaChip,
              allAi ? styles.chipAiSuccess : styles.chipAiWarn,
            ]}
          >
            <Ionicons
              name={allAi ? 'hardware-chip-outline' : 'videocam-outline'}
              size={13}
              color={allAi ? '#047857' : '#B45309'}
            />
            <Text
              style={[
                styles.metaText,
                { color: allAi ? '#047857' : '#B45309', fontWeight: '600' },
              ]}
            >
              {allAi
                ? '100% AI Ready'
                : `${item.aiReadyCount}/${item.signIds.length} AI Ready`}
            </Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => handlePracticeDeck(item)}
            activeOpacity={0.85}
          >
            <Ionicons name="play" size={15} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Practice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('DeckEditor', { deckId: item.id })}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={15} color="#0F172A" />
            <Text style={styles.secondaryBtnText}>Edit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteIconBtn}
            onPress={() => handleDeleteDeck(item)}
            activeOpacity={0.8}
            accessibilityLabel={`Delete ${item.title}`}
          >
            <Ionicons name="trash-outline" size={17} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCommunityCard = ({ item }: { item: CommunityDeck }) => {
    const allAi = item.signIds.length > 0 && item.aiReadyCount === item.signIds.length;
    const isLiked = user?.uid ? item.likedBy.includes(user.uid) : false;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.authorText} numberOfLines={1}>
              by {item.authorName} · {item.practiceCount} practices
            </Text>
          </View>
          <View
            style={[
              styles.metaChip,
              allAi ? styles.chipAiSuccess : styles.chipAiWarn,
            ]}
          >
            <Ionicons
              name={allAi ? 'hardware-chip-outline' : 'videocam-outline'}
              size={13}
              color={allAi ? '#047857' : '#B45309'}
            />
            <Text
              style={[
                styles.metaText,
                { color: allAi ? '#047857' : '#B45309', fontWeight: '600' },
              ]}
            >
              {allAi ? 'AI Ready' : `${item.aiReadyCount}/${item.signIds.length} AI`}
            </Text>
          </View>
        </View>

        {item.description ? (
          <Text style={styles.cardDescription} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.metaChip}>
            <Ionicons name="layers-outline" size={13} color="#475569" />
            <Text style={styles.metaText}>{item.signIds.length} signs</Text>
          </View>
          {item.tags.slice(0, 2).map((tag) => (
            <View key={tag} style={styles.tagPill}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={() => handlePracticeDeck(item)}
            activeOpacity={0.85}
          >
            <Ionicons name="videocam-outline" size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Practice Now</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => handleSaveToMyDecks(item)}
            disabled={savingDeckId === item.id}
            activeOpacity={0.8}
          >
            {savingDeckId === item.id ? (
              <ActivityIndicator size="small" color="#0284C7" />
            ) : (
              <Ionicons name="bookmark-outline" size={16} color="#0284C7" />
            )}
            <Text style={[styles.secondaryBtnText, { color: '#0284C7' }]}>Save</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.likeBtn, isLiked && styles.likeBtnActive]}
            onPress={() => handleToggleLike(item)}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={17}
              color={isLiked ? '#EF4444' : '#475569'}
            />
            <Text
              style={[
                styles.likeCountText,
                isLiked && { color: '#EF4444', fontWeight: '700' },
              ]}
            >
              {item.likesCount}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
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
          <Text style={styles.headerTitle}>Creator Studio</Text>
          <Text style={styles.headerSubtitle}>Build and share custom ASL decks</Text>
        </View>

        <TouchableOpacity
          style={styles.createCta}
          onPress={() => navigation.navigate('DeckEditor', {})}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.createCtaText}>Create</Text>
        </TouchableOpacity>
      </View>

      {/* Segmented Control */}
      <View style={styles.segmentTrack}>
        <TouchableOpacity
          style={[styles.segmentTab, activeTab === 'my' && styles.segmentTabActive]}
          onPress={() => setActiveTab('my')}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'my' && styles.segmentTextActive,
            ]}
          >
            My Decks ({myDecks.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentTab,
            activeTab === 'community' && styles.segmentTabActive,
          ]}
          onPress={() => setActiveTab('community')}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'community' && styles.segmentTextActive,
            ]}
          >
            Community ({publicDecks.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Community Search & Filter Bar */}
      {activeTab === 'community' ? (
        <View style={styles.filterSection}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search public decks, tags, or creators..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={17} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.filterChipsRow}>
            <TouchableOpacity
              style={[
                styles.filterChip,
                communityFilter === 'all' && styles.filterChipActive,
              ]}
              onPress={() => setCommunityFilter('all')}
            >
              <Text
                style={[
                  styles.filterChipText,
                  communityFilter === 'all' && styles.filterChipTextActive,
                ]}
              >
                All Decks
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterChip,
                communityFilter === 'ai_ready' && styles.filterChipActive,
              ]}
              onPress={() => setCommunityFilter('ai_ready')}
            >
              <Text
                style={[
                  styles.filterChipText,
                  communityFilter === 'ai_ready' && styles.filterChipTextActive,
                ]}
              >
                100% AI Camera Ready
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Content List */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0EA5E9" />
          <Text style={styles.emptySubtitle}>Loading decks...</Text>
        </View>
      ) : activeTab === 'my' ? (
        <FlatList
          data={myDecks}
          keyExtractor={(item) => item.id}
          renderItem={renderMyDeckCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDecks(true);
              }}
              tintColor="#0EA5E9"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="albums-outline" size={28} color="#0284C7" />
              </View>
              <Text style={styles.emptyTitle}>No Custom Decks Yet</Text>
              <Text style={styles.emptySubtitle}>
                Combine 3 to 15 signs from the ASL dictionary to build your own targeted
                camera practice deck.
              </Text>
              <TouchableOpacity
                style={styles.emptyCta}
                onPress={() => navigation.navigate('DeckEditor', {})}
                activeOpacity={0.85}
              >
                <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Create Your First Deck</Text>
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        <FlatList
          data={filteredPublicDecks}
          keyExtractor={(item) => item.id}
          renderItem={renderCommunityCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDecks(true);
              }}
              tintColor="#0EA5E9"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="compass-outline" size={28} color="#0284C7" />
              </View>
              <Text style={styles.emptyTitle}>No Matching Public Decks</Text>
              <Text style={styles.emptySubtitle}>
                Publish your own deck or adjust your search filter to discover decks from
                other learners.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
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
  createCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  createCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTrack: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: '#F1F5F9',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  segmentTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  filterSection: {
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0EA5E9',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#0284C7',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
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
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  authorText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  cardDescription: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillPublic: {
    backgroundColor: '#ECFDF5',
  },
  pillPrivate: {
    backgroundColor: '#F1F5F9',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chipAiSuccess: {
    backgroundColor: '#ECFDF5',
  },
  chipAiWarn: {
    backgroundColor: '#FFFBEB',
  },
  metaText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  tagPill: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0EA5E9',
    height: 40,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  secondaryBtnText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
  },
  deleteIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  likeBtnActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  likeCountText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 24,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
});

