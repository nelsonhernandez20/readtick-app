export type PuertaCharacter = 'guardia' | 'payaso';
export type PuertaDecision = 'pasa' | 'espera';

export function normalizePuertaUser(value: unknown) {
  const user = String(value || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(user) ? user : '';
}

export function isPuertaCharacter(value: unknown): value is PuertaCharacter {
  return value === 'guardia' || value === 'payaso';
}

export function cleanPuertaText(value: unknown, max: number) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
