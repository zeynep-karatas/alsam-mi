import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  WebView,
  WebViewMessageEvent,
  WebViewNavigation,
  WebViewProps,
} from 'react-native-webview';
import { addFavorite } from '../services/favoritesService';
import { addCustomStore } from '../services/storesService';
import { FavoriteItem, SavedStore } from '../types/favorite';
import {
  COLORS,
  detectSourceFromUrl,
  formatPrice,
} from '../utils/format';
import {
  INJECTED_EXTRACT_SCRIPT,
  parseExtractedPayload,
} from '../utils/webExtractor';

interface BrowseScreenProps {
  stores: SavedStore[];
  initialUrl: string;
  initialStoreName?: string;
  favoritesCount: number;
  onBackToFavorites: () => void;
  onOpenStoresSheet: (currentUrl: string) => void;
  onStoresChanged: (stores: SavedStore[]) => void;
  onFavoriteAdded: (item: FavoriteItem) => void;
  onOpenFavoriteDetail: (item: FavoriteItem) => void;
}

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView<Record<string, unknown>>> }
>;

const MOBILE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

export function BrowseScreen({
  stores,
  initialUrl,
  initialStoreName,
  favoritesCount,
  onBackToFavorites,
  onOpenStoresSheet,
  onStoresChanged,
  onFavoriteAdded,
  onOpenFavoriteDetail,
}: BrowseScreenProps) {
  const webViewRef = useRef<WebView<Record<string, unknown>>>(null);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [pageTitle, setPageTitle] = useState(initialStoreName || '');
  const [canGoBack, setCanGoBack] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [savingTap, setSavingTap] = useState(false);
  const [justSavedItem, setJustSavedItem] = useState<FavoriteItem | null>(null);
  const [storeSavedBanner, setStoreSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialUrl) {
      setCurrentUrl(initialUrl);
    }
  }, [initialUrl]);

  const matchingStore = stores.find((s) =>
    currentUrl
      .toLowerCase()
      .includes(
        s.url
          .replace(/^https?:\/\/(www\.)?/i, '')
          .replace(/\/+$/, '')
          .toLowerCase()
      )
  );

  const currentDisplayLabel =
    matchingStore?.name ||
    detectSourceFromUrl(currentUrl).sourceName;

  const isCurrentPageSavedAsStore = Boolean(
    stores.some(
      (s) =>
        s.url.replace(/\/+$/, '').toLowerCase() ===
        currentUrl.replace(/\/+$/, '').toLowerCase()
    )
  );

  const handleSaveCurrentPageAsStore = async () => {
    const detected = detectSourceFromUrl(currentUrl);
    let label = detected.sourceName;

    // If on a specific Instagram or TikTok profile page, name it @username
    const igMatch = currentUrl.match(/instagram\.com\/([a-zA-Z0-9._]+)/i);
    const ttMatch = currentUrl.match(/tiktok\.com\/@([a-zA-Z0-9._]+)/i);
    if (igMatch?.[1] && !['p', 'reel', 'stories', 'explore'].includes(igMatch[1])) {
      label = `@${igMatch[1]}`;
    } else if (ttMatch?.[1]) {
      label = `@${ttMatch[1]}`;
    } else if (pageTitle) {
      label = pageTitle.split(/[|\-•]/)[0].trim().slice(0, 22) || detected.sourceName;
    }

    const updated = await addCustomStore({
      name: label,
      url: currentUrl,
      platform: detected.sourcePlatform,
      color: COLORS.primary,
    });
    onStoresChanged(updated);
    setStoreSavedBanner(`"${label}" mağazalarına eklendi!`);
    setTimeout(() => setStoreSavedBanner(null), 2500);
  };

  const triggerOneTapSave = () => {
    if (savingTap || Platform.OS === 'web') return;
    setSavingTap(true);
    webViewRef.current?.injectJavaScript(INJECTED_EXTRACT_SCRIPT);
  };

  const handleWebViewMessage = async (event: WebViewMessageEvent) => {
    const payload = parseExtractedPayload(event.nativeEvent.data);
    if (!payload) {
      setSavingTap(false);
      return;
    }

    try {
      const detected = detectSourceFromUrl(payload.url);
      // Use specific store handle (like @zeynepbutik) if user came from that store
      const sourceLabel =
        matchingStore && !matchingStore.isDefault
          ? matchingStore.name
          : detected.sourceName;

      const created = await addFavorite({
        url: payload.url,
        title: payload.title || `${sourceLabel} Ürünü`,
        image_url: payload.imageUrl,
        price: payload.price,
        source_platform: detected.sourcePlatform,
        source_name: sourceLabel,
        status: payload.price !== null ? 'ok' : 'no_price',
      });
      onFavoriteAdded(created);
      setJustSavedItem(created);
      setTimeout(() => {
        setJustSavedItem((cur) => (cur?.id === created.id ? null : cur));
      }, 3800);
    } finally {
      setSavingTap(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Ultra-slim 42px Top Bar for maximum full-screen immersion */}
      <View style={styles.slimBar}>
        <TouchableOpacity
          onPress={() =>
            canGoBack ? webViewRef.current?.goBack() : onBackToFavorites()
          }
          style={styles.slimIconBtn}
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.text} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onOpenStoresSheet(currentUrl)}
          style={styles.storeSwitcher}
          activeOpacity={0.75}
        >
          {pageLoading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="storefront-outline" size={14} color={COLORS.primary} />
          )}
          <Text style={styles.storeSwitcherText} numberOfLines={1}>
            {currentDisplayLabel}
          </Text>
          <Ionicons name="chevron-down" size={14} color={COLORS.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSaveCurrentPageAsStore}
          style={styles.slimIconBtn}
        >
          <Ionicons
            name={isCurrentPageSavedAsStore ? 'star' : 'star-outline'}
            size={18}
            color={isCurrentPageSavedAsStore ? COLORS.primary : COLORS.text}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onBackToFavorites}
          style={styles.favPillBtn}
          activeOpacity={0.8}
        >
          <Ionicons name="heart" size={14} color={COLORS.primary} />
          <Text style={styles.favPillText}>{favoritesCount}</Text>
        </TouchableOpacity>
      </View>

      {storeSavedBanner ? (
        <View style={styles.miniBanner}>
          <Ionicons name="star" size={14} color="#fff" />
          <Text style={styles.miniBannerText}>{storeSavedBanner}</Text>
        </View>
      ) : null}

      {/* Full-Screen WebView */}
      <View style={styles.webWrap}>
        {Platform.OS === 'web' ? (
          <View style={styles.webFallback}>
            <Ionicons name="phone-portrait-outline" size={40} color={COLORS.primary} />
            <Text style={styles.webFallbackTitle}>
              Tam ekran mağaza tarayıcısı Android telefonda çalışır
            </Text>
            <Text style={styles.webFallbackDesc}>
              Expo Go veya APK üzerinden açtığında Trendyol, Instagram ve tüm mağazaların tam ekran açılır; girişlerin çerezlerle korunur.
            </Text>
          </View>
        ) : (
          <TypedWebView
            ref={webViewRef}
            source={{ uri: currentUrl }}
            userAgent={MOBILE_USER_AGENT}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            cacheEnabled
            allowsInlineMediaPlayback
            onNavigationStateChange={(nav: WebViewNavigation) => {
              setCanGoBack(nav.canGoBack);
              if (nav.url) setCurrentUrl(nav.url);
              if (nav.title) setPageTitle(nav.title);
            }}
            onLoadStart={() => setPageLoading(true)}
            onLoadEnd={() => setPageLoading(false)}
            onMessage={handleWebViewMessage}
          />
        )}

        {/* Quick Saved Toast */}
        {justSavedItem ? (
          <View style={styles.toast}>
            <Ionicons name="checkmark-circle" size={19} color="#10B981" />
            <View style={{ flex: 1 }}>
              <Text style={styles.toastTitle} numberOfLines={1}>
                Favoriye Eklendi!
              </Text>
              <Text style={styles.toastSub} numberOfLines={1}>
                {justSavedItem.current_price !== null
                  ? `${formatPrice(justSavedItem.current_price)} • ${justSavedItem.title}`
                  : justSavedItem.title}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => onOpenFavoriteDetail(justSavedItem)}
              style={styles.toastAction}
            >
              <Text style={styles.toastActionText}>
                {justSavedItem.current_price === null ? 'Fiyat Yaz' : 'Gör'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Compact Floating 1-Tap Heart Button */}
        <TouchableOpacity
          onPress={triggerOneTapSave}
          disabled={savingTap}
          activeOpacity={0.85}
          style={[
            styles.heartFab,
            justSavedItem && { backgroundColor: COLORS.success },
          ]}
        >
          {savingTap ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons
              name={justSavedItem ? 'checkmark' : 'heart'}
              size={22}
              color="#fff"
            />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  slimBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 6,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEEF2',
  },
  slimIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeSwitcher: {
    flex: 1,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
  },
  storeSwitcherText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    maxWidth: '75%',
  },
  favPillBtn: {
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#FED7AA',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
  },
  favPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  miniBanner: {
    backgroundColor: COLORS.text,
    paddingVertical: 6,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  miniBannerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  webWrap: { flex: 1, position: 'relative' },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  webFallbackTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  webFallbackDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  heartFab: {
    position: 'absolute',
    right: 14,
    bottom: 70,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 7,
  },
  toast: {
    position: 'absolute',
    left: 12,
    right: 74,
    bottom: 70,
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  toastTitle: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  toastSub: { color: '#D1D5DB', fontSize: 11.5 },
  toastAction: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  toastActionText: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
});
