/**
 * Origen público HTTPS para OAuth (Render usa host interno en req.url).
 */
export function getPublicOrigin(req: Request): string {
  const site =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim();
  if (site) return site.replace(/\/$/, '');

  const forwardedHost = req.headers.get('x-forwarded-host');
  if (forwardedHost) {
    const host = forwardedHost.split(',')[0].trim();
    const protoHeader = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto =
      protoHeader ||
      (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${host}`;
  }

  const url = new URL(req.url);
  const hostHeader = req.headers.get('host');
  if (hostHeader) {
    const isLoopback =
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname.endsWith('.internal');
    if (isLoopback && hostHeader !== url.host) {
      const proto =
        req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
        (hostHeader.includes('localhost') || hostHeader.startsWith('127.0.0.1')
          ? 'http'
          : 'https');
      return `${proto}://${hostHeader}`;
    }
  }

  return url.origin;
}