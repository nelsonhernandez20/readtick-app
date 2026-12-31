/** Usuario de TikTok que identifica la partida de Arena. Vacío si no es un usuario válido. */
export function normalizeArenaUser(value: unknown) {
  const user = String(value || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(user) ? user : '';
}

export function arenaUserFrom(req: { nextUrl: URL }) {
  return normalizeArenaUser(req.nextUrl.searchParams.get('user'));
}
