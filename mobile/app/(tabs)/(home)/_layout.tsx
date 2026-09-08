import { Stack } from 'expo-router';
import { Platform, useColorScheme, View } from 'react-native';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useColor } from '@/hooks/useColor';
import { Text } from '@/components/ui/text';
import { PlayerBar } from '@/components/PlayerBar';

export default function HomeLayout() {
  const theme = useColorScheme();
  const text = useColor('text');
  const background = useColor('background');

  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerLargeTitle: true,
          headerLargeTitleShadowVisible: false,
          headerTransparent: true,
          headerTintColor: text,
          headerBlurEffect: isLiquidGlassAvailable()
            ? undefined
            : theme === 'dark'
              ? 'systemMaterialDark'
              : 'systemMaterialLight',
          headerStyle: {
            backgroundColor: isLiquidGlassAvailable()
              ? 'transparent'
              : background,
          },
        }}
      >
        <Stack.Screen
          name='index'
          options={{
            title: 'Home',
            headerTitle: () =>
              Platform.OS === 'android' ? (
                <Text variant='heading'>Home</Text>
              ) : undefined,
          }}
        />
      </Stack>
      <PlayerBar />
    </View>
  );
}
