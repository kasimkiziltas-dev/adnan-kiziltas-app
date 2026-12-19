import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Bildirim izni ister ve cihaz anahtarını kaydeder.
 * İzin, müşteri "Uygulama bildirimi" onayını verdikten sonra istenmeli.
 */
export async function registerForPush(userId: string): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Kampanyalar ve siparişler',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  } catch (e) {
    // Bildirim anahtarları (Android için Firebase, iOS için Apple) henüz ayarlanmadıysa uygulama çalışmaya devam eder.
    console.warn('Bildirim anahtarı alınamadı', e);
    return null;
  }

  await supabase.from('push_tokens').upsert(
    { customer_id: userId, token, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
    { onConflict: 'token' },
  );
  return token;
}
