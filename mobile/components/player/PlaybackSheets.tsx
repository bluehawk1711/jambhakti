import React from 'react';
import { OptionSheet } from '@/components/ui/option-sheet';
import { useToast } from '@/components/ui/toast';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { playbackController } from '@/lib/player/playbackController';
import { useTranslation } from '@/lib/i18n';

interface PlaybackSheetsProps {
  speedVisible: boolean;
  onCloseSpeed: () => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => ({
  value: rate,
  label: rate === 1 ? '1× (Normal)' : `${rate}×`,
}));

/** Playback-speed OptionSheet (sleep timer removed from the player). */
export function PlaybackSheets({ speedVisible, onCloseSpeed }: PlaybackSheetsProps) {
  const toast = useToast();
  const { t } = useTranslation();
  const rate = usePlayerStore((s) => s.playback.rate);

  const handleSelectSpeed = (nextRate: number) => {
    playbackController.setPlaybackRate(nextRate);
    toast.info(t('player.speed'), `${nextRate}×`);
  };

  return (
    <OptionSheet
      visible={speedVisible}
      onClose={onCloseSpeed}
      title={t('player.speed')}
      sublabel={t('player.speedSub')}
      options={SPEED_OPTIONS}
      value={rate}
      onSelect={handleSelectSpeed}
    />
  );
}
