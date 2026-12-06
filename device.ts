import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DeviceSettings } from '../types/favorite';
import { getSupabaseClient } from './supabase';

const DEVICE_ID_KEY = 'alsam_mi_device_id';
const DEVICE_SETTINGS_KEY = 'alsam_mi_device_settings';

function generateLocalUuid(): string {
  const randomHex = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  return `${randomHex()}${randomHex()}-${randomHex()}-4${randomHex().slice(1)}-${randomHex()}-${randomHex()}${randomHex()}${randomHex()}`;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const created = generateLocalUuid();
  await AsyncStorage.setItem(DEVICE_ID_KEY, created);
  return created;
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('price-alerts', {
        name: 'Fiyat Düşüş Bildirimleri',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#F27A1A',
      });
    }

    if (!Device.isDevice) {
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return tokenResponse.data;
  } catch {
    return null;
  }
}

export async function syncDeviceRegistration(): Promise<DeviceSettings> {
  const deviceId = await getOrCreateDeviceId();
  const cachedRaw = await AsyncStorage.getItem(DEVICE_SETTINGS_KEY);
  const cached: DeviceSettings = cachedRaw
    ? JSON.parse(cachedRaw)
    : {
        device_id: deviceId,
        expo_push_token: null,
        notify_below_added: true,
        notify_new_lowest: true,
      };

  const pushToken = await registerForPushNotificationsAsync();
  const nextSettings: DeviceSettings = {
    ...cached,
    device_id: deviceId,
    expo_push_token: pushToken ?? cached.expo_push_token,
  };

  await AsyncStorage.setItem(DEVICE_SETTINGS_KEY, JSON.stringify(nextSettings));

  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.from('devices').upsert(
      {
        device_id: deviceId,
        expo_push_token: nextSettings.expo_push_token,
        notify_below_added: nextSettings.notify_below_added,
        notify_new_lowest: nextSettings.notify_new_lowest,
      },
      { onConflict: 'device_id' }
    );
  }

  return nextSettings;
}

export async function updateNotificationPreferences(
  updates: Pick<DeviceSettings, 'notify_below_added' | 'notify_new_lowest'>
): Promise<DeviceSettings> {
  const deviceId = await getOrCreateDeviceId();
  const cachedRaw = await AsyncStorage.getItem(DEVICE_SETTINGS_KEY);
  const cached: DeviceSettings = cachedRaw
    ? JSON.parse(cachedRaw)
    : {
        device_id: deviceId,
        expo_push_token: null,
        notify_below_added: true,
        notify_new_lowest: true,
      };

  const nextSettings: DeviceSettings = {
    ...cached,
    ...updates,
    device_id: deviceId,
  };
  await AsyncStorage.setItem(DEVICE_SETTINGS_KEY, JSON.stringify(nextSettings));

  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase
      .from('devices')
      .upsert(
        {
          device_id: deviceId,
          expo_push_token: nextSettings.expo_push_token,
          notify_below_added: nextSettings.notify_below_added,
          notify_new_lowest: nextSettings.notify_new_lowest,
        },
        { onConflict: 'device_id' }
      );
  }

  return nextSettings;
}
