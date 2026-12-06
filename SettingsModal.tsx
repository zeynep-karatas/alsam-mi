import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { isSupabaseConfigured } from '../config/env';
import { DeviceSettings } from '../types/favorite';
import { COLORS } from '../utils/format';

interface SettingsModalProps {
  visible: boolean;
  settings: DeviceSettings | null;
  onClose: () => void;
  onTogglePref: (key: 'notify_below_added' | 'notify_new_lowest', value: boolean) => void;
  onCheckAllPrices: () => void;
  checkingAll: boolean;
}

export function SettingsModal({
  visible,
  settings,
  onClose,
  onTogglePref,
  onCheckAllPrices,
  checkingAll,
}: SettingsModalProps) {
  const cloudReady = isSupabaseConfigured();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Ayarlar & Takip</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Status Card */}
          <View
            style={[
              styles.statusCard,
              {
                backgroundColor: cloudReady ? COLORS.successSoft : COLORS.warningSoft,
                borderColor: cloudReady ? '#A7F3D0' : '#FDE68A',
              },
            ]}
          >
            <Ionicons
              name={cloudReady ? 'cloud-done-outline' : 'phone-portrait-outline'}
              size={22}
              color={cloudReady ? COLORS.success : COLORS.warning}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.statusTitle}>
                {cloudReady ? 'Bulut Fiyat Takibi Aktif' : 'Yerel Mod (Cihaz İçi Kayıt)'}
              </Text>
              <Text style={styles.statusDesc}>
                {cloudReady
                  ? 'Ürünlerin Supabase bulutunda saklanıyor ve arka planda fiyat kontrolü yapılabiliyor.'
                  : 'Ürünlerin telefonunda güvenle saklanıyor. Arka plan kontrolü ve push bildirimler için .env dosyasına Supabase bilgilerini eklemen yeterli.'}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Bildirim Tercihleri</Text>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.switchLabel}>Eklediğimin Altına Düşünce</Text>
                <Text style={styles.switchSub}>
                  Güncel fiyat eklediğin fiyatın altına inerse bildir.
                </Text>
              </View>
              <Switch
                value={settings?.notify_below_added ?? true}
                onValueChange={(val) => onTogglePref('notify_below_added', val)}
                trackColor={{ true: COLORS.primary, false: '#D1D5DB' }}
              />
            </View>

            <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.switchLabel}>Yeni En Düşük Fiyatta</Text>
                <Text style={styles.switchSub}>
                  Ürün eklendikten sonra görülen en düşük fiyatı yakalarsa bildir.
                </Text>
              </View>
              <Switch
                value={settings?.notify_new_lowest ?? true}
                onValueChange={(val) => onTogglePref('notify_new_lowest', val)}
                trackColor={{ true: COLORS.primary, false: '#D1D5DB' }}
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={onCheckAllPrices}
            disabled={checkingAll}
            style={styles.actionBtn}
          >
            <Ionicons name="refresh" size={18} color="#fff" />
            <Text style={styles.actionBtnText}>
              {checkingAll ? 'Fiyatlar Kontrol Ediliyor...' : 'Tüm Fiyatları Şimdi Kontrol Et'}
            </Text>
          </TouchableOpacity>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Nasıl Kullanılır?</Text>
            <Text style={styles.howToText}>
              1. Trendyol, Instagram veya Chrome&apos;da bir ürünü aç.{'\n'}
              2. Paylaş butonuna basıp <Text style={{ fontWeight: '700' }}>Alsam mı?</Text> uygulamasını seç (veya linki kopyalayıp + butonuna bas).{'\n'}
              3. Ürün sen silmediğin sürece burada kalır.
            </Text>
            <Text style={styles.deviceIdText}>
              Cihaz ID: {settings?.device_id ?? '...'}
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  closeBtn: { padding: 4 },
  scroll: { padding: 16, gap: 14 },
  statusCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  statusTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  statusDesc: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  switchLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  switchSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  actionBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  howToText: { fontSize: 13, color: COLORS.text, lineHeight: 20 },
  deviceIdText: { fontSize: 11, color: COLORS.textMuted, marginTop: 6 },
});
