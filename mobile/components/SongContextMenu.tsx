import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Download, Folder, Heart, ListMusic, Music, Play, Share2, Flag, Trash2, type LucideIcon } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { Song } from '@/types/song';
import { useToast } from '@/components/ui/toast';
import { OptionSheet } from '@/components/ui/option-sheet';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import { api } from '@/lib/api/apiMethods';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { createBhajanShareContent } from '@/lib/shareContent';
import { downloadSongForOfflineUse, isPrivateDownloadUri, removeOfflineSong } from '@/lib/downloads/downloadManager';
import { useConfigStore } from '@/lib/store/slices/configSlice';

interface SongContextMenuProps {
  /** Null when no song is targeted (e.g. empty list) — renders nothing. */
  song: Song | null;
  visible: boolean;
  onClose: () => void;
  onAddToQueue: () => void;
  onPlayNext: () => void;
  /** Optional handlers — items without a handler are hidden (no dead actions). */
  onAddToPlaylist?: () => void;
  onToggleFavorite?: () => void;
  /** Contextual removal, e.g. "Remove from playlist". */
  onRemove?: () => void;
  removeLabel?: string;
}

interface MenuItem {
  icon: LucideIcon;
  label: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}

const REPORT_REASONS = [
  'report.reasonCopyright',
  'report.reasonAudio',
  'report.reasonMetadata',
  'report.reasonOther',
] as const;

type ReportReason = (typeof REPORT_REASONS)[number];

