import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:https` serves over HTTPS with a self-signed certificate so the
// microphone works when opening the app from a phone via the LAN IP
// (browsers only allow getUserMedia on https:// or localhost).
const https = process.env.HTTPS === '1';

export default defineConfig({
  plugins: [react(), ...(https ? [basicSsl()] : [])],
  server: { host: true },
  preview: { host: true },
});
