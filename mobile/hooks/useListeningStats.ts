import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getCurrentListeningStats } from '@/lib/player/listeningStats';

export function useListeningStats(userId: string | undefined): number {
  const [stats, setStats] = useState({ userId, seconds: 0 });
  useFocusEffect(useCallback(() => {
    if (!userId) return;
    let active = true;
    const refresh = () => {
      void getCurrentListeningStats(userId).then((value) => {
        if (active) setStats({ userId, seconds: value.seconds });
      }).catch(() => {});
    };
    refresh();
    const interval = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [userId]));
  return stats.userId === userId ? stats.seconds : 0;
}
