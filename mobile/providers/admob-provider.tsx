import React, { createContext, useCallback, useContext, useEffect, useState, useRef } from 'react';
import { Platform } from 'react-native';
import { ADMOB_CONFIG } from '@/lib/api/apiConfig';
import { useConfigStore } from '@/lib/store/slices/configSlice';

let mobileAdsModule: any = null;
let interstitialAdFn: any = null;
let bannerAdModule: any = null;
let adsConsentModule: any = null;
let adSdkAvailable = false;

function loadAdSdk() {
  try {
    const sdk = require('react-native-google-mobile-ads');
    mobileAdsModule = sdk.default ?? sdk.mobileAds;
    interstitialAdFn = sdk.useInterstitialAd;
    bannerAdModule = sdk.BannerAd;
    adsConsentModule = sdk.AdsConsent;
    adSdkAvailable = true;
  } catch {
    adSdkAvailable = false;
  }
}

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

export { bannerAdModule as BannerAd };

function getBuildTimeInterstitialId(): string {
  const TestIds = adSdkAvailable ? require('react-native-google-mobile-ads').TestIds : null;
  return Platform.select({
    android: ADMOB_CONFIG.androidInterstitial || TestIds?.INTERSTITIAL || '',
    ios: ADMOB_CONFIG.iosInterstitial || TestIds?.INTERSTITIAL || '',
  }) ?? '';
}

function getBuildTimeBannerId(): string {
  const TestIds = adSdkAvailable ? require('react-native-google-mobile-ads').TestIds : null;
  return Platform.select({
    android: ADMOB_CONFIG.androidBanner || TestIds?.BANNER || '',
    ios: ADMOB_CONFIG.iosBanner || TestIds?.BANNER || '',
  }) ?? '';
}

export function AdMobProvider({ children }: { children: React.ReactNode }) {
  const configLoaded = useConfigStore((s) => s.isLoaded);
  const remoteInterstitialId = useConfigStore((s) => s.interstitialAdId);
  const remoteBannerId = useConfigStore((s) => s.bannerAdId);
  const interstitialEnabled = useConfigStore((s) => s.interstitialAdEnabled);
  const bannerEnabled = useConfigStore((s) => s.bannerAdEnabled);
  const interstitialClickInterval = useConfigStore((s) => s.interstitialAdClick);
  const [sdkReady, setSdkReady] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const interstitialRef = useRef<any>(null);

  const interstitialAdUnitId = configLoaded && remoteInterstitialId
    ? remoteInterstitialId
    : getBuildTimeInterstitialId();

  const bannerAdUnitId = configLoaded && remoteBannerId
    ? remoteBannerId
    : getBuildTimeBannerId();

  useEffect(() => {
    loadAdSdk();
    if (!adSdkAvailable) return;

    const appId = Platform.select({
      android: ADMOB_CONFIG.androidAppId,
      ios: ADMOB_CONFIG.iosAppId,
    });
    if (appId && mobileAdsModule) {
      mobileAdsModule().initialize().then(() => setSdkReady(true)).catch(() => {});
    }

    if (adsConsentModule) {
      adsConsentModule.requestInfoUpdate().then((consentInfo: any) => {
        if (
          consentInfo.status === 0 ||
          consentInfo.status === 1
        ) {
          return;
        }
        adsConsentModule.showForm();
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!adSdkAvailable || !interstitialAdFn || !interstitialAdUnitId) return;
    try {
      const sub = interstitialAdFn(interstitialAdUnitId, {
        requestNonPersonalizedAdsOnly: false,
      });
      interstitialRef.current = sub;
      const unsubLoaded = sub.addAdEventListener?.('loaded', () => setIsLoaded(true));
      const unsubClosed = sub.addAdEventListener?.('closed', () => setIsLoaded(false));
      return () => {
        unsubLoaded?.();
        unsubClosed?.();
      };
    } catch {
      // Ad SDK not available
    }
  }, [interstitialAdUnitId, sdkReady]);

  const showInterstitial = useCallback(() => {
    if (isLoaded && interstitialEnabled && interstitialRef.current?.show) {
      interstitialRef.current.show();
    }
  }, [isLoaded, interstitialEnabled]);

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
