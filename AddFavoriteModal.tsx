import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import {
  addFavorite,
  extractProductFromUrl,
} from '../services/favoritesService';
import { CheckStatus, FavoriteItem, SourcePlatform } from '../types/favorite';
import {
  COLORS,
  detectSourceFromUrl,
  extractFirstUrl,
  parseTurkishPriceInput,
} from '../utils/format';

interface AddFavoriteModalProps {
  visible: boolean;
  initialSharedText?: string | null;
  onClose: () => void;
  onAdded: (item: FavoriteItem) => void;
}

const SOURCE_OPTIONS: Array<{ key: SourcePlatform; label: string }> = [
  { key: 'trendyol', label: 'Trendyol' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'hepsiburada', label: 'Hepsiburada' },
  { key: 'zara', label: 'Zara' },
  { key: 'amazon', label: 'Amazon' },
  { key: 'web', label: 'Web' },
];

export function AddFavoriteModal({
  visible,
  initialSharedText,
  onClose,
  onAdded,
}: AddFavoriteModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [title, setTitle] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [sourcePlatform, setSourcePlatform] = useState<SourcePlatform>('web');
  const [sourceName, setSourceName] = useState('Web');
  const [extracting, setExtracting] = useState(false);
  const [extractHint, setExtractHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastStatus, setLastStatus] = useState<CheckStatus>('manual');

  const resetForm = () => {
    setUrlInput('');
    setTitle('');
    setPriceInput('');
    setImageUrl('');
    setNotes('');
    setSourcePlatform('web');
    setSourceName('Web');
    setExtractHint(null);
    setLastStatus('manual');
  };

  const runExtraction = async (rawValue: string) => {
    const clean = extractFirstUrl(rawValue) ?? rawValue.trim();
    if (!clean.startsWith('http')) {
      setExtractHint('Geçerli bir ürün bağlantısı gir (https://...)');
      return;
    }

    setExtracting(true);
    setExtractHint(null);
    try {
      const result = await extractProductFromUrl(clean);
      setUrlInput(result.resolvedUrl || result.url);
      setSourcePlatform(result.sourcePlatform);
      setSourceName(result.sourceName);
      if (result.title && !title) setTitle(result.title);
      if (result.imageUrl && !imageUrl) setImageUrl(result.imageUrl);
      if (result.price !== null && !priceInput) {
        setPriceInput(String(result.price).replace('.', ','));
      }
      setLastStatus(result.status);

      if (result.status === 'ok') {
        setExtractHint('Ürün bilgileri otomatik çekildi. İstersen düzenleyebilirsin.');
      } else if (result.sourcePlatform === 'instagram') {
        setExtractHint(
          'Instagram linklerinde fiyat otomatik çekilemeyebilir; boş alanları elle doldurabilirsin.'
        );
      } else {
        setExtractHint(
          'Fiyat otomatik alınamadı; boş bırakabilir veya fiyatı elle yazabilirsin.'
        );
      }
    } finally {
      setExtracting(false);
    }
  };

  useEffect(() => {
    if (visible && initialSharedText) {
      const extractedUrl = extractFirstUrl(initialSharedText) ?? initialSharedText;
      setUrlInput(extractedUrl);
      const detected = detectSourceFromUrl(extractedUrl);
      setSourcePlatform(detected.sourcePlatform);
      setSourceName(detected.sourceName);
      void runExtraction(extractedUrl);
    }
    if (!visible) {
      resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialSharedText]);

  const handlePasteFromClipboard = async () => {
    const text = await Clipboard.getStringAsync();
    if (!text) {
      Alert.alert('Pano boş', 'Kopyalanmış bir ürün linki bulunamadı.');
      return;
    }
    const clean = extractFirstUrl(text) ?? text.trim();
    setUrlInput(clean);
    await runExtraction(clean);
  };

  const handleSave = async () => {
    const cleanUrl = extractFirstUrl(urlInput) ?? urlInput.trim();
    if (!cleanUrl.startsWith('http')) {
      Alert.alert('Link gerekli', 'Lütfen geçerli bir ürün linki yapıştır.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Ürün adı gerekli', 'Lütfen ürün için kısa bir isim yaz.');
      return;
    }

    const parsedPrice = priceInput.trim()
      ? parseTurkishPriceInput(priceInput)
      : null;

    if (priceInput.trim() && parsedPrice === null) {
      Alert.alert('Geçersiz fiyat', 'Örnek: 1299,90 veya 850');
      return;
    }

    setSaving(true);
    try {
      const created = await addFavorite({
        url: cleanUrl,
        title: title.trim(),
        image_url: imageUrl.trim() || null,
        price: parsedPrice,
        source_platform: sourcePlatform,
        source_name: sourceName,
        notes: notes.trim() || null,
        status: parsedPrice !== null ? (lastStatus === 'ok' ? 'ok' : 'manual') : 'no_price',
      });
      onAdded(created);
      onClose();
    } catch {
      Alert.alert('Hata', 'Ürün kaydedilirken bir sorun oluştu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Favoriye Ekle</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Ürün Bağlantısı (Link)</Text>
          <View style={styles.urlRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="https://www.trendyol.com/... veya Instagram linki"
              value={urlInput}
              onChangeText={(txt) => {
                setUrlInput(txt);
                if (txt.startsWith('http')) {
                  const detected = detectSourceFromUrl(txt);
                  setSourcePlatform(detected.sourcePlatform);
                  setSourceName(detected.sourceName);
                }
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <TouchableOpacity onPress={handlePasteFromClipboard} style={styles.pasteBtn}>
              <Ionicons name="clipboard-outline" size={18} color={COLORS.primary} />
              <Text style={styles.pasteText}>Yapıştır</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => runExtraction(urlInput)}
            disabled={extracting || !urlInput.trim()}
            style={[
              styles.fetchBtn,
              (!urlInput.trim() || extracting) && { opacity: 0.6 },
            ]}
          >
            {extracting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="sparkles-outline" size={16} color="#fff" />
            )}
            <Text style={styles.fetchBtnText}>
              {extracting ? 'Bilgiler Çekiliyor...' : 'Linkten Bilgileri Çek'}
            </Text>
          </TouchableOpacity>

          {extractHint ? (
            <View style={styles.hintBox}>
              <Ionicons name="information-circle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.hintText}>{extractHint}</Text>
            </View>
          ) : null}

          {imageUrl ? (
            <View style={styles.previewWrap}>
              <Image source={{ uri: imageUrl }} style={styles.previewImg} resizeMode="cover" />
            </View>
          ) : null}

          <Text style={styles.label}>Ürün Adı *</Text>
          <TextInput
            style={styles.input}
            placeholder="Örn: Oversize Trençkot Bej"
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Fiyat (₺) — Boş bırakılabilir</Text>
          <TextInput
            style={styles.input}
            placeholder="Örn: 1299,90 (çekilemediyse boş bırakabilirsin)"
            value={priceInput}
            onChangeText={setPriceInput}
            keyboardType="decimal-pad"
          />

          <Text style={styles.label}>Kaynak Uygulama / Site</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {SOURCE_OPTIONS.map((opt) => {
              const active = sourcePlatform === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => {
                    setSourcePlatform(opt.key);
                    setSourceName(opt.label);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>Görsel URL (İsteğe bağlı)</Text>
          <TextInput
            style={styles.input}
            placeholder="https://..."
            value={imageUrl}
            onChangeText={setImageUrl}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Kendine Not (İsteğe bağlı)</Text>
          <TextInput
            style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
            placeholder="Örn: M beden, maaş yatınca veya %20 düşünce al"
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="heart" size={18} color="#fff" />
            )}
            <Text style={styles.saveBtnText}>
              {saving ? 'Kaydediliyor...' : 'Alsam mı? Listeme Kaydet'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  closeBtn: {
    padding: 4,
  },
  scroll: {
    padding: 18,
    paddingBottom: 40,
    gap: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 6,
  },
  urlRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: '#FAFAFB',
  },
  pasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  pasteText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  fetchBtn: {
    backgroundColor: COLORS.text,
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fetchBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    padding: 10,
    borderRadius: 10,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.text,
    lineHeight: 17,
  },
  previewWrap: {
    alignItems: 'center',
    marginVertical: 4,
  },
  previewImg: {
    width: 130,
    height: 160,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  chipRow: {
    flexDirection: 'row',
    marginVertical: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
    backgroundColor: '#fff',
  },
  chipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  chipTextActive: {
    color: COLORS.primary,
  },
  saveBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
});
