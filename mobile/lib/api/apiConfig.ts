import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { isEnabledFlag } from "@/lib/flags";

const API_URL_STORAGE_KEY = "@jambhakti_api_url";

let apiUrlOverride: string | null = null;

/**
 * Config resolution: `process.env.EXPO_PUBLIC_*` first (from mobile/.env,
 * inlined at bundle time), `app.json` extra as fallback.
 *
 * NOTE: the API URL must be a LAN IP (e.g. http://192.168.x.x:8000/api.php)
 * for real devices — `localhost` inside the app refers to the device itself.
 */const extra = Constants.expoConfig?.extra ?? {};

/*
 * IMPORTANT: every value below must be written as a literal
 * `process.env.EXPO_PUBLIC_*` member access. Expo's Babel transform inlines
 * those at bundle time; reading `process.env` as a whole object (or
 * destructuring it) yields `{}` in a release bundle, which silently fell back
 * to `extra.apiUrl` (= localhost) and made production APKs unusable.
 */
export const API_CONFIG = {
  baseUrl:
    process.env.EXPO_PUBLIC_API_URL ||
    extra.apiUrl ||
    "http://localhost:8000/api.php",
  saltKey:
    process.env.EXPO_PUBLIC_SALT_KEY || extra.saltKey || "jambhakti1212",
  packageName:
    process.env.EXPO_PUBLIC_PACKAGE_NAME ||
    extra.packageName ||
    "com.jambhbhakti.app",
};

export const ADMOB_CONFIG = {
  androidAppId:
    process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID ||
    extra.admobAndroidAppId ||
    "",
  androidBanner:
    process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER ||
    extra.admobAndroidBanner ||
    "",
  androidInterstitial:
    process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL ||
    extra.admobAndroidInterstitial ||
    "",
  iosAppId:
    process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID || extra.admobIosAppId || "",
  iosBanner:
    process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER || extra.admobIosBanner || "",
  iosInterstitial:
    process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL ||
    extra.admobIosInterstitial ||
    "",
};

export const ONESIGNAL_CONFIG = {
  appId:
    process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || extra.onesignalAppId || "",
};

/**
 * Google Sign-In OAuth client ids (public values, not secrets).
 *
 * One per platform, from Google Cloud Console → Credentials. The backend
 * verifies the ID token's audience against GOOGLE_CLIENT_IDS, so every client
 * id used here must also be listed there. Empty config hides the Google
 * button instead of failing after the account chooser.
 */
export const GOOGLE_CONFIG = {
  webClientId:
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
    extra.googleWebClientId ||
    "",
  iosClientId:
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ||
    extra.googleIosClientId ||
    "",
  androidClientId:
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ||
    extra.googleAndroidClientId ||
    "",
};

/**
 * Whether native Google Sign-In can actually complete on this platform.
 *
 * Android needs the Web client id as the token's audience (the Android OAuth
 * client itself is identified by package + signing certificate, so its id is
 * not used here); iOS identifies itself with its own client. A button that can
 * only fail after an account prompt is worse than no button.
 */
export function isGoogleSignInConfigured(): boolean {
  if (Platform.OS === 'ios') return Boolean(GOOGLE_CONFIG.iosClientId);
  return Boolean(GOOGLE_CONFIG.webClientId);
}

/**
 * ngrok free-tier interstitial (ERR_NGROK_6024): ngrok shows a browser warning
 * page in front of HTML-looking / browser-like requests on free accounts
 * (anti-phishing). Programmatic clients can bypass it by sending the request
 * header `ngrok-skip-browser-warning` with any value.
 *
 * - Only sent when the flag is on AND the API URL host contains "ngrok".
 * - To remove later: set EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING=false in
 *   mobile/.env (or extra.ngrokSkipBrowserWarning in app.json).
 * Docs: https://ngrok.com/docs/pricing-limits/free-plan-limits
 */
const ngrokSkipFlag =
  process.env.EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING ??
  (extra as { ngrokSkipBrowserWarning?: string }).ngrokSkipBrowserWarning ??
  "true";

export function shouldSendNgrokSkipHeader(): boolean {
  if (!isEnabledFlag(ngrokSkipFlag)) return false;
  try {
    return new URL(getApiUrl()).hostname.includes("ngrok");
  } catch {
    return false;
  }
}

export function getApiUrl(): string {
  return apiUrlOverride || API_CONFIG.baseUrl;
}

export async function loadApiUrlOverride(): Promise<void> {
  // Dev-only escape hatch (components/ApiUrlButton). A release build must
  // always use the URL compiled into the bundle, even if leftover app data
  // from a development install still holds an override.
  if (!__DEV__) return;
  try {
    const stored = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
    if (stored) {
      apiUrlOverride = stored;
    }
  } catch {
    apiUrlOverride = null;
  }
}

export async function saveApiUrlOverride(url: string): Promise<void> {
  apiUrlOverride = url;
  await AsyncStorage.setItem(API_URL_STORAGE_KEY, url);
}

export async function clearApiUrlOverride(): Promise<void> {
  apiUrlOverride = null;
  await AsyncStorage.removeItem(API_URL_STORAGE_KEY);
}
