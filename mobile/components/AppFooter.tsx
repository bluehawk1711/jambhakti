import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Heart } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { Text } from '@/components/ui/text';
import { CreditLine } from '@/components/CreditLine';

interface AppFooterProps {
  /** Brand name shown in the pill; defaults to "Jambh Bhakti". */
  brandName?: string;
}

/**
 * Shared Profile / Settings footer: a pill with the brand + "Made with
 * devotion", and the tappable "Developed by …" credit underneath (opens the
 * author's portfolio — see CreditLine).
 */
export function AppFooter({ brandName = 'Jambh Bhakti' }: AppFooterProps) {
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const { t } = useTranslation();

  return (
    <View style={styles.wrap}>
      <View style={[styles.pill, { backgroundColor: card, borderColor: border }]}>
        <Heart size={11} color={primary} fill={primary} />
        <Text variant="caption" style={[styles.brand, { color: foreground }]}>
          {brandName}
        </Text>
        <Text variant="caption" style={[styles.madeWith, { color: muted }]}>
          • {t('settings.madeWith')}
        </Text>
      </View>

      <CreditLine label={t('settings.developedBy')} size={11} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  brand: {
    fontSize: 11,
    fontWeight: '700',
  },
  madeWith: {
    fontSize: 11,
  },
});
