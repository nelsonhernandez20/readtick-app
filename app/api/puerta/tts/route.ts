import { NextRequest } from 'next/server';
import { isPuertaCharacter, normalizePuertaUser } from '@/lib/puerta';
import { speakPuertaLine, type PuertaVoiceRole } from '@/lib/puertaTts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const user = normalizePuertaUser(body.user);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario del live.' }, { status: 400, headers: cors });
  if (!isPuertaCharacter(body.character)) {
    return Response.json({ ok: false, error: 'Personaje no válido.' }, { status: 400, headers: cors });
  }
  const role: PuertaVoiceRole = body.role === 'character' ? 'character' : 'comment';
  const result = await speakPuertaLine({
    text: String(body.text || ''),
    role,
    character: body.character,
  });
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: result.status, headers: cors });
  }
  return new Response(new Uint8Array(result.wav), {
    headers: {
      ...cors,
      'Content-Type': 'audio/wav',
      'Cache-Control': 'no-store',
    },
  });
}
