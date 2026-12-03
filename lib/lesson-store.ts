// Server only: stored participant IDs are hashes of random bearer tokens.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { cloudEnabled, cloudRead, cloudInsert, cloudCAS } from './cloud-store';
import { createLesson, joinLesson, startRound, closeRound, submitAnswer, coachView, studentView, type LiveLesson, type RoundInput } from './live-lesson';
export class LessonError extends Error { constructor(message: string, public status = 400) { super(message); } }
const TABLE = 'knightly_lessons' as const;
export function lessonCode(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{6}$/.test(value.trim())) throw new LessonError('Введите код из 6 цифр');
  return value.trim();
}
function ready() { if (!cloudEnabled()) throw new LessonError('Для уроков настройте Supabase.', 503); }
function domain<T>(fn: () => T): T { try { return fn(); } catch (e) { throw new LessonError(e instanceof Error ? e.message : 'Некорректное действие'); } }
function participantId(token: unknown): string {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw new LessonError('Требуется подключение к уроку', 401);
  return createHash('sha256').update(token).digest('hex');
}
async function read(code: unknown) {
  ready(); const row = await cloudRead<LiveLesson>(TABLE, lessonCode(code));
  if (!row) throw new LessonError('Урок не найден', 404);
  return row;
}
async function update(code: unknown, fn: (state: LiveLesson) => LiveLesson) {
  // Retry against the latest revision: simultaneous student answers cannot overwrite each other.
  for (let i = 0; i < 8; i++) {
    const row = await read(code); const next = domain(() => fn(row.state));
    if (next === row.state || await cloudCAS(TABLE, row.id, row.revision, next)) return next;
    await new Promise(resolve => setTimeout(resolve, randomInt(10, 70) * (i + 1)));
  }
  throw new LessonError('Урок обновляется. Повторите попытку.', 409);
}
export async function newLesson(title: string) {
  ready();
  for (let i = 0; i < 10; i++) {
    const code = String(randomInt(100000, 1000000)); const lesson = domain(() => createLesson(code, title));
    if (await cloudInsert(TABLE, code, lesson)) return coachView(lesson, Date.now());
  }
  throw new LessonError('Не удалось создать урок', 503);
}
export async function connectLesson(code: unknown, name: string) {
  const token = randomBytes(32).toString('hex'); const id = participantId(token);
  const lesson = await update(code, s => joinLesson(s, id, name));
  return { token, lesson: studentView(lesson, id, Date.now()) };
}
export async function getLesson(code: unknown, coach: boolean, token?: unknown) {
  const id = coach ? null : participantId(token); const { state } = await read(code);
  if (coach) return coachView(state, Date.now());
  if (!state.participants.some(p => p.id === id)) throw new LessonError('Требуется подключение к уроку', 403);
  return studentView(state, id!, Date.now());
}
export async function launchLessonRound(code: unknown, input: RoundInput) {
  return coachView(await update(code, s => startRound(s, input, Date.now())), Date.now());
}
export async function finishLessonRound(code: unknown, roundId: string) {
  return coachView(await update(code, s => closeRound(s, roundId, Date.now())), Date.now());
}
export async function answerLesson(code: unknown, token: unknown, roundId: string, move: string) {
  const id = participantId(token);
  const lesson = await update(code, s => submitAnswer(s, id, roundId, move, Date.now()));
  return studentView(lesson, id, Date.now());
}
