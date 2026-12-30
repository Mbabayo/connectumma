import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const RELOAD_GUARD_KEY = 'uc_chunk_reload_at';
const SW_RELOAD_GUARD_KEY = 'uc_sw_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

// Register the offline-capable service worker with updateViaCache: 'none' so
// GitHub Pages / static host updates are detected immediately instead of
// serving a stale cached app shell after a new deployment.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadingForSwUpdate = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadingForSwUpdate) return;
    try {
      const lastSwReload = Number(sessionStorage.getItem(SW_RELOAD_GUARD_KEY) || '0');
      if (Date.now() - lastSwReload <= RELOAD_COOLDOWN_MS) return;
      sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // ignore storage restrictions
    }
    reloadingForSwUpdate = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((registration) => {
        let lastCheckAt = 0;
        const MIN_CHECK_INTERVAL_MS = 10 * 60 * 1000;
        const checkForUpdate = (force = false) => {
          if (!navigator.onLine) return;
          if (!force && Date.now() - lastCheckAt < MIN_CHECK_INTERVAL_MS) return;
          lastCheckAt = Date.now();
          registration.update().catch(() => {});
        };

        checkForUpdate(true);

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate(false);
        });
        window.addEventListener('focus', () => checkForUpdate(false));
        window.addEventListener('online', () => checkForUpdate(true));
      })
      .catch(() => {
        // Ignore registration errors in restricted preview frames
      });
  });
}

function showBootFallback(message: string) {
  const root = document.getElementById('root');
  if (!root || root.childNodes.length > 0) return;

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#071A34;color:#F8FAFC;font-family:system-ui,-apple-system,sans-serif;';

  const card = document.createElement('div');
  card.style.cssText =
    'max-width:420px;width:100%;background:#0F2746;border:1px solid rgba(250,204,21,0.35);border-radius:16px;padding:28px;text-align:center;';

  const heading = document.createElement('h2');
  heading.style.cssText = 'margin:0 0 8px;font-size:20px;font-weight:700;';
  heading.textContent = 'UMMAH CONNECT';

  const text = document.createElement('p');
  text.style.cssText = 'margin:0 0 20px;font-size:14px;line-height:1.5;color:#CBD5E1;word-break:break-word;';
  text.textContent = message;

  const button = document.createElement('button');
  button.type = 'button';
  button.style.cssText =
    'background:#15803D;color:#FFFFFF;border:none;border-radius:12px;padding:10px 20px;font-size:14px;font-weight:600;cursor:pointer;';
  button.textContent = 'Reload Page';
  button.addEventListener('click', () => window.location.reload());

  card.appendChild(heading);
  card.appendChild(text);
  card.appendChild(button);
  wrapper.appendChild(card);
  root.appendChild(wrapper);
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    showBootFallback('This section needs to be opened once while online before it is available offline.');
    return;
  }
  try {
    const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
      window.location.reload();
      return;
    }
  } catch {
    // ignore storage restrictions
  }
  showBootFallback('A newer version of the app is available. Please reload this page.');
});

window.addEventListener('error', (event) => {
  showBootFallback(event.message || 'Unable to load the app right now. Please refresh.');
});

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(<App />);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to start the app. Please reload.';
    showBootFallback(msg);
  }
}