export function SongContextMenu({
  song,
  visible,
  onClose,
  onAddToQueue,
  onPlayNext,
  onAddToPlaylist,
  onToggleFavorite,
  onRemove,
  removeLabel,
}: SongContextMenuProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const border = useColor('border');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const destructive = useColor('destructive');
  const toast = useToast();
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.userId);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const downloadsEnabled = useConfigStore((s) => s.songDownloadEnabled);

  const [showReportPicker, setShowReportPicker] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);

  // Empty lists (Downloads, cleared queue) render this with no target song.
  // Returning null after all hooks keeps the close animation intact while
  // preventing the `song.isFavorite` crash.
  if (!song) return null;

  const submitReport = async (reasonKey: ReportReason) => {
    if (!song.apiId || !userId) {
      toast.error(t('common.error'), t('report.failed'));
      return;
    }
    try {
      const result = await api.reportSong(song.apiId, userId, t(reasonKey));
      if (String(result.success) === '1') {
        toast.success(t('report.submitted'), t('report.submittedSub'));
      } else {
        toast.error(t('report.failed'), result.msg || t('common.error'));
      }
    } catch {
      toast.error(t('report.failed'), t('common.error'));
    }
  };

  const handleShare = async () => {
    const content = createBhajanShareContent(song, {
      listenOnline: t('share.listenOnline'),
      openInApp: t('share.openInApp'),
      getApp: t('share.getApp'),
    });
    try {
      const { Share } = await import('react-native');
      await Share.share({ message: content.message ?? '', title: content.title });
    } catch {
      toast.error(t('common.error'), t('contextMenu.shareError'));
    }
    onClose();
  };

  const handleDownload = async () => {
    setDownloadBusy(true);
    setDownloadPercent(null);
    try {
      await downloadSongForOfflineUse(song, ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) {
          setDownloadPercent(Math.min(100, Math.round((bytesWritten / totalBytes) * 100)));
        }
      });
      toast.success(t('contextMenu.downloaded'), song.title);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('common.error');
      toast.error(t('contextMenu.downloadFailed'), message);
    } finally {
      setDownloadBusy(false);
      setDownloadPercent(null);
    }
  };

  const handleRemoveDownload = async () => {
    const id = song.id || (song.apiId ? String(song.apiId) : null);
    if (!id) return;
    try {
      await removeOfflineSong(id);
      toast.success(t('contextMenu.downloadRemoved'), song.title);
    } catch {
      toast.error(t('contextMenu.downloadFailed'), t('common.error'));
    }
    onClose();
  };

  const items: MenuItem[] = [
    {
      icon: Play,
      label: t('contextMenu.playNext'),
      color: primary,
      onPress: () => {
        onPlayNext();
        onClose();
      },
    },
    {
      icon: ListMusic,
      label: t('contextMenu.addToQueue'),
      color: foreground,
      onPress: () => {
        onAddToQueue();
        onClose();
      },
    },
  ];

  if (onToggleFavorite) {
    items.push({
      icon: Heart,
      label: song.isFavorite
        ? t('contextMenu.removeFromFavorites')
        : t('contextMenu.addToFavorites'),
      color: song.isFavorite ? destructive : foreground,
      onPress: () => {
        onToggleFavorite();
        onClose();
      },
    });
  }

  if (onAddToPlaylist) {
    items.push({
      icon: Folder,
      label: t('contextMenu.addToPlaylist'),
      color: foreground,
      onPress: () => {
        onAddToPlaylist();
        onClose();
      },
    });
  }

  items.push({
    icon: Share2,
    label: t('contextMenu.share'),
    color: foreground,
    onPress: handleShare,
  });

  const hasOfflineDownload = song.isDownloaded || isPrivateDownloadUri(song.localUri ?? '');
  const downloadLabel = downloadBusy
    ? downloadPercent === null
      ? t('contextMenu.downloading')
      : t('contextMenu.downloadingPercent', '{percent}% downloaded', {
          percent: downloadPercent,
        })
    : hasOfflineDownload
      ? t('contextMenu.removeDownload')
      : t('contextMenu.download');

  if (onRemove) {
    items.push({
      icon: Trash2,
      label: removeLabel ?? t('contextMenu.remove', 'Remove'),
      color: destructive,
      onPress: () => {
        onRemove();
        onClose();
      },
    });
  }

  // Report needs a server id and a signed-in user; otherwise it cannot submit.
  if (song.apiId && userId) {
    items.push({
      icon: Flag,
      label: t('contextMenu.report'),
      color: destructive,
      onPress: () => {
        // Keep the context sheet under the picker; the report sheet closes it.
        setShowReportPicker(true);
      },
    });
  }

  return (
    // The shared BottomSheet renders inside a transparent Modal, so the menu
    // stays anchored to the *viewport* (a plain absolute child was positioned
    // relative to the scrolled list container and pushed off-screen), and it
    // now slides/drags like every other sheet in the app.
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.85}>
      {/* Song Info Header */}
      <View style={styles.header}>
        <View style={[styles.songIcon, { backgroundColor: primary + '20' }]}>
          <Music size={20} color={primary} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.songTitle, { color: foreground }]} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={[styles.songArtist, { color: muted }]} numberOfLines={1}>
            {song.artist}
          </Text>
        </View>
      </View>

      {/* Menu Items */}
      <View style={[styles.divider, { backgroundColor: border }]} />
      {downloadsEnabled && isAuthenticated && (
        <Button
          variant={hasOfflineDownload ? 'outline' : 'default'}
          size="lg"
          haptic
          disabled={downloadBusy}
          onPress={() => {
            if (hasOfflineDownload) {
              void handleRemoveDownload();
            } else {
              void handleDownload();
            }
          }}
          label={downloadBusy ? t('contextMenu.downloading') : downloadLabel}
          style={[
            styles.downloadCta,
            ...(hasOfflineDownload
              ? [{ backgroundColor: primary + '12', borderColor: primary }]
              : []),
          ]}
        >
          <View style={styles.downloadCtaContent}>
            {hasOfflineDownload ? (
              <Trash2 size={23} color={primary} />
            ) : (
              <Download size={23} color={primaryForeground} />
            )}
            <View style={styles.downloadCtaText}>
              <Text
                style={[
                  styles.downloadCtaTitle,
                  { color: hasOfflineDownload ? primary : primaryForeground },
                ]}
                numberOfLines={1}
              >
                {downloadLabel}
              </Text>
              <Text
                style={[
                  styles.downloadCtaSubtitle,
                  { color: hasOfflineDownload ? primary : primaryForeground },
                ]}
                numberOfLines={1}
              >
                {hasOfflineDownload
                  ? t('contextMenu.downloadedHint')
                  : t('contextMenu.downloadHint')}
              </Text>
            </View>
          </View>
        </Button>
      )}
      {items.map((item, index) => (
        <TouchableOpacity
          key={item.label}
          style={[
            styles.menuItem,
            index === items.length - 1 && styles.lastItem,
            item.disabled && styles.disabledItem,
          ]}
          disabled={item.disabled}
          onPress={() => {
            triggerHaptic('impact-light');
            item.onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={item.label}
        >
          <item.icon size={22} color={item.color} />
          <Text style={[styles.menuLabel, { color: item.color }]}>{item.label}</Text>
        </TouchableOpacity>
      ))}

      <OptionSheet
        visible={showReportPicker}
        onClose={() => {
          setShowReportPicker(false);
          onClose();
        }}
        title={t('report.title')}
        options={REPORT_REASONS.map((key) => ({ value: key, label: t(key) }))}
        value={null}
        onSelect={(reason) => void submitReport(reason as ReportReason)}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  songIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  songTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  songArtist: {
    fontSize: 13,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginHorizontal: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
  },
  lastItem: {},
  disabledItem: { opacity: 0.55 },
  menuLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  downloadCta: {
    alignSelf: 'stretch',
    height: 68,
    marginHorizontal: 20,
    marginVertical: 12,
    paddingHorizontal: 16,
    justifyContent: 'flex-start',
    borderRadius: 14,
  },
  downloadCtaContent: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  downloadCtaText: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 2,
  },
  downloadCtaTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  downloadCtaSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    opacity: 0.9,
  },
});
