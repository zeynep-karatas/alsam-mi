import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useShareIntent } from 'expo-share-intent';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AddFavoriteModal } from './src/components/AddFavoriteModal';
import { BrowseScreen } from './src/components/BrowseScreen';
import { FavoriteCard } from './src/components/FavoriteCard';
import { FavoriteDetailModal } from './src/components/FavoriteDetailModal';
import { NotificationsModal } from './src/components/NotificationsModal';
import { SettingsModal } from './src/components/SettingsModal';
import {
  PendingShareJob,
  SilentShareExtractor,
} from './src/components/SilentShareExtractor';
import { StoresSheet } from './src/components/StoresSheet';
import {
  syncDeviceRegistration,
  updateNotificationPreferences,
} from './src/services/device';
import {
  addFavorite,
  deleteFavorite,
  fetchFavorites,
  fetchNotifications,
  markAllNotificationsRead,
  triggerPriceCheck,
} from './src/services/favoritesService';
import { persistSharedImage } from './src/services/shareStorage';
import {
  DEFAULT_STORES,
  fetchSavedStores,
} from './src/services/storesService';
import {
  DeviceSettings,
  FavoriteItem,
  NotificationLogItem,
  SavedStore,
} from './src/types/favorite';
import {
  COLORS,
  extractFirstUrl,
  formatPrice,
  getSourceBadgeStyle,
} from './src/utils/format';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

type MainTab = 'favorites' | 'browse';

type FilterTab =
  | 'all'
  | 'dropped'
  | 'lowest'
  | 'trendyol'
  | 'instagram'
  | 'tiktok'
  | 'web';

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'Tümü' },
  { key: 'dropped', label: 'Fiyatı Düşenler' },
  { key: 'lowest', label: 'En Düşükte' },
  { key: 'trendyol', label: 'Trendyol' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'web', label: 'Web / Diğer' },
];

