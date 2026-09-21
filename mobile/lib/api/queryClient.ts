import { QueryClient, onlineManager } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';

/**
 * Shared QueryClient.
 * - staleTime 5 min: tab switches reuse cache instead of refetching.
 * - retry 2 with exponential backoff handles flaky mobile networks.
 * - refetchOnWindowFocus is a web concept — off for RN.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

/** Wire React Query's online status to NetInfo. Returns unsubscribe fn. */
export function initOnlineManager(): () => void {
  const unsubscribe = NetInfo.addEventListener((state) => {
    const online =
      !!state.isConnected && state.isInternetReachable !== false;
    onlineManager.setOnline(online);
  });
  return unsubscribe;
}
