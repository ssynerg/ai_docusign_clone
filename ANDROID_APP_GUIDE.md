# Android App Development Guide for SynergySign

This guide provides everything you need to quickly create an Android app for the SynergySign platform. We cover multiple approaches from fastest to most customizable.

## 🚀 Quick Start Options

| Approach | Development Time | Pros | Cons |
|----------|------------------|------|------|
| **React Native/Expo** | 1-2 weeks | Fast, shared codebase with iOS, familiar React patterns | Larger app size |
| **Flutter** | 2-3 weeks | Great performance, beautiful UI, single codebase | Different language (Dart) |
| **Native Kotlin** | 4-6 weeks | Best performance, native feel | Longer development, Android only |
| **WebView Wrapper** | 2-3 days | Fastest option | Limited native functionality |

---

## 📱 Option 1: React Native with Expo (Recommended for Speed)

This is the **fastest approach** if you're familiar with React/JavaScript since the web app already uses React.

### Prerequisites
```bash
# Install Node.js 18+ and npm/yarn
# Install Expo CLI
npm install -g expo-cli

# Install Android Studio for emulator
# Download from: https://developer.android.com/studio
```

### Quick Setup (5 minutes)
```bash
# Create new Expo project
npx create-expo-app SynergySignMobile --template blank-typescript
cd SynergySignMobile

# Install required dependencies
npx expo install @react-navigation/native @react-navigation/native-stack
npx expo install react-native-screens react-native-safe-area-context
npx expo install expo-secure-store
npx expo install expo-document-picker
npx expo install react-native-pdf
npx expo install @react-native-async-storage/async-storage
npm install axios react-hook-form zod @hookform/resolvers
```

### Project Structure
```
SynergySignMobile/
├── app/                          # Expo Router (file-based routing)
│   ├── (auth)/                   # Auth screens
│   │   ├── login.tsx
│   │   └── signup.tsx
│   ├── (tabs)/                   # Main app tabs
│   │   ├── _layout.tsx
│   │   ├── index.tsx             # Dashboard
│   │   ├── documents.tsx         # Document list
│   │   └── profile.tsx           # User profile
│   ├── documents/
│   │   ├── [id].tsx              # Document detail
│   │   └── upload.tsx            # Upload document
│   └── _layout.tsx               # Root layout
├── components/                   # Reusable components
│   ├── DocumentCard.tsx
│   ├── SignatureCanvas.tsx
│   └── PDFViewer.tsx
├── services/                     # API services
│   ├── api.ts                    # API client
│   ├── auth.ts                   # Auth service
│   └── documents.ts              # Document service
├── hooks/                        # Custom hooks
│   ├── useAuth.ts
│   └── useDocuments.ts
├── contexts/                     # React contexts
│   └── AuthContext.tsx
└── types/                        # TypeScript types
    └── index.ts
```

### Core API Service (`services/api.ts`)
```typescript
import axios, { AxiosInstance, AxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';

// Configuration - Update with your server URL
const API_BASE_URL = __DEV__ 
  ? 'http://10.0.2.2:3000/api'  // Android Emulator localhost
  : 'https://your-production-url.com/api';

class ApiService {
  private client: AxiosInstance;
  private accessToken: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      async (config) => {
        if (!this.accessToken) {
          this.accessToken = await SecureStore.getItemAsync('accessToken');
        }
        if (this.accessToken) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired - clear and redirect to login
          await this.logout();
        }
        return Promise.reject(error);
      }
    );
  }

  async setToken(token: string) {
    this.accessToken = token;
    await SecureStore.setItemAsync('accessToken', token);
  }

  async logout() {
    this.accessToken = null;
    await SecureStore.deleteItemAsync('accessToken');
  }

  // Auth endpoints
  async login(email: string, password: string) {
    const response = await this.client.post('/auth/callback/credentials', {
      email,
      password,
    });
    return response.data;
  }

  async signup(data: SignupData) {
    const response = await this.client.post('/auth/signup', data);
    return response.data;
  }

  // Document endpoints
  async getDocuments(params?: DocumentQueryParams) {
    const response = await this.client.get('/documents', { params });
    return response.data;
  }

  async getDocument(id: string) {
    const response = await this.client.get(`/documents/${id}`);
    return response.data;
  }

  async uploadDocument(formData: FormData) {
    const response = await this.client.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async getSecureUrl(documentId: string) {
    const response = await this.client.get(`/documents/${documentId}/secure-url`);
    return response.data;
  }

  // Dashboard
  async getDashboardStats() {
    const response = await this.client.get('/dashboard/stats');
    return response.data;
  }

  // Signers
  async addSigners(documentId: string, signers: SignerData[]) {
    const response = await this.client.post(`/documents/${documentId}/signers`, { signers });
    return response.data;
  }

  async signDocument(documentId: string, signatureData: SignatureData) {
    const response = await this.client.post(`/documents/${documentId}/sign`, signatureData);
    return response.data;
  }

  get instance() {
    return this.client;
  }
}

export const api = new ApiService();

// Types
interface SignupData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName?: string;
  referralCode?: string;
}

interface DocumentQueryParams {
  status?: string;
  query?: string;
  page?: number;
  limit?: number;
  archived?: boolean;
}

interface SignerData {
  email: string;
  name: string;
  order?: number;
}

interface SignatureData {
  fieldId: string;
  signatureImage: string; // Base64 encoded
}
```

