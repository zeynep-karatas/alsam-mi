import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CheckStatus,
  ExtractedProduct,
  FavoriteItem,
  NotificationLogItem,
  PriceHistoryPoint,
  SourcePlatform,
} from '../types/favorite';
import { detectSourceFromUrl, extractFirstUrl } from '../utils/format';
import { getOrCreateDeviceId } from './device';
import { getSupabaseClient } from './supabase';

const FAVORITES_CACHE_KEY = 'alsam_mi_favorites_cache';
const HISTORY_CACHE_KEY = 'alsam_mi_history_cache';
const NOTIFS_CACHE_KEY = 'alsam_mi_notifs_cache';

function makeLocalId(): string {
  return `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readLocalFavorites(): Promise<FavoriteItem[]> {
  const raw = await AsyncStorage.getItem(FAVORITES_CACHE_KEY);
  return raw ? (JSON.parse(raw) as FavoriteItem[]) : [];
}

async function writeLocalFavorites(items: FavoriteItem[]): Promise<void> {
  await AsyncStorage.setItem(FAVORITES_CACHE_KEY, JSON.stringify(items));
}

async function readLocalHistoryMap(): Promise<Record<string, PriceHistoryPoint[]>> {
  const raw = await AsyncStorage.getItem(HISTORY_CACHE_KEY);
  return raw ? (JSON.parse(raw) as Record<string, PriceHistoryPoint[]>) : {};
}

async function appendLocalHistory(point: PriceHistoryPoint): Promise<void> {
  const map = await readLocalHistoryMap();
  const list = map[point.favorite_id] ?? [];
  map[point.favorite_id] = [point, ...list];
  await AsyncStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(map));
}

async function readLocalNotifications(): Promise<NotificationLogItem[]> {
  const raw = await AsyncStorage.getItem(NOTIFS_CACHE_KEY);
  return raw ? (JSON.parse(raw) as NotificationLogItem[]) : [];
}

async function appendLocalNotification(notif: NotificationLogItem): Promise<void> {
  const existing = await readLocalNotifications();
  await AsyncStorage.setItem(NOTIFS_CACHE_KEY, JSON.stringify([notif, ...existing]));
}

export async function extractProductFromUrl(rawInput: string): Promise<ExtractedProduct> {
  const cleanUrl = extractFirstUrl(rawInput) ?? rawInput.trim();
  const source = detectSourceFromUrl(cleanUrl);
  const supabase = getSupabaseClient();

  if (supabase && cleanUrl.startsWith('http')) {
    try {
      const { data, error } = await supabase.functions.invoke('extract-product', {
        body: { url: cleanUrl },
      });
      if (!error && data) {
        return data as ExtractedProduct;
      }
    } catch {
      // Fallback to basic metadata below
    }
  }

  return {
    url: cleanUrl,
    resolvedUrl: cleanUrl,
    title: null,
    imageUrl: null,
    price: null,
    currency: 'TRY',
    sourcePlatform: source.sourcePlatform,
    sourceName: source.sourceName,
    status: 'no_price',
  };
}

export async function fetchFavorites(): Promise<FavoriteItem[]> {
  const deviceId = await getOrCreateDeviceId();
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('favorites')
      .select('*')
      .eq('device_id', deviceId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      const items = data as FavoriteItem[];
      await writeLocalFavorites(items);
      return items;
    }
  }

  return readLocalFavorites();
}

export interface AddFavoriteInput {
  url: string;
  title: string;
  image_url: string | null;
  price: number | null;
  currency?: string;
  source_platform: SourcePlatform;
  source_name: string;
  notes?: string | null;
  status?: CheckStatus;
}

export async function addFavorite(input: AddFavoriteInput): Promise<FavoriteItem> {
  const deviceId = await getOrCreateDeviceId();
  const nowIso = new Date().toISOString();
  const price = input.price !== null && Number.isFinite(input.price) ? input.price : null;
  const status: CheckStatus =
    input.status ?? (price !== null ? 'ok' : 'manual');

  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase
      .from('devices')
      .upsert({ device_id: deviceId }, { onConflict: 'device_id' });

    const { data, error } = await supabase
      .from('favorites')
      .insert({
        device_id: deviceId,
        url: input.url,
        source_platform: input.source_platform,
        source_name: input.source_name,
        title: input.title.trim(),
        image_url: input.image_url,
        currency: input.currency ?? 'TRY',
        added_price: price,
        current_price: price,
        lowest_price: price,
        lowest_price_at: price !== null ? nowIso : null,
        highest_price: price,
        last_checked_at: price !== null ? nowIso : null,
        last_check_status: status,
        notes: input.notes?.trim() || null,
      })
      .select('*')
      .single();

    if (!error && data) {
      const created = data as FavoriteItem;
      if (price !== null) {
        await supabase.from('price_history').insert({
          favorite_id: created.id,
          price,
          currency: created.currency,
          source: 'initial',
        });
      }
      const existing = await readLocalFavorites();
      await writeLocalFavorites([created, ...existing.filter((x) => x.id !== created.id)]);
      return created;
    }
  }

  // Local fallback persistence
  const localItem: FavoriteItem = {
    id: makeLocalId(),
    device_id: deviceId,
    url: input.url,
    source_platform: input.source_platform,
    source_name: input.source_name,
    title: input.title.trim(),
    image_url: input.image_url,
    currency: input.currency ?? 'TRY',
    added_price: price,
    current_price: price,
    lowest_price: price,
    lowest_price_at: price !== null ? nowIso : null,
    highest_price: price,
    last_checked_at: price !== null ? nowIso : null,
    last_check_status: status,
    notes: input.notes?.trim() || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (price !== null) {
    await appendLocalHistory({
      id: makeLocalId(),
      favorite_id: localItem.id,
      price,
      currency: localItem.currency,
      source: 'initial',
      recorded_at: nowIso,
    });
  }

  const existing = await readLocalFavorites();
  await writeLocalFavorites([localItem, ...existing]);
  return localItem;
}

export interface UpdateFavoriteInput {
  title?: string;
  notes?: string | null;
  image_url?: string | null;
  new_price?: number | null;
}

export async function updateFavorite(
  item: FavoriteItem,
  updates: UpdateFavoriteInput
): Promise<FavoriteItem> {
  const nowIso = new Date().toISOString();
  const nextPrice =
    updates.new_price !== undefined ? updates.new_price : item.current_price;

  let addedPrice = item.added_price;
  let lowestPrice = item.lowest_price;
  let lowestPriceAt = item.lowest_price_at;
  let highestPrice = item.highest_price;
  let priceChanged = false;
  let triggeredType: 'new_lowest' | 'below_added' | null = null;

  if (nextPrice !== null && nextPrice !== item.current_price) {
    priceChanged = true;
    if (addedPrice === null) {
      addedPrice = nextPrice;
    }
    if (lowestPrice === null || nextPrice < lowestPrice) {
      if (lowestPrice !== null && nextPrice < lowestPrice) {
        triggeredType = 'new_lowest';
      }
      lowestPrice = nextPrice;
      lowestPriceAt = nowIso;
    } else if (addedPrice !== null && nextPrice < addedPrice) {
      triggeredType = 'below_added';
    }
    if (highestPrice === null || nextPrice > highestPrice) {
      highestPrice = nextPrice;
    }
  }

  const patch = {
    title: updates.title !== undefined ? updates.title.trim() : item.title,
    notes: updates.notes !== undefined ? updates.notes?.trim() || null : item.notes,
    image_url: updates.image_url !== undefined ? updates.image_url : item.image_url,
    added_price: addedPrice,
    current_price: nextPrice,
    lowest_price: lowestPrice,
    lowest_price_at: lowestPriceAt,
    highest_price: highestPrice,
    last_checked_at: priceChanged ? nowIso : item.last_checked_at,
    last_check_status: priceChanged ? ('manual' as CheckStatus) : item.last_check_status,
    updated_at: nowIso,
  };

  const supabase = getSupabaseClient();
  if (supabase && !item.id.startsWith('loc_')) {
    const { data, error } = await supabase
      .from('favorites')
      .update(patch)
      .eq('id', item.id)
      .select('*')
      .single();

    if (!error && data) {
      const updated = data as FavoriteItem;
      if (priceChanged && nextPrice !== null) {
        await supabase.from('price_history').insert({
          favorite_id: updated.id,
          price: nextPrice,
          currency: updated.currency,
          source: 'manual',
        });
      }
      if (triggeredType && nextPrice !== null) {
        await supabase.from('notifications_log').insert({
          device_id: updated.device_id,
          favorite_id: updated.id,
          trigger_type: triggeredType,
          old_price: item.current_price ?? item.added_price,
          new_price: nextPrice,
        });
      }
      const list = await readLocalFavorites();
      await writeLocalFavorites(list.map((x) => (x.id === updated.id ? updated : x)));
      return updated;
    }
  }

  const updatedLocal: FavoriteItem = { ...item, ...patch };
  if (priceChanged && nextPrice !== null) {
    await appendLocalHistory({
      id: makeLocalId(),
      favorite_id: item.id,
      price: nextPrice,
      currency: item.currency,
      source: 'manual',
      recorded_at: nowIso,
    });
  }
  if (triggeredType && nextPrice !== null) {
    await appendLocalNotification({
      id: makeLocalId(),
      device_id: item.device_id,
      favorite_id: item.id,
      trigger_type: triggeredType,
      old_price: item.current_price ?? item.added_price,
      new_price: nextPrice,
      is_read: false,
      sent_at: nowIso,
      favorite: {
        id: updatedLocal.id,
        title: updatedLocal.title,
        image_url: updatedLocal.image_url,
        source_name: updatedLocal.source_name,
      },
    });
  }

  const list = await readLocalFavorites();
  await writeLocalFavorites(list.map((x) => (x.id === item.id ? updatedLocal : x)));
  return updatedLocal;
}

export async function deleteFavorite(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase && !id.startsWith('loc_')) {
    await supabase.from('favorites').delete().eq('id', id);
  }
  const existing = await readLocalFavorites();
  await writeLocalFavorites(existing.filter((item) => item.id !== id));
}

export async function fetchPriceHistory(favoriteId: string): Promise<PriceHistoryPoint[]> {
  const supabase = getSupabaseClient();
  if (supabase && !favoriteId.startsWith('loc_')) {
    const { data, error } = await supabase
      .from('price_history')
      .select('*')
      .eq('favorite_id', favoriteId)
      .order('recorded_at', { ascending: false });

    if (!error && data) {
      return data as PriceHistoryPoint[];
    }
  }

  const map = await readLocalHistoryMap();
  return map[favoriteId] ?? [];
}

export async function fetchNotifications(): Promise<NotificationLogItem[]> {
  const deviceId = await getOrCreateDeviceId();
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('notifications_log')
      .select('*, favorite:favorites(id, title, image_url, source_name)')
      .eq('device_id', deviceId)
      .order('sent_at', { ascending: false })
      .limit(40);

    if (!error && data) {
      return data as NotificationLogItem[];
    }
  }

  return readLocalNotifications();
}

export async function markAllNotificationsRead(): Promise<void> {
  const deviceId = await getOrCreateDeviceId();
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase
      .from('notifications_log')
      .update({ is_read: true })
      .eq('device_id', deviceId)
      .eq('is_read', false);
  }
  const local = await readLocalNotifications();
  await AsyncStorage.setItem(
    NOTIFS_CACHE_KEY,
    JSON.stringify(local.map((n) => ({ ...n, is_read: true })))
  );
}

export async function triggerPriceCheck(favoriteId?: string): Promise<{
  checked: number;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      checked: 0,
      error: 'Otomatik fiyat kontrolü için Supabase bağlantısı gerekir. Şimdilik karttan elle fiyat güncelleyebilirsin.',
    };
  }

  const deviceId = await getOrCreateDeviceId();
  const { data, error } = await supabase.functions.invoke('check-prices', {
    body: favoriteId ? { favoriteId } : { deviceId },
  });

  if (error) {
    return { checked: 0, error: error.message };
  }

  return { checked: data?.checked ?? 0 };
}
