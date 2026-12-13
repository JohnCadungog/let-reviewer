/**
 * Cheat sheets: one-page summaries built from lessons, topics and missed questions.
 * Auto sheets are generated on the fly; saved sheets live in db.sheets and can be edited.
 */
import { db, type CheatSheet, type SheetBlock, type SheetBlockType } from '../lib/db'
import { newCard } from '../lib/srs'
import { subject } from '../lib/subjects'
import { pathCards } from './content'

export const uid = () => Math.random().toString(36).slice(2, 10)

export const BLOCK_TYPES: Record<SheetBlockType, { name: string; desc: string }> = {
  terms: { name: 'Key terms', desc: 'Term and meaning, two columns' },
  timeline: { name: 'Timeline', desc: 'Years and events in order' },
  compare: { name: 'Compare', desc: 'Two things side by side' },
  text: { name: 'Notes', desc: 'Free text, one idea per line' },
  missed: { name: 'Questions I missed', desc: 'Correct answers to your mistakes' },
}

const YEAR = /\b(1[5-9]\d\d|20\d\d)\b/

/** Pull year-bearing pairs out into a timeline, sorted by year. */
function splitTimeline(items: { a: string; b: string }[]) {
  const dated = items.filter((i) => YEAR.test(i.a) || YEAR.test(i.b))
  const rest = items.filter((i) => !dated.includes(i))
  const year = (i: { a: string; b: string }) => Number((i.a.match(YEAR) ?? i.b.match(YEAR))![0])
  return { timeline: dated.sort((x, y) => year(x) - year(y)), rest }
}

async function missedFor(where: { subject?: string; topicId?: number; lessonId?: number }, max = 8) {
  const qs = await db.questions
    .filter((q) => (where.topicId ? q.topicId === where.topicId : where.lessonId ? q.lessonId === where.lessonId : q.subject === where.subject))
    .toArray()
  const ids = new Set(qs.map((q) => q.id!))
  const wrong = await db.attempts.filter((a) => !a.correct && ids.has(a.questionId)).toArray()
  const seen = [...new Set(wrong.map((a) => a.questionId))].slice(0, max)
  return seen.map((id) => qs.find((q) => q.id === id)!).map((q) => ({ a: q.stem, b: q.choices[q.answer] }))
}

function blocksFrom(subjectId: string, items: { a: string; b: string }[], missed: { a: string; b: string }[]): SheetBlock[] {
  const { timeline, rest } = splitTimeline(items)
  const out: SheetBlock[] = []
  if (rest.length) out.push({ id: uid(), type: 'terms', title: 'Key terms', subject: subjectId, items: rest })
  if (timeline.length >= 2) out.push({ id: uid(), type: 'timeline', title: 'Timeline', subject: subjectId, items: timeline })
  else if (timeline.length) out[0] ? out[0].items.push(...timeline) : out.push({ id: uid(), type: 'terms', title: 'Key terms', subject: subjectId, items: timeline })
  if (missed.length) out.push({ id: uid(), type: 'missed', title: 'Questions I missed', subject: subjectId, items: missed })
  return out
}

export async function lessonSheet(lessonId: number): Promise<CheatSheet | null> {
  const l = await db.lessons.get(lessonId)
  if (!l) return null
  const terms = await db.terms.where('lessonId').equals(lessonId).toArray()
  const blocks = blocksFrom(l.subject, terms.map((t) => ({ a: t.term, b: t.meaning })), await missedFor({ lessonId }))
  return { title: l.title, blocks, created: Date.now(), updated: Date.now() }
}

export async function topicSheet(topicId: number): Promise<CheatSheet | null> {
  const t = await db.topics.get(topicId)
  if (!t) return null
  const cards = await pathCards(topicId)
  const blocks = blocksFrom(t.subject, cards.map((c) => ({ a: c.front, b: c.back })), await missedFor({ topicId }))
  return { title: t.title, blocks, created: Date.now(), updated: Date.now() }
}

export interface Scope {
  subjects: string[]
  topics: number[]
  lessons: number[]
  missed: boolean
}

/** Cheat Sheet Creator: one sheet from any mix of subjects, topics and lessons. */
export async function buildSheet(title: string, scope: Scope): Promise<CheatSheet> {
  const blocks: SheetBlock[] = []
  for (const id of scope.topics) {
    const s = await topicSheet(id)
    if (s) blocks.push(...s.blocks.filter((b) => scope.missed || b.type !== 'missed').map((b) => ({ ...b, title: `${s.title}: ${b.title}` })))
  }
  for (const id of scope.lessons) {
    const s = await lessonSheet(id)
    if (s) blocks.push(...s.blocks.filter((b) => scope.missed || b.type !== 'missed').map((b) => ({ ...b, title: `${s.title}: ${b.title}` })))
  }
  for (const sid of scope.subjects) {
    const terms = await db.terms.where('subject').equals(sid).toArray()
    const cards = await db.cards.where('subject').equals(sid).filter((c) => c.source === 'path' || c.source === 'note').toArray()
    const items = [...terms.map((t) => ({ a: t.term, b: t.meaning })), ...cards.map((c) => ({ a: c.front, b: c.back }))]
    const uniq = items.filter((x, i) => items.findIndex((y) => y.a.toLowerCase() === x.a.toLowerCase()) === i)
    const bs = blocksFrom(sid, uniq, scope.missed ? await missedFor({ subject: sid }) : [])
    blocks.push(...bs.map((b) => ({ ...b, title: `${subject(sid).name}: ${b.title}` })))
  }
  const now = Date.now()
  return { title: title.trim() || 'My cheat sheet', blocks, created: now, updated: now }
}

export const saveSheet = (s: CheatSheet) => db.sheets.put({ ...s, updated: Date.now() }) as Promise<number>

/** Turn every two-column line of a sheet into flashcards for daily review (skips ones that already exist). */
export async function sheetToCards(s: CheatSheet) {
  let added = 0
  for (const b of s.blocks) {
    if (b.type === 'text') continue
    for (const it of b.items) {
      if (!it.a.trim() || !it.b.trim()) continue
      const subj = b.subject ?? 'eng'
      const dup = await db.cards.where('subject').equals(subj).filter((c) => c.front.trim().toLowerCase() === it.a.trim().toLowerCase()).count()
      if (dup) continue
      await db.cards.add(newCard({ subject: subj, front: it.a.trim(), back: it.b.trim(), source: 'note' }))
      added++
    }
  }
  return added
}