### Auth Context (`contexts/AuthContext.tsx`)
```typescript
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api } from '../services/api';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'SENDER' | 'SIGNER' | 'ADMIN';
  subscription?: {
    tier: string;
    status: string;
  };
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: SignupFormData) => Promise<void>;
  logout: () => Promise<void>;
}

interface SignupFormData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await SecureStore.getItemAsync('accessToken');
      const userData = await SecureStore.getItemAsync('userData');
      
      if (token && userData) {
        setUser(JSON.parse(userData));
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await api.login(email, password);
      
      if (response.accessToken) {
        await api.setToken(response.accessToken);
        await SecureStore.setItemAsync('userData', JSON.stringify(response.user));
        setUser(response.user);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (data: SignupFormData) => {
    setIsLoading(true);
    try {
      const response = await api.signup(data);
      
      if (response.user) {
        // Auto-login after signup
        await login(data.email, data.password);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    await api.logout();
    await SecureStore.deleteItemAsync('userData');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
```

### Login Screen (`app/(auth)/login.tsx`)
```typescript
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(email, password);
      router.replace('/(tabs)');
    } catch (error: any) {
      Alert.alert('Login Failed', error.message || 'Please check your credentials');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>
        <Text style={styles.title}>SynergySign</Text>
        <Text style={styles.subtitle}>Sign in to your account</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
          />

          <TouchableOpacity
            style={[styles.button, isSubmitting && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => router.push('/(auth)/signup')}>
          <Text style={styles.link}>Don't have an account? Sign up</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2563eb',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 32,
  },
  form: {
    gap: 16,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  link: {
    color: '#2563eb',
    textAlign: 'center',
    marginTop: 24,
  },
});
```

### Dashboard Screen (`app/(tabs)/index.tsx`)
```typescript
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { Ionicons } from '@expo/vector-icons';

interface DashboardStats {
  totalDocuments: number;
  pendingSignatures: number;
  completedDocuments: number;
  activeSigners: number;
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadStats = async () => {
    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadStats();
    setIsRefreshing(false);
  };

  useEffect(() => {
    loadStats();
  }, []);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.greeting}>Welcome back,</Text>
        <Text style={styles.userName}>{user?.name || 'User'}</Text>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          icon="document-text"
          label="Total Documents"
          value={stats?.totalDocuments || 0}
          color="#2563eb"
        />
        <StatCard
          icon="time"
          label="Pending"
          value={stats?.pendingSignatures || 0}
          color="#f59e0b"
        />
        <StatCard
          icon="checkmark-circle"
          label="Completed"
          value={stats?.completedDocuments || 0}
          color="#10b981"
        />
        <StatCard
          icon="people"
          label="Active Signers"
          value={stats?.activeSigners || 0}
          color="#8b5cf6"
        />
      </View>

      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push('/documents/upload')}
        >
          <Ionicons name="cloud-upload" size={24} color="#2563eb" />
          <Text style={styles.actionText}>Upload Document</Text>
          <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push('/(tabs)/documents')}
        >
          <Ionicons name="folder" size={24} color="#2563eb" />
          <Text style={styles.actionText}>View All Documents</Text>
          <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <Ionicons name={icon as any} size={24} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 24,
    backgroundColor: '#2563eb',
  },
  greeting: {
    color: '#93c5fd',
    fontSize: 16,
  },
  userName: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 12,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '47%',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  quickActions: {
    padding: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  actionButton: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  actionText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#1f2937',
  },
});
```

