# SynergySign Mobile App Starter

This is a React Native/Expo starter project for building the SynergySign mobile app.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- Android Studio (for Android emulator)
- Xcode (for iOS simulator, macOS only)

### Installation

```bash
# Navigate to this directory
cd mobile-app-starter

# Install dependencies
npm install

# Start the development server
npx expo start
```

### Running on Devices

```bash
# Android Emulator
npx expo start --android

# iOS Simulator (macOS only)
npx expo start --ios

# Scan QR code with Expo Go app (physical device)
npx expo start
```

## 📁 Project Structure

```
mobile-app-starter/
├── src/
│   ├── components/      # Reusable UI components
│   │   └── DocumentCard.tsx
│   ├── contexts/        # React contexts (Auth, Theme, etc.)
│   │   └── AuthContext.tsx
│   ├── hooks/           # Custom React hooks
│   │   └── useDocuments.ts
│   ├── screens/         # Screen components
│   ├── services/        # API and external services
│   │   └── api.ts
│   └── types/           # TypeScript type definitions
│       └── index.ts
├── package.json
└── README.md
```

## 🔧 Configuration

### API Base URL

Update the API base URL in `src/services/api.ts`:

```typescript
const getApiBaseUrl = (): string => {
  if (__DEV__) {
    // For Android Emulator
    return 'http://10.0.2.2:3000/api';
    // For iOS Simulator
    // return 'http://localhost:3000/api';
  }
  // Production URL
  return 'https://your-synergysign-domain.com/api';
};
```

## 📱 Building for Production

### Android

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure build
eas build:configure

# Build APK
eas build --platform android --profile preview

# Build for Play Store
eas build --platform android --profile production
```

### iOS

```bash
# Build for App Store
eas build --platform ios --profile production
```

## 🔑 Key Features to Implement

- [ ] Authentication (Login/Signup)
- [ ] Document list with filtering
- [ ] Document upload
- [ ] PDF viewing
- [ ] Signature capture
- [ ] Push notifications
- [ ] Offline support
- [ ] Biometric authentication

## 📚 Documentation

For complete documentation, see the main project's `ANDROID_APP_GUIDE.md`.
