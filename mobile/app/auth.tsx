import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { api } from '@/lib/api/apiMethods';
import { useColor } from '@/hooks/useColor';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

export default function AuthScreen() {
  const [activeTab, setActiveTab] = useState('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login, register, setUserId, setUserName, setUserEmail } = useAuthStore();
  const primaryColor = useColor('primary');
  const mutedColor = useColor('mutedForeground');
  const backgroundColor = useColor('background');

  const handleLogin = async () => {
    if (!loginEmail || !loginPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.login(loginEmail, loginPassword);
      if (result.success) {
        login(result.data.user, result.data.token);
        router.replace('/(tabs)/(home)');
      } else {
        Alert.alert('Login Failed', result.message || 'Invalid credentials');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!registerName || !registerEmail || !registerPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.register(registerName, registerEmail, registerPassword);
      if (result.success) {
        register(result.data.user, result.data.token);
        router.replace('/(tabs)/(home)');
      } else {
        Alert.alert('Registration Failed', result.message || 'Registration failed');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <View style={styles.header}>
        <Ionicons name="musical-notes" size={80} color={primaryColor} />
        <Text variant="title" style={styles.title}>
          Jambhakti
        </Text>
        <Text variant="body" style={[styles.subtitle, { color: mutedColor }]}>
          Divine Music for Your Soul
        </Text>
      </View>

      <Tabs value={activeTab} onValueChange={setActiveTab} style={styles.tabs}>
        <TabsList style={styles.tabsList}>
          <TabsTrigger value="login" style={styles.tabsTrigger}>
            Login
          </TabsTrigger>
          <TabsTrigger value="register" style={styles.tabsTrigger}>
            Register
          </TabsTrigger>
        </TabsList>

        <TabsContent value="login" style={styles.tabContent}>
          <View style={styles.form}>
            <Input
              placeholder="Email"
              value={loginEmail}
              onChangeText={setLoginEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              placeholder="Password"
              value={loginPassword}
              onChangeText={setLoginPassword}
              secureTextEntry
            />
            <Button
              onPress={handleLogin}
              disabled={isLoading}
              style={styles.button}
            >
              {isLoading ? <Spinner size="sm" /> : 'Login'}
            </Button>
          </View>
        </TabsContent>

        <TabsContent value="register" style={styles.tabContent}>
          <View style={styles.form}>
            <Input
              placeholder="Full Name"
              value={registerName}
              onChangeText={setRegisterName}
            />
            <Input
              placeholder="Email"
              value={registerEmail}
              onChangeText={setRegisterEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              placeholder="Password"
              value={registerPassword}
              onChangeText={setRegisterPassword}
              secureTextEntry
            />
            <Button
              onPress={handleRegister}
              disabled={isLoading}
              style={styles.button}
            >
              {isLoading ? <Spinner size="sm" /> : 'Create Account'}
            </Button>
          </View>
        </TabsContent>
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    marginTop: 8,
  },
  tabs: {
    width: '100%',
  },
  tabsList: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  tabsTrigger: {
    flex: 1,
  },
  tabContent: {
    width: '100%',
  },
  form: {
    gap: 16,
  },
  button: {
    marginTop: 8,
  },
});
