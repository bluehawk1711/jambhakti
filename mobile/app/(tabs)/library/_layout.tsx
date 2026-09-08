import { Stack } from 'expo-router';
import { View } from 'react-native';

export default function LibraryLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name='index' />
      </Stack>
    </View>
  );
}
