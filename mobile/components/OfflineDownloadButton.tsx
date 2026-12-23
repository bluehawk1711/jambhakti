import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Check, Download, Trash2 } from 'lucide-react-native';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useColor } from '@/hooks/useColor';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useTranslation } from '@/lib/i18n';
import {
  downloadSongForOfflineUse,
  getPrivateDownloadUri,
  isPrivateDownloadUri,
  removeOfflineSong,
  subscribeToDownloads,
} from '@/lib/downloads/downloadManager';
import type { Song } from '@/types/song';

interface OfflineDownloadButtonProps {
  song: Song;
  layout?: 'icon' | 'menu' | 'player';
  onComplete?: () => void;
}

function hasOfflineCopy(song: Song): boolean {
  return Boolean(
    song.isDownloaded ||
      isPrivateDownloadUri(song.localUri ?? '') ||
      isPrivateDownloadUri(song.uri)
  );
}

/** A visible, reusable offline action for row menus and full song screens. */
export function OfflineDownloadButton({
  song,
  layout = 'player',
  onComplete,
}: OfflineDownloadButtonProps) {
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const foreground = useColor('foreground');
  const toast = useToast();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [savedOverride, setSavedOverride] = useState<{
    songKey: string;
    isSaved: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);
  const songKey = song.id || (song.apiId ? String(song.apiId) : song.uri);
  const isSaved =
    savedOverride?.songKey === songKey ? savedOverride.isSaved : hasOfflineCopy(song);

  useEffect(() => {
    let active = true;
    const refreshSavedState = () => {
      void getPrivateDownloadUri(songKey)
        .then((uri) => {
          if (active) setSavedOverride({ songKey, isSaved: Boolean(uri) });
        })
        .catch(() => {});
    };
    refreshSavedState();
    const unsubscribe = subscribeToDownloads(refreshSavedState);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [songKey]);

  if (!isAuthenticated) return null;

  const label = busy
    ? downloadPercent === null
      ? t('contextMenu.downloading')
      : t('contextMenu.downloadingPercent', '{percent}% downloaded', {
          percent: downloadPercent,
        })
    : isSaved
      ? t('contextMenu.removeDownload')
      : t('contextMenu.download');

  const handlePress = async () => {
    if (busy) return;
    setBusy(true);
    setDownloadPercent(null);
    try {
      if (isSaved) {
        const id = song.id || (song.apiId ? String(song.apiId) : null);
        if (!id) throw new Error(t('contextMenu.downloadFailed'));
        await removeOfflineSong(id);
        setSavedOverride({ songKey, isSaved: false });
        toast.success(t('contextMenu.downloadRemoved'), song.title);
      } else {
        await downloadSongForOfflineUse(song, ({ bytesWritten, totalBytes }) => {
          if (totalBytes > 0) {
            setDownloadPercent(Math.min(100, Math.round((bytesWritten / totalBytes) * 100)));
          }
        });
        setSavedOverride({ songKey, isSaved: true });
        toast.success(t('contextMenu.downloaded'), song.title);
      }
      onComplete?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('common.error');
      toast.error(t('contextMenu.downloadFailed'), message);
    } finally {
      setBusy(false);
      setDownloadPercent(null);
    }
  };

  const menuLayout = layout === 'menu';
  const iconLayout = layout === 'icon';
  const hint = isSaved
    ? t('contextMenu.downloadedHint')
    : t('contextMenu.downloadHint');

  if (iconLayout) {
    return (
      <Button
        variant="outline"
        size="icon"
        disabled={busy}
        onPress={() => void handlePress()}
        label={label}
        style={[
          styles.iconButton,
          {
            backgroundColor: isSaved ? primary + '12' : 'transparent',
            borderColor: isSaved ? primary : primary + '55',
          },
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={primary} />
        ) : isSaved ? (
          <Check size={21} color={primary} />
        ) : (
          <Download size={21} color={foreground} />
        )}
      </Button>
    );
  }

  return (
    <Button
      variant={isSaved ? 'outline' : 'default'}
      size="lg"
      disabled={busy}
      onPress={() => void handlePress()}
      label={label}
      style={[
        styles.button,
        menuLayout ? styles.menuButton : styles.playerButton,
        ...(isSaved
          ? [{ backgroundColor: primary + '12', borderColor: primary }]
          : []),
      ]}
    >
      <View style={styles.content}>
        {isSaved ? (
          <Trash2 size={menuLayout ? 23 : 20} color={primary} />
        ) : (
          <Download size={menuLayout ? 23 : 20} color={primaryForeground} />
        )}
        <View style={styles.copy}>
          <Text
            style={[
              styles.title,
              { color: isSaved ? primary : primaryForeground },
              !menuLayout && styles.playerTitle,
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
          {menuLayout && (
            <Text
              style={[styles.hint, { color: isSaved ? primary : primaryForeground }]}
              numberOfLines={1}
            >
              {hint}
            </Text>
          )}
        </View>
      </View>
      {!menuLayout && busy && downloadPercent !== null ? (
        <Text style={[styles.progress, { color: primaryForeground }]}>{downloadPercent}%</Text>
      ) : null}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'stretch',
    paddingHorizontal: 16,
    justifyContent: 'flex-start',
    borderRadius: 14,
  },
  menuButton: {
    height: 68,
    marginHorizontal: 20,
    marginVertical: 12,
  },
  playerButton: {
    height: 52,
    marginHorizontal: 30,
    marginTop: 8,
  },
  iconButton: {
    width: 46,
    height: 46,
    paddingHorizontal: 0,
    borderRadius: 23,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  copy: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  playerTitle: {
    fontSize: 14,
  },
  hint: {
    fontSize: 12,
    fontWeight: '500',
    opacity: 0.9,
  },
  progress: {
    fontSize: 13,
    fontWeight: '700',
  },
});
