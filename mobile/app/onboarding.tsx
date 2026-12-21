import { useOnboarding } from '@/components/ui/onboarding';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { GRADIENTS, RADIUS, SPACING, TOUCH_TARGET } from '@/theme/globals';
import { router, type Href } from 'expo-router';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { setPendingDeepLink, takePendingDeepLink } from '@/lib/pendingDeepLink';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Clock3,
  Heart,
  ListMusic,
  Mic2,
  Music2,
  Sparkles,
} from 'lucide-react-native';

const ONBOARDING_STEPS = [
  {
    id: 'listen',
    eyebrowKey: 'onboarding.eyebrowListen',
    titleKey: 'onboarding.welcome',
    descKey: 'onboarding.welcomeDesc',
    features: [
      { icon: Music2, labelKey: 'onboarding.featureAll' },
      { icon: Mic2, labelKey: 'onboarding.featureArtists' },
    ],
  },
  {
    id: 'library',
    eyebrowKey: 'onboarding.eyebrowYours',
    titleKey: 'onboarding.library',
    descKey: 'onboarding.libraryDesc',
    features: [
      { icon: Heart, labelKey: 'onboarding.featureFavourites' },
      { icon: ListMusic, labelKey: 'onboarding.featurePlaylists' },
      { icon: Clock3, labelKey: 'onboarding.featureRecent' },
    ],
  },
] as const;

type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 60 };

/**
 * Two-step welcome. The old three-page version repeated the same icon-halo
 * layout and never explained what the app actually gives you. This version
 * leads with the catalogue, then the personal library, on a calmer warm
 * surface with one saffron stage instead of a full-screen orange wash.
 */
