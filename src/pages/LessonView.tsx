import { useLiveQuery } from 'dexie-react-hooks'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon, SubjectChip, useConfirm, useToast } from '../components/ui'
import { db, type KeyTerm } from '../lib/db'
import { newCard } from '../lib/srs'
import { saveSession, startSession } from '../lib/session'
import { subject } from '../lib/subjects'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function highlight(text: string, terms: KeyTerm[], onPick: (t: KeyTerm) => void): ReactNode[] {
  if (!terms.length) return [text]
  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length)
  const re = new RegExp(`(${sorted.map((t) => escapeRe(t.term)).join('|')})`, 'gi')
  return text.split(re).map((part, i) => {
    const t = sorted.find((x) => x.term.toLowerCase() === part.toLowerCase())
    return t ? (
      <button key={i} className="term-mark" onClick={() => onPick(t)} aria-label={`Key term: ${part}. Show meaning.`}>
        {part}
      </button>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  })
}

export default function LessonView() {
  const { id } = useParams()
  const lessonId = Number(id)
  const nav = useNavigate()
  const toast = useToast()
  const ask = useConfirm()
  const lesson = useLiveQuery(() => db.lessons.get(lessonId), [lessonId])
  const terms = useLiveQuery(() => db.terms.where('lessonId').equals(lessonId).toArray(), [lessonId], [])
  const carded = useLiveQuery(async () => new Set((await db.cards.where('lessonId').equals(lessonId).toArray()).map((c) => c.termId)), [lessonId], new Set<number | undefined>())
  const qCount = useLiveQuery(() => db.questions.where('lessonId').equals(lessonId).count(), [lessonId], 0)
  const [picked, setPicked] = useState<KeyTerm | null>(null)
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [newTerm, setNewTerm] = useState('')
  const [newMeaning, setNewMeaning] = useState('')

  const paragraphs = useMemo(() => (lesson?.body ?? '').split(/\n\s*\n/).filter((p) => p.trim()), [lesson?.body])

  if (lesson === undefined) return <div className="page" aria-busy="true" />
  if (!lesson)
    return (
      <div className="page">
        <div className="card empty">
          <h2>Lesson not found</h2>
          <Link to="/subjects" className="btn">Back to Subjects</Link>
        </div>
      </div>
    )

  const s = subject(lesson.subject)

  const addCard = async (t: KeyTerm) => {
    await db.cards.add(newCard({ subject: t.subject, front: t.term, back: t.meaning, source: 'lesson', lessonId, termId: t.id }))
    toast(`"${t.term}" added to your flashcards`)
  }
  const addAll = async () => {
    const missing = terms.filter((t) => !carded.has(t.id))
    await db.cards.bulkAdd(missing.map((t) => newCard({ subject: t.subject, front: t.term, back: t.meaning, source: 'lesson', lessonId, termId: t.id })))
    toast(`${missing.length} key terms added to your flashcards`)
  }
  const drill = async () => {
    const st = await startSession({ mode: 'quick', lessonId, count: 20 })
    if (st) {
      saveSession(st)
      nav('/run')
    }
  }
  const saveTerm = async () => {
    if (!newTerm.trim() || !newMeaning.trim()) return
    const termId = (await db.terms.add({ lessonId, subject: lesson.subject, term: newTerm.trim(), meaning: newMeaning.trim() })) as number
    await db.cards.add(newCard({ subject: lesson.subject, front: newTerm.trim(), back: newMeaning.trim(), source: 'lesson', lessonId, termId }))
    setNewTerm('')
    setNewMeaning('')
    toast('Key term saved and added to flashcards')
  }

  return (
    <div className="page">
      <div className="stack" style={{ gap: 8 }}>
        <Link to={`/subject/${lesson.subject}`} className="btn ghost small" style={{ alignSelf: 'flex-start' }}>‹ {subject(lesson.subject).name}</Link>
        <SubjectChip id={lesson.subject} />
        {editing ? (
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Lesson title" />
        ) : (
          <h1>{lesson.title}</h1>
        )}
      </div>

      <div className="row">
        <Link to={`/sheet/lesson/${lesson.id}`} className="btn">Cheat sheet</Link>
        <button className="btn primary" onClick={drill} disabled={!qCount}>
          {qCount ? `Quiz me on this lesson (${qCount})` : 'No questions for this lesson yet'}
        </button>
        {terms.some((t) => !carded.has(t.id)) && (
          <button className="btn" onClick={addAll}>
            Add all key terms to flashcards
          </button>
        )}
      </div>

      <div className="card" style={{ borderTop: `5px solid ${s.color}` }}>
        {editing ? (
          <div className="stack">
            <label className="field">
              Lesson text <span className="hint">Leave a blank line between paragraphs.</span>
              <textarea className="input" style={{ minHeight: 260 }} value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            <div className="row">
              <button
                className="btn primary"
                onClick={async () => {
                  await db.lessons.update(lessonId, { title: title.trim() || lesson.title, body })
                  setEditing(false)
                  toast('Lesson saved')
                }}
              >
                Save lesson
              </button>
              <button className="btn" onClick={() => setEditing(false)}>Cancel</button>
              <button
                className="btn danger"
                style={{ marginLeft: 'auto' }}
                onClick={async () => {
                  if (!(await ask(`Delete "${lesson.title}" and its key terms? Its questions stay in the bank.`, 'Delete lesson'))) return
                  await db.terms.where('lessonId').equals(lessonId).delete()
                  await db.lessons.delete(lessonId)
                  nav(`/subject/${lesson.subject}`)
                }}
              >
                <Icon name="trash" /> Delete lesson
              </button>
            </div>
          </div>
        ) : (
          <div className="lesson-body">
            {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{highlight(p, terms, setPicked)}</p>) : <p className="muted">This lesson has no text yet.</p>}
            <button
              className="btn small"
              onClick={() => {
                setTitle(lesson.title)
                setBody(lesson.body)
                setEditing(true)
              }}
            >
              <Icon name="edit" /> Edit lesson
            </button>
          </div>
        )}
      </div>

      {picked && (
        <div className="card stack term-pop" role="dialog" aria-label={`Key term ${picked.term}`}>
          <div className="row between">
            <h3>
              <mark>{picked.term}</mark>
            </h3>
            <button className="btn icon-btn ghost" onClick={() => setPicked(null)} aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
          <p>{picked.meaning}</p>
          {carded.has(picked.id) ? (
            <p className="small muted">✓ Already in your flashcards</p>
          ) : (
            <button className="btn primary" onClick={() => addCard(picked)}>
              <Icon name="card_add" /> Add to flashcards
            </button>
          )}
        </div>
      )}

      <div className="card stack">
        <h2>Key terms ({terms.length})</h2>
        <p className="small muted">Key terms are highlighted in yellow in the lesson. Tap one to see its meaning.</p>
        {terms.length > 0 && (
          <div className="list">
            {terms.map((t) => (
              <div key={t.id} className="list-item" style={{ cursor: 'default' }}>
                <span className="grow">
                  <strong>{t.term}</strong>
                  <br />
                  <span className="small muted">{t.meaning}</span>
                </span>
                <span className="xsmall muted">{carded.has(t.id) ? '✓ card' : ''}</span>
                <button
                  className="btn icon-btn ghost"
                  aria-label={`Delete key term ${t.term}`}
                  title="Delete"
                  onClick={async () => {
                    await db.terms.delete(t.id!)
                    await db.cards.where('termId').equals(t.id!).delete()
                  }}
                >
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="stack" style={{ gap: 8 }}>
          <label className="field">
            New key term
            <input className="input" value={newTerm} onChange={(e) => setNewTerm(e.target.value)} />
          </label>
          <label className="field">
            Its meaning
            <input className="input" value={newMeaning} onChange={(e) => setNewMeaning(e.target.value)} />
          </label>
          <button className="btn" onClick={saveTerm} disabled={!newTerm.trim() || !newMeaning.trim()}>
            <Icon name="plus" /> Save key term
          </button>
        </div>
      </div>
    </div>
  )
}
