import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  addCustomStore,
  buildStoreFromInput,
  removeCustomStore,
} from '../services/storesService';
import { SavedStore } from '../types/favorite';
import { COLORS, getSourceBadgeStyle } from '../utils/format';

interface StoresSheetProps {
  visible: boolean;
  stores: SavedStore[];
  activeUrl?: string;
  onClose: () => void;
  onSelectStore: (store: SavedStore) => void;
  onOpenDirectUrl: (urlOrQuery: string) => void;
  onStoresChanged: (stores: SavedStore[]) => void;
}

export function StoresSheet({
  visible,
  stores,
  activeUrl,
  onClose,
  onSelectStore,
  onOpenDirectUrl,
  onStoresChanged,
}: StoresSheetProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [kind, setKind] = useState<'instagram' | 'tiktok' | 'web'>('instagram');
  const [nameInput, setNameInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [quickAddress, setQuickAddress] = useState('');

  const handleAddStore = async () => {
    if (kind === 'web' && !urlInput.trim()) {
      Alert.alert('Site adresi gerekli', 'Örn: stradivarius.com veya https://...');
      return;
    }
    if (kind !== 'web' && !nameInput.trim()) {
      Alert.alert('Kullanıcı adı gerekli', 'Örn: @zeynepbutik');
      return;
    }

    const built = buildStoreFromInput({
      kind,
      nameOrHandle: nameInput || urlInput,
      customUrl: urlInput,
    });
    const updated = await addCustomStore(built);
    onStoresChanged(updated);

    setNameInput('');
    setUrlInput('');
    setShowAddForm(false);

    const created = updated[0];
    if (created) {
      onSelectStore(created);
      onClose();
    }
  };

  const handleDelete = (store: SavedStore) => {
    Alert.alert(
      'Mağazayı Kaldır',
      `"${store.name}" kısayolunu kaldırmak istiyor musun?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Kaldır',
          style: 'destructive',
          onPress: async () => {
            const next = await removeCustomStore(store.id);
            onStoresChanged(next);
          },
        },
      ]
    );
  };

  const handleQuickGo = () => {
    const trimmed = quickAddress.trim();
    if (!trimmed) return;
    setQuickAddress('');
    onOpenDirectUrl(trimmed);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Mağazalarım & Hesaplar</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Quick URL / Google Search */}
          <View style={styles.quickSearchRow}>
            <Ionicons name="globe-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.quickSearchInput}
              placeholder="Site adresi yaz veya Google'da ara..."
              value={quickAddress}
              onChangeText={setQuickAddress}
              onSubmitEditing={handleQuickGo}
              returnKeyType="go"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity onPress={handleQuickGo} style={styles.quickGoBtn}>
              <Text style={styles.quickGoText}>Git</Text>
            </TouchableOpacity>
          </View>

          {/* Toggle Add Custom Store / Instagram / TikTok */}
          <TouchableOpacity
            onPress={() => setShowAddForm((prev) => !prev)}
            style={styles.addToggleBtn}
          >
            <Ionicons
              name={showAddForm ? 'chevron-up' : 'add-circle-outline'}
              size={19}
              color={COLORS.primary}
            />
            <Text style={styles.addToggleText}>
              Yeni Mağaza, Instagram veya TikTok Hesabı Ekle
            </Text>
          </TouchableOpacity>

          {showAddForm ? (
            <View style={styles.formCard}>
              <View style={styles.kindRow}>
                {[
                  { key: 'instagram' as const, label: 'Instagram' },
                  { key: 'tiktok' as const, label: 'TikTok' },
                  { key: 'web' as const, label: 'Web Sitesi' },
                ].map((opt) => {
                  const active = kind === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => setKind(opt.key)}
                      style={[styles.kindPill, active && styles.kindPillActive]}
                    >
                      <Text style={[styles.kindText, active && styles.kindTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {kind === 'web' ? (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Site adı (ör: Stradivarius)"
                    value={nameInput}
                    onChangeText={setNameInput}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Site adresi (ör: stradivarius.com)"
                    value={urlInput}
                    onChangeText={setUrlInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                  />
                </>
              ) : (
                <TextInput
                  style={styles.input}
                  placeholder={
                    kind === 'instagram'
                      ? 'Instagram kullanıcı adı (ör: @zeynepbutik)'
                      : 'TikTok kullanıcı adı (ör: @butikmagaza)'
                  }
                  value={nameInput}
                  onChangeText={setNameInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              )}

              <TouchableOpacity onPress={handleAddStore} style={styles.saveStoreBtn}>
                <Text style={styles.saveStoreText}>Kaydet ve Aç</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Saved Stores Grid */}
          <Text style={styles.sectionLabel}>
            Kayıtlı Mağazaların ({stores.length})
          </Text>

          <View style={styles.grid}>
            {stores.map((store) => {
              const badge = getSourceBadgeStyle(store.platform);
              const isCurrent =
                activeUrl &&
                activeUrl
                  .toLowerCase()
                  .includes(
                    store.url
                      .replace(/^https?:\/\/(www\.)?/i, '')
                      .replace(/\/+$/, '')
                      .toLowerCase()
                  );
              return (
                <TouchableOpacity
                  key={store.id}
                  onPress={() => {
                    onSelectStore(store);
                    onClose();
                  }}
                  style={[styles.storeCard, isCurrent && styles.storeCardActive]}
                >
                  <View style={[styles.storeDot, { backgroundColor: badge.bg }]}>
                    <Ionicons
                      name={
                        store.platform === 'instagram'
                          ? 'logo-instagram'
                          : store.platform === 'tiktok'
                          ? 'logo-tiktok'
                          : 'storefront-outline'
                      }
                      size={18}
                      color={badge.fg}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.storeName} numberOfLines={1}>
                      {store.name}
                    </Text>
                    <Text style={styles.storeUrl} numberOfLines={1}>
                      {store.url.replace(/^https?:\/\/(www\.)?/i, '')}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDelete(store)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle-outline" size={18} color="#9CA3AF" />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  closeBtn: { padding: 4 },
  scroll: { padding: 16, gap: 12, paddingBottom: 36 },
  quickSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickSearchInput: { flex: 1, fontSize: 13.5, color: COLORS.text, paddingVertical: 6 },
  quickGoBtn: {
    backgroundColor: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  quickGoText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  addToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 12,
    padding: 12,
  },
  addToggleText: { fontSize: 13, fontWeight: '700', color: COLORS.primary, flex: 1 },
  formCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    backgroundColor: '#FAFAFB',
  },
  kindRow: { flexDirection: 'row', gap: 8 },
  kindPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  kindPillActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  kindText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textMuted },
  kindTextActive: { color: COLORS.primary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    backgroundColor: '#fff',
    color: COLORS.text,
  },
  saveStoreBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  saveStoreText: { color: '#fff', fontSize: 13.5, fontWeight: '800' },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted, marginTop: 4 },
  grid: { gap: 8 },
  storeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#fff',
  },
  storeCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFFBF7',
  },
  storeDot: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  storeUrl: { fontSize: 11.5, color: COLORS.textMuted },
});
