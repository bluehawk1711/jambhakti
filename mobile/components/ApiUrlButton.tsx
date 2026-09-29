import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useColor } from '@/hooks/useColor';
import { useToast } from '@/components/ui/toast';
import { Input } from '@/components/ui/input';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Link, Server } from 'lucide-react-native';
import {
  API_CONFIG,
  clearApiUrlOverride,
  getApiUrl,
  saveApiUrlOverride,
} from '@/lib/api/apiConfig';

export function ApiUrlButton() {
  const toast = useToast();
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const border = useColor('border');
  const input = useColor('input');

  if (!__DEV__) {
    return null;
  }

  const open = () => {
    setUrl(getApiUrl());
    setVisible(true);
  };

  const close = () => setVisible(false);

  const handleSave = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      toast.error('Invalid URL', 'API URL cannot be empty.');
      return;
    }
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      toast.error('Invalid URL', 'Must start with http:// or https://');
      return;
    }
    setSaving(true);
    try {
      await saveApiUrlOverride(trimmed);
      toast.success('API URL saved', 'New requests will use the updated URL.');
      close();
    } catch {
      toast.error('Error', 'Could not save API URL.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await clearApiUrlOverride();
      setUrl(API_CONFIG.baseUrl);
      toast.success('API URL reset', 'Using the default API URL.');
    } catch {
      toast.error('Error', 'Could not reset API URL.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.iconButton, { backgroundColor: card, borderColor: border }]}
        onPress={open}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Change API URL"
      >
        <Server size={22} color={foreground} />
      </TouchableOpacity>

      <BottomSheet visible={visible} onClose={close}>
        <Text style={[styles.modalTitle, { color: foreground }]}>API URL (Dev)</Text>
        <Input
          icon={Link}
          label="Base URL"
          value={url}
          onChangeText={setUrl}
          placeholder="http://192.168.x.x:8000/api.php"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          containerStyle={{ marginBottom: 4, marginHorizontal: 16 }}
        />
        <Text style={[styles.hint, { color: muted }]}>
          Default: {API_CONFIG.baseUrl}
        </Text>

        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[styles.resetButton, { backgroundColor: input, borderColor: border }]}
            onPress={handleReset}
            activeOpacity={0.7}
            accessibilityRole="button"
            disabled={saving}
          >
            <Text style={[styles.resetText, { color: foreground }]}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.saveButton,
              { backgroundColor: primary, shadowColor: primary },
              saving && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            activeOpacity={0.7}
            accessibilityRole="button"
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color={primaryForeground} />
            ) : (
              <Text style={[styles.saveText, { color: primaryForeground }]}>Save</Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    marginHorizontal: 24,
  },
  hint: {
    fontSize: 12,
    marginTop: 8,
    marginBottom: 16,
    marginHorizontal: 24,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  resetButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  resetText: {
    fontSize: 15,
    fontWeight: '500',
  },
  saveButton: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
