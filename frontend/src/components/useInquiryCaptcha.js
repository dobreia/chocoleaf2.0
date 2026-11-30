import { useEffect, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { api } from '../api/courses';

const turnstileOrigin = 'https://challenges.cloudflare.com';
let loadingScript;
let pendingConfig;

function loadCaptchaConfig() {
  pendingConfig ??= api('/inquiries/captcha', { signal: AbortSignal.timeout(10000) }).finally(() => {
    pendingConfig = undefined;
  });
  return pendingConfig;
}

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loadingScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    function failed() {
      clearTimeout(timeout);
      script.remove();
      reject(new Error('Turnstile could not load'));
    }
    const timeout = setTimeout(failed, 12000);
    script.src = `${turnstileOrigin}/turnstile/v0/api.js?render=explicit`;
    script.async = true;
    script.onerror = failed;
    script.onload = () => {
      if (!window.turnstile) return failed();
      clearTimeout(timeout);
      resolve(window.turnstile);
    };
    document.head.append(script);
  }).catch(error => {
    loadingScript = undefined;
    throw error;
  });
  return loadingScript;
}

export function useInquiryCaptcha() {
  const container = useRef(null);
  const widget = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('loading');
  const [token, setToken] = useState('');

  useEffect(() => {
    let active = true;
    function update(status, token = '') {
      if (!active) return;
      setStatus(status);
      setToken(token);
    }
    // Let the browser establish the Cloudflare connection while our own API responds.
    if (window.location.protocol === 'https:') preconnect(turnstileOrigin);
    loadCaptchaConfig().then(async ({ siteKey }) => {
      if (!active) return;
      if (!siteKey) return update('off');
      const turnstile = await loadTurnstile();
      if (!active) return;
      const id = turnstile.render(container.current, {
        sitekey: siteKey,
        action: 'inquiry',
        appearance: 'interaction-only',
        theme: 'light',
        size: 'flexible',
        language: 'hu',
        'response-field': false,
        'refresh-expired': 'auto',
        callback: value => update('ready', value),
        'expired-callback': () => update('loading'),
        'timeout-callback': () => update('error'),
        'error-callback': () => { update('error'); return true; },
      });
      if (typeof id !== 'string') return update('error');
      widget.current = { turnstile, id };
    }).catch(() => update('error'));

    return () => {
      active = false;
      if (widget.current) {
        widget.current.turnstile.remove(widget.current.id);
        widget.current = null;
      }
    };
  }, [attempt]);

  function reset() {
    if (!widget.current) return;
    setToken('');
    setStatus('loading');
    widget.current.turnstile.reset(widget.current.id);
  }

  function retry() {
    setToken('');
    setStatus('loading');
    setAttempt(current => current + 1);
  }

  return { container, status, token, ready: status === 'off' || (status === 'ready' && !!token), reset, retry };
}

