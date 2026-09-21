import React, { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient, initOnlineManager } from '@/lib/api/queryClient';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => initOnlineManager(), []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
