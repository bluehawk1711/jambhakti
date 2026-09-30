import { api } from "@/lib/api/apiMethods";
import type { ApiAppDetails } from "@/types/api";
import { isEnabledFlag } from "@/lib/flags";
import { create } from "zustand";

interface AppConfigState {
  appDetails: ApiAppDetails | null;
  isLoaded: boolean;
  isLoading: boolean;

  // Derived ad config (from backend, with build-time fallbacks)
  interstitialAdId: string;
  interstitialAdEnabled: boolean;
  interstitialAdClick: number;
  bannerAdId: string;
  bannerAdEnabled: boolean;
  nativeAdId: string;
  nativeAdEnabled: boolean;
  nativeAdPosition: number;
  oneSignalAppId: string;
  songDownloadEnabled: boolean;

  // Force update
  forceUpdateEnabled: boolean;
  forceUpdateVersion: string;
  forceUpdateDesc: string;
  forceUpdateUrl: string;
  cancelUpdateAllowed: boolean;

  fetchAppDetails: () => Promise<void>;
}

export const useConfigStore = create<AppConfigState>((set, get) => ({
  appDetails: null,
  isLoaded: false,
  isLoading: false,

  interstitialAdId: "",
  interstitialAdEnabled: false,
  interstitialAdClick: 5,
  bannerAdId: "",
  bannerAdEnabled: false,
  nativeAdId: "",
  nativeAdEnabled: false,
  nativeAdPosition: 5,
  oneSignalAppId: "",
  songDownloadEnabled: true,

  forceUpdateEnabled: false,
  forceUpdateVersion: "",
  forceUpdateDesc: "",
  forceUpdateUrl: "",
  cancelUpdateAllowed: true,

  fetchAppDetails: async () => {
    if (get().isLoaded || get().isLoading) return;
    set({ isLoading: true });
    try {
      const details = await api.getAppDetails();
      set({
        appDetails: details,
        interstitialAdId: details.interstital_ad_id || "",
        // Flags arrive as 'true'/'false', 1/'1', 0/'0', true/false… depending
        // on how the settings row was written — parse them instead of
        // string-comparing against 'true'/'false'.
        interstitialAdEnabled: isEnabledFlag(details.interstital_ad),
        interstitialAdClick: Number(details.interstital_ad_click) || 5,
        bannerAdId: details.banner_ad_id || "",
        bannerAdEnabled: isEnabledFlag(details.banner_ad),
        nativeAdId: details.native_ad_id || "",
        nativeAdEnabled: isEnabledFlag(details.native_ad),
        nativeAdPosition: Number(details.native_position) || 5,
        oneSignalAppId: details.onesignal_app_id || "",
        songDownloadEnabled: isEnabledFlag(details.song_download, true),
        forceUpdateEnabled: isEnabledFlag(details.app_update_status),
        forceUpdateVersion: String(details.app_new_version || ""),
        forceUpdateDesc: details.app_update_desc || "",
        forceUpdateUrl: details.app_redirect_url || "",
        cancelUpdateAllowed: isEnabledFlag(details.cancel_update_status, true),
        isLoaded: true,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false, isLoaded: true });
    }
  },
}));
