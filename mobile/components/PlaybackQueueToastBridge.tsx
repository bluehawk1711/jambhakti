import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/lib/i18n';
import { subscribeToPlaybackNotices } from '@/lib/player/playbackNoticeEvents';
import { useEffect } from 'react';

/** Shows queue boundary and completion feedback from the global audio owner. */
export function PlaybackQueueToastBridge() {
  const toast = useToast();
  const { t } = useTranslation();

  useEffect(
    () =>
      subscribeToPlaybackNotices((notice) => {
        const messageKey =
          notice === 'no-next'
            ? 'player.noNextBhajan'
            : notice === 'no-previous'
              ? 'player.noPreviousBhajan'
              : 'player.queueFinished';
        toast.info(t(messageKey));
      }),
    [t, toast]
  );

  return null;
}
