import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { WifiOff } from 'lucide-react-native';
import NetInfo from '@react-native-community/netinfo';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface OfflineScreenProps {
  /** Optional caller-provided retry (e.g. React Query refetch). Falls back to a network recheck. */
  onRetry?: () => void;
}

export function OfflineScreen({ onRetry }: OfflineScreenProps) {
  const primaryColor = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const mutedColor = useColor('mutedForeground');
  const backgroundColor = useColor('background');
  const { t } = useTranslation();

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    // Recheck connectivity; useOffline's NetInfo listener re-renders when it returns.
    NetInfo.fetch().catch(() => {});
  };

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <WifiOff size={100} color={mutedColor} />
      <Text variant="title" style={styles.title}>
        {t('common.offline')}
      </Text>
      <Text variant="body" style={[styles.subtitle, { color: mutedColor }]}>
        {t('common.offlineSub')}
      </Text>
      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: primaryColor }]}
        onPress={handleRetry}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('common.retry')}
      >
        <Text style={[styles.retryText, { color: primaryForeground }]}>
          {t('common.retry')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 24,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
