import { db, type Difficulty } from './db'
import { findSubject } from './subjects'
import { newCard } from './srs'
import { addPathCard, addTopic } from '../services/content'

/** RFC 4180-style CSV parser: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''))
}

const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
export const toCsv = (rows: string[][]) => rows.map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n'

export const TEMPLATE_HEADER = ['type', 'subject', 'lesson', 'text', 'choice_a', 'choice_b', 'choice_c', 'choice_d', 'answer', 'explanation_or_meaning', 'difficulty', 'topic', 'level']

export const TEMPLATE_ROWS: string[][] = [
  TEMPLATE_HEADER,
  ['lesson', 'Life and Works of Rizal', 'Rizal’s Exile in Dapitan', 'Rizal was exiled to Dapitan from 1892 to 1896. There he built a school, a clinic and a water system.', '', '', '', '', '', '', ''],
  ['term', 'Life and Works of Rizal', 'Rizal’s Exile in Dapitan', 'Dapitan', '', '', '', '', '', 'Place of Rizal’s exile, 1892 to 1896', ''],
  ['question', 'Life and Works of Rizal', 'Rizal’s Exile in Dapitan', 'Where was Rizal exiled from 1892 to 1896?', 'Calamba', 'Dapitan', 'Fort Santiago', 'Hong Kong', 'B', 'He was exiled to Dapitan, Zamboanga del Norte.', 'easy'],
  ['question', 'Mathematics', '', 'What is 25% of 80?', '15', '20', '25', '30', 'B', '0.25 × 80 = 20', 'easy', 'Percent', ''],
  ['card', 'Common Competencies', '', 'Julienne', '', '', '', '', '', 'Matchstick cut, about 3 mm × 3 mm × 5 cm', '', 'Basic knife cuts', '1'],
  ['card', 'Common Competencies', '', 'Brunoise', '', '', '', '', '', 'Tiny dice, about 3 mm cubes, cut from julienne', '', 'Basic knife cuts', '1'],
  ['card', 'Common Competencies', '', 'Chiffonade', '', '', '', '', '', 'Leafy herbs rolled and sliced into thin ribbons', '', 'Basic knife cuts', '2'],
]

export const templateCsv = () => toCsv(TEMPLATE_ROWS)

export interface ImportReport {
  cards: number
  topics: number
  lessons: number
  terms: number
  questions: number
  skipped: { line: number; reason: string }[]
}

export async function importCsv(text: string): Promise<ImportReport> {
  const rows = parseCsv(text)
  const report: ImportReport = { cards: 0, topics: 0, lessons: 0, terms: 0, questions: 0, skipped: [] }
  if (!rows.length) return report
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col = (name: string) => header.indexOf(name)
  const hasHeader = col('type') >= 0
  const idx = Object.fromEntries(TEMPLATE_HEADER.map((h, i) => [h, hasHeader ? col(h) : i]))
  const get = (r: string[], k: string) => (idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '')
  const body = hasHeader ? rows.slice(1) : rows

  const lessonCache = new Map<string, number>()
  const lessonId = async (subjectId: string, title: string, text?: string) => {
    if (!title) return undefined
    const key = `${subjectId}|${title.toLowerCase()}`
    if (lessonCache.has(key)) {
      const id = lessonCache.get(key)!
      if (text) {
        const l = await db.lessons.get(id)
        await db.lessons.update(id, { body: l?.body ? `${l.body}\n\n${text}` : text })
      }
      return id
    }
    const existing = await db.lessons.where('subject').equals(subjectId).filter((l) => l.title.toLowerCase() === title.toLowerCase()).first()
    let id: number
    if (existing) {
      id = existing.id!
      if (text) await db.lessons.update(id, { body: existing.body ? `${existing.body}\n\n${text}` : text })
    } else {
      id = (await db.lessons.add({ subject: subjectId, title, body: text ?? '', created: Date.now() })) as number
      report.lessons++
    }
    lessonCache.set(key, id)
    return id
  }

  const topicCache = new Map<string, number>()
  const topicId = async (subjectId: string, title: string) => {
    if (!title) return undefined
    const key = `${subjectId}|${title.toLowerCase()}`
    if (!topicCache.has(key)) {
      const before = await db.topics.count()
      topicCache.set(key, await addTopic(subjectId, title))
      if ((await db.topics.count()) > before) report.topics++
    }
    return topicCache.get(key)
  }

  for (let i = 0; i < body.length; i++) {
    const r = body[i]
    const line = i + (hasHeader ? 2 : 1)
    const type = get(r, 'type').toLowerCase()
    const subj = findSubject(get(r, 'subject'))
    if (!subj) {
      report.skipped.push({ line, reason: `Subject "${get(r, 'subject')}" not recognized` })
      continue
    }
    const lessonTitle = get(r, 'lesson')
    const text = get(r, 'text')
    if (!text) {
      report.skipped.push({ line, reason: 'The text column is empty' })
      continue
    }
    const tid = await topicId(subj.id, get(r, 'topic'))
    if (type === 'card') {
      const back = get(r, 'explanation_or_meaning')
      if (!back) {
        report.skipped.push({ line, reason: 'A card needs its answer in explanation_or_meaning' })
        continue
      }
      if (!tid) {
        report.skipped.push({ line, reason: 'A card needs a topic, so it can go on that topic’s level path' })
        continue
      }
      const lv = parseInt(get(r, 'level'), 10)
      await addPathCard(tid, { front: text, back, level: lv > 0 ? lv : undefined })
      report.cards++
    } else if (type === 'lesson') {
      const lid = await lessonId(subj.id, lessonTitle || 'Untitled lesson', text)
      if (tid && lid) await db.lessons.update(lid, { topicId: tid })
    } else if (type === 'term') {
      const meaning = get(r, 'explanation_or_meaning')
      if (!meaning) {
        report.skipped.push({ line, reason: 'A term needs its meaning in explanation_or_meaning' })
        continue
      }
      const lid = await lessonId(subj.id, lessonTitle || 'Key terms')
      const termId = (await db.terms.add({ lessonId: lid!, subject: subj.id, term: text, meaning })) as number
      await db.cards.add(newCard({ subject: subj.id, front: text, back: meaning, source: 'lesson', lessonId: lid, termId }))
      report.terms++
    } else if (type === 'question') {
      const choices = ['choice_a', 'choice_b', 'choice_c', 'choice_d'].map((k) => get(r, k))
      const ans = get(r, 'answer').toUpperCase()
      const answer = 'ABCD'.indexOf(ans.charAt(0))
      if (choices.some((c) => !c) || answer < 0 || ans.length !== 1) {
        report.skipped.push({ line, reason: 'A question needs all four choices and an answer of A, B, C or D' })
        continue
      }
      const d = get(r, 'difficulty').toLowerCase()
      const difficulty: Difficulty = d === 'easy' || d === 'difficult' ? d : 'moderate'
      await db.questions.add({
        subject: subj.id,
        lessonId: await lessonId(subj.id, lessonTitle),
        topicId: tid,
        stem: text,
        choices,
        answer,
        explanation: get(r, 'explanation_or_meaning'),
        difficulty,
        flagged: 0,
        created: Date.now(),
      })
      report.questions++
    } else {
      report.skipped.push({ line, reason: `Type "${get(r, 'type')}" should be card, lesson, term or question` })
    }
  }
  return report
}

export function download(name: string, content: string, type = 'text/csv') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
