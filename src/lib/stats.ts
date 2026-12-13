import { db } from './db'
import { endOfToday } from './srs'
import type { SubjectStat } from '../components/SubjectCard'

export async function subjectStats(): Promise<Record<string, SubjectStat>> {
  const out: Record<string, SubjectStat> = {}
  const get = (id: string) => (out[id] ??= { answered: 0, right: 0, due: 0, lessons: 0 })
  for (const a of await db.attempts.toArray()) {
    const s = get(a.subject)
    s.answered++
    if (a.correct) s.right++
  }
  const end = endOfToday()
  for (const c of await db.cards.where('dueAt').belowOrEqual(end).filter((c) => c.inReview !== 0).toArray()) get(c.subject).due++
  for (const l of await db.lessons.toArray()) get(l.subject).lessons++
  return out
}
