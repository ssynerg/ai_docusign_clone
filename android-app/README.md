# SynergySign Android App

A native Android app built with Kotlin for the SynergySign e-signature platform.

## 🛠️ Tech Stack

- **Language**: Kotlin
- **UI**: Jetpack Compose
- **Architecture**: MVVM + Clean Architecture
- **Networking**: Retrofit + OkHttp
- **Dependency Injection**: Hilt
- **Async**: Kotlin Coroutines + Flow
- **Local Storage**: DataStore (encrypted)
- **Navigation**: Jetpack Navigation Compose

## 📋 Prerequisites

- Android Studio Hedgehog (2023.1.1) or later
- JDK 17
- Android SDK 34
- Kotlin 1.9+

## 🚀 Getting Started

### 1. Open in Android Studio

```bash
cd android-app
# Open the folder in Android Studio
```

### 2. Configure API Base URL

Update the base URL in `app/src/main/java/com/synergysign/app/data/api/ApiConfig.kt`:

```kotlin
object ApiConfig {
    // For emulator accessing localhost
    const val BASE_URL = "http://10.0.2.2:3000/api/"
    
    // For production
    // const val BASE_URL = "https://your-domain.com/api/"
}
```

### 3. Build and Run

1. Connect an Android device or start an emulator
2. Click "Run" in Android Studio or use:
```bash
./gradlew installDebug
```

## 📁 Project Structure

```
app/src/main/java/com/synergysign/app/
├── data/                    # Data layer
│   ├── api/                 # Retrofit API interfaces
│   │   ├── ApiConfig.kt
│   │   ├── ApiService.kt
│   │   └── AuthInterceptor.kt
│   ├── repository/          # Repository implementations
│   │   ├── AuthRepository.kt
│   │   └── DocumentRepository.kt
│   └── model/               # Data Transfer Objects
│       └── ApiModels.kt
├── presentation/            # UI layer
│   ├── auth/                # Login/Signup screens
│   │   ├── LoginScreen.kt
│   │   ├── SignupScreen.kt
│   │   └── AuthViewModel.kt
│   ├── dashboard/           # Dashboard screen
│   │   ├── DashboardScreen.kt
│   │   └── DashboardViewModel.kt
│   ├── documents/           # Document list
│   │   ├── DocumentListScreen.kt
│   │   └── DocumentListViewModel.kt
│   ├── upload/              # Document upload
│   │   ├── UploadScreen.kt
│   │   └── UploadViewModel.kt
│   ├── viewer/              # PDF viewing & field placement
│   │   ├── PdfViewerScreen.kt
│   │   ├── PdfViewerViewModel.kt
│   │   ├── FieldPlacementScreen.kt
│   │   └── FieldPlacementViewModel.kt
│   ├── signature/           # Signature capture
│   │   └── SignatureCaptureScreen.kt
│   ├── common/              # Shared components
│   │   └── DocumentCard.kt
│   └── theme/               # Material theme
│       ├── Color.kt
│       └── Theme.kt
├── di/                      # Dependency injection
│   └── AppModule.kt
└── SynergySignApp.kt        # Application class
```

## 🔑 Features

- [x] User authentication (Login/Signup)
- [x] Dashboard with statistics
- [x] Document list with filtering
- [x] Document detail view
- [x] Secure token storage
- [x] Pull-to-refresh
- [x] Document upload (PDF picker)
- [x] PDF viewing
- [x] Signature capture canvas
- [x] Field placement on documents
- [ ] Push notifications

## 🔒 Security

- JWT tokens stored in EncryptedSharedPreferences
- Certificate pinning (optional, configure in OkHttp)
- Biometric authentication ready (via BiometricPrompt)
- ProGuard/R8 obfuscation enabled for release builds

## 📱 Building for Release

```bash
# Generate signed APK
./gradlew assembleRelease

# Generate signed AAB for Play Store
./gradlew bundleRelease
```

## 📚 API Integration

The app connects to the SynergySign REST API. Key endpoints:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/signup` | POST | Create account |
| `/auth/callback/credentials` | POST | Login |
| `/documents` | GET | List documents |
| `/documents/{id}` | GET | Document details |
| `/documents/upload` | POST | Upload document |
| `/dashboard/stats` | GET | Dashboard statistics |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `./gradlew test`
5. Submit a pull request

## 📄 License

Proprietary - Synergy Technologies LLC
