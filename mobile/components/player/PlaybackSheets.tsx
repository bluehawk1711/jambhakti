import React, { useEffect, useState } from 'react';
import { OptionSheet } from '@/components/ui/option-sheet';
import { useToast } from '@/components/ui/toast';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { playbackController } from '@/lib/player/playbackController';
import {
  startSleepTimer,
  clearSleepTimer,
  getSleepTimerRemaining,
} from '@/lib/player/sleepTimer';
import { useTranslation } from '@/lib/i18n';

interface PlaybackSheetsProps {
  speedVisible: boolean;
  sleepVisible: boolean;
  onCloseSpeed: () => void;
  onCloseSleep: () => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => ({
  value: rate,
  label: rate === 1 ? '1× (Normal)' : `${rate}×`,
}));

const SLEEP_OPTIONS = [
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '60 min' },
];

function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Speed + sleep-timer OptionSheets with their own countdown tick. */
export function PlaybackSheets({
  speedVisible,
  sleepVisible,
  onCloseSpeed,
  onCloseSleep,
}: PlaybackSheetsProps) {
  const toast = useToast();
  const { t } = useTranslation();
  const rate = usePlayerStore((s) => s.playback.rate);
  const sleepTimer = usePlayerStore((s) => s.settings.sleepTimer);

  // Live countdown while the sleep timer is armed. The tick state is only
  // written from the interval callback (never synchronously in the effect).
  const timerEnabled = !!sleepTimer?.enabled;
  const timerEndsAt = sleepTimer?.endsAt ?? 0;
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (!timerEnabled) return undefined;
    const interval = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [timerEnabled]);
  const sleepRemaining = timerEnabled ? Math.max(0, timerEndsAt - tick) : 0;

  const handleSelectSpeed = (nextRate: number) => {
    playbackController.setPlaybackRate(nextRate);
    toast.info(t('player.speed'), `${nextRate}×`);
  };

  const handleSelectSleep = (minutes: number) => {
    startSleepTimer(minutes * 60 * 1000);
    toast.success(t('player.sleepTimerSet'), t('player.sleepTimerSetSub'));
  };

  const handleCancelSleep = () => {
    clearSleepTimer();
    toast.info(t('player.sleepTimerCancelled'));
  };

  const sleepSublabel = (minutes: number): string | undefined => {
    if (!timerEnabled) return undefined;
    const chosen = minutes * 60 * 1000;
    const remaining = getSleepTimerRemaining();
    // Highlight the option matching the armed duration (within one tick).
    return Math.abs(chosen - remaining) < 2500 && remaining > 0
      ? t('player.sleepTimerActive', undefined, { time: formatCountdown(remaining) })
      : undefined;
  };

  const activeSublabel = (time: string) =>
    timerEnabled ? t('player.sleepTimerActive', undefined, { time }) : undefined;

  return (
    <>
      <OptionSheet
        visible={speedVisible}
        onClose={onCloseSpeed}
        title={t('player.speed')}
        sublabel={t('player.speedSub')}
        options={SPEED_OPTIONS}
        value={rate}
        onSelect={handleSelectSpeed}
      />

      <OptionSheet
        visible={sleepVisible}
        onClose={onCloseSleep}
        title={t('player.sleepTimer')}
        sublabel={
          timerEnabled
            ? activeSublabel(formatCountdown(sleepRemaining))
            : t('player.sleepTimerSub')
        }
        options={[
          {
            value: 0,
            label: t('player.sleepTimerOff'),
            sublabel: activeSublabel(formatCountdown(sleepRemaining)),
          },
          ...SLEEP_OPTIONS.map((o) => ({ ...o, sublabel: sleepSublabel(o.value) })),
        ]}
        value={
          timerEnabled
            ? (SLEEP_OPTIONS.find(
                (o) => Math.abs(o.value * 60000 - getSleepTimerRemaining()) < 2500
              )?.value ?? null)
            : 0
        }
        destructiveValues={[0]}
        onSelect={(minutes) => (minutes === 0 ? handleCancelSleep() : handleSelectSleep(minutes))}
      />
    </>
  );
}
