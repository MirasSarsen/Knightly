const test = require('node:test');
const assert = require('node:assert/strict');
const { START_FEN } = require('../.test-build/lib/chess.js');
const { createLesson, joinLesson, startRound, submitAnswer, closeRound, coachView, studentView } = require('../.test-build/lib/live-lesson.js');
const now = 100000;
const task = { id: 'round-1', prompt: 'Найдите лучший ход', fen: START_FEN, solutions: ['e2e4', 'd2d4'], durationSeconds: 30 };
const lobby = () => joinLesson(joinLesson(createLesson('482196', 'Тактика'), 'student-a', 'А'), 'student-b', 'Б');
const started = () => startRound(lobby(), task, now);

test('join and reconnect preserve participants; reject invalid code', () => {
  const lesson = lobby();
  assert.equal(joinLesson(lesson, 'student-a', 'Changed'), lesson);
  assert.equal(lesson.participants.length, 2);
  assert.throws(() => createLesson('abc', 'Test'));
});
test('teacher can only publish valid legal solutions and bounded time', () => {
  const lesson = lobby();
  assert.throws(() => startRound(lesson, { ...task, solutions: ['e2e5'] }, now));
  assert.throws(() => startRound(lesson, { ...task, durationSeconds: 0 }, now));
  assert.throws(() => startRound(lesson, { ...task, solutions: [] }, now));
  assert.throws(() => startRound(started(), { ...task, id: 'next' }, now + 1));
  assert.equal(lesson.rounds.length, 0);
});
test('coach receives correct, incorrect and waiting counts', () => {
  let lesson = started();
  lesson = submitAnswer(lesson, 'student-a', task.id, 'd2d4', now + 5);
  assert.deepEqual(coachView(lesson, now + 5).counts, { joined: 2, correct: 1, incorrect: 0, waiting: 1 });
  lesson = submitAnswer(lesson, 'student-b', task.id, 'a2a3', now + 10);
  assert.deepEqual(coachView(lesson, now + 10).counts, { joined: 2, correct: 1, incorrect: 1, waiting: 0 });
});
test('illegal, duplicate, unknown, stale and late answers are rejected', () => {
  const lesson = submitAnswer(started(), 'student-a', task.id, 'e2e4', now);
  const snapshot = JSON.stringify(lesson);
  for (const args of [['student-a', task.id, 'd2d4', now+1], ['stranger', task.id, 'e2e4', now+1], ['student-b', task.id, 'e2e5', now+1], ['student-b', 'other', 'e2e4', now+1], ['student-b', task.id, 'e2e4', now+30000], ['student-b', task.id, 'e2e4', now-1]]) {
    assert.throws(() => submitAnswer(lesson, ...args));
  }
  assert.equal(JSON.stringify(lesson), snapshot);
});
test('student sees no solutions, answers of others or correctness until round ends', () => {
  const lesson = submitAnswer(started(), 'student-a', task.id, 'e2e4', now);
  const view = studentView(lesson, 'student-a', now+1);
  assert.equal(view.round.submitted, true);
  assert.equal(view.round.result, null);
  assert.equal(view.round.solutions, undefined);
  assert.ok(!JSON.stringify(view).includes('student-b'));
  assert.equal(studentView(lesson, 'student-b', now+1).round.submitted, false);
  assert.deepEqual(studentView(lesson, 'student-a', now+30000).round.result, { correct: true, move: 'e2e4' });
  assert.throws(() => studentView(lesson, 'stranger', now));
});
test('early close stops answers; next round keeps history', () => {
  let lesson = submitAnswer(started(), 'student-a', task.id, 'e2e4', now);
  lesson = closeRound(lesson, task.id, now+1);
  assert.throws(() => submitAnswer(lesson, 'student-b', task.id, 'e2e4', now+2));
  assert.equal(studentView(lesson, 'student-a', now+2).round.result.correct, true);
  lesson = startRound(lesson, { ...task, id: 'round-2' }, now+2);
  assert.equal(lesson.rounds.length, 2);
  assert.equal(lesson.rounds[0].answers.length, 1);
  assert.equal(coachView(lesson, now+2).counts.waiting, 2);
});
