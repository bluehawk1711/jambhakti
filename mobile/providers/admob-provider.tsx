import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { ADMOB_CONFIG } from '@/lib/api/apiConfig';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { adsSdk } from '@/providers/ads/adsSdk';
import {
  InterstitialAdHost,
  type InterstitialAdController,
} from '@/providers/ads/InterstitialAdHost';

interface AdMobContextType {
  /** Present the loaded interstitial, if any. No-op otherwise. */
  showInterstitial: () => void;
  isInterstitialReady: boolean;
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  interstitialEnabled: boolean;
  bannerEnabled: boolean;
  /** Show an interstitial every N track changes. */
  interstitialClickInterval: number;
}

const AdMobContext = createContext<AdMobContextType>({
  showInterstitial: () => {},
  isInterstitialReady: false,
  bannerAdUnitId: '',
  interstitialAdUnitId: '',
  interstitialEnabled: false,
  bannerEnabled: false,
  interstitialClickInterval: 5,
});

export function useAdMob() {
  return useContext(AdMobContext);
}

function getBuildTimeInterstitialId(): string {
  const testIds = adsSdk?.TestIds;
  return (
    Platform.select({
      android: ADMOB_CONFIG.androidInterstitial || testIds?.INTERSTITIAL || '',
      ios: ADMOB_CONFIG.iosInterstitial || testIds?.INTERSTITIAL || '',
    }) ?? ''
  );
}

function getBuildTimeBannerId(): string {
  const testIds = adsSdk?.TestIds;
  return (
    Platform.select({
      android: ADMOB_CONFIG.androidBanner || testIds?.BANNER || '',
      ios: ADMOB_CONFIG.iosBanner || testIds?.BANNER || '',
    }) ?? ''
  );
}

export function AdMobProvider({ children }: { children: React.ReactNode }) {
  const configLoaded = useConfigStore((s) => s.isLoaded);
  const remoteInterstitialId = useConfigStore((s) => s.interstitialAdId);
  const remoteBannerId = useConfigStore((s) => s.bannerAdId);
  const interstitialEnabled = useConfigStore((s) => s.interstitialAdEnabled);
  const bannerEnabled = useConfigStore((s) => s.bannerAdEnabled);
  const interstitialClickInterval = useConfigStore((s) => s.interstitialAdClick);

  const [isLoaded, setIsLoaded] = useState(false);
  const controllerRef = useRef<InterstitialAdController | null>(null);

  // Remote config wins when the backend supplies it; test IDs are the fallback.
  const interstitialAdUnitId =
    configLoaded && remoteInterstitialId ? remoteInterstitialId : getBuildTimeInterstitialId();
  const bannerAdUnitId =
    configLoaded && remoteBannerId ? remoteBannerId : getBuildTimeBannerId();

  // Initialise the SDK + gather UMP consent once, and only when it resolved.
  useEffect(() => {
    const sdk = adsSdk;
    if (!sdk) return;

    const appId = Platform.select({
      android: ADMOB_CONFIG.androidAppId,
      ios: ADMOB_CONFIG.iosAppId,
    });
    if (appId) {
      sdk.default()
        .initialize()
        .catch(() => {});
    }

    void (async () => {
      try {
        const info = await sdk.AdsConsent.requestInfoUpdate();
        // `status` is an enum of strings ('UNKNOWN' | 'REQUIRED' | ...) — the
        // old code compared it to numbers 0/1, so the form never appeared.
        if (
          info.status === sdk.AdsConsentStatus.REQUIRED ||
          info.status === sdk.AdsConsentStatus.UNKNOWN
        ) {
          await sdk.AdsConsent.showForm();
        }
      } catch {
        // Consent SDK unavailable (e.g. non-EEA device) — carry on.
      }
    })();
  }, []);

  const handleControllerReady = useCallback((controller: InterstitialAdController) => {
    controllerRef.current = controller;
    setIsLoaded(controller.isLoaded);
  }, []);

  const showInterstitial = useCallback(() => {
    const controller = controllerRef.current;
    if (controller?.isLoaded) controller.show();
  }, []);

  // Show an interstitial every N tracks, never on the first one.
  const currentTrackId = usePlayerStore(
    (s) => s.queue.tracks[s.queue.currentIndex]?.id ?? null
  );
  const lastTrackRef = useRef<string | null>(null);
  const trackCountRef = useRef(0);

  useEffect(() => {
    if (!currentTrackId) return;
    if (lastTrackRef.current === currentTrackId) return;
    lastTrackRef.current = currentTrackId;
    trackCountRef.current += 1;

    if (!interstitialEnabled) return;
    const interval = Math.max(2, interstitialClickInterval);
    if (trackCountRef.current % interval === 0) showInterstitial();
  }, [currentTrackId, interstitialEnabled, interstitialClickInterval, showInterstitial]);

  const shouldMountInterstitial =
    adsSdk !== null && interstitialEnabled && interstitialAdUnitId.length > 0;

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
      {shouldMountInterstitial && adsSdk ? (
        <InterstitialAdHost
          sdk={adsSdk}
          adUnitId={interstitialAdUnitId}
          onReady={handleControllerReady}
        />
      ) : null}
      {children}
    </AdMobContext.Provider>
  );
}
