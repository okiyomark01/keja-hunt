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