export default function OnboardingScreen() {
  const { completeOnboarding } = useOnboarding();
  const { width } = useWindowDimensions();
  const [currentStep, setCurrentStep] = useState(0);
  const flatListRef = useRef<FlatList<OnboardingStep>>(null);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const feedback = useHaptics();

  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');

  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1;

  const finish = useCallback(async () => {
    await completeOnboarding();
    const pending = takePendingDeepLink();
    if (pending && useAuthStore.getState().userId) {
      router.replace(pending as unknown as Href);
      return;
    }
    if (pending) setPendingDeepLink(pending);
    router.replace('/auth');
  }, [completeOnboarding]);

  const handleNext = () => {
    feedback('tick');
    if (currentStep < ONBOARDING_STEPS.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentStep + 1, animated: true });
    } else {
      void finish();
    }
  };

  const handleSkip = () => {
    feedback('selection');
    void finish();
  };

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<OnboardingStep>[] }) => {
      if (viewableItems[0]?.index != null) {
        setCurrentStep(viewableItems[0].index);
      }
    },
    []
  );

  const renderStage = (index: number) => {
    if (index === 0) {
      return (
        <LinearGradient
          colors={[GRADIENTS.brand[1], GRADIENTS.brand[0], '#9A2E00']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.stage}
        >
          <View style={styles.stageGlow} />
          <View style={styles.heroDisc}>
            <Music2 size={54} color="#FFFFFF" strokeWidth={1.8} />
          </View>
          <View style={[styles.floatPill, styles.floatPillTop]}>
            <Music2 size={14} color="#7A2E00" />
            <Text style={styles.floatPillText}>
              {t('onboarding.featureAll', 'All bhajans')}
            </Text>
          </View>
          <View style={[styles.floatPill, styles.floatPillBottom]}>
            <Mic2 size={14} color="#7A2E00" />
            <Text style={styles.floatPillText}>
              {t('onboarding.featureArtists', 'Artists & albums')}
            </Text>
          </View>
        </LinearGradient>
      );
    }

    return (
      <View style={[styles.stage, styles.stageLibrary, { backgroundColor: card, borderColor: border }]}>
        <View style={[styles.libraryHeader, { backgroundColor: `${primary}18` }]}>
          <Sparkles size={15} color={primary} />
          <Text style={[styles.libraryHeaderText, { color: primary }]}>
            {t('onboarding.madeForYou', 'MADE FOR YOU')}
          </Text>
        </View>

        <View style={styles.featureStack}>
          {ONBOARDING_STEPS[1].features.map((feature, featureIndex) => (
            <View
              key={feature.labelKey}
              style={[
                styles.featureCard,
                { borderColor: border, backgroundColor: background },
                featureIndex === 1 && styles.featureCardOffset,
              ]}
            >
              <View style={[styles.featureIcon, { backgroundColor: `${primary}18` }]}>
                <feature.icon size={18} color={primary} />
              </View>
              <Text style={[styles.featureLabel, { color: foreground }]}>
                {t(feature.labelKey)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Warm ambient light — colour without a full-screen gradient wash. */}
      <View
        pointerEvents="none"
        style={[styles.ambientOrb, { backgroundColor: `${primary}16` }]}
      />

      <View style={[styles.topBar, { paddingTop: insets.top + SPACING.sm }]}>
        <View style={styles.brand}>
          <LinearGradient colors={GRADIENTS.brandDeep} style={styles.brandMark}>
            <Image
              source={require('../assets/images/monochrome-icon.png')}
              style={styles.brandMonogram}
              contentFit="contain"
              accessibilityLabel="Jambh Bhakti"
            />
          </LinearGradient>
          <Text style={[styles.brandName, { color: foreground }]}>Jambh Bhakti</Text>
        </View>

        <TouchableOpacity
          onPress={handleSkip}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.skip')}
          hitSlop={12}
          style={styles.skipButton}
        >
          <Text style={[styles.skipText, { color: muted }]}>
            {t('onboarding.skip')}
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatListRef}
        data={ONBOARDING_STEPS}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        keyExtractor={(item) => item.id}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        style={styles.pager}
        renderItem={({ item, index }) => (
          <View style={{ width }}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.page}
            >
              {renderStage(index)}

              <View style={styles.copy}>
                <Text style={[styles.eyebrow, { color: primary }]}>
                  {t(item.eyebrowKey)}
                </Text>
                <Text style={[styles.title, { color: foreground }]}>
                  {t(item.titleKey)}
                </Text>
                <Text style={[styles.description, { color: muted }]}>
                  {t(item.descKey)}
                </Text>
              </View>
            </ScrollView>
          </View>
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>
        <View style={styles.dots} accessibilityElementsHidden>
          {ONBOARDING_STEPS.map((step, index) => (
            <View
              key={step.id}
              style={[
                styles.dot,
                {
                  backgroundColor: index === currentStep ? primary : border,
                  width: index === currentStep ? 26 : 8,
                },
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          onPress={handleNext}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={
            isLastStep ? t('onboarding.getStarted') : t('onboarding.next')
          }
          style={[styles.nextButton, { backgroundColor: primary }]}
        >
          <Text style={[styles.nextButtonText, { color: primaryFg }]}>
            {isLastStep ? t('onboarding.getStarted') : t('onboarding.next')}
          </Text>
          <ArrowRight size={20} color={primaryFg} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  ambientOrb: {
    position: 'absolute',
    top: -120,
    right: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMonogram: {
    width: 22,
    height: 22,
    tintColor: '#FFFFFF',
  },
  brandName: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  skipButton: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  pager: {
    flex: 1,
  },
  page: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 8,
    justifyContent: 'center',
  },
  stage: {
    height: 292,
    borderRadius: 30,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7A2E00',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 10,
  },
  stageGlow: {
    position: 'absolute',
    top: -70,
    right: -60,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  heroDisc: {
    width: 142,
    height: 142,
    borderRadius: 71,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.26)',
  },
  floatPill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: '#FFF8F1',
    shadowColor: '#5A1E00',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  floatPillTop: {
    top: 36,
    left: 22,
  },
  floatPillBottom: {
    bottom: 34,
    right: 18,
  },
  floatPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A1E00',
  },
  stageLibrary: {
    borderWidth: 1,
    justifyContent: 'flex-start',
    paddingTop: 22,
    paddingHorizontal: 24,
    shadowOpacity: 0.08,
  },
  libraryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginBottom: 24,
  },
  libraryHeaderText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  featureStack: {
    width: '100%',
    gap: 10,
    paddingHorizontal: 4,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  featureCardOffset: {
    marginLeft: 22,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  copy: {
    paddingTop: 28,
    paddingHorizontal: 4,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.7,
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
    maxWidth: 360,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 14,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginBottom: 20,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  nextButton: {
    minHeight: 56,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