### Build and Run
```bash
# Start development server
npx expo start

# Run on Android emulator
npx expo start --android

# Build for production (Android)
eas build --platform android
```

---

## 📱 Option 2: WebView Wrapper (Fastest - 2-3 days)

If you need an app **immediately**, wrap the existing web app in a native container.

### Using Expo WebView
```typescript
// app/index.tsx
import { WebView } from 'react-native-webview';
import { SafeAreaView, StyleSheet } from 'react-native';

const WEB_APP_URL = 'https://your-synergysign-url.com';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <WebView
        source={{ uri: WEB_APP_URL }}
        style={styles.webview}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
        allowFileAccess={true}
        allowFileAccessFromFileURLs={true}
        onMessage={(event) => {
          // Handle messages from web app
          const data = JSON.parse(event.nativeEvent.data);
          console.log('Message from web:', data);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
});
```

---

## 📱 Option 3: Native Kotlin (Best Performance)

For the best native experience, use Kotlin with modern Android architecture.

### Project Setup
```bash
# Create new Android project in Android Studio
# Select: Empty Compose Activity
# Language: Kotlin
# Minimum SDK: API 24 (Android 7.0)
```

### Dependencies (`app/build.gradle.kts`)
```kotlin
dependencies {
    // Compose
    implementation(platform("androidx.compose:compose-bom:2024.01.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    
    // Navigation
    implementation("androidx.navigation:navigation-compose:2.7.6")
    
    // Networking
    implementation("com.squareup.retrofit2:retrofit:2.9.0")
    implementation("com.squareup.retrofit2:converter-gson:2.9.0")
    implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")
    
    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.3")
    
    // ViewModel
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.7.0")
    
    // DataStore (for token storage)
    implementation("androidx.datastore:datastore-preferences:1.0.0")
    
    // PDF Viewer
    implementation("io.github.nicobao:pdf-viewer-jetpack:1.0.0")
    
    // Coil (image loading)
    implementation("io.coil-kt:coil-compose:2.5.0")
}
```

### API Service (`data/api/ApiService.kt`)
```kotlin
package com.synergysign.app.data.api

import retrofit2.Response
import retrofit2.http.*

interface ApiService {
    
    @POST("auth/signup")
    suspend fun signup(@Body request: SignupRequest): Response<AuthResponse>
    
    @GET("documents")
    suspend fun getDocuments(
        @Query("status") status: String? = null,
        @Query("page") page: Int = 1,
        @Query("limit") limit: Int = 10
    ): Response<DocumentsResponse>
    
    @GET("documents/{id}")
    suspend fun getDocument(@Path("id") id: String): Response<Document>
    
    @Multipart
    @POST("documents/upload")
    suspend fun uploadDocument(
        @Part file: MultipartBody.Part,
        @Part("title") title: RequestBody,
        @Part("description") description: RequestBody?
    ): Response<UploadResponse>
    
    @GET("dashboard/stats")
    suspend fun getDashboardStats(): Response<DashboardStats>
    
    @POST("documents/{id}/signers")
    suspend fun addSigners(
        @Path("id") documentId: String,
        @Body request: AddSignersRequest
    ): Response<SignersResponse>
}

// Data classes
data class SignupRequest(
    val email: String,
    val password: String,
    val firstName: String,
    val lastName: String,
    val companyName: String? = null
)

data class AuthResponse(
    val user: User,
    val accessToken: String
)

data class User(
    val id: String,
    val email: String,
    val name: String,
    val role: String
)

data class DocumentsResponse(
    val documents: List<Document>,
    val pagination: Pagination
)

data class Document(
    val id: String,
    val title: String,
    val description: String?,
    val status: String,
    val createdAt: String,
    val signers: List<Signer>
)

data class DashboardStats(
    val totalDocuments: Int,
    val pendingSignatures: Int,
    val completedDocuments: Int,
    val activeSigners: Int
)
```

---

## 🔌 API Endpoints Reference

Your Android app will need to consume these API endpoints:

