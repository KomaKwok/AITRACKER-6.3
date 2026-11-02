export interface AiBudget {
  take: () => boolean;
  remaining: () => number;
}

export function createAiBudget(value = process.env.AI_MAX_CALLS_PER_REFRESH, now = Date.now): AiBudget {
  const configured = value?.trim() ? Number(value) : 8;
  const limit = Number.isFinite(configured) ? Math.max(0, Math.min(20, Math.floor(configured))) : 8;
  const deadline = now() + 35000;
  let used = 0;
  return {
    take() {
      if (used >= limit || now() >= deadline) return false;
      used += 1;
      return true;
    },
    remaining: () => now() >= deadline ? 0 : limit - used
  };
}
