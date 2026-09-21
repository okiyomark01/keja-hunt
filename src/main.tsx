import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/*
 * Registers the worker that makes the app installable — see public/sw.js.
 *
 * Production only, and not because dev does not need it: a worker intercepting
 * navigations while Vite is serving modules and pushing HMR updates is a way
 * to spend an afternoon debugging a page that is being served from yesterday.
 *
 * After load, so it never competes with the app's own first paint for the
 * connection. Registration failing is not worth reporting to anyone but the
 * console — the site works without it, minus the install prompt.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.warn('[keja-hunt] service worker registration failed:', err);
    });
  });
}
