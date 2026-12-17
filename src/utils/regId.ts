export function generateRegistrationRef(eventNumber: number): string {
  const evtCode = `E${String(eventNumber).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
  return `XMAS26-${evtCode}-${rand}${suffix}`;
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `eval_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
