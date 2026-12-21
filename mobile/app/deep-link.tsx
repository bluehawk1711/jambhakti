import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useOnboarding } from '@/components/ui/onboarding';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/skeleton';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { parseIncomingDeepLink } from '@/lib/deepLinks';
import { setPendingDeepLink } from '@/lib/pendingDeepLink';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { SPACING } from '@/theme/globals';

/**
 * Single gate for every incoming deep link.
 *
 * It waits for onboarding and auth hydration, validates the URL against the
 * supported website routes, sends signed-out listeners through sign-in with
 * the destination remembered, and then replaces itself with the target screen
 * so the gate never stays in the navigation stack.
 */
export default function DeepLinkScreen() {
  const params = useLocalSearchParams<{ url?: string | string[] }>();
  const rawUrl = Array.isArray(params.url) ? params.url[0] : params.url;
  const target = useMemo(
    () => (rawUrl ? parseIncomingDeepLink(rawUrl) : null),
    [rawUrl]
  );

  const userId = useAuthStore((s) => s.userId);
  const background = useColor('background');
  const primary = useColor('primary');
  const { t } = useTranslation();
  const { hasCompletedOnboarding, isLoading: onboardingLoading } = useOnboarding();

  const [hydrated, setHydrated] = useState(() => useAuthStore.persist.hasHydrated());
  const handledUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) return;
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (
      !target ||
      !rawUrl ||
      !hydrated ||
      onboardingLoading ||
      handledUrlRef.current === rawUrl
    ) return;
    handledUrlRef.current = rawUrl;

    if (!hasCompletedOnboarding) {
      setPendingDeepLink(target);
      router.replace('/onboarding');
      return;
    }

    if (!userId) {
      setPendingDeepLink(target);
      router.replace('/auth/login');
      return;
    }

    router.replace(target as unknown as Href);
  }, [target, rawUrl, hydrated, onboardingLoading, hasCompletedOnboarding, userId]);

  const ready = hydrated && !onboardingLoading;

  if (ready && !target) {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <ErrorState
          title={t('common.error')}
          message={t('share.openError')}
          style={styles.state}
        />
        <Button
          label={t('notFound.goHome')}
          onPress={() => router.replace('/(tabs)/(home)')}
          style={styles.homeButton}
        >
          {t('notFound.goHome')}
        </Button>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ActivityIndicator size="large" color={primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  state: {
    flex: 1,
    justifyContent: 'center',
  },
  homeButton: {
    marginTop: SPACING.md,
  },
});
