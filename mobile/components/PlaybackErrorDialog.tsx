import React from 'react';
import { router, usePathname } from 'expo-router';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { playbackController } from '@/lib/player/playbackController';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useTranslation } from '@/lib/i18n';

/**
 * Global playback error dialog — listens to `playback.state === 'error'`
 * and surfaces a Close / Retry alert on ANY screen (lists and Home used to
 * swallow errors silently; only the player screen had an inline card).
 *
 * - Retry  → refreshes an expired signed URL when possible, then reloads.
 * - Close  → fully closes the session: stops audio, clears the queue, drops
 *            lock-screen controls, and leaves the full player if it's open.
 * Backdrop taps do nothing — closing must be deliberate, since Close clears
 * the queue.
 */
export function PlaybackErrorDialog() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const error = usePlayerStore((s) =>
    s.playback.state === 'error' ? s.playback.error : null
  );

  const handleClose = () => {
    playbackController.stopAndClear();
    // Leaving the now-empty full player avoids its "nothing playing" state.
    if (pathname === '/player') router.back();
  };

  return (
    <AlertDialog
      isVisible={error !== null}
      onClose={() => {}}
      dismissible={false}
      title={t('player.errorTitle', "Couldn't play this track")}
      description={
        error ?? t('player.errorSub', 'Check your connection and try again.')
      }
      cancelText={t('common.close')}
      confirmText={t('common.retry')}
      onCancel={handleClose}
      onConfirm={() => playbackController.retry()}
    />
  );
}
