import React, { useState } from 'react';
import { Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CircleArrowUp } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import Constants from 'expo-constants';

/**
 * True only when `remote` is strictly newer than `current` (semver-ish:
 * numeric segments compared left to right). The old `!==` check also blocked
 * the app when the backend listed an older or non-matching version string.
 */
function isNewerVersion(remote: string, current: string): boolean {
  const a = remote.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const b = current.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const next = a[i] ?? 0;
    const prev = b[i] ?? 0;
    if (next !== prev) return next > prev;
  }
  return false;
}

export function ForceUpdateModal() {
  const { t } = useTranslation();
  const foreground = useColor('foreground');
  const card = useColor('card');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const muted = useColor('mutedForeground');

  const [dismissed, setDismissed] = useState(false);

  const forceUpdateEnabled = useConfigStore((s) => s.forceUpdateEnabled);
  const forceUpdateVersion = useConfigStore((s) => s.forceUpdateVersion);
  const forceUpdateDesc = useConfigStore((s) => s.forceUpdateDesc);
  const forceUpdateUrl = useConfigStore((s) => s.forceUpdateUrl);
  const cancelUpdateAllowed = useConfigStore((s) => s.cancelUpdateAllowed);
  const isLoaded = useConfigStore((s) => s.isLoaded);

  if (!isLoaded) return null;

  const currentVersion = Constants.expoConfig?.version || '1.0.0';
  const needsUpdate =
    forceUpdateEnabled &&
    !!forceUpdateVersion &&
    isNewerVersion(forceUpdateVersion, currentVersion);

  if (!needsUpdate || dismissed) return null;

  const handleUpdate = () => {
    if (forceUpdateUrl) {
      Linking.openURL(forceUpdateUrl).catch(() => {});
    }
  };

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={[styles.content, { backgroundColor: card }]}>
          <View style={[styles.iconContainer, { backgroundColor: primary + '20' }]}>
            <CircleArrowUp size={48} color={primary} />
          </View>
          <Text style={[styles.title, { color: foreground }]}>
            {t('update.available', 'Update available')}
          </Text>
          <Text style={[styles.version, { color: primary }]}>
            {t('update.version', 'Version')} {forceUpdateVersion}
          </Text>
          {forceUpdateDesc ? (
            <Text style={[styles.description, { color: muted }]}>{forceUpdateDesc}</Text>
          ) : null}
          <TouchableOpacity
            style={[styles.updateButton, { backgroundColor: primary }]}
            onPress={handleUpdate}
            activeOpacity={0.8}
          >
            <Text style={[styles.updateButtonText, { color: primaryForeground }]}>
              {t('update.now', 'Update now')}
            </Text>
          </TouchableOpacity>
          {cancelUpdateAllowed && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setDismissed(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('common.notNow', 'Not now')}
            >
              <Text style={[styles.cancelText, { color: muted }]}>
                {t('common.notNow', 'Not now')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  content: {
    width: '100%',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 24,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  version: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  updateButton: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  updateButtonText: {
    fontSize: 17,
    fontWeight: '700',
  },
  cancelButton: {
    paddingVertical: 8,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
