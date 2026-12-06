import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NotificationLogItem } from '../types/favorite';
import { COLORS, formatPrice, formatRelativeTime } from '../utils/format';

interface NotificationsModalProps {
  visible: boolean;
  notifications: NotificationLogItem[];
  onClose: () => void;
  onSelectFavorite: (favoriteId: string) => void;
}

export function NotificationsModal({
  visible,
  notifications,
  onClose,
  onSelectFavorite,
}: NotificationsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Fiyat Düşüş Bildirimleri</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {notifications.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="notifications-off-outline" size={40} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>Henüz fiyat düşüşü bildirimi yok</Text>
              <Text style={styles.emptyDesc}>
                Eklediğin ürünlerden biri ucuzladığında veya yeni en düşük fiyata indiğinde burada göreceksin.
              </Text>
            </View>
          ) : (
            notifications.map((notif) => {
              const isRecordLow = notif.trigger_type === 'new_lowest';
              return (
                <TouchableOpacity
                  key={notif.id}
                  onPress={() => {
                    onClose();
                    onSelectFavorite(notif.favorite_id);
                  }}
                  style={styles.item}
                >
                  <View
                    style={[
                      styles.iconWrap,
                      { backgroundColor: isRecordLow ? COLORS.successSoft : COLORS.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name={isRecordLow ? 'trending-down' : 'pricetag-outline'}
                      size={20}
                      color={isRecordLow ? COLORS.success : COLORS.primary}
                    />
                  </View>
                  <View style={styles.itemBody}>
                    <Text style={styles.badgeText}>
                      {isRecordLow ? 'YENİ EN DÜŞÜK FİYAT!' : 'EKLEDİĞİNDEN UCUZ!'}
                    </Text>
                    <Text numberOfLines={2} style={styles.itemTitle}>
                      {notif.favorite?.title ?? 'Favori Ürün'}
                    </Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.newPrice}>{formatPrice(notif.new_price)}</Text>
                      {notif.old_price ? (
                        <Text style={styles.oldPrice}>{formatPrice(notif.old_price)}</Text>
                      ) : null}
                      <Text style={styles.timeText}>• {formatRelativeTime(notif.sent_at)}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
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
  headerTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  closeBtn: { padding: 4 },
  scroll: { padding: 16, gap: 10 },
  emptyBox: {
    marginTop: 60,
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  emptyDesc: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 19 },
  item: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFB',
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: { flex: 1, gap: 4 },
  badgeText: { fontSize: 10, fontWeight: '800', color: COLORS.success },
  itemTitle: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newPrice: { fontSize: 14, fontWeight: '800', color: COLORS.primary },
  oldPrice: { fontSize: 12, color: COLORS.textMuted, textDecorationLine: 'line-through' },
  timeText: { fontSize: 11, color: COLORS.textMuted },
});
