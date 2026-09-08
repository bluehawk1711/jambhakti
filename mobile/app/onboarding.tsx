import { Onboarding, OnboardingStep } from '@/components/ui/onboarding';
import { useOnboarding } from '@/components/ui/onboarding';
import { useColor } from '@/hooks/useColor';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: '1',
    title: 'Welcome to Jambhakti',
    description:
      'Discover the divine world of Jain devotional music. Listen to bhajans, aartis, and mantras anytime, anywhere.',
    icon: (
      <View style={{ alignItems: 'center' }}>
        <Ionicons name="musical-notes" size={100} color="#FF9500" />
      </View>
    ),
  },
  {
    id: '2',
    title: 'Explore Sacred Music',
    description:
      'Browse through our vast collection of devotional songs organized by category, artist, and language.',
    icon: (
      <View style={{ alignItems: 'center' }}>
        <Ionicons name="search" size={100} color="#34C759" />
      </View>
    ),
  },
  {
    id: '3',
    title: 'Create Your Devotion',
    description:
      'Save your favorite bhajans, create custom playlists, and share the divine music with your family and friends.',
    icon: (
      <View style={{ alignItems: 'center' }}>
        <Ionicons name="heart" size={100} color="#FF2D92" />
      </View>
    ),
  },
  {
    id: '4',
    title: 'Begin Your Journey',
    description:
      'Start listening now and feel the divine presence in every note. Jai Jinendra!',
    icon: (
      <View style={{ alignItems: 'center' }}>
        <Ionicons name="play-circle" size={100} color="#007AFF" />
      </View>
    ),
  },
];

export default function OnboardingScreen() {
  const { completeOnboarding } = useOnboarding();
  const primaryColor = useColor('primary');

  const handleComplete = async () => {
    await completeOnboarding();
    router.replace('/(tabs)/(home)');
  };

  const handleSkip = async () => {
    await completeOnboarding();
    router.replace('/(tabs)/(home)');
  };

  return (
    <Onboarding
      steps={ONBOARDING_STEPS}
      onComplete={handleComplete}
      onSkip={handleSkip}
      showSkip={true}
      showProgress={true}
      swipeEnabled={true}
      primaryButtonText="Get Started"
      skipButtonText="Skip"
      nextButtonText="Next"
      backButtonText="Back"
    />
  );
}
