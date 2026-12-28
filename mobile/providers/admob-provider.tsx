import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { usePathname } from 'expo-router';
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
  /** Present a player-entry interstitial at most once every five minutes. */
  showPlayerInterstitial: () => boolean;
  isInterstitialReady: boolean;
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  interstitialEnabled: boolean;
  bannerEnabled: boolean;
  /** Show an interstitial every N track changes. */
  interstitialClickInterval: number;
  /**
   * True once the UMP consent flow has settled (or failed open). Ad requests
   * must not fire before this — but it always becomes true, so consent can
   * never leave the app permanently without ads.
   */
  adsReady: boolean;
}

const AdMobContext = createContext<AdMobContextType>({
  showInterstitial: () => {},
  showPlayerInterstitial: () => false,
  isInterstitialReady: false,
  bannerAdUnitId: '',
  interstitialAdUnitId: '',
  interstitialEnabled: false,
  bannerEnabled: false,
  interstitialClickInterval: 5,
  adsReady: false,
});

export function useAdMob() {
  return useContext(AdMobContext);
}

/** Google's public test-app prefix — unit ids under it serve sample ads. */
const TEST_AD_APP_ID_PREFIX = 'ca-app-pub-3940256099942544';

function isTestAdUnitId(id: string): boolean {
  return id.startsWith(TEST_AD_APP_ID_PREFIX);
}

/**
 * UMP must never be the reason ads never load: if the consent flow stalls,
 * start requesting ads anyway after this grace period.
 */
