import { useAuthStore } from '@/lib/store/useAuthStore';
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

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { register } = useAuthStore();

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const mutedForeground = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  const handleRegister = async () => {
    if (!name || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (name.trim().length < 2) {
      Alert.alert('Error', 'Name must be at least 2 characters');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setIsLoading(true);
    try {
      // Backend: user_register -> { user_id, name, email, msg, success: "1" }
      const result = await api.register(name, email, password);
      if (String(result.success) === '1' && result.user_id) {
        register(
          {
            id: String(result.user_id),
            name: result.name || name,
            email: result.email || email,
          },
          String(result.user_id) // backend has no token; use user_id as session key
        );
        router.replace('/(tabs)/(home)');
      } else {
        Alert.alert('Registration Failed', result.msg || 'Registration failed');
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
          <Ionicons name="person-add" size={40} color="#FFFFFF" />
        </View>
      </View>

      {/* Title */}
      <Text style={[styles.title, { color: foreground }]}>Create Your Account</Text>

      {/* Form */}
      <View style={styles.form}>
        {/* Name Input */}
        <View style={[styles.inputContainer, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="person-outline" size={20} color={mutedForeground} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: foreground }]}
            placeholder="Full Name"
            placeholderTextColor={mutedForeground}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />
        </View>

        {/* Email Input */}
        <View style={[styles.inputContainer, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="mail-outline" size={20} color={mutedForeground} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: foreground }]}
            placeholder="Email"
            placeholderTextColor={mutedForeground}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        {/* Password Input */}
        <View style={[styles.inputContainer, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="lock-closed-outline" size={20} color={mutedForeground} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: foreground }]}
            placeholder="Password"
            placeholderTextColor={mutedForeground}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            style={styles.eyeIcon}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={mutedForeground}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Sign Up Button */}
      <TouchableOpacity
        style={[styles.signUpButton, { backgroundColor: primary, shadowColor: primary }, isLoading && styles.signUpButtonDisabled]}
        onPress={handleRegister}
        disabled={isLoading}
        activeOpacity={0.8}
      >
        <Text style={styles.signUpButtonText}>
          {isLoading ? 'Creating account...' : 'Sign up'}
        </Text>
      </TouchableOpacity>

      {/* Sign In Link */}
      <View style={styles.signInContainer}>
        <Text style={[styles.signInText, { color: mutedForeground }]}>Already have an account? </Text>
        <TouchableOpacity onPress={() => router.push('/auth/login')}>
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
    marginBottom: 40,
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
  eyeIcon: {
    padding: 4,
  },
  signUpButton: {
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
  signUpButtonDisabled: {
    opacity: 0.7,
  },
  signUpButtonText: {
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
});
