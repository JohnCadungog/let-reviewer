/**
 * Study engine: finishing levels, stars, unlocking, Boss quizzes, timers.
 * Screens call these; the AI adapter can too (for example to suggest the next level).
 */
import { db, getSetting, logActivity, type FlashCard } from '../lib/db'
import { rate, Rating } from '../lib/srs'
import { shuffle } from '../lib/session'
import { BOSS, PASS_MARK, pathCards } from './content'

export type TimerMode = 'relaxed' | 'exam' | 'speed'
export const TIMER_MODES: Record<TimerMode, { name: string; desc: string; secondsPerItem: number | null }> = {
  relaxed: { name: 'Relaxed', desc: 'No time limit', secondsPerItem: null },
  exam: { name: 'Exam pace', desc: 'About 48 seconds each, like the real LET', secondsPerItem: 48 },
  speed: { name: 'Speed round', desc: '15 seconds each', secondsPerItem: 15 },
}
export const timerMode = () => getSetting<TimerMode>('timerMode', 'relaxed')

export function starsFor(score: number, timed: boolean) {
  if (score < PASS_MARK) return 0
  if (score >= 1 && timed) return 3
  return score >= 0.9 ? 2 : 1
}

export interface LevelOutcome {
  score: number
  stars: number
  passed: boolean
  firstPass: boolean
  newBest: boolean
}

async function record(topicId: number, level: number, score: number, timed: boolean): Promise<LevelOutcome> {
  const key = `${topicId}:${level}`
  const prev = await db.levels.get(key)
  const stars = starsFor(score, timed)
  const passed = score >= PASS_MARK
  const firstPass = passed && !prev?.passedAt
  await db.levels.put({
    key,
    topicId,
    level,
    best: Math.max(prev?.best ?? 0, score),
    stars: Math.max(prev?.stars ?? 0, stars),
    passedAt: prev?.passedAt ?? (passed ? Date.now() : undefined),
    attempts: (prev?.attempts ?? 0) + 1,
  })
  if (passed) await logActivity(1, { levels: 1 })
  return { score, stars, passed, firstPass, newBest: score > (prev?.best ?? 0) }
}

/** Finish a flashcard level. `got` = card ids answered "Got it" on the first try. */
export async function finishLevel(topicId: number, level: number, cards: FlashCard[], got: Set<number>, timed: boolean) {
  const score = cards.length ? cards.filter((c) => got.has(c.id!)).length / cards.length : 0
  const out = await record(topicId, level, score, timed)
  if (out.passed) {
    // passed cards join Daily Review, scheduled by how well they went
    for (const c of cards) {
      if (c.inReview !== 0) continue
      await rate(c, got.has(c.id!) ? Rating.Good : Rating.Hard)
      await db.cards.update(c.id!, { inReview: 1 })
    }
  }
  return out
}

export interface BossItem {
  stem: string
  choices: string[]
  answer: number
  explanation: string
  questionId?: number
  cardId?: number
}

/** Boss quiz: the topic's own questions, plus multiple-choice items made from its cards. */
export async function bossItems(topicId: number, max = 10): Promise<BossItem[]> {
  const qs = await db.questions.where('topicId').equals(topicId).toArray()
  const items: BossItem[] = shuffle(qs).map((q) => ({ stem: q.stem, choices: q.choices, answer: q.answer, explanation: q.explanation, questionId: q.id }))
  const cards = await pathCards(topicId)
  let pool = cards.map((c) => c.back)
  if (pool.length < 4 && cards[0]) pool = pool.concat((await db.cards.where('subject').equals(cards[0].subject).toArray()).map((c) => c.back))
  pool = [...new Set(pool)]
  for (const c of shuffle(cards)) {
    if (items.length >= max) break
    const wrong = shuffle(pool.filter((b) => b !== c.back)).slice(0, 3)
    if (wrong.length < 3) continue
    const choices = shuffle([c.back, ...wrong])
    items.push({ stem: c.front, choices, answer: choices.indexOf(c.back), explanation: c.mnemonic ? `Memory trick: ${c.mnemonic}` : '', cardId: c.id })
  }
  return items.slice(0, max)
}

export const finishBoss = (topicId: number, score: number, timed: boolean) => record(topicId, BOSS, score, timed)
