import { createEmptyCard, fsrs, Rating, type Grade } from 'ts-fsrs'
import { db, getSetting, logActivity, type FlashCard, type CardSource } from './db'

export { Rating }
export type { Grade }

const DAY = 86_400_000

/** Scheduler that never schedules past exam day, so every card gets a pass before the board exam. */
export async function scheduler() {
  const examDate = await getSetting<string | null>('examDate', null)
  let maximum_interval = 36500
  if (examDate) {
    const days = Math.floor((Date.parse(examDate) - Date.now()) / DAY)
    if (days > 0) maximum_interval = Math.max(1, Math.floor(days * 0.8))
  }
  return fsrs({ request_retention: 0.9, maximum_interval, enable_fuzz: true })
}

export function newCard(
  fields: Omit<FlashCard, 'id' | 'srs' | 'dueAt' | 'created'> & { source: CardSource },
): FlashCard {
  const srs = createEmptyCard(new Date())
  return { ...fields, created: Date.now(), srs, dueAt: srs.due.getTime() }
}

export async function rate(card: FlashCard, grade: Grade) {
  const f = await scheduler()
  const { card: next } = f.next(card.srs, new Date(), grade)
  await db.cards.update(card.id!, { srs: next, dueAt: next.due.getTime() })
  await logActivity()
}

export async function previewIntervals(card: FlashCard): Promise<Record<number, string>> {
  const f = await scheduler()
  const now = new Date()
  const p = f.repeat(card.srs, now)
  const out: Record<number, string> = {}
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]) {
    out[g] = formatInterval(p[g].card.due.getTime() - now.getTime())
  }
  return out
}

export function formatInterval(ms: number) {
  const min = Math.round(ms / 60000)
  if (min < 60) return `${Math.max(1, min)}m`
  const h = Math.round(min / 60)
  if (h < 24) return `${h}h`
  const d = Math.round(h / 24)
  if (d < 31) return `${d}d`
  const mo = Math.round(d / 30)
  return mo < 12 ? `${mo}mo` : `${(d / 365).toFixed(1)}y`
}

/** End of today, so "due today" includes everything due before midnight. */
export const endOfToday = () => {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}

/** Cards still on the level path (inReview === 0) are not in daily review yet. */
export const inReview = (c: FlashCard) => c.inReview !== 0
export const dueCollection = () => db.cards.where('dueAt').belowOrEqual(endOfToday()).filter(inReview)
export const dueCards = () => dueCollection().toArray()

/** A missed question becomes (or resets) a flashcard so it comes back until it sticks. */
export async function cardForMistake(q: { id?: number; subject: string; stem: string; choices: string[]; answer: number; explanation: string; lessonId?: number }) {
  const existing = await db.cards.where('questionId').equals(q.id!).first()
  const back = `${String.fromCharCode(65 + q.answer)}. ${q.choices[q.answer]}${q.explanation ? `\n\n${q.explanation}` : ''}`
  if (existing) {
    const f = await scheduler()
    const { card: next } = f.next(existing.srs, new Date(), Rating.Again)
    await db.cards.update(existing.id!, { srs: next, dueAt: next.due.getTime() })
    return
  }
  await db.cards.add(newCard({ subject: q.subject, front: q.stem, back, source: 'mistake', questionId: q.id, lessonId: q.lessonId }))
}

export async function cardForQuestion(q: { id?: number; subject: string; stem: string; choices: string[]; answer: number; explanation: string; lessonId?: number }) {
  const existing = await db.cards.where('questionId').equals(q.id!).first()
  if (existing) return false
  const back = `${String.fromCharCode(65 + q.answer)}. ${q.choices[q.answer]}${q.explanation ? `\n\n${q.explanation}` : ''}`
  await db.cards.add(newCard({ subject: q.subject, front: q.stem, back, source: 'question', questionId: q.id, lessonId: q.lessonId }))
  return true
}
