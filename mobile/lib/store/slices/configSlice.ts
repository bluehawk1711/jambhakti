import { api } from "@/lib/api/apiMethods";
import type { ApiAppDetails } from "@/types/api";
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
        interstitialAdEnabled: String(details.interstital_ad) === "1" || String(details.interstital_ad) === "true",
        interstitialAdClick: Number(details.interstital_ad_click) || 5,
        bannerAdId: details.banner_ad_id || "",
        bannerAdEnabled: String(details.banner_ad) === "1" || String(details.banner_ad) === "true",
        nativeAdId: details.native_ad_id || "",
        nativeAdEnabled: String(details.native_ad) === "1" || String(details.native_ad) === "true",
        nativeAdPosition: Number(details.native_position) || 5,
        oneSignalAppId: details.onesignal_app_id || "",
        songDownloadEnabled: String(details.song_download) !== "false",
        forceUpdateEnabled: String(details.app_update_status) === "1",
        forceUpdateVersion: String(details.app_new_version || ""),
        forceUpdateDesc: details.app_update_desc || "",
        forceUpdateUrl: details.app_redirect_url || "",
        cancelUpdateAllowed: String(details.cancel_update_status) !== "false",
        isLoaded: true,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false, isLoaded: true });
    }
  },
}));
