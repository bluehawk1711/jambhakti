import { useColorScheme } from '@/hooks/useColorScheme';
import { ThemeProvider } from '@/providers/theme-provider';
import { AdMobProvider } from '@/providers/admob-provider';
import { PushProvider } from '@/providers/push-provider';
import { Colors } from '@/theme/colors';
import { AudioProvider } from '@/lib/player/AudioProvider';
import { osName } from 'expo-device';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import * as NavigationBar from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryProvider } from '@/providers/query-provider';
import { ToastProvider } from '@/components/ui/toast';
import { OfflinePlaybackToastBridge } from '@/components/OfflinePlaybackToastBridge';
import { PlaybackQueueToastBridge } from '@/components/PlaybackQueueToastBridge';
import { ForceUpdateModal } from '@/components/ForceUpdateModal';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PlayerBar } from '@/components/PlayerBar';
import { PlaybackErrorDialog } from '@/components/PlaybackErrorDialog';
import { TabBarVisibilityProvider } from '@/providers/tabbar-visibility';
import { initWidgets, destroyWidgets } from '@/lib/widgetBridge';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import { loadApiUrlOverride } from '@/lib/api/apiConfig';
import { I18nProvider } from '@/lib/i18n';
import 'react-native-reanimated';

SplashScreen.setOptions({
  duration: 200,
  fade: true,
});

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary fallbackTitle="App Error" fallbackMessage="The app encountered an unexpected error.">
        <I18nProvider>
          {/* Theme is a non-secret preference: AsyncStorage avoids a keystore
              read on every cold start (SecureStore was used here before). */}
          <ThemeProvider storage={AsyncStorage}>
            <QueryProvider>
              <PushProvider>
                <AdMobProvider>
                  <AudioProvider>
                    <TabBarVisibilityProvider>
                      <ToastProvider>
                        <RootNavigator />
                        <OfflinePlaybackToastBridge />
                        <PlaybackQueueToastBridge />
                      </ToastProvider>
                    </TabBarVisibilityProvider>
                  </AudioProvider>
                </AdMobProvider>
              </PushProvider>
            </QueryProvider>
          </ThemeProvider>
        </I18nProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const colorScheme = useColorScheme() || 'light';
  const fetchAppDetails = useConfigStore((s) => s.fetchAppDetails);

  useEffect(() => {
    loadApiUrlOverride().finally(() => {
      fetchAppDetails();
    });
  }, [fetchAppDetails]);

  useEffect(() => {
    if (Platform.OS === 'android') {
      // Icon contrast tracks the theme (background is edge-to-edge/transparent
      // on RN 0.86 — the screen's own background shows through).
      NavigationBar.setStyle(colorScheme === 'light' ? 'dark' : 'light');
    }
  }, [colorScheme]);

  useEffect(() => {
    initWidgets();
    return () => destroyWidgets();
  }, []);

  useEffect(() => {
    setBackgroundColorAsync(
      colorScheme === 'dark' ? Colors.dark.background : Colors.light.background
    );
  }, [colorScheme]);

  return (
    <>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} animated />

      <ForceUpdateModal />

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name='index' options={{ headerShown: false }} />
        <Stack.Screen name='onboarding' options={{ headerShown: false }} />
        <Stack.Screen name='auth' options={{ headerShown: false }} />
        <Stack.Screen name='auth/login' options={{ headerShown: false }} />
        <Stack.Screen name='auth/register' options={{ headerShown: false }} />
        <Stack.Screen name='auth/forgot-password' options={{ headerShown: false }} />
        <Stack.Screen name='(tabs)' options={{ headerShown: false }} />
        <Stack.Screen
          name='player'
          options={{
            headerShown: false,
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name='sheet'
          options={{
            headerShown: false,
            sheetGrabberVisible: true,
            sheetAllowedDetents: [0.4, 0.7, 1],
            contentStyle: {
              backgroundColor: isLiquidGlassAvailable()
                ? 'transparent'
                : colorScheme === 'dark'
                  ? Colors.dark.card
                  : Colors.light.card,
            },
            headerTransparent: Platform.OS === 'ios' ? true : false,
            headerLargeTitle: false,
            title: '',
            presentation:
              Platform.OS === 'ios'
                ? isLiquidGlassAvailable() && osName !== 'iPadOS'
                  ? 'formSheet'
                  : 'modal'
                : 'modal',
            sheetInitialDetentIndex: 0,
            headerStyle: {
              backgroundColor:
                Platform.OS === 'ios'
                  ? 'transparent'
                  : colorScheme === 'dark'
                    ? Colors.dark.card
                    : Colors.light.card,
            },
            headerBlurEffect: isLiquidGlassAvailable()
              ? undefined
              : colorScheme === 'dark'
                ? 'dark'
                : 'light',
          }}
        />
        <Stack.Screen name='album/[id]' options={{ headerShown: false }} />
        <Stack.Screen name='artist/[name]' options={{ headerShown: false }} />
        <Stack.Screen name='song/[id]' options={{ headerShown: false }} />
        <Stack.Screen name='deep-link' options={{ headerShown: false }} />
        <Stack.Screen name='terms' options={{ headerShown: false }} />
        <Stack.Screen name='privacy' options={{ headerShown: false }} />
        <Stack.Screen name='+not-found' />
      </Stack>

      {/* Global mini player — floats above every screen except the full
          player, auth, onboarding and other noise-prone routes. */}
      <PlayerBar />

      {/* Global playback error alert — Close (stop+clear) / Retry on any screen. */}
      <PlaybackErrorDialog />
    </>
  );
}
