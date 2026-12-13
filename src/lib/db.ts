import Dexie, { type EntityTable } from 'dexie'
import type { Card as SrsCard } from 'ts-fsrs'

export type Difficulty = 'easy' | 'moderate' | 'difficult'

/** A TOS topic inside a subject. Its flashcards are split into levels. */
export interface Topic {
  id?: number
  subject: string
  /** TOS code, e.g. GE-MATH-STAT. Level codes add -L1, -L2 ... */
  code: string
  title: string
  order: number
  sample?: boolean
  created: number
}

export interface LevelProgress {
  /** `${topicId}:${level}`; level 0 is the topic's Boss quiz */
  key: string
  topicId: number
  level: number
  best: number
  stars: number
  passedAt?: number
  attempts: number
}

export type SheetBlockType = 'terms' | 'text' | 'timeline' | 'compare' | 'missed'
export interface SheetBlock {
  id: string
  type: SheetBlockType
  title: string
  subject?: string
  items: { a: string; b: string }[]
  text?: string
}
export interface CheatSheet {
  id?: number
  title: string
  blocks: SheetBlock[]
  pinned?: 0 | 1
  created: number
  updated: number
}

/** Content an AI made, waiting for the student to approve (see src/ai). */
export interface Draft {
  id?: number
  task: string
  target: { subject?: string; topicId?: number; lessonId?: number }
  payload: unknown
  status: 'pending' | 'approved' | 'rejected'
  created: number
}

export interface Lesson {
  id?: number
  subject: string
  topicId?: number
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
  topicId?: number
  stem: string
  choices: string[]
  answer: number
  explanation: string
  difficulty: Difficulty
  flagged?: 0 | 1
  sample?: boolean
  created: number
}

export type CardSource = 'note' | 'mistake' | 'lesson' | 'question' | 'path'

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
  /** level path: which topic and level the card belongs to, and its place in the level */
  topicId?: number
  level?: number
  order?: number
  /** 0 = still on the level path, not in daily review yet. Missing = in review. */
  inReview?: 0 | 1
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
  levels?: number
  answers?: number
  reviewCleared?: 0 | 1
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
  topics: EntityTable<Topic, 'id'>
  levels: EntityTable<LevelProgress, 'key'>
  sheets: EntityTable<CheatSheet, 'id'>
  drafts: EntityTable<Draft, 'id'>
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

db.version(2).stores({
  lessons: '++id, subject, created, topicId',
  questions: '++id, subject, lessonId, flagged, difficulty, topicId',
  cards: '++id, subject, source, dueAt, lessonId, termId, questionId, topicId, [topicId+level]',
  topics: '++id, subject, code, order',
  levels: 'key, topicId, passedAt',
  sheets: '++id, updated, pinned',
  drafts: '++id, status, task',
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

export async function logActivity(n = 1, extra: { levels?: number; answers?: number; reviewCleared?: boolean } = {}) {
  const day = today()
  const row = await db.activity.get(day)
  await db.activity.put({
    day,
    count: (row?.count ?? 0) + n,
    levels: (row?.levels ?? 0) + (extra.levels ?? 0),
    answers: (row?.answers ?? 0) + (extra.answers ?? 0),
    reviewCleared: extra.reviewCleared ? 1 : (row?.reviewCleared ?? 0),
  })
}
