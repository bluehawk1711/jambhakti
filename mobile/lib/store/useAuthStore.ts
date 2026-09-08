import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface User {
  id: string;
  name: string;
  email: string;
}

interface AuthState {
  user: User | null;
  userId: string | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: User, token: string) => void;
  register: (user: User, token: string) => void;
  logout: () => void;
  setUser: (user: User) => void;
  setUserId: (userId: string) => void;
  setUserName: (name: string) => void;
  setUserEmail: (email: string) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      userId: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      login: (user, token) =>
        set({ user, token, userId: user.id, isAuthenticated: true, isLoading: false }),
      register: (user, token) =>
        set({ user, token, userId: user.id, isAuthenticated: true, isLoading: false }),
      logout: () =>
        set({ user: null, userId: null, token: null, isAuthenticated: false, isLoading: false }),
      setUser: (user) => set({ user }),
      setUserId: (userId) => set({ userId }),
      setUserName: (name) => set((state) => ({ user: state.user ? { ...state.user, name } : null })),
      setUserEmail: (email) => set((state) => ({ user: state.user ? { ...state.user, email } : null })),
      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
