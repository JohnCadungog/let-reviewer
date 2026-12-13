/**
 * Built-in content pack: about 6,000 TOS-based flashcards (Gen Ed, Prof Ed, Home Economics majorship)
 * plus one board-exam style question per card. Loaded once into IndexedDB from public/packs/.
 * Source text lives in the project files (cards/src/*.txt) and is compiled by a build script.
 */
import { db, getSetting, setSetting, type Difficulty, type Question } from './db'
import { newCard } from './srs'
import { addTopic } from '../services/content'

export const PACK_ID = 'let-pack-v1'

interface PackTopic {
  subject: string
  title: string
  /** [front, back, level] */
  cards: [string, string, number][]
  /** [card index, four card indexes whose backs are the choices]; the answer is the card itself */
  q?: [number, number[]][]
}

const stemFor = (front: string) => (front.endsWith('?') || front.includes('___') ? front : `Which best matches “${front}”?`)
const difficultyFor = (level: number): Difficulty => (level <= 2 ? 'easy' : level <= 4 ? 'moderate' : 'difficult')

let running: Promise<void> | null = null

/** Adds the pack once. Safe to call on every start; runs in the background and in one transaction. */
export function seedPack() {
  running ??= load().catch((e) => {
    running = null
    console.warn('Could not load the built-in card pack', e)
  })
  return running
}

async function load() {
  if (await getSetting(PACK_ID, false)) return
  const res = await fetch(`packs/${PACK_ID}.json`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const pack = (await res.json()) as { topics: PackTopic[] }
  await db.transaction('rw', [db.topics, db.cards, db.questions, db.settings], async () => {
    if (await getSetting(PACK_ID, false)) return
    const now = Date.now()
    for (const t of pack.topics) {
      const topicId = await addTopic(t.subject, t.title)
      const existing = await db.cards.where('topicId').equals(topicId).filter((c) => c.source === 'path').toArray()
      const offset = existing.length ? Math.max(...existing.map((c) => c.level ?? 1)) : 0
      const order = new Map<number, number>()
      await db.cards.bulkAdd(
        t.cards.map(([front, back, lv]) => {
          const level = lv + offset
          const o = order.get(level) ?? 0
          order.set(level, o + 1)
          return { ...newCard({ subject: t.subject, front, back, source: 'path', topicId, level, order: o }), inReview: 0 as const }
        }),
      )
      const questions: Question[] = (t.q ?? []).map(([i, idx]) => {
        const [front, back, lv] = t.cards[i]
        return {
          subject: t.subject,
          topicId,
          stem: stemFor(front),
          choices: idx.map((k) => t.cards[k][1]),
          answer: idx.indexOf(i),
          explanation: `${front}: ${back}`,
          difficulty: difficultyFor(lv),
          flagged: 0,
          created: now,
        }
      })
      if (questions.length) await db.questions.bulkAdd(questions)
    }
    await setSetting(PACK_ID, true)
  })
}
