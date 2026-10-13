import React, { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient, initOnlineManager } from '@/lib/api/queryClient';
import {
  hydrateCacheFromDisk,
  schedulePersistCache,
} from '@/lib/api/appCache';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => initOnlineManager(), []);

  // Start the AsyncStorage restore during the FIRST render — before the auth
  // guard's effects run — so a returning session paints from disk instead of
  // mounting home with an empty cache. Idempotent: hydrateCacheFromDisk()
  // guards itself with a module flag, so later re-renders are no-ops.
  void hydrateCacheFromDisk();

  // Snapshot every cache change (debounced) so the next cold start can do the
  // same. Unsubscribe on unmount — QueryProvider lives for the app's life.
  useEffect(
    () => queryClient.getQueryCache().subscribe(() => schedulePersistCache()),
    []
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
