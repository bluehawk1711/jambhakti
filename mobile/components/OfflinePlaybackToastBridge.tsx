import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/lib/i18n';
import { subscribeToOfflinePlayback } from '@/lib/player/offlinePlaybackEvents';
import { useEffect } from 'react';

/** Displays a confirmation only after an active online track resumes locally. */
export function OfflinePlaybackToastBridge() {
  const toast = useToast();
  const { t } = useTranslation();

  useEffect(
    () =>
      subscribeToOfflinePlayback((songTitle) => {
        toast.success(
          t('player.offlinePlaying'),
          t('player.offlinePlayingSong', 'Now playing {song} from this device', {
            song: songTitle,
          })
        );
      }),
    [t, toast]
  );

  return null;
}
