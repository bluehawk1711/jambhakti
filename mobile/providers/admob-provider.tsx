import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import mobileAds, {
  AdsConsent,
  AdsConsentStatus,
  BannerAd,
  BannerAdSize,
  TestIds,
  useInterstitialAd,
  AdEventType,
} from 'react-native-google-mobile-ads';
import { Platform } from 'react-native';
import { ADMOB_CONFIG } from '@/lib/api/apiConfig';
import { useConfigStore } from '@/lib/store/slices/configSlice';

interface AdMobContextType {
  showInterstitial: () => void;
  isInterstitialReady: boolean;
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  interstitialEnabled: boolean;
  bannerEnabled: boolean;
  interstitialClickInterval: number;
}

const AdMobContext = createContext<AdMobContextType>({
  showInterstitial: () => {},
  isInterstitialReady: false,
  bannerAdUnitId: '',
  interstitialAdUnitId: '',
  interstitialEnabled: true,
  bannerEnabled: true,
  interstitialClickInterval: 5,
});

export function useAdMob() {
  return useContext(AdMobContext);
}

function getBuildTimeInterstitialId(): string {
  return Platform.select({
    android: ADMOB_CONFIG.androidInterstitial || TestIds.INTERSTITIAL,
    ios: ADMOB_CONFIG.iosInterstitial || TestIds.INTERSTITIAL,
  }) ?? TestIds.INTERSTITIAL;
}

function getBuildTimeBannerId(): string {
  return Platform.select({
    android: ADMOB_CONFIG.androidBanner || TestIds.BANNER,
    ios: ADMOB_CONFIG.iosBanner || TestIds.BANNER,
  }) ?? TestIds.BANNER;
}

export function AdMobProvider({ children }: { children: React.ReactNode }) {
  const configLoaded = useConfigStore((s) => s.isLoaded);
  const remoteInterstitialId = useConfigStore((s) => s.interstitialAdId);
  const remoteBannerId = useConfigStore((s) => s.bannerAdId);
  const interstitialEnabled = useConfigStore((s) => s.interstitialAdEnabled);
  const bannerEnabled = useConfigStore((s) => s.bannerAdEnabled);
  const interstitialClickInterval = useConfigStore((s) => s.interstitialAdClick);

  // Use remote ID if available and config loaded, otherwise fall back to build-time
  const interstitialAdUnitId = configLoaded && remoteInterstitialId
    ? remoteInterstitialId
    : getBuildTimeInterstitialId();

  const bannerAdUnitId = configLoaded && remoteBannerId
    ? remoteBannerId
    : getBuildTimeBannerId();

  // Initialize the SDK with App IDs on mount
  useEffect(() => {
    const appId = Platform.select({
      android: ADMOB_CONFIG.androidAppId,
      ios: ADMOB_CONFIG.iosAppId,
    });
    if (appId) {
      mobileAds().initialize();
    }
  }, []);

  const { isLoaded, isClosed, show } = useInterstitialAd(interstitialAdUnitId, {
    requestNonPersonalizedAdsOnly: false,
  });

  useEffect(() => {
    AdsConsent.requestInfoUpdate().then((consentInfo) => {
      if (
        consentInfo.status === AdsConsentStatus.NOT_REQUIRED ||
        consentInfo.status === AdsConsentStatus.OBTAINED
      ) {
        return;
      }
      AdsConsent.showForm();
    });
  }, []);

  const showInterstitial = useCallback(() => {
    if (isLoaded && interstitialEnabled) {
      show();
    }
  }, [isLoaded, show, interstitialEnabled]);

  return (
    <AdMobContext.Provider
      value={{
        showInterstitial,
        isInterstitialReady: isLoaded,
        bannerAdUnitId,
        interstitialAdUnitId,
        interstitialEnabled,
        bannerEnabled,
        interstitialClickInterval,
      }}
    >
      {children}
    </AdMobContext.Provider>
  );
}
