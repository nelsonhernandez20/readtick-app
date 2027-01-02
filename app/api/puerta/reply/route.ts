import { NextRequest } from 'next/server';
import { answerPuertaComment } from '@/lib/puertaAi';
import { cleanPuertaText, isPuertaCharacter, normalizePuertaUser } from '@/lib/puerta';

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
  // Ahora contesta el streamer desde el panel. La IA queda apagada salvo que se pida con PUERTA_IA=1
  if (process.env.PUERTA_IA !== '1') {
    return Response.json({ ok: false, error: 'Las respuestas con IA están apagadas.' }, { status: 404, headers: cors });
  }
  const body = await req.json().catch(() => ({}));
  const user = normalizePuertaUser(body.user);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario del live.' }, { status: 400, headers: cors });
  if (!isPuertaCharacter(body.character)) {
    return Response.json({ ok: false, error: 'Personaje no válido.' }, { status: 400, headers: cors });
  }
  const comment = cleanPuertaText(body.comment, 180);
  const giftName = cleanPuertaText(body.giftName, 40);
  if (!comment && !giftName) {
    return Response.json({ ok: false, error: 'Falta el comentario.' }, { status: 400, headers: cors });
  }

  const result = await answerPuertaComment({
    character: body.character,
    nickname: cleanPuertaText(body.nickname, 40),
    comment,
    giftName,
  });
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: result.status, headers: cors });
  }
  return Response.json({ ok: true, reply: result.reply, decision: result.decision }, { headers: cors });
}
