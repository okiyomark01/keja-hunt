import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {assertFirebaseEnv} from './scripts/requireFirebaseEnv';

/**
 * Fails `vite build` when the build environment has no Firebase project.
 *
 * Build only: the dev server must still start unconfigured, because running on
 * local state is a supported way to work on the UI. A build is different — its
 * output gets deployed, and an unconfigured bundle fails silently in front of
 * real users.
 *
 * `configResolved` rather than a plain check up top because `config.env` is the
 * map Vite is actually about to inline: it already merges .env.local with the
 * VITE_-prefixed variables a host injects through process.env. Reading
 * process.env directly here would see neither on a local build nor the whole
 * picture on a remote one.
 */
function requireFirebaseEnv(): Plugin {
  return {
    name: 'keja-hunt:require-firebase-env',
    apply: 'build',
    configResolved(config) {
      assertFirebaseEnv(config.env, {
        allowUnconfigured: process.env.ALLOW_UNCONFIGURED_BUILD === 'true',
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), requireFirebaseEnv()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          /*
           * Split the big third-party dependencies out of the app chunk.
           *
           * Two reasons. They change far less often than our own code, so a
           * deploy that touches a component no longer invalidates the ~1MB of
           * vendor code a returning visitor already has cached. And splitting
           * them lets the browser parse several files in parallel rather than
           * blocking on one enormous one.
           *
           * Matched on resolved module path rather than by package name. The
           * name form (`{ react: ['react'] }`) produced a 0-byte chunk here:
           * it captures only the CJS proxy module Rollup generates, while the
           * implementation it re-exports stays wherever the bundler first put
           * it.
           */
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;

            // Firestore is needed on first paint (the landing page lists
            // properties) but Storage is only ever touched by the upload
            // modals behind a landlord login, so it does not belong in the
            // chunk a visitor waits on.
            if (id.includes('@firebase/storage') || id.includes('firebase/storage')) {
              return 'firebase-storage';
            }
            if (id.includes('@firebase/') || id.includes('/firebase/')) return 'firebase';

            if (id.includes('/recharts/') || id.includes('/victory-vendor/') || id.includes('/d3-')) {
              return 'charts';
            }
            if (id.includes('/motion/') || id.includes('/framer-motion/') || id.includes('/motion-dom/')) {
              return 'motion';
            }
            if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
              return 'react';
            }
            return undefined;
          },
        },
      },
      // The default is 500kB and every chunk here trips it, which buries real
      // regressions in noise. 900 still shouts if a vendor chunk balloons.
      chunkSizeWarningLimit: 900,
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
