import { api } from '@/lib/api/apiMethods';
import { useColor } from '@/hooks/useColor';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const mutedForeground = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  const handleResetPassword = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.forgotPassword(email);
      if (String(result.success) === '1') {
        setSent(true);
      } else {
        Alert.alert('Error', result.msg || 'Could not send reset email');
      }
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Network error. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (sent) {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={foreground} />
        </TouchableOpacity>

        <View style={styles.successContainer}>
          <View style={[styles.successIcon, { backgroundColor: card, borderColor: primary + '40' }]}>
            <Ionicons name="mail-open-outline" size={48} color={primary} />
          </View>
          <Text style={[styles.successTitle, { color: foreground }]}>Check your email</Text>
          <Text style={[styles.successText, { color: mutedForeground }]}>
            We've sent a password reset link to{'\n'}
            <Text style={{ fontWeight: '600', color: foreground }}>{email}</Text>
          </Text>
          <TouchableOpacity
            style={[styles.backToLoginButton, { backgroundColor: primary }]}
            onPress={() => router.replace('/auth/login')}
          >
            <Text style={styles.backToLoginText}>Back to Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Back Button */}
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={24} color={foreground} />
      </TouchableOpacity>

      {/* Icon */}
      <View style={styles.iconContainer}>
        <View style={[styles.iconCircle, { backgroundColor: primary, shadowColor: primary }]}>
          <Ionicons name="key-outline" size={40} color="#FFFFFF" />
        </View>
      </View>

      {/* Title */}
      <Text style={[styles.title, { color: foreground }]}>Forgot Password?</Text>
      <Text style={[styles.subtitle, { color: mutedForeground }]}>
        Enter your email address and we'll send you a link to reset your password.
      </Text>

      {/* Form */}
      <View style={styles.form}>
        <View style={[styles.inputContainer, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="mail-outline" size={20} color={mutedForeground} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: foreground }]}
            placeholder="Email address"
            placeholderTextColor={mutedForeground}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoFocus
          />
        </View>
      </View>

      {/* Reset Button */}
      <TouchableOpacity
        style={[styles.resetButton, { backgroundColor: primary, shadowColor: primary }, isLoading && styles.resetButtonDisabled]}
        onPress={handleResetPassword}
        disabled={isLoading}
        activeOpacity={0.8}
      >
        <Text style={styles.resetButtonText}>
          {isLoading ? 'Sending...' : 'Send Reset Link'}
        </Text>
      </TouchableOpacity>

      {/* Back to Login */}
      <View style={styles.signInContainer}>
        <Text style={[styles.signInText, { color: mutedForeground }]}>Remember your password? </Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={[styles.signInLink, { color: primary }]}>Sign in</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  backButton: {
    marginTop: 60,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 32,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 40,
    paddingHorizontal: 16,
  },
  form: {
    gap: 16,
    marginBottom: 24,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
  },
  resetButton: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  resetButtonDisabled: {
    opacity: 0.7,
  },
  resetButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInText: {
    fontSize: 14,
  },
  signInLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 80,
  },
  successIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  successText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  backToLoginButton: {
    marginTop: 16,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 28,
  },
  backToLoginText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
