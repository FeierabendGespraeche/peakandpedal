import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Change the id before the first store upload if you own a domain. Afterwards it can never change.
  appId: 'at.feierabendgespraeche.peakandpedal', appName: 'Peak & Pedal', webDir: 'dist', appendUserAgent: 'PeakAndPedal/1.0',
  android: { useLegacyBridge: true, backgroundColor: '#edebe9' }, ios: { contentInset: 'never', backgroundColor: '#edebe9' },
  plugins: { SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, backgroundColor: '#313124', showSpinner: false }, LocalNotifications: { smallIcon: 'ic_tracking', iconColor: '#C8371F' }, CapacitorHttp: { enabled: false } }
};
export default config;
