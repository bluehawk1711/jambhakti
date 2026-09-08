import Constants from "expo-constants";

const extra = Constants.expoConfig?.extra ?? {};

export const API_CONFIG = {
  baseUrl: extra.apiUrl || "http://localhost:8000/api.php",
  saltKey: extra.saltKey || "viaviweb",
  packageName: extra.packageName || "com.Jambh.bhakti",
};

export const ADMOB_CONFIG = {
  androidAppId: extra.admobAndroidAppId || "",
  androidBanner: extra.admobAndroidBanner || "",
  androidInterstitial: extra.admobAndroidInterstitial || "",
  iosAppId: extra.admobIosAppId || "",
  iosBanner: extra.admobIosBanner || "",
  iosInterstitial: extra.admobIosInterstitial || "",
};

export const ONESIGNAL_CONFIG = {
  appId: extra.onesignalAppId || "",
};
