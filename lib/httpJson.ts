export async function readJsonResponse<T = unknown>(
  res: Response
): Promise<{ data: T | null; text: string }> {
  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed) return { data: null, text };
  try {
    return { data: JSON.parse(trimmed) as T, text };
  } catch {
  }
  return { data: null, text };
}

export function formatNonJsonError(context: string, status: number, text: string): string {
  const snippet = text.replace(/\s+/g, ' ').slice(0, 120);
  return `${context} (HTTP ${status}): respuesta no JSON${snippet ? ` — ${snippet}` : ''}`;
}