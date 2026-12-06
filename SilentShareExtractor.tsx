import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import {
  WebView,
  WebViewMessageEvent,
  WebViewProps,
} from 'react-native-webview';
import { addFavorite, extractProductFromUrl } from '../services/favoritesService';
import { FavoriteItem } from '../types/favorite';
import { COLORS, detectSourceFromUrl } from '../utils/format';
import {
  INJECTED_EXTRACT_SCRIPT,
  parseExtractedPayload,
} from '../utils/webExtractor';

export interface PendingShareJob {
  id: string;
  url: string;
  fallbackTitle: string | null;
}

interface SilentShareExtractorProps {
  job: PendingShareJob | null;
  onFinished: (created: FavoriteItem) => void;
  onFailed: () => void;
}

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView<Record<string, unknown>>> }
>;

const MOBILE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

export function SilentShareExtractor({
  job,
  onFinished,
  onFailed,
}: SilentShareExtractorProps) {
  const webViewRef = useRef<WebView<Record<string, unknown>>>(null);
  const completedJobIdRef = useRef<string | null>(null);
  const injectedForJobRef = useRef<string | null>(null);

  const finalizeFallback = async (currentJob: PendingShareJob) => {
    if (completedJobIdRef.current === currentJob.id) return;
    completedJobIdRef.current = currentJob.id;

    try {
      const serverFallback = await extractProductFromUrl(currentJob.url);
      const source = detectSourceFromUrl(serverFallback.resolvedUrl || currentJob.url);
      const created = await addFavorite({
        url: serverFallback.resolvedUrl || currentJob.url,
        title:
          serverFallback.title ||
          currentJob.fallbackTitle ||
          `${source.sourceName} Ürünü`,
        image_url: serverFallback.imageUrl,
        price: serverFallback.price,
        source_platform: serverFallback.sourcePlatform,
        source_name: serverFallback.sourceName,
        status: serverFallback.price !== null ? 'ok' : 'no_price',
      });
      onFinished(created);
    } catch {
      onFailed();
    }
  };

  useEffect(() => {
    if (!job) return;
    completedJobIdRef.current = null;
    injectedForJobRef.current = null;

    if (Platform.OS === 'web') {
      void finalizeFallback(job);
      return;
    }

    const timer = setTimeout(() => {
      void finalizeFallback(job);
    }, 11000);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.id]);

  if (!job) return null;

  const handleLoadEnd = () => {
    if (
      completedJobIdRef.current === job.id ||
      injectedForJobRef.current === job.id
    ) {
      return;
    }
    injectedForJobRef.current = job.id;
    // Wait briefly for SPA prices/images to render in the DOM
    setTimeout(() => {
      if (completedJobIdRef.current !== job.id) {
        webViewRef.current?.injectJavaScript(INJECTED_EXTRACT_SCRIPT);
      }
    }, 1200);
  };

  const handleMessage = async (event: WebViewMessageEvent) => {
    if (completedJobIdRef.current === job.id) return;
    const payload = parseExtractedPayload(event.nativeEvent.data);
    if (!payload) {
      await finalizeFallback(job);
      return;
    }

    completedJobIdRef.current = job.id;
    try {
      const source = detectSourceFromUrl(payload.url || job.url);
      const created = await addFavorite({
        url: payload.url || job.url,
        title:
          payload.title ||
          job.fallbackTitle ||
          `${source.sourceName} Ürünü`,
        image_url: payload.imageUrl,
        price: payload.price,
        source_platform: source.sourcePlatform,
        source_name: source.sourceName,
        status: payload.price !== null ? 'ok' : 'no_price',
      });
      onFinished(created);
    } catch {
      onFailed();
    }
  };

  return (
    <>
      <View style={styles.banner}>
        <ActivityIndicator size="small" color={COLORS.primary} />
        <Ionicons name="sparkles" size={14} color={COLORS.primary} />
        <Text style={styles.bannerText} numberOfLines={1}>
          Paylaşılan ürün Alsam mı?&apos;ya ekleniyor...
        </Text>
      </View>

      {Platform.OS !== 'web' ? (
        <View style={styles.hiddenWrap} pointerEvents="none">
          <TypedWebView
            ref={webViewRef}
            source={{ uri: job.url }}
            userAgent={MOBILE_USER_AGENT}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            onLoadEnd={handleLoadEnd}
            onError={() => {
              void finalizeFallback(job);
            }}
            onMessage={handleMessage}
          />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: '#FED7AA',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  hiddenWrap: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    left: -100,
    top: -100,
    overflow: 'hidden',
  },
});
