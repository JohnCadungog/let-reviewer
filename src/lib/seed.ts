import { db, getSetting, setSetting } from './db'
import { SAMPLE_LESSONS, SAMPLE_QUESTIONS } from '../data/samples'
import { newCard } from './srs'

export async function seedIfEmpty() {
  if (await getSetting('seeded', false)) return
  await db.transaction('rw', [db.lessons, db.terms, db.questions, db.cards, db.settings], async () => {
    const lessonIds = new Map<string, number>()
    for (const l of SAMPLE_LESSONS) {
      const id = (await db.lessons.add({ subject: l.subject, title: l.title, body: l.body, sample: true, created: Date.now() })) as number
      lessonIds.set(l.title, id)
      for (const [term, meaning] of l.terms) {
        const termId = (await db.terms.add({ lessonId: id, subject: l.subject, term, meaning, sample: true })) as number
        await db.cards.add(newCard({ subject: l.subject, front: term, back: meaning, source: 'lesson', lessonId: id, termId, sample: true }))
      }
    }
    for (const q of SAMPLE_QUESTIONS) {
      await db.questions.add({
        subject: q.subject,
        lessonId: q.lesson ? lessonIds.get(q.lesson) : undefined,
        stem: q.stem,
        choices: [...q.choices],
        answer: q.answer,
        explanation: q.explanation,
        difficulty: q.difficulty,
        flagged: 0,
        sample: true,
        created: Date.now(),
      })
    }
    await setSetting('seeded', true)
  })
}

export async function removeSamples() {
  await db.transaction('rw', [db.lessons, db.terms, db.questions, db.cards, db.attempts], async () => {
    const qs = (await db.questions.filter((q) => !!q.sample).primaryKeys()) as number[]
    await db.attempts.where('questionId').anyOf(qs).delete()
    await db.questions.bulkDelete(qs)
    await db.cards.filter((c) => !!c.sample || (c.questionId !== undefined && qs.includes(c.questionId))).delete()
    await db.terms.filter((t) => !!t.sample).delete()
    await db.lessons.filter((l) => !!l.sample).delete()
  })
}
