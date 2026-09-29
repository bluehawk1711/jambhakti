import { ScreenHeader } from '@/components/ScreenHeader';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { ShieldCheck } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const { t } = useTranslation();

  const sections = [
    { heading: t('legal.infoWeCollect'), body: t('legal.infoWeCollectBody') },
    { heading: t('legal.howWeUse'), body: t('legal.howWeUseBody') },
    { heading: t('legal.dataStorage'), body: t('legal.dataStorageBody') },
    { heading: t('legal.thirdParty'), body: t('legal.thirdPartyBody') },
    { heading: t('legal.yourRights'), body: t('legal.yourRightsBody') },
    { heading: t('legal.children'), body: t('legal.childrenBody') },
    { heading: t('legal.changesTitle'), body: t('legal.changesPolicyBody') },
    { heading: t('legal.contactPrivacy'), body: t('legal.contactPrivacyBody') },
  ];

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader title={t('legal.privacyTitle')} showBack large={false} />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 48 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(350)}>
          <View style={[styles.hero, { borderColor: `${primary}33` }]}>
            <View style={[styles.heroIcon, { backgroundColor: `${primary}20` }]}>
              <ShieldCheck size={28} color={primary} />
            </View>
            <Text style={[styles.heroTitle, { color: foreground }]}>
              {t('legal.privacyTitle')}
            </Text>
            <Text style={[styles.heroMeta, { color: muted }]}>
              {t('legal.lastUpdated')}: 2026-01-01
            </Text>
          </View>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(60).duration(350)}
          style={[styles.introCard, { backgroundColor: card, borderColor: border }]}
        >
          <Text style={[styles.body, { color: foreground }]}>{t('legal.privacyIntro')}</Text>
        </Animated.View>

        {sections.map((section, i) => (
          <Animated.View
            key={section.heading}
            entering={FadeInDown.delay(100 + i * 50).duration(350)}
            style={[styles.section, { borderBottomColor: border }]}
          >
            <View style={styles.sectionHead}>
              <View style={[styles.sectionDot, { backgroundColor: primary }]} />
              <Text style={[styles.sectionTitle, { color: foreground }]}>
                {section.heading}
              </Text>
            </View>
            <Text style={[styles.body, { color: muted }]}>{section.body}</Text>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 20 },
  hero: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  heroMeta: { fontSize: 12, marginTop: 6 },
  introCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 8,
  },
  section: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { fontSize: 16, fontWeight: '700', flex: 1 },
  body: { fontSize: 14, lineHeight: 22 },
});
