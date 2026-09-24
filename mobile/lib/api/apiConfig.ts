import Constants from "expo-constants";

/**
 * Config resolution: `process.env.EXPO_PUBLIC_*` first (from mobile/.env,
 * inlined at bundle time), `app.json` extra as fallback.
 *
 * NOTE: the API URL must be a LAN IP (e.g. http://192.168.x.x:8000/api.php)
 * for real devices — `localhost` inside the app refers to the device itself.
 */
interface AppEnv {
  EXPO_PUBLIC_API_URL?: string;
  EXPO_PUBLIC_SALT_KEY?: string;
  EXPO_PUBLIC_PACKAGE_NAME?: string;
  EXPO_PUBLIC_ADMOB_ANDROID_APP_ID?: string;
  EXPO_PUBLIC_ADMOB_ANDROID_BANNER?: string;
  EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL?: string;
  EXPO_PUBLIC_ADMOB_IOS_APP_ID?: string;
  EXPO_PUBLIC_ADMOB_IOS_BANNER?: string;
  EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL?: string;
  EXPO_PUBLIC_ONESIGNAL_APP_ID?: string;
}

const env = (process.env ?? {}) as AppEnv;
const extra = Constants.expoConfig?.extra ?? {};

export const API_CONFIG = {
  baseUrl:
    env.EXPO_PUBLIC_API_URL ||
    extra.apiUrl ||
    "http://localhost:8000/api.php",
  saltKey: env.EXPO_PUBLIC_SALT_KEY || extra.saltKey || "viaviweb",
  packageName: env.EXPO_PUBLIC_PACKAGE_NAME || extra.packageName || "com.Jambh.bhakti",
};

export const ADMOB_CONFIG = {
  androidAppId:
    env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID || extra.admobAndroidAppId || "",
  androidBanner:
    env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER || extra.admobAndroidBanner || "",
  androidInterstitial:
    env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL || extra.admobAndroidInterstitial || "",
  iosAppId: env.EXPO_PUBLIC_ADMOB_IOS_APP_ID || extra.admobIosAppId || "",
  iosBanner: env.EXPO_PUBLIC_ADMOB_IOS_BANNER || extra.admobIosBanner || "",
  iosInterstitial:
    env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL || extra.admobIosInterstitial || "",
};

export const ONESIGNAL_CONFIG = {
  appId: env.EXPO_PUBLIC_ONESIGNAL_APP_ID || extra.onesignalAppId || "",
};
