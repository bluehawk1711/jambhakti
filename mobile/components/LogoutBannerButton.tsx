import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { LogOut } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { Text } from '@/components/ui/text';

interface LogoutBannerButtonProps {
  label: string;
  onPress: () => void;
  /**
   * Horizontal inset in dp. Defaults to 20 for screens whose ScrollView has
   * no horizontal padding; pass 0 when the container already pads — the
   * banner would otherwise sit deeper than the cards above it.
   */
  inset?: number;
}

/**
 * Full-width outlined destructive "Log out" banner shared by Profile and
 * Settings. Kept separate so neither screen grows past the 500-line cap and
 * the destructive treatment stays identical in both places.
 */
export function LogoutBannerButton({
  label,
  onPress,
  inset,
}: LogoutBannerButtonProps) {
  const destructive = useColor('destructive');

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { borderColor: `${destructive}59`, marginHorizontal: inset ?? 20 },
      ]}
      // Haptics belong to the caller — both screens already fire one in
      // handleLogout, and a second tick here reads as a double-tap.
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <LogOut size={18} color={destructive} />
      <Text variant="body" style={[styles.label, { color: destructive }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
});