function extractTitleFromShareText(rawText: string, url: string): string | null {
  const withoutUrl = rawText
    .replace(url, '')
    .replace(/^(bu ürüne bak|şu ürüne bak|check this out)[:!\s-]*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return withoutUrl.length >= 3 ? withoutUrl.slice(0, 140) : null;
}

function MainScreen() {
  const [activeTab, setActiveTab] = useState<MainTab>('favorites');
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [stores, setStores] = useState<SavedStore[]>(DEFAULT_STORES);
  const [notifications, setNotifications] = useState<NotificationLogItem[]>([]);
  const [deviceSettings, setDeviceSettings] = useState<DeviceSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingPrices, setCheckingPrices] = useState(false);

  const [layout, setLayout] = useState<'grid' | 'list'>('list');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [browseUrl, setBrowseUrl] = useState<string>(DEFAULT_STORES[0].url);
  const [browseStoreName, setBrowseStoreName] = useState<string>(DEFAULT_STORES[0].name);

  const [pendingShareJob, setPendingShareJob] = useState<PendingShareJob | null>(null);
  const [silentToastItem, setSilentToastItem] = useState<FavoriteItem | null>(null);

  const [storesSheetVisible, setStoresSheetVisible] = useState(false);
  const [sheetActiveUrl, setSheetActiveUrl] = useState<string | undefined>(undefined);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<FavoriteItem | null>(null);
  const [notifsVisible, setNotifsVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);

  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent({
    disabled: Platform.OS === 'web',
  });

  const showSavedToast = useCallback((item: FavoriteItem) => {
    setSilentToastItem(item);
    setTimeout(() => {
      setSilentToastItem((cur) => (cur?.id === item.id ? null : cur));
    }, 5000);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [items, notifs, savedStores] = await Promise.all([
        fetchFavorites(),
        fetchNotifications(),
        fetchSavedStores(),
      ]);
      setFavorites(items);
      setNotifications(notifs);
      setStores(savedStores);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncDeviceRegistration().then(setDeviceSettings).catch(() => undefined);
    void loadAllData();
  }, [loadAllData]);

  // Handle incoming Android Share Intent (links OR screenshots) silently with ZERO forms!
  useEffect(() => {
    if (!hasShareIntent) return;

    const imageFile = shareIntent.files?.find((f) =>
      f.mimeType?.startsWith('image/')
    );

    if (imageFile) {
      const handleSharedImage = async () => {
        const persistedUri = await persistSharedImage(
          imageFile.path,
          imageFile.fileName
        );
        const captionTitle =
          shareIntent.text?.trim() ||
          `Ekran Görüntüsü (${new Date().toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
          })})`;

        const created = await addFavorite({
          url: `screenshot://${Date.now()}`,
          title: captionTitle.slice(0, 140),
          image_url: persistedUri,
          price: null,
          source_platform: 'instagram',
          source_name: 'Görsel',
          status: 'no_price',
        });
        setFavorites((prev) => [created, ...prev]);
        setActiveTab('favorites');
        showSavedToast(created);
      };
      void handleSharedImage();
      resetShareIntent();
      return;
    }

    const incoming = shareIntent.webUrl || shareIntent.text;
    const url = incoming ? extractFirstUrl(incoming) : null;
    if (url && url.startsWith('http')) {
      const fallbackTitle = shareIntent.text
        ? extractTitleFromShareText(shareIntent.text, url)
        : null;
      setActiveTab('favorites');
      setPendingShareJob({
        id: `job_${Date.now()}`,
        url,
        fallbackTitle,
      });
    }
    resetShareIntent();
  }, [hasShareIntent, shareIntent, resetShareIntent, showSavedToast]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadAllData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCheckAllPrices = async () => {
    setCheckingPrices(true);
    try {
      const result = await triggerPriceCheck();
      if (result.error) {
        Alert.alert('Bilgi', result.error);
      } else {
        await loadAllData();
        Alert.alert(
          'Fiyatlar Güncellendi',
          `${result.checked} ürün kontrol edildi.`
        );
      }
    } finally {
      setCheckingPrices(false);
    }
  };

  const handleDeleteFavorite = async (item: FavoriteItem) => {
    await deleteFavorite(item.id);
    setFavorites((prev) => prev.filter((f) => f.id !== item.id));
  };

  const openStoreInBrowser = (store: SavedStore) => {
    setBrowseUrl(store.url);
    setBrowseStoreName(store.name);
    setActiveTab('browse');
  };

  const openDirectUrlInBrowser = (rawInput: string) => {
    let target = rawInput.trim();
    if (!/^https?:\/\//i.test(target)) {
      if (target.includes('.') && !target.includes(' ')) {
        target = `https://${target}`;
      } else {
        target = `https://www.google.com/search?q=${encodeURIComponent(target)}`;
      }
    }
    setBrowseUrl(target);
    setBrowseStoreName('');
    setActiveTab('browse');
  };

  const handleOpenProductInBrowser = (item: FavoriteItem) => {
    setBrowseUrl(item.url);
    setBrowseStoreName(item.source_name);
    setActiveTab('browse');
  };

  const handleTogglePref = async (
    key: 'notify_below_added' | 'notify_new_lowest',
    value: boolean
  ) => {
    if (!deviceSettings) return;
    const next = await updateNotificationPreferences({
      notify_below_added:
        key === 'notify_below_added' ? value : deviceSettings.notify_below_added,
      notify_new_lowest:
        key === 'notify_new_lowest' ? value : deviceSettings.notify_new_lowest,
    });
    setDeviceSettings(next);
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const filteredFavorites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return favorites.filter((item) => {
      if (query) {
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesSource = item.source_name.toLowerCase().includes(query);
        const matchesNotes = item.notes?.toLowerCase().includes(query) ?? false;
        if (!matchesTitle && !matchesSource && !matchesNotes) return false;
      }

      switch (activeFilter) {
        case 'dropped':
          return (
            item.current_price !== null &&
            item.added_price !== null &&
            item.current_price < item.added_price
          );
        case 'lowest':
          return (
            item.current_price !== null &&
            item.lowest_price !== null &&
            item.current_price <= item.lowest_price
          );
        case 'trendyol':
          return item.source_platform === 'trendyol';
        case 'instagram':
          return item.source_platform === 'instagram';
        case 'tiktok':
          return item.source_platform === 'tiktok';
        case 'web':
          return (
            item.source_platform !== 'trendyol' &&
            item.source_platform !== 'instagram' &&
            item.source_platform !== 'tiktok'
          );
        default:
          return true;
      }
    });
  }, [favorites, searchQuery, activeFilter]);

  const handleOpenNotifications = async () => {
    setNotifsVisible(true);
    if (unreadCount > 0) {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      {/* Silent background extractor for Paylaş -> Alsam mı? */}
      <SilentShareExtractor
        job={pendingShareJob}
        onFinished={(created) => {
          setPendingShareJob(null);
          setFavorites((prev) => [created, ...prev]);
          showSavedToast(created);
        }}
        onFailed={() => {
          setPendingShareJob(null);
          Alert.alert(
            'Eklenemedi',
            'Paylaşılan bağlantı okunamadı. Link ikonundan elle ekleyebilirsin.'
          );
        }}
      />

      {activeTab === 'browse' ? (
        <BrowseScreen
          stores={stores}
          initialUrl={browseUrl}
          initialStoreName={browseStoreName}
          favoritesCount={favorites.length}
          onBackToFavorites={() => setActiveTab('favorites')}
          onOpenStoresSheet={(currentUrl) => {
            setSheetActiveUrl(currentUrl);
            setStoresSheetVisible(true);
          }}
          onStoresChanged={setStores}
          onFavoriteAdded={(created) => {
            setFavorites((prev) => [created, ...prev]);
          }}
          onOpenFavoriteDetail={(item) => {
            setSelectedItem(item);
          }}
        />
      ) : (
        <View style={{ flex: 1 }}>
          {/* Compact Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.brandTitle}>Alsam mı?</Text>
              <Text style={styles.brandSubtitle}>
                {favorites.length} favori • {stores.length} mağaza
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={() => setAddModalVisible(true)}
                style={styles.iconBtn}
              >
                <Ionicons name="link-outline" size={19} color={COLORS.text} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setLayout((prev) => (prev === 'grid' ? 'list' : 'grid'))}
                style={styles.iconBtn}
              >
                <Ionicons
                  name={layout === 'grid' ? 'list-outline' : 'grid-outline'}
                  size={19}
                  color={COLORS.text}
                />
              </TouchableOpacity>

              <TouchableOpacity onPress={handleOpenNotifications} style={styles.iconBtn}>
                <Ionicons name="notifications-outline" size={19} color={COLORS.text} />
                {unreadCount > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSettingsVisible(true)}
                style={styles.iconBtn}
              >
                <Ionicons name="settings-outline" size={19} color={COLORS.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* My Stores & Accounts Hub Strip */}
          <View style={styles.storesHub}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.storesScroll}
            >
              <TouchableOpacity
                onPress={() => {
                  setSheetActiveUrl(undefined);
                  setStoresSheetVisible(true);
                }}
                style={styles.addStoreChip}
              >
                <Ionicons name="add" size={16} color={COLORS.primary} />
                <Text style={styles.addStoreChipText}>Mağaza Ekle</Text>
              </TouchableOpacity>

              {stores.map((store) => {
                const badge = getSourceBadgeStyle(store.platform);
                return (
                  <TouchableOpacity
                    key={store.id}
                    onPress={() => openStoreInBrowser(store)}
                    style={styles.storeChip}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={
                        store.platform === 'instagram'
                          ? 'logo-instagram'
                          : store.platform === 'tiktok'
                          ? 'logo-tiktok'
                          : 'storefront-outline'
                      }
                      size={14}
                      color={badge.fg}
                    />
                    <Text style={styles.storeChipText}>{store.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Search Bar */}
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Favorilerinde ara..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={17} color="#9CA3AF" />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Filter Chips */}
          <View style={styles.filterContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {FILTER_TABS.map((tab) => {
                const active = activeFilter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => setActiveFilter(tab.key)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          ) : (
            <FlatList
              key={layout}
              data={filteredFavorites}
              numColumns={layout === 'grid' ? 2 : 1}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor={COLORS.primary}
                  colors={[COLORS.primary]}
                />
              }
              renderItem={({ item }) => (
                <FavoriteCard
                  item={item}
                  layout={layout}
                  onPress={setSelectedItem}
                  onOpenProduct={handleOpenProductInBrowser}
                  onDelete={handleDeleteFavorite}
                />
              )}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons name="heart-outline" size={36} color={COLORS.primary} />
                  </View>
                  <Text style={styles.emptyTitle}>
                    {favorites.length === 0
                      ? 'Alışveriş vitrinin hazır!'
                      : 'Bu filtrede ürün yok'}
                  </Text>
                  <Text style={styles.emptyDesc}>
                    {favorites.length === 0
                      ? 'Yukarıdan Trendyol, Instagram hesapların veya istediğin mağazayı tam ekran aç; beğendiğin üründe kalbe basman yeterli.'
                      : 'Arama kelimesini veya filtreyi değiştirerek tekrar bakabilirsin.'}
                  </Text>
                  {favorites.length === 0 ? (
                    <TouchableOpacity
                      onPress={() => openStoreInBrowser(stores[0] ?? DEFAULT_STORES[0])}
                      style={styles.emptyCta}
                    >
                      <Ionicons name="storefront-outline" size={17} color="#fff" />
                      <Text style={styles.emptyCtaText}>Mağazalarda Gezin</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              }
            />
          )}

          {/* Silent Share Saved Toast */}
          {silentToastItem ? (
            <View style={styles.toast}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.toastTitle} numberOfLines={1}>
                  Alsam mı?&apos;ya Eklendi!
                </Text>
                <Text style={styles.toastSub} numberOfLines={1}>
                  {silentToastItem.current_price !== null
                    ? `${formatPrice(silentToastItem.current_price)} • ${silentToastItem.title}`
                    : silentToastItem.title}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  const target = silentToastItem;
                  setSilentToastItem(null);
                  setSelectedItem(target);
                }}
                style={styles.toastBtn}
              >
                <Text style={styles.toastBtnText}>
                  {silentToastItem.current_price === null ? 'Fiyat Yaz' : 'Gör'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      )}

      {/* Modals */}
      <StoresSheet
        visible={storesSheetVisible}
        stores={stores}
        activeUrl={sheetActiveUrl}
        onClose={() => setStoresSheetVisible(false)}
        onSelectStore={openStoreInBrowser}
        onOpenDirectUrl={openDirectUrlInBrowser}
        onStoresChanged={setStores}
      />

      <AddFavoriteModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onAdded={(created) => {
          setFavorites((prev) => [created, ...prev]);
        }}
      />

      <FavoriteDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onUpdated={(updated) => {
          setFavorites((prev) =>
            prev.map((f) => (f.id === updated.id ? updated : f))
          );
          setSelectedItem(updated);
        }}
        onDelete={handleDeleteFavorite}
        onRefreshList={async () => {
          await loadAllData();
        }}
      />

      <NotificationsModal
        visible={notifsVisible}
        notifications={notifications}
        onClose={() => setNotifsVisible(false)}
        onSelectFavorite={(favoriteId) => {
          const found = favorites.find((f) => f.id === favoriteId);
          if (found) setSelectedItem(found);
        }}
      />

      <SettingsModal
        visible={settingsVisible}
        settings={deviceSettings}
        onClose={() => setSettingsVisible(false)}
        onTogglePref={handleTogglePref}
        onCheckAllPrices={handleCheckAllPrices}
        checkingAll={checkingPrices}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
    backgroundColor: '#fff',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9.5,
    fontWeight: '800',
  },
  storesHub: {
    backgroundColor: '#fff',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  storesScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  addStoreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  addStoreChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  storeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  storeChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 13.5,
    color: COLORS.text,
  },
  filterContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 9,
  },
  filterScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  filterChipTextActive: {
    color: '#fff',
  },
  listContent: {
    paddingTop: 6,
    paddingBottom: 24,
    backgroundColor: COLORS.bg,
    flexGrow: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  emptyBox: {
    marginTop: 48,
    alignItems: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyCtaText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  toast: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  toastTitle: { color: '#fff', fontSize: 13, fontWeight: '800' },
  toastSub: { color: '#D1D5DB', fontSize: 12 },
  toastBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  toastBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
