import type { ExpoConfig } from 'expo/config';

// google-services.json identifies the Firebase project. It is not a secret, but it is
// project-specific, so it is gitignored. Locally, place it in the repo root; on EAS Build,
// upload it as a file environment variable named GOOGLE_SERVICES_JSON.
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';

const config: ExpoConfig = {
  name: 'Family Rewards',
  slug: 'family-rewards',
  scheme: 'familyrewards',
  // Raise both with every APK handed to the family, so each phone shows which build it runs.
  version: '0.3.0',
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#FFF8F3',
  android: {
    package: 'app.familyrewards.home',
    versionCode: 3,
    googleServicesFile,
    adaptiveIcon: {
      backgroundColor: '#FDE4EC',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Lets the tablets deliver task reminders on the minute (Settings → Alarms & reminders).
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
  },
  plugins: [
    'expo-router',
    'expo-font',
    // React Native Firebase 27 ships Android libraries built with Kotlin 2.4; Expo's template default (2.2) can't read them.
    ['expo-build-properties', { android: { kotlinVersion: '2.4.0' } }],
    ['expo-splash-screen', { backgroundColor: '#FFF8F3', image: './assets/splash-icon.png', imageWidth: 160 }],
    // Hebrew is the default language: right-to-left from the very first launch.
    ['expo-localization', { supportsRTL: true, forcesRTL: true }],
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
    // Local 19:30 reminders on the children's tablets (no push / server messages).
    ['expo-notifications', { color: '#F36B9A' }],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    // The exact code the APK was built from, shown on the parent home screen (EAS sets this while building).
    buildCommit: process.env.EAS_BUILD_GIT_COMMIT_HASH?.slice(0, 7) ?? 'dev',
    eas: {
      projectId: '00481992-0f17-44de-b7b8-718d5c0144d9',
    },
  },
};

export default config;
