import { Stack } from 'expo-router';
import { View } from 'react-native';
import { PlayerBar } from '@/components/PlayerBar';

export default function HomeLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name='index' />
      </Stack>
      <PlayerBar />
    </View>
  );
}
