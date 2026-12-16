import { api } from "@/lib/api/apiMethods";
import type { ApiAppDetails } from "@/types/api";
import { isEnabledFlag } from "@/lib/flags";
import { create } from "zustand";

export type AppUpdateMode = "off" | "reminder" | "lock";

function resolveUpdateMode(details: ApiAppDetails): AppUpdateMode {
  const mode = details.app_update_mode?.trim().toLowerCase();
  if (mode === "off" || mode === "reminder" || mode === "lock") return mode;
  if (!isEnabledFlag(details.app_update_status)) return "off";
  return isEnabledFlag(details.cancel_update_status, true) ? "reminder" : "lock";
}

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
  songDownloadEnabled: boolean;

  // Force update
  forceUpdateEnabled: boolean;
  forceUpdateVersion: string;
  forceUpdateDesc: string;
  forceUpdateUrl: string;
  cancelUpdateAllowed: boolean;
  updateMode: AppUpdateMode;
  minimumVersionCode: number;
  hasVersionCodePolicy: boolean;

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
  songDownloadEnabled: true,

  forceUpdateEnabled: false,
  forceUpdateVersion: "",
  forceUpdateDesc: "",
  forceUpdateUrl: "",
  cancelUpdateAllowed: true,
  updateMode: "off",
  minimumVersionCode: 0,
  hasVersionCodePolicy: false,

  fetchAppDetails: async () => {
    if (get().isLoaded || get().isLoading) return;
    set({ isLoading: true });
    try {
      const details = await api.getAppDetails();
      const updateMode = resolveUpdateMode(details);
      const parsedMinimumVersionCode = Number(details.app_min_version_code);
      const hasVersionCodePolicy =
        details.app_min_version_code !== undefined &&
        Number.isSafeInteger(parsedMinimumVersionCode) &&
        parsedMinimumVersionCode > 0;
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
        songDownloadEnabled: isEnabledFlag(details.song_download, true),
        forceUpdateEnabled: updateMode !== "off",
        forceUpdateVersion: String(details.app_new_version || ""),
        forceUpdateDesc: details.app_update_desc || "",
        forceUpdateUrl: details.app_redirect_url || details.play_store_url || "",
        cancelUpdateAllowed: updateMode !== "lock",
        updateMode,
        minimumVersionCode: hasVersionCodePolicy ? parsedMinimumVersionCode : 0,
        hasVersionCodePolicy,
        isLoaded: true,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false, isLoaded: true });
    }
  },
}));