const CONSENT_TIMEOUT_MS = 8000;
const PLAYER_INTERSTITIAL_COOLDOWN_MS = 5 * 60 * 1000;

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
  const remoteBannerEnabled = useConfigStore((s) => s.bannerAdEnabled);
  const interstitialClickInterval = useConfigStore((s) => s.interstitialAdClick);

  const [isLoaded, setIsLoaded] = useState(false);
  const [adsReady, setAdsReady] = useState(false);
  const controllerRef = useRef<InterstitialAdController | null>(null);
  const pendingRef = useRef(false);
  const lastPlayerInterstitialAtRef = useRef(0);

  // Remote config wins when the backend supplies it; test IDs are the fallback.
  const interstitialAdUnitId =
    configLoaded && remoteInterstitialId ? remoteInterstitialId : getBuildTimeInterstitialId();

  // Banner unit id: remote when configured, build-time (test) ids otherwise.
  const usingRemoteBannerId = configLoaded && remoteBannerId.length > 0;
  // Dev builds always request Google's public test banner — a configured real
  // unit id often returns no fill during development, which rendered the
  // placement as an empty gap. Production keeps the configured id.
  const devTestBannerId = __DEV__ && adsSdk?.TestIds?.BANNER ? adsSdk.TestIds.BANNER : '';
  const bannerAdUnitId =
    devTestBannerId ||
    (usingRemoteBannerId ? remoteBannerId : getBuildTimeBannerId());
  // The backend currently ships `banner_ad=false` alongside a *test* unit id —
  // render that test banner anyway so the placement stays visible ("test ids in
  // the fallback"). A real (non-test) remote id still honours the remote switch,
  // so production can still turn banners off.
  const bannerEnabled =
    bannerAdUnitId.length > 0 &&
    (!usingRemoteBannerId || remoteBannerEnabled || isTestAdUnitId(bannerAdUnitId));

  // ── Dev diagnostics ──────────────────────────────────────────────────────
  // "Why is this slot empty?" must be answerable from the console alone:
  // log whether the native module exists, and the exact resolved unit ids /
  // switches whenever they change (a few times per session, not per frame).
  const loggedMissingSdkRef = useRef(false);
  useEffect(() => {
    if (!__DEV__ || loggedMissingSdkRef.current) return;
    if (adsSdk) return;
    loggedMissingSdkRef.current = true;
    console.warn(
      '[ads] react-native-google-mobile-ads native module unavailable (Expo Go / web build?) — all ads disabled'
    );
  }, []);

  const adsConfigLogRef = useRef('');
  useEffect(() => {
    if (!__DEV__) return;
    const key = JSON.stringify([
      bannerAdUnitId,
      bannerEnabled,
      interstitialAdUnitId,
      interstitialEnabled,
      adsReady,
    ]);
    if (adsConfigLogRef.current === key) return;
    adsConfigLogRef.current = key;
    console.log('[ads] config:', {
      adsReady,
      banner: bannerEnabled ? bannerAdUnitId : '(disabled)',
      interstitial: interstitialEnabled ? interstitialAdUnitId : '(disabled)',
      testIds:
        isTestAdUnitId(bannerAdUnitId) || isTestAdUnitId(interstitialAdUnitId),
      remoteConfig: configLoaded,
    });
  }, [
    bannerAdUnitId,
    bannerEnabled,
    interstitialAdUnitId,
    interstitialEnabled,
    adsReady,
    configLoaded,
  ]);

  // Current route — interstitials are never shown over the full player.
  const pathname = usePathname();

  // Gather UMP consent first, then initialise the SDK — exactly once.
  //
  // Docs order matters: consent/request-configuration before
  // `mobileAds().initialize()`, and ad requests only after `canRequestAds`
  // flips true (initialising first is a documented way to end up requesting
  // — and being silently blocked — before eligibility).
  // The old flow also called `showForm()` without checking
  // `isConsentFormAvailable`, which rejects whenever no form exists (typical
  // outside the EEA).
  // Every failure path (missing form, UMP error, hang) fails OPEN after the
  // watchdog, so consent can never leave the app permanently without ads.
  useEffect(() => {
    const sdk = adsSdk;
    if (!sdk) return;

    const appId = Platform.select({
      android: ADMOB_CONFIG.androidAppId,
      ios: ADMOB_CONFIG.iosAppId,
    });
    let initialized = false;
    const initSdk = () => {
      if (initialized) return;
      if (!appId) {
        if (__DEV__) console.warn('[ads] AdMob App ID missing — SDK not initialized');
        return;
      }
      initialized = true;
      sdk.default()
        .initialize()
        .then(() => {
          if (__DEV__) console.log('[ads] SDK initialized (appId=' + appId + ')');
        })
        .catch((e: unknown) => {
          if (__DEV__) console.warn('[ads] SDK init failed:', e instanceof Error ? e.message : e);
        });
    };

    let settled = false;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const settle = (allowRequests = true) => {
      if (settled) return;
      settled = true;
      if (watchdog !== undefined) clearTimeout(watchdog);
      // Skipped when UMP reports `canRequestAds === false` for this session:
      // the SDK would reject every request anyway.
      if (allowRequests) initSdk();
      setAdsReady(true);
    };
    watchdog = setTimeout(() => settle(), CONSENT_TIMEOUT_MS);

    void (async () => {
      try {
        const info = await sdk.AdsConsent.requestInfoUpdate();
        // `status` is an enum of strings ('UNKNOWN' | 'REQUIRED' | ...).
        const needsForm =
          info.isConsentFormAvailable &&
          (info.status === sdk.AdsConsentStatus.REQUIRED ||
            info.status === sdk.AdsConsentStatus.UNKNOWN);
        if (needsForm) {
          await sdk.AdsConsent.showForm();
          // The form resolves asynchronously — re-read so `canRequestAds`
          // reflects the user's answer.
          const after = await sdk.AdsConsent.requestInfoUpdate().catch(() => info);
          if (__DEV__) {
            console.log('[ads] consent after form:', after.status, 'canRequestAds=', after.canRequestAds);
          }
          settle(after.canRequestAds !== false);
          return;
        }
        // Status NOT_REQUIRED / OBTAINED (or no form to show): consent is
        // already resolved.
        if (__DEV__) {
          console.log('[ads] consent:', info.status, 'canRequestAds=', info.canRequestAds);
        }
        settle(info.canRequestAds !== false);
      } catch {
        // Consent unavailable (typical outside the EEA), form failed to load,
        // or UMP not present — fail OPEN so ads still fill.
        settle();
      }
    })();

    return () => {
      if (watchdog !== undefined) clearTimeout(watchdog);
    };
  }, []);

  const handleControllerReady = useCallback((controller: InterstitialAdController) => {
    controllerRef.current = controller;
    setIsLoaded(controller.isLoaded);
  }, []);

  const showInterstitial = useCallback(() => {
    const controller = controllerRef.current;
    if (controller?.isLoaded) controller.show();
  }, []);

  const showPlayerInterstitial = useCallback(() => {
    const now = Date.now();
    const controller = controllerRef.current;
    if (
      !interstitialEnabled ||
      !controller?.isLoaded ||
      now - lastPlayerInterstitialAtRef.current < PLAYER_INTERSTITIAL_COOLDOWN_MS
    ) {
      return false;
    }

    // A player-entry ad fulfils any track-count ad that was deferred while
    // music was active, preventing a second interstitial as soon as the user
    // leaves the player or pauses playback.
    pendingRef.current = false;
    lastPlayerInterstitialAtRef.current = now;
    controller.show();
    return true;
  }, [interstitialEnabled]);

  // Show an interstitial every N tracks, never on the first one.
  const currentTrackId = usePlayerStore(
    (s) => s.queue.tracks[s.queue.currentIndex]?.id ?? null
  );
  const playbackState = usePlayerStore((s) => s.playback.state);
  const lastTrackRef = useRef<string | null>(null);
  const trackCountRef = useRef(0);
  // Track-count interstitials wait for a pause and never auto-show over the
  // full player. Player-entry ads use the separate explicit path above.

  // Track-count interstitials only show while playback is paused/stopped and
  // outside the full player. The player has its own explicit entry placement.
  const canShowNow =
    pathname !== '/player' &&
    (playbackState === 'paused' ||
      playbackState === 'idle' ||
      playbackState === 'ended');

  useEffect(() => {
    if (!currentTrackId) return;
    if (lastTrackRef.current === currentTrackId) return;
    lastTrackRef.current = currentTrackId;
    trackCountRef.current += 1;

    if (!interstitialEnabled) return;
    // Never before the 5th track change: lower intervals put an interstitial
    // between nearly every song and read as ad spam on a music app.
    const interval = Math.max(5, interstitialClickInterval);
    if (trackCountRef.current % interval !== 0) return;
    if (pendingRef.current) return;

    if (canShowNow && isLoaded) showInterstitial();
    else pendingRef.current = true;
  }, [
    currentTrackId,
    interstitialEnabled,
    interstitialClickInterval,
    showInterstitial,
    canShowNow,
    isLoaded,
  ]);

  // Flush a deferred interstitial as soon as it is safe to show it.
  useEffect(() => {
    if (!pendingRef.current) return;
    if (!interstitialEnabled) {
      pendingRef.current = false;
      return;
    }
    if (!canShowNow || !isLoaded) return;
    pendingRef.current = false;
    showInterstitial();
  }, [canShowNow, isLoaded, interstitialEnabled, showInterstitial]);

  // Held back until UMP consent settles (fails open, so this is at most the
  // consent round-trip — never permanent).
  const shouldMountInterstitial =
    adsSdk !== null && adsReady && interstitialEnabled && interstitialAdUnitId.length > 0;

  return (
    <AdMobContext.Provider
      value={{
        showInterstitial,
        showPlayerInterstitial,
        isInterstitialReady: isLoaded,
        bannerAdUnitId,
        interstitialAdUnitId,
        interstitialEnabled,
        bannerEnabled,
        interstitialClickInterval,
        adsReady,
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
