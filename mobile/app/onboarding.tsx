import { useOnboarding } from '@/components/ui/onboarding';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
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
    title: 'Welcome to',
    highlight: 'Jambhakti',
    description: 'Your gateway to divine Jain devotional music',
    icon: Music,
  },
  {
    id: '2',
    title: 'Listen to the best',
    highlight: 'bhajans',
    description: 'Every day with Jambhakti now!',
    icon: Headphones,
  },
  {
    id: '3',
    title: 'Create your',
    highlight: 'playlists',
    description: 'Save favorites and share with family',
    icon: Heart,
  },
];

type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 50 };

export default function OnboardingScreen() {
  const { completeOnboarding } = useOnboarding();
  const [currentStep, setCurrentStep] = useState(0);
  const [scrollX] = useState(() => new Animated.Value(0));
  const flatListRef = useRef<FlatList<OnboardingStep>>(null);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const feedback = useHaptics();

  const backgroundColor = useColor('background');
  const foregroundColor = useColor('foreground');
  const primaryColor = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const mutedColor = useColor('mutedForeground');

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

  return (
    <View style={[styles.container, { backgroundColor }]}>
      {/* Skip Button */}
      <TouchableOpacity
        style={[styles.skipButton, { top: insets.top + 12 }]}
        onPress={handleSkip}
        accessibilityRole="button"
        accessibilityLabel={t('onboarding.skip')}
      >
        <Text style={[styles.skipText, { color: mutedColor }]}>{t('onboarding.skip')}</Text>
      </TouchableOpacity>

      {/* Onboarding Content */}
      <Animated.FlatList
        ref={flatListRef}
        data={ONBOARDING_STEPS}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <View style={[styles.stepContainer, { width }]}>
            {/* Circular Background with Icon */}
            <View style={[styles.iconContainer, { backgroundColor: primaryColor + '20' }]}>
              <View style={[styles.iconCircle, { backgroundColor: primaryColor, shadowColor: primaryColor }]}>
                <item.icon size={60} color={primaryForeground} />
              </View>
            </View>

            {/* Text Content */}
            <View style={styles.textContainer}>
              <Text style={[styles.title, { color: foregroundColor }]}>
                {item.title}{' '}
                <Text style={{ color: primaryColor }}>{item.highlight}</Text>
              </Text>
              <Text style={[styles.description, { color: mutedColor }]}>
                {item.description}
              </Text>
            </View>
          </View>
        )}
      />

      {/* Pagination Dots */}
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
            outputRange: [0.3, 1, 0.3],
            extrapolate: 'clamp',
          });

          return (
            <Animated.View
              key={index}
              style={[
                styles.dot,
                {
                  width: dotWidth,
                  backgroundColor: primaryColor,
                  opacity,
                },
              ]}
            />
          );
        })}
      </View>

      {/* Next Button */}
      <TouchableOpacity
        style={[styles.nextButton, { backgroundColor: primaryColor }]}
        onPress={handleNext}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={
          currentStep === ONBOARDING_STEPS.length - 1
            ? t('onboarding.getStarted')
            : t('onboarding.next')
        }
      >
        <Text style={[styles.nextButtonText, { color: primaryForeground }]}>
          {currentStep === ONBOARDING_STEPS.length - 1
            ? t('onboarding.getStarted')
            : t('onboarding.next')}
        </Text>
        <ArrowRight size={20} color={primaryForeground} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  skipButton: {
    position: 'absolute',
    right: 20,
    zIndex: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  skipText: {
    fontSize: 16,
    fontWeight: '500',
  },
  stepContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  iconContainer: {
    width: 220,
    height: 220,
    borderRadius: 110,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 60,
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  textContainer: {
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 36,
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 40,
    marginBottom: 60,
    height: 56,
    borderRadius: 28,
    gap: 8,
  },
  nextButtonText: {
    fontSize: 18,
    fontWeight: '600',
  },
});
