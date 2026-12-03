import { fromFEN, toFEN, legalMoves, square, inCheck, other } from './chess';

export type LessonParticipant = { id: string; name: string };
export type LessonAnswer = { participantId: string; move: string; correct: boolean; submittedAt: number };
export type LessonRound = {
  id: string; prompt: string; fen: string; solutions: string[];
  startsAt: number; endsAt: number; closedAt: number | null; answers: LessonAnswer[];
};
export type LiveLesson = { code: string; title: string; participants: LessonParticipant[]; rounds: LessonRound[] };
export type RoundInput = { id: string; prompt: string; fen: string; solutions: string[]; durationSeconds: number };

const clean = (value: string, limit: number) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) throw Error('Некорректный текст');
  return value.trim();
};
const id = (value: string) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(value)) throw Error('Некорректный идентификатор');
  return value;
};
const time = (now: number) => {
  if (!Number.isSafeInteger(now) || now < 0 || now > Number.MAX_SAFE_INTEGER - 300000) throw Error('Некорректное время');
  return now;
};
const active = (r: LessonRound, now: number) => r.closedAt === null && now >= r.startsAt && now < r.endsAt;
const finished = (r: LessonRound, now: number) => r.closedAt !== null || now >= r.endsAt;
const latest = (lesson: LiveLesson) => lesson.rounds[lesson.rounds.length - 1];
const moveCode = (m: ReturnType<typeof legalMoves>[number]) => square(m.from) + square(m.to) + (m.promotion || '');
function legalCodes(fen: string) {
  const p = fromFEN(fen);
  if (inCheck(p, other(p.turn)) || p.board.some((piece, i) => piece?.[1] === 'p' && (i < 8 || i >= 56))) {
    throw Error('Некорректная шахматная позиция');
  }
  return legalMoves(p).map(moveCode);
}

// Pure domain functions: the future API must supply authenticated participant IDs,
// server time, and an atomic database update. Never send LiveLesson to a student.
export function createLesson(code: string, title: string): LiveLesson {
  if (!/^\d{6}$/.test(code)) throw Error('Код урока должен содержать 6 цифр');
  return { code, title: clean(title, 100), participants: [], rounds: [] };
}

export function joinLesson(lesson: LiveLesson, participantId: string, name: string): LiveLesson {
  id(participantId);
  const existing = lesson.participants.find(p => p.id === participantId);
  if (existing) return lesson; // reconnect preserves identity and answers
  if (lesson.participants.length >= 60) throw Error('Урок заполнен');
  return { ...lesson, participants: [...lesson.participants, { id: participantId, name: clean(name, 60) }] };
}

export function startRound(lesson: LiveLesson, input: RoundInput, now: number): LiveLesson {
  time(now);
  const prev = latest(lesson);
  if (prev && !finished(prev, now)) throw Error('Предыдущая задача ещё не завершена');
  if (lesson.rounds.length >= 50) throw Error('Достигнут лимит задач');
  if (lesson.rounds.some(r => r.id === input.id)) throw Error('Задача уже существует');
  if (!Number.isInteger(input.durationSeconds) || input.durationSeconds < 5 || input.durationSeconds > 300) throw Error('Время задачи: от 5 до 300 секунд');
  if (typeof input.fen !== 'string' || input.fen.length > 128) throw Error('Некорректный FEN');
  const fen = toFEN(fromFEN(input.fen));
  const legal = legalCodes(fen);
  if (!Array.isArray(input.solutions) || input.solutions.length === 0 || input.solutions.some(m => !legal.includes(m))) throw Error('Укажите хотя бы один легальный правильный ход');
  const round: LessonRound = { id: id(input.id), prompt: clean(input.prompt, 240), fen, solutions: [...new Set(input.solutions)], startsAt: now, endsAt: now + input.durationSeconds * 1000, closedAt: null, answers: [] };
  return { ...lesson, rounds: [...lesson.rounds, round] };
}

export function submitAnswer(lesson: LiveLesson, participantId: string, roundId: string, move: string, now: number): LiveLesson {
  time(now);
  if (!lesson.participants.some(p => p.id === participantId)) throw Error('Ученик не подключён');
  const round = latest(lesson);
  if (!round || round.id !== roundId || !active(round, now)) throw Error('Задача не активна');
  if (round.answers.some(a => a.participantId === participantId)) throw Error('Ответ уже отправлен');
  if (!legalCodes(round.fen).includes(move)) throw Error('Нелегальный ход');
  const answer = { participantId, move, correct: round.solutions.includes(move), submittedAt: now };
  return { ...lesson, rounds: [...lesson.rounds.slice(0, -1), { ...round, answers: [...round.answers, answer] }] };
}

export function closeRound(lesson: LiveLesson, roundId: string, now: number): LiveLesson {
  time(now);
  const round = latest(lesson);
  if (!round || round.id !== roundId) throw Error('Задача не найдена');
  if (now < round.startsAt) throw Error('Некорректное время');
  if (round.closedAt !== null) return lesson;
  return { ...lesson, rounds: [...lesson.rounds.slice(0, -1), { ...round, closedAt: now }] };
}

export function coachView(lesson: LiveLesson, now: number) {
  time(now);
  const round = latest(lesson);
  const answers = round?.answers ?? [];
  const participants = lesson.participants.map(p => {
    const answer = answers.find(a => a.participantId === p.id);
    return { ...p, status: answer ? (answer.correct ? 'correct' : 'incorrect') : 'waiting', move: answer?.move ?? null };
  });
  return { code: lesson.code, title: lesson.title, round: round ? { ...round, active: active(round, now) } : null, participants,
    counts: { joined: participants.length, correct: answers.filter(a => a.correct).length, incorrect: answers.filter(a => !a.correct).length, waiting: participants.length - answers.length } };
}

export function studentView(lesson: LiveLesson, participantId: string, now: number) {
  time(now);
  if (!lesson.participants.some(p => p.id === participantId)) throw Error('Ученик не подключён');
  const r = latest(lesson);
  const a = r?.answers.find(a => a.participantId === participantId);
  // Explicit allowlist: no solutions, other participants, or feedback before deadline.
  return { code: lesson.code, title: lesson.title, round: r ? { id: r.id, prompt: r.prompt, fen: r.fen, startsAt: r.startsAt, endsAt: r.endsAt,
    active: active(r, now), submitted: Boolean(a), result: a && finished(r, now) ? { correct: a.correct, move: a.move } : null,
    solutions: finished(r, now) ? [...r.solutions] : undefined } : null };
}
