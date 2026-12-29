import { defineConfig } from 'vite'
import { surfaceTextures } from './tools/surfaces.mjs'
import { guideFonts } from './tools/fonts.mjs'

export default defineConfig(({ mode }) => ({
  plugins: [guideFonts(), surfaceTextures()],
  base: './',
  build: {
    // Keep the rendering engine cacheable across changes to the fauna.
    // file:// has no module server, so the portable entry must stand alone.
    rolldownOptions: {
      output: {
        codeSplitting:
          mode === 'standalone'
            ? false
            : {
                groups: [
                  { name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ },
                  { name: 'lucide', test: /[\\/]node_modules[\\/]lucide[\\/]/ },
                  { name: 'fauna', test: /[\\/]src[\\/](?:fauna[\\/]|data\.js$)/ },
                  // Cache the terrain builders independently of the live
                  // simulation and the map controls that use them.
                  {
                    name: 'seafloor',
                    test: /[\\/]src[\\/](?:seafloor[\\/]|geometry\.js$|ecology[\\/](?:biofilm|range)\.js$)/,
                  },
                ],
              },
      },
    },
    chunkSizeWarningLimit: 700,
  },
}))
