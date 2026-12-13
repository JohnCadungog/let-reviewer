import Dexie, { type EntityTable } from 'dexie'
import type { Card as SrsCard } from 'ts-fsrs'

export type Difficulty = 'easy' | 'moderate' | 'difficult'

export interface Lesson {
  id?: number
  subject: string
  title: string
  body: string
  sample?: boolean
  created: number
}

export interface KeyTerm {
  id?: number
  lessonId: number
  subject: string
  term: string
  meaning: string
  sample?: boolean
}

export interface Question {
  id?: number
  subject: string
  lessonId?: number
  stem: string
  choices: string[]
  answer: number
  explanation: string
  difficulty: Difficulty
  flagged?: 0 | 1
  sample?: boolean
  created: number
}

export type CardSource = 'note' | 'mistake' | 'lesson' | 'question'

export interface FlashCard {
  id?: number
  subject: string
  front: string
  back: string
  mnemonic?: string
  source: CardSource
  lessonId?: number
  termId?: number
  questionId?: number
  sample?: boolean
  created: number
  dueAt: number
  srs: SrsCard
}

export interface Attempt {
  id?: number
  questionId: number
  subject: string
  lessonId?: number
  correct: boolean
  ms: number
  at: number
  mode: string
}

export interface ResultItem {
  questionId: number
  chosen: number | null
  correct: boolean
  ms: number
}

export interface SessionResult {
  id?: number
  mode: string
  title: string
  at: number
  durationMs: number
  items: ResultItem[]
}

export interface Setting {
  key: string
  value: unknown
}

export interface Activity {
  day: string // YYYY-MM-DD local
  count: number
}

export const db = new Dexie('let-reviewer') as Dexie & {
  lessons: EntityTable<Lesson, 'id'>
  terms: EntityTable<KeyTerm, 'id'>
  questions: EntityTable<Question, 'id'>
  cards: EntityTable<FlashCard, 'id'>
  attempts: EntityTable<Attempt, 'id'>
  results: EntityTable<SessionResult, 'id'>
  settings: EntityTable<Setting, 'key'>
  activity: EntityTable<Activity, 'day'>
}

db.version(1).stores({
  lessons: '++id, subject, created',
  terms: '++id, lessonId, subject',
  questions: '++id, subject, lessonId, flagged, difficulty',
  cards: '++id, subject, source, dueAt, lessonId, termId, questionId',
  attempts: '++id, questionId, subject, at, correct',
  results: '++id, at, mode',
  settings: 'key',
  activity: 'day',
})

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return (row?.value as T) ?? fallback
}

export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value })

export function today(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export async function logActivity(n = 1) {
  const day = today()
  const row = await db.activity.get(day)
  await db.activity.put({ day, count: (row?.count ?? 0) + n })
}

export async function streak(): Promise<number> {
  const days = new Set((await db.activity.toArray()).map((a) => a.day))
  let count = 0
  const d = new Date()
  if (!days.has(today(d))) d.setDate(d.getDate() - 1)
  while (days.has(today(d))) {
    count++
    d.setDate(d.getDate() - 1)
  }
  return count
}
