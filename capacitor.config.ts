import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.hamdy3ss.aura',
  appName: 'AURA',
  webDir: 'dist',
  backgroundColor: '#060913',
  android: {
    // keep the dark canvas behind the WebView while it boots
    backgroundColor: '#060913',
  },
};

export default config;
