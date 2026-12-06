import AsyncStorage from '@react-native-async-storage/async-storage';
import { SavedStore, SourcePlatform } from '../types/favorite';
import { detectSourceFromUrl } from '../utils/format';

const STORES_STORAGE_KEY = 'alsam_mi_saved_stores_v1';

export const DEFAULT_STORES: SavedStore[] = [
  {
    id: 'def_trendyol',
    name: 'Trendyol',
    url: 'https://www.trendyol.com',
    platform: 'trendyol',
    color: '#F27A1A',
    isDefault: true,
  },
  {
    id: 'def_hepsiburada',
    name: 'Hepsiburada',
    url: 'https://www.hepsiburada.com',
    platform: 'hepsiburada',
    color: '#FF6000',
    isDefault: true,
  },
  {
    id: 'def_zara',
    name: 'Zara',
    url: 'https://www.zara.com/tr/',
    platform: 'zara',
    color: '#111827',
    isDefault: true,
  },
  {
    id: 'def_instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com',
    platform: 'instagram',
    color: '#E1306C',
    isDefault: true,
  },
  {
    id: 'def_tiktok',
    name: 'TikTok',
    url: 'https://www.tiktok.com',
    platform: 'tiktok',
    color: '#111827',
    isDefault: true,
  },
  {
    id: 'def_amazon',
    name: 'Amazon',
    url: 'https://www.amazon.com.tr',
    platform: 'amazon',
    color: '#D97706',
    isDefault: true,
  },
];

export async function fetchSavedStores(): Promise<SavedStore[]> {
  try {
    const raw = await AsyncStorage.getItem(STORES_STORAGE_KEY);
    if (!raw) {
      await AsyncStorage.setItem(STORES_STORAGE_KEY, JSON.stringify(DEFAULT_STORES));
      return DEFAULT_STORES;
    }
    const parsed = JSON.parse(raw) as SavedStore[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_STORES;
  } catch {
    return DEFAULT_STORES;
  }
}

export async function saveStoresList(stores: SavedStore[]): Promise<void> {
  await AsyncStorage.setItem(STORES_STORAGE_KEY, JSON.stringify(stores));
}

export function buildStoreFromInput(params: {
  kind: 'instagram' | 'tiktok' | 'web';
  nameOrHandle: string;
  customUrl?: string;
}): { name: string; url: string; platform: SourcePlatform; color: string } {
  const cleanHandle = params.nameOrHandle.trim().replace(/^@+/, '');

  if (params.kind === 'instagram') {
    const handle = cleanHandle.replace(/https?:\/\/(www\.)?instagram\.com\//i, '').split(/[/?#]/)[0];
    return {
      name: `@${handle}`,
      url: `https://www.instagram.com/${handle}/`,
      platform: 'instagram',
      color: '#E1306C',
    };
  }

  if (params.kind === 'tiktok') {
    const handle = cleanHandle.replace(/https?:\/\/(www\.)?tiktok\.com\/@?/i, '').split(/[/?#]/)[0];
    return {
      name: `@${handle}`,
      url: `https://www.tiktok.com/@${handle}`,
      platform: 'tiktok',
      color: '#111827',
    };
  }

  let url = (params.customUrl || params.nameOrHandle).trim();
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  const detected = detectSourceFromUrl(url);
  return {
    name: params.nameOrHandle.trim() || detected.sourceName,
    url,
    platform: detected.sourcePlatform,
    color: '#4338CA',
  };
}

export async function addCustomStore(
  storeInput: Omit<SavedStore, 'id'>
): Promise<SavedStore[]> {
  const current = await fetchSavedStores();
  const normalizedUrl = storeInput.url.replace(/\/+$/, '').toLowerCase();
  const exists = current.some(
    (s) => s.url.replace(/\/+$/, '').toLowerCase() === normalizedUrl
  );
  if (exists) return current;

  const newStore: SavedStore = {
    ...storeInput,
    id: `store_${Date.now()}`,
  };
  const next = [newStore, ...current];
  await saveStoresList(next);
  return next;
}

export async function removeCustomStore(id: string): Promise<SavedStore[]> {
  const current = await fetchSavedStores();
  const next = current.filter((s) => s.id !== id);
  const safeNext = next.length > 0 ? next : DEFAULT_STORES;
  await saveStoresList(safeNext);
  return safeNext;
}
