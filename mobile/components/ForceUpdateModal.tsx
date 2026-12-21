import React, { useState } from 'react';
import { Linking, Modal, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CircleArrowUp } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import Constants from 'expo-constants';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';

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
  const overlay = useColor('overlay');

  const [dismissed, setDismissed] = useState(false);

  const forceUpdateEnabled = useConfigStore((s) => s.forceUpdateEnabled);
  const forceUpdateVersion = useConfigStore((s) => s.forceUpdateVersion);
  const forceUpdateDesc = useConfigStore((s) => s.forceUpdateDesc);
  const forceUpdateUrl = useConfigStore((s) => s.forceUpdateUrl);
  const cancelUpdateAllowed = useConfigStore((s) => s.cancelUpdateAllowed);
  const updateMode = useConfigStore((s) => s.updateMode);
  const minimumVersionCode = useConfigStore((s) => s.minimumVersionCode);
  const hasVersionCodePolicy = useConfigStore((s) => s.hasVersionCodePolicy);
  const isLoaded = useConfigStore((s) => s.isLoaded);

  if (!isLoaded) return null;

  const currentVersion = Constants.expoConfig?.version || '1.0.0';
  const currentVersionCode = Number(
    Constants.nativeBuildVersion || Constants.expoConfig?.android?.versionCode || 0
  );
  const needsUpdate = updateMode !== 'off' && (hasVersionCodePolicy
    ? Platform.OS === 'android' && currentVersionCode < minimumVersionCode
    : forceUpdateEnabled &&
      !!forceUpdateVersion &&
      isNewerVersion(forceUpdateVersion, currentVersion));

  if (!needsUpdate || dismissed) return null;

  const canDismiss = updateMode === 'reminder' || (!hasVersionCodePolicy && cancelUpdateAllowed);
  const isBlocking = updateMode === 'lock';
  const updateUrl = forceUpdateUrl || PLAY_STORE_URL;

  const handleUpdate = () => {
    Linking.openURL(updateUrl).catch(() => {});
  };

  const handleDismiss = () => {
    if (canDismiss) setDismissed(true);
  };

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      onRequestClose={handleDismiss}
    >
      <View style={[styles.overlay, { backgroundColor: overlay }]}>
        <View style={[styles.content, { backgroundColor: card }]}>
          <View style={[styles.iconContainer, { backgroundColor: primary + '20' }]}>
            <CircleArrowUp size={48} color={primary} />
          </View>
          <Text variant="subtitle" style={[styles.title, { color: foreground }]}>
            {isBlocking
              ? t('update.required', 'Update required')
              : t('update.available', 'Update available')}
          </Text>
          <Text variant="caption" style={[styles.version, { color: primary }]}>
            {hasVersionCodePolicy
              ? `${t('update.build', 'Install build')} ${minimumVersionCode} ${t('update.orLater', 'or later')}`
              : `${t('update.version', 'Version')} ${forceUpdateVersion}`}
          </Text>
          {forceUpdateDesc ? (
            <Text variant="body" style={[styles.description, { color: muted }]}>{forceUpdateDesc}</Text>
          ) : isBlocking ? (
            <Text variant="body" style={[styles.description, { color: muted }]}>
              {t('update.requiredBody', 'Update the app to continue listening.')}
            </Text>
          ) : null}
          <Button
            label={t('update.now', 'Update now')}
            onPress={handleUpdate}
            size="lg"
            animation={false}
            style={styles.updateButton}
          >
            <Text style={[styles.updateButtonText, { color: primaryForeground }]}>
              {t('update.now', 'Update now')}
            </Text>
          </Button>
          {canDismiss && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleDismiss}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('common.notNow', 'Not now')}
              hitSlop={8}
            >
              <Text variant="body" style={[styles.cancelText, { color: muted }]}>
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
    marginBottom: 4,
    textAlign: 'center',
  },
  version: {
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
    marginBottom: 12,
  },
  updateButtonText: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  cancelButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  cancelText: {
    textAlign: 'center',
  },
});
