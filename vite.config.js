import { defineConfig } from 'vite'
import { guideFonts } from './tools/fonts.mjs'
export default defineConfig({
  plugins: [guideFonts()],
  base: './',
  // The offline edition embeds Three.js and the simulation in one script.
  build: { chunkSizeWarningLimit: 820 },
})
