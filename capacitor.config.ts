import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cortex.notes.ios',
  appName: 'Cortex',
  webDir: 'dist',
  ios: {
    backgroundColor: '#0c0c10',
    contentInset: 'never',
    allowsLinkPreview: false,
  },
};

export default config;
