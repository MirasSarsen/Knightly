import {premiumDenial} from '@/lib/premium-access';
import { randomUUID } from 'node:crypto';
import { isAdmin, sameOrigin } from '@/lib/auth';
import { LessonError, newLesson, connectLesson, getLesson, launchLessonRound, finishLessonRound, answerLesson } from '@/lib/lesson-store';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
function fail(e: unknown) {
  if (e instanceof LessonError) return reply({ error: e.message }, e.status);
  console.error('Live lesson:', e);
  return reply({ error: 'Ошибка сервера уроков. Проверьте настройки Supabase.' }, 500);
}
async function requireCoach() { if (!await isAdmin()) throw new LessonError('Требуется вход тренера', 401); }
function text(value: unknown): string { if (typeof value !== 'string') throw new LessonError('Некорректный запрос'); return value; }
export async function GET(req: Request) {
  try {
    const query = new URL(req.url).searchParams;
    const coach = query.get('role') === 'coach'; if (coach) await requireCoach(); else {const denied=await premiumDenial();if(denied)return denied;}
    return reply({ lesson: await getLesson(query.get('code'), coach, req.headers.get('x-lesson-token')) });
  } catch (e) { return fail(e); }
}
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw new LessonError('Доступ запрещён', 403);
    if (Number(req.headers.get('content-length') || 0) > 8192) throw new LessonError('Слишком большой запрос', 413);
    const raw = await req.text(); if (raw.length > 8192) throw new LessonError('Слишком большой запрос', 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(raw); if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error(); }
    catch { throw new LessonError('Некорректный JSON'); }
    if(b.action==='join'||b.action==='answer'){const denied=await premiumDenial();if(denied)return denied;}
    switch (b.action) {
      case 'create': await requireCoach(); return reply({ lesson: await newLesson(text(b.title)) }, 201);
      case 'join': return reply(await connectLesson(b.code, text(b.name)), 201);
      case 'start': {
        await requireCoach();
        if (!Array.isArray(b.solutions) || b.solutions.length > 32 || !b.solutions.every(x => typeof x === 'string') || typeof b.durationSeconds !== 'number') throw new LessonError('Некорректные параметры задачи');
        return reply({ lesson: await launchLessonRound(b.code, { id: randomUUID(), prompt: text(b.prompt), fen: text(b.fen), solutions: b.solutions, durationSeconds: b.durationSeconds }) });
      }
      case 'close': await requireCoach(); return reply({ lesson: await finishLessonRound(b.code, text(b.roundId)) });
      case 'answer': return reply({ lesson: await answerLesson(b.code, req.headers.get('x-lesson-token'), text(b.roundId), text(b.move)) });
      default: throw new LessonError('Неизвестное действие');
    }
  } catch (e) { return fail(e); }
}
