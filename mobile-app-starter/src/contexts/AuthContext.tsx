// SynergySign Mobile - Auth Context
// Provides authentication state and methods throughout the app

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api, User, SignupData, LoginData } from '../services/api';

// Types
interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  login: (data: LoginData) => Promise<void>;
  signup: (data: SignupData) => Promise<void>;
  logout: () => Promise<void>;
  verifyEmail: (code: string) => Promise<void>;
  clearError: () => void;
  refreshUser: () => Promise<void>;
}

// Create context
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Provider component
interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
    error: null,
  });

  // Check for existing session on mount
  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await api.getToken();
      const userDataStr = await SecureStore.getItemAsync('userData');

      if (token && userDataStr) {
        const user = JSON.parse(userDataStr) as User;
        setState({
          user,
          isLoading: false,
          isAuthenticated: true,
          error: null,
        });
      } else {
        setState({
          user: null,
          isLoading: false,
          isAuthenticated: false,
          error: null,
        });
      }
    } catch (error) {
      console.error('Auth status check failed:', error);
      setState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
    }
  };

  const login = useCallback(async (data: LoginData) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await api.login(data);

      if (response.accessToken) {
        await api.setToken(response.accessToken);
        await SecureStore.setItemAsync('userData', JSON.stringify(response.user));

        setState({
          user: response.user,
          isLoading: false,
          isAuthenticated: true,
          error: null,
        });
      } else {
        throw new Error('Login failed - no token received');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Login failed';
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: errorMessage,
      }));
      throw new Error(errorMessage);
    }
  }, []);

  const signup = useCallback(async (data: SignupData) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await api.signup(data);

      if (response.user) {
        // After signup, automatically log in
        await login({ email: data.email, password: data.password });
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Signup failed';
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: errorMessage,
      }));
      throw new Error(errorMessage);
    }
  }, [login]);

  const logout = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoading: true }));

    try {
      await api.clearAuth();
      setState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
    } catch (error) {
      console.error('Logout error:', error);
      // Still clear local state even if server call fails
      setState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
    }
  }, []);

  const verifyEmail = useCallback(async (code: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      await api.verifyEmail(code);

      // Update user state to reflect verified status using functional update
      setState((prev) => {
        if (prev.user) {
          const updatedUser = { ...prev.user, verified: true };
          // Save updated user to secure storage
          SecureStore.setItemAsync('userData', JSON.stringify(updatedUser));
          return {
            ...prev,
            user: updatedUser,
            isLoading: false,
          };
        }
        return { ...prev, isLoading: false };
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Verification failed';
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: errorMessage,
      }));
      throw new Error(errorMessage);
    }
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  const refreshUser = useCallback(async () => {
    await checkAuthStatus();
  }, []);

  const value: AuthContextValue = {
    ...state,
    login,
    signup,
    logout,
    verifyEmail,
    clearError,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook to use auth context
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Export types
export type { AuthState, AuthContextValue };
