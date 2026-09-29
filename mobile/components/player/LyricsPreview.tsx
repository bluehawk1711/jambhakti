import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { SPACING } from '@/theme/globals';

interface LyricsPreviewProps {
  lyrics: string;
  onPress: () => void;
}

/** Longest preview line length before wrapping a single-line lyric blob. */
const WRAP_WIDTH = 44;
const MAX_LINES = 3;

/**
 * Split lyric text into up to three display lines: prose blobs are broken on
 * word boundaries, already-lineated lyrics are used as-is.
 */
function buildLines(lyrics: string): string[] {
  const clean = lyrics.trim();
  if (!clean) return [];

  const paragraphs = clean
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (lines.length >= MAX_LINES) break;
    if (paragraph.length <= WRAP_WIDTH || paragraphs.length >= MAX_LINES) {
      lines.push(paragraph);
      continue;
    }
    // Wrap long prose into ~WRAP_WIDTH chunks on word boundaries.
    let remaining = paragraph;
    while (remaining.length > WRAP_WIDTH && lines.length < MAX_LINES) {
      let cut = remaining.lastIndexOf(' ', WRAP_WIDTH);
      if (cut <= 0) cut = WRAP_WIDTH;
      lines.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }
    if (remaining && lines.length < MAX_LINES) lines.push(remaining);
  }
  return lines.slice(0, MAX_LINES);
}

/**
 * Mockup-style lyrics preview under the song title: previous / current / next
 * line with only the middle line bright. Only rendered when lyrics exist;
 * tapping opens the full lyrics sheet.
 */
export function LyricsPreview({ lyrics, onPress }: LyricsPreviewProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const { t } = useTranslation();

  const lines = useMemo(() => buildLines(lyrics), [lyrics]);
  if (lines.length === 0) return null;

  // With a single line there is no context — center it as the active line.
  const padded = lines.length === 1 ? ['', lines[0], ''] : lines;

  return (
    <Pressable
      onPress={onPress}
      style={styles.container}
      accessibilityRole="button"
      accessibilityLabel={t('player.lyrics')}
    >
      {padded.map((line, index) => (
        <Text
          key={`${index}-${line}`}
          numberOfLines={1}
          style={[
            styles.line,
            { color: index === 1 ? foreground : muted },
            index === 1 && styles.activeLine,
          ]}
        >
          {line}
        </Text>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.xl + SPACING.sm,
    gap: 6,
  },
  line: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  activeLine: {
    fontSize: 16,
    fontWeight: '600',
  },
});
