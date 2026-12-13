/**
 * Content service: the one place screens (and later the AI adapter) read and write
 * parts, subjects, TOS topics, levels and cards. Keep data rules here, not in screens.
 */
import { db, type FlashCard, type LevelProgress, type Topic } from '../lib/db'
import { newCard } from '../lib/srs'
import { EXAMS, subject } from '../lib/subjects'

export const CARDS_PER_LEVEL = 10
export const PASS_MARK = 0.8
export const BOSS = 0 // level number used for a topic's Boss quiz

const slug = (t: string) =>
  t
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(and|of|the|a|an|in|sa|ng|mga)$/i.test(w))
    .map((w) => w.slice(0, 4))
    .join('')
    .slice(0, 8)
    .toUpperCase() || 'TOPIC'

/** TOS-style code: part-subject-topic, e.g. GE-MA-STATBASI. Levels add -L1, -L2. */
export async function makeTopicCode(subjectId: string, title: string) {
  const s = subject(subjectId)
  const base = `${EXAMS[s.exam].code}-${s.short}-${slug(title)}`
  let code = base
  for (let n = 2; await db.topics.where('code').equals(code).count(); n++) code = `${base}${n}`
  return code
}
export const levelCode = (t: Topic, level: number) => (level === BOSS ? `${t.code}-BOSS` : `${t.code}-L${level}`)

export async function addTopic(subjectId: string, title: string, sample = false): Promise<number> {
  const existing = await db.topics.where('subject').equals(subjectId).filter((t) => t.title.toLowerCase() === title.trim().toLowerCase()).first()
  if (existing) return existing.id!
  const order = await db.topics.where('subject').equals(subjectId).count()
  return (await db.topics.add({ subject: subjectId, title: title.trim(), code: await makeTopicCode(subjectId, title), order, sample, created: Date.now() })) as number
}

export async function deleteTopic(topicId: number) {
  await db.transaction('rw', [db.topics, db.cards, db.levels, db.questions, db.lessons], async () => {
    await db.cards.where('topicId').equals(topicId).filter((c) => c.source === 'path').delete()
    await db.levels.where('topicId').equals(topicId).delete()
    await db.questions.where('topicId').equals(topicId).modify({ topicId: undefined })
    await db.lessons.where('topicId').equals(topicId).modify({ topicId: undefined })
    await db.topics.delete(topicId)
  })
}

export const pathCards = (topicId: number) =>
  db.cards
    .where('topicId')
    .equals(topicId)
    .filter((c) => c.source === 'path')
    .toArray()
    .then((cs) => cs.sort((a, b) => (a.level ?? 1) - (b.level ?? 1) || (a.order ?? 0) - (b.order ?? 0)))

/** Add a card to a topic's path. With no level, it goes to the last level, or a new one when that is full. */
export async function addPathCard(topicId: number, f: { front: string; back: string; mnemonic?: string; level?: number; sample?: boolean }) {
  const topic = await db.topics.get(topicId)
  if (!topic) throw new Error('Topic not found')
  const cards = await pathCards(topicId)
  let level = f.level
  if (!level || level < 1) {
    const last = Math.max(1, ...cards.map((c) => c.level ?? 1))
    level = cards.filter((c) => (c.level ?? 1) === last).length >= CARDS_PER_LEVEL ? last + 1 : last
  }
  const order = cards.filter((c) => c.level === level).length
  return db.cards.add({
    ...newCard({ subject: topic.subject, front: f.front.trim(), back: f.back.trim(), mnemonic: f.mnemonic?.trim() || undefined, source: 'path', topicId, level, order, sample: f.sample }),
    inReview: 0,
  })
}

export type LevelState = 'done' | 'open' | 'locked'
export interface LevelInfo {
  level: number
  code: string
  cards: FlashCard[]
  progress?: LevelProgress
  state: LevelState
}
export interface TopicPath {
  topic: Topic
  levels: LevelInfo[]
  boss: LevelInfo & { questions: number }
  passed: number
  total: number
  stars: number
  maxStars: number
  next?: LevelInfo
}

export async function topicPath(topicId: number): Promise<TopicPath | null> {
  const topic = await db.topics.get(topicId)
  if (!topic) return null
  const [cards, progress, questions] = await Promise.all([
    pathCards(topicId),
    db.levels.where('topicId').equals(topicId).toArray(),
    db.questions.where('topicId').equals(topicId).count(),
  ])
  const prog = new Map(progress.map((p) => [p.level, p]))
  const nums = [...new Set(cards.map((c) => c.level ?? 1))].sort((a, b) => a - b)
  let open = true
  const levels: LevelInfo[] = nums.map((n) => {
    const p = prog.get(n)
    const state: LevelState = p?.passedAt ? 'done' : open ? 'open' : 'locked'
    if (!p?.passedAt) open = false
    return { level: n, code: levelCode(topic, n), cards: cards.filter((c) => (c.level ?? 1) === n), progress: p, state }
  })
  const bp = prog.get(BOSS)
  const canBoss = levels.length > 0 && (questions > 0 || cards.length >= 4)
  const boss = {
    level: BOSS,
    code: levelCode(topic, BOSS),
    cards: [],
    progress: bp,
    questions,
    state: (bp?.passedAt ? 'done' : canBoss && levels.every((l) => l.state === 'done') ? 'open' : 'locked') as LevelState,
  }
  const all = canBoss ? [...levels, boss] : levels
  return {
    topic,
    levels,
    boss,
    passed: all.filter((l) => l.state === 'done').length,
    total: all.length,
    stars: all.reduce((n, l) => n + (l.progress?.stars ?? 0), 0),
    maxStars: all.length * 3,
    next: all.find((l) => l.state === 'open'),
  }
}

export async function topicsFor(subjectId: string) {
  const ts = await db.topics.where('subject').equals(subjectId).sortBy('order')
  return (await Promise.all(ts.map((t) => topicPath(t.id!)))).filter((p): p is TopicPath => !!p)
}

/** The level to continue: the open level of the topic studied most recently, else the first open level anywhere. */
export async function continueLevel(): Promise<{ path: TopicPath; level: LevelInfo } | null> {
  const recent = await db.levels.orderBy('passedAt').reverse().first()
  const order = recent ? [recent.topicId] : []
  for (const t of await db.topics.toArray()) if (!order.includes(t.id!)) order.push(t.id!)
  for (const id of order) {
    const p = await topicPath(id)
    if (p?.next) return { path: p, level: p.next }
  }
  return null
}
