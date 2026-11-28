import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { federation } from '@module-federation/vite'

// Shared as singletons with the game hub, so the hub and the game use one React.
const shared = {
  react: { singleton: true },
  'react-dom': { singleton: true },
  '@mui/material': { singleton: true },
  '@emotion/react': { singleton: true },
  '@emotion/styled': { singleton: true },
}

export default defineConfig({
  // Served from the root by default. GitHub Pages publishes under /solitaire/,
  // so `npm run deploy` builds with VITE_BASE=/solitaire/ (see predeploy).
  base: process.env.VITE_BASE ?? './',
  plugins: [
    react(),
    // Also a Module Federation remote: the game hub loads ./mount from remoteEntry.js.
    federation({
      name: 'solitaire',
      filename: 'remoteEntry.js',
      exposes: { './mount': './src/mount.tsx' },
      shared,
      dts: false,
    }),
  ],
  build: {
    outDir: 'build',
    target: 'esnext',
  },
  server: {
    port: 3000,
  },
  preview: {
    port: 5003,
    strictPort: true,
    cors: true,
  },
})
