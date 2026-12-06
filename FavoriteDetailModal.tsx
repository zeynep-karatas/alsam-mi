import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  fetchPriceHistory,
  triggerPriceCheck,
  updateFavorite,
} from '../services/favoritesService';
import { FavoriteItem, PriceHistoryPoint } from '../types/favorite';
import {
  COLORS,
  formatPrice,
  formatRelativeTime,
  getSourceBadgeStyle,
  parseTurkishPriceInput,
} from '../utils/format';

interface FavoriteDetailModalProps {
  item: FavoriteItem | null;
  onClose: () => void;
  onUpdated: (item: FavoriteItem) => void;
  onDelete: (item: FavoriteItem) => void;
  onRefreshList: () => Promise<void>;
}

export function FavoriteDetailModal({
  item,
  onClose,
  onUpdated,
  onDelete,
  onRefreshList,
}: FavoriteDetailModalProps) {
  const [history, setHistory] = useState<PriceHistoryPoint[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [checkingPrice, setCheckingPrice] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [manualPriceInput, setManualPriceInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setTitleInput(item.title);
    setManualPriceInput(
      item.current_price !== null ? String(item.current_price).replace('.', ',') : ''
    );
    setNotesInput(item.notes ?? '');
    setLoadingHistory(true);
    fetchPriceHistory(item.id)
      .then(setHistory)
      .finally(() => setLoadingHistory(false));
  }, [item]);

  if (!item) return null;

  const sourceStyle = getSourceBadgeStyle(item.source_platform);

  const handleAutoCheck = async () => {
    setCheckingPrice(true);
    try {
      const result = await triggerPriceCheck(item.id);
      if (result.error) {
        Alert.alert('Bilgi', result.error);
        return;
      }
      await onRefreshList();
      const updatedHistory = await fetchPriceHistory(item.id);
      setHistory(updatedHistory);
      Alert.alert('Kontrol Tamamlandı', 'Ürünün güncel durumu kontrol edildi.');
    } finally {
      setCheckingPrice(false);
    }
  };

  const handleSaveManual = async () => {
    const parsedPrice = manualPriceInput.trim()
      ? parseTurkishPriceInput(manualPriceInput)
      : null;

    if (manualPriceInput.trim() && parsedPrice === null) {
      Alert.alert('Geçersiz fiyat', 'Örnek: 949,90');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateFavorite(item, {
        title: titleInput.trim() || item.title,
        new_price: parsedPrice,
        notes: notesInput,
      });
      onUpdated(updated);
      const updatedHistory = await fetchPriceHistory(updated.id);
      setHistory(updatedHistory);
      Alert.alert('Güncellendi', 'Değişiklikler kaydedildi.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Favorilerden Sil',
      'Bu ürünü kalıcı olarak silmek istediğine emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            onDelete(item);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={Boolean(item)} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={[styles.sourceBadge, { backgroundColor: sourceStyle.bg }]}>
            <Text style={[styles.sourceBadgeText, { color: sourceStyle.fg }]}>
              {item.source_name}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.topSection}>
            {item.image_url ? (
              <Image source={{ uri: item.image_url }} style={styles.image} resizeMode="cover" />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons name="bag-handle-outline" size={40} color="#9CA3AF" />
              </View>
            )}
            <View style={styles.topInfo}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.metaText}>
                Eklendi: {new Date(item.created_at).toLocaleDateString('tr-TR')}
              </Text>
              <Text style={styles.metaText}>
                Son kontrol: {formatRelativeTime(item.last_checked_at)}
              </Text>
              {item.url.startsWith('http') ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(item.url)}
                  style={styles.openUrlBtn}
                >
                  <Text style={styles.openUrlText}>Ürünü Sayfasında Aç</Text>
                  <Ionicons name="open-outline" size={14} color="#fff" />
                </TouchableOpacity>
              ) : (
                <View style={styles.screenshotTag}>
                  <Ionicons name="image-outline" size={14} color={COLORS.textMuted} />
                  <Text style={styles.metaText}>Ekran görüntüsü kaydı</Text>
                </View>
              )}
            </View>
          </View>

          {/* 3-Box Price Summary */}
          <View style={styles.priceGrid}>
            <View style={styles.priceBox}>
              <Text style={styles.priceBoxLabel}>Eklediğinde</Text>
              <Text style={styles.priceBoxVal}>
                {formatPrice(item.added_price, item.currency)}
              </Text>
            </View>
            <View style={[styles.priceBox, styles.priceBoxCurrent]}>
              <Text style={styles.priceBoxLabel}>Güncel Fiyat</Text>
              <Text style={[styles.priceBoxVal, { color: COLORS.primary }]}>
                {formatPrice(item.current_price, item.currency)}
              </Text>
            </View>
            <View style={[styles.priceBox, styles.priceBoxLowest]}>
              <Text style={styles.priceBoxLabel}>En Düşük</Text>
              <Text style={[styles.priceBoxVal, { color: COLORS.success }]}>
                {formatPrice(item.lowest_price, item.currency)}
              </Text>
            </View>
          </View>

          {/* Actions: Auto Check & Manual Update */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ürün & Fiyat Bilgisi</Text>
            {item.url.startsWith('http') ? (
              <TouchableOpacity
                onPress={handleAutoCheck}
                disabled={checkingPrice}
                style={styles.checkBtn}
              >
                {checkingPrice ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="refresh" size={16} color={COLORS.primary} />
                )}
                <Text style={styles.checkBtnText}>
                  {checkingPrice ? 'Kontrol Ediliyor...' : 'Fiyatı Otomatik Kontrol Et'}
                </Text>
              </TouchableOpacity>
            ) : null}

            <Text style={styles.fieldLabel}>Ürün Adı</Text>
            <TextInput
              style={styles.input}
              value={titleInput}
              onChangeText={setTitleInput}
              placeholder="Ürün adı"
            />

            <Text style={styles.fieldLabel}>Elle Güncel Fiyat Gir (₺)</Text>
            <TextInput
              style={styles.input}
              value={manualPriceInput}
              onChangeText={setManualPriceInput}
              placeholder="Örn: 899,90"
              keyboardType="decimal-pad"
            />

            <Text style={styles.fieldLabel}>Notun</Text>
            <TextInput
              style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
              value={notesInput}
              onChangeText={setNotesInput}
              placeholder="Beden, renk veya bekleme notu..."
              multiline
            />

            <TouchableOpacity
              onPress={handleSaveManual}
              disabled={saving}
              style={styles.saveBtn}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Kaydediliyor...' : 'Fiyat / Notu Kaydet'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Price History */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Fiyat Geçmişi</Text>
            {loadingHistory ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : history.length === 0 ? (
              <Text style={styles.emptyHistory}>Henüz fiyat geçmişi kaydı yok.</Text>
            ) : (
              history.map((point) => {
                const isLowestPoint =
                  item.lowest_price !== null && point.price <= item.lowest_price;
                return (
                  <View key={point.id} style={styles.historyRow}>
                    <View style={styles.historyLeft}>
                      <Text style={styles.historyPrice}>
                        {formatPrice(point.price, point.currency)}
                      </Text>
                      {isLowestPoint ? (
                        <View style={styles.lowestTag}>
                          <Text style={styles.lowestTagText}>En düşük</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.historyMeta}>
                      {point.source === 'auto'
                        ? 'Otomatik'
                        : point.source === 'initial'
                        ? 'İlk kayıt'
                        : 'Manuel'}{' '}
                      • {new Date(point.recorded_at).toLocaleDateString('tr-TR')}
                    </Text>
                  </View>
                );
              })
            )}
          </View>

          <TouchableOpacity onPress={confirmDelete} style={styles.deleteFullBtn}>
            <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
            <Text style={styles.deleteFullText}>Ürünü Favorilerden Sil</Text>
          </TouchableOpacity>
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
  sourceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sourceBadgeText: { fontSize: 12, fontWeight: '800' },
  closeBtn: { padding: 4 },
  scroll: { padding: 18, paddingBottom: 40, gap: 16 },
  topSection: { flexDirection: 'row', gap: 14 },
  image: {
    width: 110,
    height: 140,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  imagePlaceholder: {
    width: 110,
    height: 140,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topInfo: { flex: 1, gap: 6, justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text, lineHeight: 22 },
  metaText: { fontSize: 12, color: COLORS.textMuted },
  openUrlBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  openUrlText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  screenshotTag: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  priceGrid: { flexDirection: 'row', gap: 8 },
  priceBox: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 4,
  },
  priceBoxCurrent: {
    backgroundColor: COLORS.primarySoft,
    borderColor: '#FED7AA',
  },
  priceBoxLowest: {
    backgroundColor: COLORS.successSoft,
    borderColor: '#A7F3D0',
  },
  priceBoxLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  priceBoxVal: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  section: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  checkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 10,
    paddingVertical: 10,
  },
  checkBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: '#FAFAFB',
  },
  saveBtn: {
    marginTop: 4,
    backgroundColor: COLORS.text,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  emptyHistory: { fontSize: 13, color: COLORS.textMuted },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyPrice: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  lowestTag: {
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  lowestTagText: { fontSize: 10, fontWeight: '700', color: COLORS.success },
  historyMeta: { fontSize: 12, color: COLORS.textMuted },
  deleteFullBtn: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteFullText: { color: COLORS.danger, fontWeight: '700', fontSize: 14 },
});
