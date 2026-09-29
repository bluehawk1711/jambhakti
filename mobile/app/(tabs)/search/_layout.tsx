import { Stack } from 'expo-router';
import { SearchProvider } from '@/providers/search-context';

function SearchLayoutContent() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name='index' />
    </Stack>
  );
}

export default function SearchLayout() {
  return (
    <SearchProvider>
      <SearchLayoutContent />
    </SearchProvider>
  );
}
