/**
 * Limitador por chave, em memória (janela fixa por chave). Serve ao envio do formulário e ao login do painel.
 * Cada entrada guarda a PRÓPRIA janela; a limpeza periódica respeita isso.
 */
export type RateLimiter = {
  check(key: string, options: { windowMs: number; maxAttempts: number }): { allowed: boolean; retryAfterSeconds?: number };
  clear(key: string): void;
};

export function createRateLimiter(now: () => number = Date.now): RateLimiter {
  const attempts = new Map<string, { count: number; firstAt: number; windowMs: number }>();
  const timer = setInterval(() => {
    const t = now();
    for (const [key, entry] of attempts) if (t - entry.firstAt > entry.windowMs) attempts.delete(key);
  }, 60_000);
  timer.unref();

  return {
    check(key, { windowMs, maxAttempts }) {
      const t = now();
      const entry = attempts.get(key);
      if (!entry || t - entry.firstAt > entry.windowMs) {
        attempts.set(key, { count: 1, firstAt: t, windowMs });
        return { allowed: true };
      }
      if (entry.count >= maxAttempts) {
        return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.firstAt + entry.windowMs - t) / 1000)) };
      }
      entry.count += 1;
      return { allowed: true };
    },
    clear(key) {
      attempts.delete(key);
    },
  };
}
