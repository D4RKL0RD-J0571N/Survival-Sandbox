/**
 * Capacitor configuration for Stratawild Android & mobile builds.
 * Sync after building the web bundle:
 *   npm run build && npx cap sync android
 */
const config = {
  appId: 'com.stratawild.game',
  appName: 'Stratawild',
  webDir: 'dist',
  backgroundColor: '#121614',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#121614',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: '#121614',
      showSpinner: false,
    },
  },
};

export default config;
