import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const RELOAD_GUARD_KEY = 'uc_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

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
