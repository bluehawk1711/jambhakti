import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

export function OfflineScreen() {
  const primaryColor = useColor('primary');
  const mutedColor = useColor('mutedForeground');
  const backgroundColor = useColor('background');

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <Ionicons name="wifi-outline" size={100} color={mutedColor} />
      <Text variant="title" style={styles.title}>
        No Internet Connection
      </Text>
      <Text variant="body" style={[styles.subtitle, { color: mutedColor }]}>
        Please check your network settings and try again.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
});
