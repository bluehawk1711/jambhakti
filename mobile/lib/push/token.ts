import { Platform } from 'react-native';

export type PushPlatform = 'android' | 'ios';

let currentPushToken: string | null = null;

/** Latest native FCM/APNs token, kept outside React for logout cleanup. */
export function setCurrentPushToken(token: string | null): void {
  currentPushToken = token;
}

export function getCurrentPushToken(): string | null {
  return currentPushToken;
}

export function currentPushPlatform(): PushPlatform | null {
  if (Platform.OS === 'android') return 'android';
  if (Platform.OS === 'ios') return 'ios';
  return null;
}
