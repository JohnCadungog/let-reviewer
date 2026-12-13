/**
 * AI adapter: the single doorway for any future AI feature.
 *
 * Off by default. Screens never call a model directly. They ask for a task here,
 * the result is stored as a Draft, and nothing changes the student's content until
 * they approve the draft. Approved drafts are applied through the same services the
 * screens use (content.ts, sheets.ts), so AI content follows the same rules.
 *
 * To connect a model, see src/ai/README.md.
 */
import { db, getSetting, type CheatSheet, type Draft } from '../lib/db'
import { addPathCard } from '../services/content'
import { saveSheet } from '../services/sheets'

export type AiTask =
  | { kind: 'cardsFromLesson'; lessonId: number; topicId: number }
  | { kind: 'questionsForTopic'; topicId: number; count: number }
  | { kind: 'explainAnswer'; questionId: number; chosen: number }
  | { kind: 'cheatSheetForTopic'; topicId: number }
  | { kind: 'nextStep' }
  | { kind: 'lapisChat'; message: string }

/** What each task returns. Drafts hold these until the student approves. */
export interface AiResults {
  cardsFromLesson: { cards: { front: string; back: string; level?: number }[] }
  questionsForTopic: { questions: { stem: string; choices: string[]; answer: number; explanation: string }[] }
  explainAnswer: { text: string }
  cheatSheetForTopic: { sheet: CheatSheet }
  nextStep: { text: string; link?: string }
  lapisChat: { text: string }
}

export interface AiProvider {
  name: string
  run<K extends AiTask['kind']>(task: Extract<AiTask, { kind: K }>, context: unknown): Promise<AiResults[K]>
}

let provider: AiProvider | null = null

export const ai = {
  /** Register a provider (for example one that calls your own server proxy). */
  use(p: AiProvider | null) {
    provider = p
  },
  async enabled() {
    return !!provider && (await getSetting<boolean>('aiEnabled', false))
  },
  /** Run a task and return the result directly (for read-only help like explanations). */
  async run<K extends AiTask['kind']>(task: Extract<AiTask, { kind: K }>): Promise<AiResults[K] | null> {
    if (!(await ai.enabled()) || !provider) return null
    return provider.run(task, await contextFor(task))
  },
  /** Run a task that would add content, and save the result as a draft for review. */
  async draft<K extends AiTask['kind']>(task: Extract<AiTask, { kind: K }>): Promise<number | null> {
    const result = await ai.run(task)
    if (!result) return null
    const t = task as { topicId?: number; lessonId?: number }
    const target = { topicId: t.topicId, lessonId: t.lessonId }
    return (await db.drafts.add({ task: task.kind, target, payload: result, status: 'pending', created: Date.now() })) as number
  },
}

/** The facts a model gets with a task: only the student's own content, never personal data. */
async function contextFor(task: AiTask) {
  if (task.kind === 'cardsFromLesson') {
    const lesson = await db.lessons.get(task.lessonId)
    return { lesson, terms: await db.terms.where('lessonId').equals(task.lessonId).toArray(), topic: await db.topics.get(task.topicId) }
  }
  if ('topicId' in task) {
    const topic = await db.topics.get(task.topicId)
    const cards = await db.cards.where('topicId').equals(task.topicId).toArray()
    return { topic, cards: cards.map((c) => ({ front: c.front, back: c.back, level: c.level })) }
  }
  if ('questionId' in task) return { question: await db.questions.get(task.questionId) }
  return {}
}

/** Apply an approved draft through the normal services. */
export async function approveDraft(id: number) {
  const d = (await db.drafts.get(id)) as Draft | undefined
  if (!d || d.status !== 'pending') return
  if (d.task === 'cardsFromLesson' && d.target.topicId) {
    for (const c of (d.payload as AiResults['cardsFromLesson']).cards) await addPathCard(d.target.topicId, c)
  } else if (d.task === 'questionsForTopic' && d.target.topicId) {
    const t = await db.topics.get(d.target.topicId)
    for (const q of (d.payload as AiResults['questionsForTopic']).questions)
      await db.questions.add({ ...q, subject: t!.subject, topicId: t!.id, difficulty: 'moderate', flagged: 0, created: Date.now() })
  } else if (d.task === 'cheatSheetForTopic') {
    await saveSheet((d.payload as AiResults['cheatSheetForTopic']).sheet)
  }
  await db.drafts.update(id, { status: 'approved' })
}

export const rejectDraft = (id: number) => db.drafts.update(id, { status: 'rejected' })
