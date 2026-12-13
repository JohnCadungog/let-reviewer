import { db, type Question } from './db'
import { EXAMS, SUBJECTS, subject, type ExamType } from './subjects'

export type Mode = 'quick' | 'weak' | 'subject' | 'mock' | 'flagged' | 'missed'

export interface SessionState {
  mode: Mode
  title: string
  ids: number[]
  answers: (number | null)[]
  times: number[]
  index: number
  feedback: boolean
  timeLimitMs?: number
  elapsedMs: number
  startedAt: number
  shortBy?: number
}

const KEY = 'let-reviewer:session'

export const saveSession = (s: SessionState) => localStorage.setItem(KEY, JSON.stringify(s))
export const loadSession = (): SessionState | null => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as SessionState) : null
  } catch {
    return null
  }
}
export const clearSession = () => localStorage.removeItem(KEY)

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const SECONDS_PER_ITEM: Record<ExamType, number> = {
  genEd: (EXAMS.genEd.minutes * 60) / EXAMS.genEd.items,
  profEd: (EXAMS.profEd.minutes * 60) / EXAMS.profEd.items,
  spec: (EXAMS.spec.minutes * 60) / EXAMS.spec.items,
}

function make(mode: Mode, title: string, qs: Question[], feedback: boolean, timeLimitMs?: number, shortBy?: number): SessionState {
  return {
    mode,
    title,
    ids: qs.map((q) => q.id!),
    answers: qs.map(() => null),
    times: qs.map(() => 0),
    index: 0,
    feedback,
    timeLimitMs,
    elapsedMs: 0,
    startedAt: Date.now(),
    shortBy,
  }
}

export interface StartOptions {
  mode: Mode
  subject?: string // subject id or 'genEd' / 'profEd' for mixed
  lessonId?: number
  count?: number
  ids?: number[]
}

async function pool(scope?: string, lessonId?: number) {
  if (lessonId) return db.questions.where('lessonId').equals(lessonId).toArray()
  if (!scope || scope === 'all') return db.questions.toArray()
  if (scope === 'genEd' || scope === 'profEd' || scope === 'spec') {
    const ids = SUBJECTS.filter((s) => s.exam === scope).map((s) => s.id)
    return db.questions.where('subject').anyOf(ids).toArray()
  }
  return db.questions.where('subject').equals(scope).toArray()
}

/** Questions ranked by how much they need practice: misses first, then unseen, then shaky. */
async function weakRanked(scope?: string) {
  const qs = await pool(scope)
  const attempts = await db.attempts.toArray()
  const stats = new Map<number, { right: number; wrong: number; last: boolean }>()
  for (const a of attempts.sort((x, y) => x.at - y.at)) {
    const s = stats.get(a.questionId) ?? { right: 0, wrong: 0, last: true }
    if (a.correct) s.right++
    else s.wrong++
    s.last = a.correct
    stats.set(a.questionId, s)
  }
  const subjAcc = new Map<string, number>()
  for (const s of SUBJECTS) {
    const as = attempts.filter((a) => a.subject === s.id)
    subjAcc.set(s.id, as.length ? as.filter((a) => a.correct).length / as.length : 0.5)
  }
  const score = (q: Question) => {
    const s = stats.get(q.id!)
    const subjectWeakness = 1 - (subjAcc.get(q.subject) ?? 0.5)
    if (!s) return 1 + subjectWeakness
    return (s.last ? 0 : 2) + s.wrong / (s.right + s.wrong) + subjectWeakness
  }
  return shuffle(qs).sort((a, b) => score(b) - score(a))
}

export async function startSession(o: StartOptions): Promise<SessionState | null> {
  const count = o.count ?? 10
  if (o.mode === 'quick') {
    const qs = shuffle(await pool(o.subject, o.lessonId)).slice(0, count)
    if (!qs.length) return null
    const label = o.lessonId ? (await db.lessons.get(o.lessonId))?.title ?? 'Lesson' : scopeName(o.subject)
    return make('quick', `Quick quiz · ${label}`, qs, true)
  }
  if (o.mode === 'weak') {
    const qs = (await weakRanked(o.subject)).slice(0, count)
    if (!qs.length) return null
    return make('weak', 'Practice my mistakes', qs, true)
  }
  if (o.mode === 'subject') {
    const all = shuffle(await pool(o.subject))
    const qs = all.slice(0, count)
    if (!qs.length) return null
    const exam = subject(o.subject!).exam
    return make('subject', `Practice test · ${subject(o.subject!).name}`, qs, false, qs.length * SECONDS_PER_ITEM[exam] * 1000, Math.max(0, count - qs.length))
  }
  if (o.mode === 'mock') {
    const exam = (o.subject as ExamType) ?? 'genEd'
    const picked: Question[] = []
    for (const s of SUBJECTS.filter((x) => x.exam === exam)) {
      const qs = shuffle(await db.questions.where('subject').equals(s.id).toArray())
      // follow the exam's difficulty mix: about 30% easy, 50% moderate, 20% difficult
      const want = { easy: Math.round(s.items * 0.3), moderate: Math.round(s.items * 0.5), difficult: 0 }
      want.difficult = s.items - want.easy - want.moderate
      const take: Question[] = []
      for (const d of ['easy', 'moderate', 'difficult'] as const) take.push(...qs.filter((q) => q.difficulty === d).slice(0, want[d]))
      for (const q of qs) if (take.length < s.items && !take.includes(q)) take.push(q)
      picked.push(...take)
    }
    if (!picked.length) return null
    const ordered = shuffle(picked)
    return make('mock', `Full practice exam · ${EXAMS[exam].name}`, ordered, false, EXAMS[exam].minutes * 60_000 * (ordered.length / EXAMS[exam].items), EXAMS[exam].items - ordered.length)
  }
  if (o.mode === 'flagged') {
    const qs = shuffle(await db.questions.where('flagged').equals(1).toArray())
    if (!qs.length) return null
    return make('flagged', 'Saved for later', qs, true)
  }
  if (o.mode === 'missed') {
    const qs = (await db.questions.bulkGet(o.ids ?? [])).filter((q): q is Question => !!q)
    if (!qs.length) return null
    return make('missed', 'Questions you missed', shuffle(qs), true)
  }
  return null
}

export function scopeName(scope?: string) {
  if (!scope || scope === 'all') return 'All subjects'
  if (scope === 'genEd' || scope === 'profEd' || scope === 'spec') return EXAMS[scope].name
  return subject(scope).name
}
