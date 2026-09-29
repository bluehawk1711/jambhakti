import { Stack, router } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';

export default function NotFoundScreen() {
  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          backgroundColor: background,
          gap: 8,
        }}
      >
        <Text variant='title' style={{ color: foreground, textAlign: 'center' }}>
          {t('notFound.title')}
        </Text>
        <Text variant='body' style={{ color: muted, textAlign: 'center' }}>
          {t('notFound.subtitle')}
        </Text>
        <Button
          label={t('notFound.goHome')}
          onPress={() => router.replace('/')}
          style={{ marginTop: 16 }}
        >
          {t('notFound.goHome')}
        </Button>
      </View>
    </>
  );
}
