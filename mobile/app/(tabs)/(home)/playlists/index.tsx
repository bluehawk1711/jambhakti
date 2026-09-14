import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  TextInput,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import {
  getAllPlaylists,
  createPlaylist,
  deletePlaylist,
} from '@/lib/db/database';

interface LocalPlaylist {
  id: string;
  name: string;
  songCount: number;
  createdAt: number;
  songIds?: string[];
}

export default function PlaylistsScreen() {
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const destructive = useColor('destructive');

  const [playlists, setPlaylists] = useState<LocalPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');

  const loadPlaylists = useCallback(async () => {
    try {
      const data = await getAllPlaylists();
      const mapped = data.map((p: any) => ({
        id: p.id,
        name: p.name,
        songCount: p.songIds ? JSON.parse(p.songIds).length : 0,
        createdAt: p.createdAt,
        songIds: p.songIds ? JSON.parse(p.songIds) : [],
      }));
      setPlaylists(mapped);
    } catch {
      setPlaylists([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const id = await createPlaylist(trimmed);
    setNewName('');
    setShowCreate(false);
    setPlaylists((prev) => [
      { id, name: trimmed, songCount: 0, createdAt: Date.now() },
      ...prev,
    ]);
  };

  const handleDelete = (item: LocalPlaylist) => {
    Alert.alert(
      'Delete Playlist',
      `Delete "${item.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deletePlaylist(item.id);
            setPlaylists((prev) => prev.filter((p) => p.id !== item.id));
          },
        },
      ]
    );
  };

  const renderPlaylist = ({ item, index }: { item: LocalPlaylist; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 50)} style={styles.item}>
      <TouchableOpacity
        style={[styles.itemContent, { backgroundColor: card, borderColor: border }]}
          onPress={() =>
            router.push({
              pathname: '/(tabs)/(home)/playlists/[id]' as any,
              params: { id: item.id, name: item.name },
            })
        }
        activeOpacity={0.7}
      >
        <View style={[styles.itemIconWrap, { backgroundColor: primary }]}>
          <Ionicons name="list" size={20} color="#FFFFFF" />
        </View>
        <View style={styles.itemInfo}>
          <Text style={[styles.itemName, { color: foreground }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.itemCount, { color: muted }]}>
            {item.songCount || 0} songs
          </Text>
        </View>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDelete(item)}
          hitSlop={8}
        >
          <Ionicons name="trash-outline" size={18} color={destructive} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerLabel, { color: muted }]}>Library</Text>
          <Text style={[styles.headerTitle, { color: foreground }]}>Playlists</Text>
        </View>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: primary }]}
          onPress={() => setShowCreate(true)}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Create Input */}
      {showCreate && (
        <View style={[styles.createContainer, { backgroundColor: card, borderColor: border }]}>
          <TextInput
            style={[styles.createInput, { color: foreground }]}
            placeholder="Playlist name..."
            placeholderTextColor={muted}
            value={newName}
            onChangeText={setNewName}
            autoFocus
            onSubmitEditing={handleCreate}
          />
          <TouchableOpacity onPress={handleCreate} style={styles.createBtn}>
            <Ionicons name="checkmark-circle" size={28} color={primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { setShowCreate(false); setNewName(''); }}>
            <Ionicons name="close-circle" size={28} color={muted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>Loading playlists...</Text>
        </View>
      ) : playlists.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
            <Ionicons name="list-outline" size={56} color={primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: foreground }]}>No playlists yet</Text>
          <Text style={[styles.emptyText, { color: muted }]}>
            Create your first playlist to organize songs
          </Text>
        </View>
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(item) => item.id}
          renderItem={renderPlaylist}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerLabel: { fontSize: 13, fontWeight: '500' },
  headerTitle: { fontSize: 30, fontWeight: 'bold' },
  addButton: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center',
  },
  createContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  createInput: { flex: 1, fontSize: 15 },
  createBtn: {},
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  emptyContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: 12, paddingHorizontal: 40, paddingBottom: 80,
  },
  emptyIconWrap: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  listContent: { paddingHorizontal: 20, paddingBottom: 120 },
  item: { marginBottom: 10 },
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  itemIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemCount: { fontSize: 12, marginTop: 2 },
  deleteBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
