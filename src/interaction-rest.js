import { REST } from 'discord.js';

export const initialWindow = 3000;

export function installInteractionRest(rest, transport = {}) {
  const original = rest.request.bind(rest);
  let resumeAt = 0;
  const callbacks = new REST({
    ...transport,
    retries: 0,
    timeout: initialWindow,
    rejectOnRateLimit: info => {
      const delay = Math.ceil(info.retryAfter || info.timeToReset || 1000);
      resumeAt = Math.max(resumeAt, Date.now() + delay);
      console.warn(`discord callback rate limit: waiting ${delay}ms (global: ${info.global})`);
      return true;
    }
  });

  rest.request = async options => {
    const route = String(options.fullRoute);
    const callback = /^\/interactions\/(\d+)\/[^/]+\/callback$/.exec(route);
    if (!callback && !route.startsWith('/webhooks/')) return original(options);
    if (!callback) {
      try {
        return await original(options);
      } catch (error) {
        throw safeError('webhook', error);
      }
    }
    const created = Number(BigInt(callback[1]) >> 22n) + 1420070400000;
    const remaining = Math.min(initialWindow, created + initialWindow - Date.now());
    if (remaining <= 0) throw safeError('callback', { code: 'EXPIRED' });
    if (Date.now() < resumeAt) throw safeError('callback', { status: 429 });
    const deadline = AbortSignal.timeout(remaining);
    const signal = options.signal ? AbortSignal.any([deadline, options.signal]) : deadline;
    try {
      return await callbacks.request({ ...options, signal, auth: false });
    } catch (error) {
      if (deadline.aborted) throw safeError('callback', { code: 'TIMEOUT' });
      throw safeError('callback', error);
    }
  };
}

function safeError(kind, error) {
  const status = error.status ?? (error.retryAfter != null ? 429 : undefined);
  const code = error.code ?? status ?? 'REQUEST_FAILED';
  return Object.assign(new Error(`Discord ${kind} failed (status ${status ?? '-'}, code ${code})`), {
    code, status, callbackFailed: kind === 'callback'
  });
}

export function safeRoute(route) {
  if (route.startsWith('/interactions/')) return '/interactions/[redacted]';
  if (route.startsWith('/webhooks/')) return '/webhooks/[redacted]';
  return route;
}
