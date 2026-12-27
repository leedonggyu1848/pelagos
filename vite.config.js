import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  // The offline edition embeds Three.js and the simulation in one script.
  build: { chunkSizeWarningLimit: 820 },
})
