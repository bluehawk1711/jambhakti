import { useOnboarding } from '@/components/ui/onboarding';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { GRADIENTS, SPACING, TOUCH_TARGET } from '@/theme/globals';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import type { ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Headphones, Heart, Music } from 'lucide-react-native';

const { width } = Dimensions.get('window');

const ONBOARDING_STEPS = [
  {
    id: '1',
    titleKey: 'onboarding.welcome',
    descKey: 'onboarding.welcomeDesc',
    icon: Music,
  },
  {
    id: '2',
    titleKey: 'onboarding.bhajans',
    descKey: 'onboarding.bhajansDesc',
    icon: Headphones,
  },
  {
    id: '3',
    titleKey: 'onboarding.playlists',
    descKey: 'onboarding.playlistsDesc',
    icon: Heart,
  },
] as const;

type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 50 };

/**
 * Onboarding — one bold saffron gradient screen (same brand language as the
 * auth heroes), white type, translucent icon halo, inverted white CTA pill.
 */
export default function OnboardingScreen() {
  const { completeOnboarding } = useOnboarding();
  const [currentStep, setCurrentStep] = useState(0);
  const [scrollX] = useState(() => new Animated.Value(0));
  const flatListRef = useRef<FlatList<OnboardingStep>>(null);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const feedback = useHaptics();

  const primaryColor = useColor('primary');

  const handleNext = () => {
    feedback('tick');
    if (currentStep < ONBOARDING_STEPS.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentStep + 1 });
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = async () => {
    await completeOnboarding();
    router.replace('/auth');
  };

  const handleSkip = async () => {
    feedback('selection');
    await completeOnboarding();
    router.replace('/auth');
  };

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<OnboardingStep>[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setCurrentStep(viewableItems[0].index);
      }
    },
    []
  );

  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1;

  return (
    <View style={styles.container}>
      {/* Bold brand gradient fills the whole screen */}
      <LinearGradient
        colors={[GRADIENTS.brandDeep[1], GRADIENTS.brandDeep[0]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        {/* Skip */}
        <TouchableOpacity
          style={[styles.skipButton, { top: insets.top + SPACING.sm }]}
          onPress={handleSkip}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.skip')}
        >
          <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
        </TouchableOpacity>

        {/* Paged steps */}
        <Animated.FlatList
          ref={flatListRef}
          data={ONBOARDING_STEPS}
          horizontal
          pagingEnabled
          style={styles.pager}
          showsHorizontalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: false }
          )}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={VIEWABILITY_CONFIG}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <View
              style={[
                styles.stepPage,
                { width, paddingTop: insets.top + TOUCH_TARGET + SPACING.xl },
              ]}
            >
              {/* Translucent halo + solid white disc with a brand-colored icon */}
              <View style={styles.iconHalo}>
                <View style={[styles.iconCircle, { shadowColor: primaryColor }]}>
                  <item.icon size={58} color={primaryColor} strokeWidth={2.2} />
                </View>
              </View>

              <Text style={styles.stepTitle}>{t(item.titleKey)}</Text>
              <Text style={styles.stepDesc}>{t(item.descKey)}</Text>
            </View>
          )}
        />

        {/* Refined dots + inverted CTA */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>
          <View style={styles.paginationContainer}>
            {ONBOARDING_STEPS.map((_, index) => {
              const inputRange = [
                (index - 1) * width,
                index * width,
                (index + 1) * width,
              ];
              const dotWidth = scrollX.interpolate({
                inputRange,
                outputRange: [8, 24, 8],
                extrapolate: 'clamp',
              });
              const opacity = scrollX.interpolate({
                inputRange,
                outputRange: [0.35, 1, 0.35],
                extrapolate: 'clamp',
              });

              return (
                <Animated.View
                  key={index}
                  style={[styles.dot, { width: dotWidth, opacity }]}
                />
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.nextButton}
            onPress={handleNext}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isLastStep ? t('onboarding.getStarted') : t('onboarding.next')
            }
          >
            <Text style={styles.nextButtonText}>
              {isLastStep ? t('onboarding.getStarted') : t('onboarding.next')}
            </Text>
            <ArrowRight size={20} color={primaryColor} />
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  skipButton: {
    position: 'absolute',
    right: SPACING.md,
    zIndex: 10,
    minHeight: TOUCH_TARGET - 4,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  skipText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  pager: {
    flex: 1,
  },
  stepPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  iconHalo: {
    width: 208,
    height: 208,
    borderRadius: 104,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  iconCircle: {
    width: 148,
    height: 148,
    borderRadius: 74,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  stepDesc: {
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    maxWidth: 320,
  },
  footer: {
    paddingHorizontal: SPACING.lg,
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
    backgroundColor: '#FFFFFF',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 28,
    gap: SPACING.sm,
    backgroundColor: '#FFFFFF',
    // Brand-tinted shadow, never pure black on a brand surface.
    shadowColor: '#7A2E00',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  nextButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FF6B00',
  },
});
