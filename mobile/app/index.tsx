import { useOnboarding } from '@/components/ui/onboarding';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useOffline } from '@/hooks/useOffline';
import { OfflineScreen } from '@/components/OfflineScreen';
import { Spinner } from '@/components/ui/spinner';
import { View } from 'react-native';
import { Redirect } from 'expo-router';

export default function Index() {
  const { hasCompletedOnboarding, isLoading: onboardingLoading } = useOnboarding();
  const { userId } = useAuthStore();
  const isOffline = useOffline();

  if (isOffline) {
    return <OfflineScreen />;
  }

  if (onboardingLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Spinner size="lg" />
      </View>
    );
  }

  if (!hasCompletedOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  if (!userId) {
    return <Redirect href="/auth" />;
  }

  return <Redirect href="/(tabs)/(home)" />;
}