### Authentication
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/signup` | POST | Create new user account |
| `/api/auth/callback/credentials` | POST | Login with email/password |
| `/api/auth/verify` | POST | Verify email with code |

### Documents
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/documents` | GET | List user's documents |
| `/api/documents/upload` | POST | Upload new document |
| `/api/documents/{id}` | GET | Get document details |
| `/api/documents/{id}/secure-url` | GET | Get secure file URL |
| `/api/documents/{id}/signers` | POST | Add signers |
| `/api/documents/{id}/fields` | GET/POST | Get/create fields |
| `/api/documents/{id}/download` | GET | Download document |

### Dashboard
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/dashboard/stats` | GET | Get dashboard statistics |

### Request/Response Examples

#### Login Request
```json
POST /api/auth/callback/credentials
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

#### Signup Request
```json
POST /api/auth/signup
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "companyName": "Acme Inc"
}
```

#### Upload Document (multipart/form-data)
```
POST /api/documents/upload
Content-Type: multipart/form-data

file: [PDF file]
title: "Contract Agreement"
description: "Q4 partnership agreement"
```

#### Get Documents Response
```json
{
  "documents": [
    {
      "id": "clxxxxxx",
      "title": "Contract Agreement",
      "status": "DRAFT",
      "createdAt": "2024-01-15T10:30:00Z",
      "signers": [
        {
          "id": "signerxxxx",
          "email": "signer@example.com",
          "name": "Jane Smith",
          "status": "PENDING"
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  }
}
```

---

## 🔒 Security Considerations

1. **Token Storage**: Use secure storage (Expo SecureStore / Android EncryptedSharedPreferences)
2. **HTTPS**: Always use HTTPS in production
3. **Certificate Pinning**: Consider implementing for added security
4. **Biometric Auth**: Add fingerprint/face authentication for sensitive operations
5. **Session Timeout**: Implement automatic logout after inactivity

---

## 📦 Recommended Third-Party Libraries

### React Native/Expo
```json
{
  "dependencies": {
    "expo-secure-store": "^12.0.0",
    "expo-document-picker": "^11.0.0",
    "expo-local-authentication": "^13.0.0",
    "react-native-pdf": "^6.7.0",
    "react-native-signature-canvas": "^4.7.0",
    "@react-navigation/native": "^6.1.0",
    "axios": "^1.6.0",
    "react-query": "^3.39.0"
  }
}
```

### Native Android (Kotlin)
- **Retrofit** - HTTP client
- **OkHttp** - Networking
- **Hilt** - Dependency injection
- **Coil** - Image loading
- **PDFView** - PDF rendering
- **BiometricPrompt** - Biometric auth

---

## 🚀 Deployment

### Android Release Build (Expo/React Native)
```bash
# Install EAS CLI
npm install -g eas-cli

# Configure build
eas build:configure

# Build Android APK
eas build --platform android --profile production

# Submit to Play Store
eas submit --platform android
```

### Play Store Requirements
- App icon (512x512 PNG)
- Feature graphic (1024x500)
- Screenshots (min 2, various sizes)
- Privacy policy URL
- App description

---

## ⏱️ Estimated Timeline

| Phase | React Native | Native Kotlin |
|-------|--------------|---------------|
| Setup & Auth | 2-3 days | 4-5 days |
| Dashboard | 1-2 days | 2-3 days |
| Document List | 2-3 days | 3-4 days |
| Document Upload | 2-3 days | 3-4 days |
| PDF Viewing | 2-3 days | 4-5 days |
| Signature Capture | 3-4 days | 5-6 days |
| Testing & Polish | 2-3 days | 4-5 days |
| **Total** | **14-21 days** | **25-32 days** |

---

## 💡 Pro Tips

1. **Start with React Native/Expo** if you need speed - you can always migrate later
2. **Use the existing web styles** as reference for consistent branding
3. **Implement offline support** early - cache documents locally
4. **Add push notifications** for signing reminders
5. **Consider deep linking** for document access from emails

---

## 📞 Next Steps

1. Choose your development approach based on timeline and team skills
2. Set up the development environment
3. Configure API base URL for your server
4. Implement authentication first
5. Build core document management features
6. Add signature capture functionality
7. Test thoroughly on multiple devices
8. Deploy to Play Store

For questions about the API or backend integration, refer to the main project documentation or the API source files in `/app/api/`.
