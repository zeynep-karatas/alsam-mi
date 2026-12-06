export type SourcePlatform =
  | 'trendyol'
  | 'instagram'
  | 'tiktok'
  | 'hepsiburada'
  | 'amazon'
  | 'zara'
  | 'mango'
  | 'web';

export interface SavedStore {
  id: string;
  name: string;
  url: string;
  platform: SourcePlatform;
  color: string;
  isDefault?: boolean;
}

export type CheckStatus = 'ok' | 'no_price' | 'blocked' | 'manual' | 'error';

export interface FavoriteItem {
  id: string;
  device_id: string;
  url: string;
  source_platform: SourcePlatform;
  source_name: string;
  title: string;
  image_url: string | null;
  currency: string;
  added_price: number | null;
  current_price: number | null;
  lowest_price: number | null;
  lowest_price_at: string | null;
  highest_price: number | null;
  last_checked_at: string | null;
  last_check_status: CheckStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PriceHistoryPoint {
  id: string;
  favorite_id: string;
  price: number;
  currency: string;
  source: 'auto' | 'manual' | 'initial';
  recorded_at: string;
}

export interface NotificationLogItem {
  id: string;
  device_id: string;
  favorite_id: string;
  trigger_type: 'below_added' | 'new_lowest';
  old_price: number | null;
  new_price: number;
  is_read: boolean;
  sent_at: string;
  favorite?: Pick<FavoriteItem, 'id' | 'title' | 'image_url' | 'source_name'>;
}

export interface ExtractedProduct {
  url: string;
  resolvedUrl: string;
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string;
  sourcePlatform: SourcePlatform;
  sourceName: string;
  status: 'ok' | 'no_price' | 'blocked';
}

export interface DeviceSettings {
  device_id: string;
  expo_push_token: string | null;
  notify_below_added: boolean;
  notify_new_lowest: boolean;
}
