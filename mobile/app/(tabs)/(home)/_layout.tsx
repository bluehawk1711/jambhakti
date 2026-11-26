import { Stack } from 'expo-router';

export default function HomeLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name='index' />
      <Stack.Screen name='artists' />
      <Stack.Screen name='bhajans' />
      <Stack.Screen name='recent' />
      <Stack.Screen name='playlists' />
    </Stack>
  );
}
