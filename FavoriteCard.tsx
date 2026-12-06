import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FavoriteItem } from '../types/favorite';
import {
  COLORS,
  formatPrice,
  getDiscountPercent,
  getSourceBadgeStyle,
} from '../utils/format';

interface FavoriteCardProps {
  item: FavoriteItem;
  layout: 'grid' | 'list';
  onPress: (item: FavoriteItem) => void;
  onOpenProduct: (item: FavoriteItem) => void;
  onDelete: (item: FavoriteItem) => void;
}

export function FavoriteCard({
  item,
  layout,
  onPress,
  onOpenProduct,
  onDelete,
}: FavoriteCardProps) {
  const sourceColors = getSourceBadgeStyle(item.source_platform);
  const discountFromAdded = getDiscountPercent(item.added_price, item.current_price);
  const isAtRecordLow =
    item.current_price !== null &&
    item.lowest_price !== null &&
    item.added_price !== null &&
    item.current_price <= item.lowest_price &&
    item.current_price < item.added_price;

  const isCheaperThanAdded =
    item.current_price !== null &&
    item.added_price !== null &&
    item.current_price < item.added_price;

  const confirmDelete = () => {
    Alert.alert(
      'Favorilerden Sil',
      `"${item.title}" ürününü silmek istediğine emin misin?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => onDelete(item) },
      ]
    );
  };

  if (layout === 'list') {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onPress(item)}
        style={styles.listCard}
      >
        <View style={styles.listImageWrap}>
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.image}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="bag-handle-outline" size={28} color="#9CA3AF" />
            </View>
          )}
          {isAtRecordLow ? (
            <View style={[styles.cornerBadge, { backgroundColor: COLORS.success }]}>
              <Text style={styles.cornerBadgeText}>EN DÜŞÜK</Text>
            </View>
          ) : discountFromAdded ? (
            <View style={[styles.cornerBadge, { backgroundColor: COLORS.primary }]}>
              <Text style={styles.cornerBadgeText}>-%{discountFromAdded}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.listBody}>
          <View style={styles.listTopRow}>
            <View style={[styles.sourcePill, { backgroundColor: sourceColors.bg }]}>
              <Text style={[styles.sourceText, { color: sourceColors.fg }]}>
                {item.source_name}
              </Text>
            </View>
            <TouchableOpacity
              onPress={confirmDelete}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="trash-outline" size={17} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <Text numberOfLines={2} style={styles.listTitle}>
            {item.title}
          </Text>

          <View style={styles.listBottomRow}>
            <View style={{ flex: 1, gap: 2 }}>
              {item.current_price !== null ? (
                <>
                  <View style={styles.priceRow}>
                    <Text
                      style={[
                        styles.listPrice,
                        isCheaperThanAdded && { color: COLORS.success },
                      ]}
                    >
                      {formatPrice(item.current_price, item.currency)}
                    </Text>
                    {isCheaperThanAdded && item.added_price !== null ? (
                      <Text style={styles.oldPrice}>
                        {formatPrice(item.added_price, item.currency)}
                      </Text>
                    ) : null}
                  </View>
                  {item.lowest_price !== null ? (
                    <Text style={styles.lowestText} numberOfLines={1}>
                      En düşük: {formatPrice(item.lowest_price, item.currency)}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.noPriceLink}>Fiyat eklemek için dokun</Text>
              )}
            </View>

            <TouchableOpacity
              onPress={() =>
                item.url.startsWith('http') ? onOpenProduct(item) : onPress(item)
              }
              style={styles.listGoBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.listGoBtnText}>
                {item.url.startsWith('http') ? 'Ürüne Git' : 'Fiyat Ekle'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPress(item)}
      style={styles.gridCard}
    >
      <View style={styles.gridImageWrap}>
        {item.image_url ? (
          <Image
            source={{ uri: item.image_url }}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="bag-handle-outline" size={30} color="#9CA3AF" />
            <Text style={styles.placeholderText}>{item.source_name}</Text>
          </View>
        )}

        {isAtRecordLow ? (
          <View style={[styles.cornerBadge, { backgroundColor: COLORS.success }]}>
            <Text style={styles.cornerBadgeText}>EN DÜŞÜK</Text>
          </View>
        ) : discountFromAdded ? (
          <View style={[styles.cornerBadge, { backgroundColor: COLORS.primary }]}>
            <Text style={styles.cornerBadgeText}>-%{discountFromAdded}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={confirmDelete}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.gridDeleteBtn}
        >
          <Ionicons name="trash-outline" size={14} color="#6B7280" />
        </TouchableOpacity>
      </View>

      <View style={styles.gridBody}>
        <View style={[styles.sourcePill, { backgroundColor: sourceColors.bg, alignSelf: 'flex-start' }]}>
          <Text style={[styles.sourceText, { color: sourceColors.fg }]}>
            {item.source_name}
          </Text>
        </View>

        <Text numberOfLines={2} style={styles.gridTitle}>
          {item.title}
        </Text>

        {item.current_price !== null ? (
          <View style={{ gap: 2 }}>
            <View style={styles.priceRow}>
              <Text
                style={[
                  styles.gridPrice,
                  isCheaperThanAdded && { color: COLORS.success },
                ]}
              >
                {formatPrice(item.current_price, item.currency)}
              </Text>
              {isCheaperThanAdded && item.added_price !== null ? (
                <Text style={styles.oldPrice}>
                  {formatPrice(item.added_price, item.currency)}
                </Text>
              ) : null}
            </View>
            {item.lowest_price !== null ? (
              <Text style={styles.lowestText} numberOfLines={1}>
                En düşük: {formatPrice(item.lowest_price, item.currency)}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.noPriceLink}>Fiyat ekle</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  listCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 12,
    marginVertical: 5,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    gap: 12,
  },
  listImageWrap: {
    width: 92,
    height: 124,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    position: 'relative',
  },
  listBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  listTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.text,
    lineHeight: 19,
    marginTop: 4,
  },
  listBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  listPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primary,
  },
  listGoBtn: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#FFF9F4',
  },
  listGoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },

  gridCard: {
    flex: 1,
    margin: 5,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    overflow: 'hidden',
  },
  gridImageWrap: {
    width: '100%',
    aspectRatio: 0.85,
    backgroundColor: '#F3F4F6',
    position: 'relative',
  },
  gridDeleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridBody: {
    padding: 10,
    gap: 5,
    justifyContent: 'space-between',
    flex: 1,
  },
  gridTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    lineHeight: 18,
  },
  gridPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
  },

  image: { width: '100%', height: '100%' },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  placeholderText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  cornerBadge: {
    position: 'absolute',
    top: 7,
    left: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 5,
  },
  cornerBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  sourcePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  sourceText: {
    fontSize: 10,
    fontWeight: '700',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 5,
  },
  oldPrice: {
    fontSize: 12,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  lowestText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.success,
  },
  noPriceLink: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
});
