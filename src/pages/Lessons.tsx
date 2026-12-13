import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge, Icon, SubjectChip, useToast } from '../components/ui'
import { db } from '../lib/db'
import { newCard } from '../lib/srs'
import { EXAMS, EXAM_ORDER, SUBJECTS, subject, subjectsFor } from '../lib/subjects'

export default function Lessons() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'notes' ? 'notes' : 'lessons'
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Lessons</h1>
          <p>Read, highlight key terms, and keep your own notes</p>
        </div>
        <Link to="/manage#content" className="btn small">+ Add content</Link>
      </div>
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={tab === 'lessons'} className={tab === 'lessons' ? 'on' : ''} onClick={() => setParams({})}>
          Lessons
        </button>
        <button role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'on' : ''} onClick={() => setParams({ tab: 'notes' })}>
          My Notes
        </button>
      </div>
      {tab === 'lessons' ? <LessonList /> : <Notes />}
    </div>
  )
}

function LessonList() {
  const lessons = useLiveQuery(() => db.lessons.toArray(), [])
  const qCounts = useLiveQuery(async () => {
    const m: Record<number, number> = {}
    for (const q of await db.questions.toArray()) if (q.lessonId) m[q.lessonId] = (m[q.lessonId] ?? 0) + 1
    return m
  }, [], {} as Record<number, number>)
  if (!lessons) return null
  if (!lessons.length)
    return (
      <div className="card empty">
        <h2>No lessons yet</h2>
        <p className="muted">Add a lesson by hand or import your subjects and lessons from the spreadsheet template.</p>
        <Link to="/manage#content" className="btn primary">Add your lessons</Link>
      </div>
    )
  return (
    <>
      {EXAM_ORDER.map((e) => {
        const subs = subjectsFor(e).filter((s) => lessons.some((l) => l.subject === s.id))
        if (!subs.length) return null
        return (
          <div key={e} className="stack">
            <h2>{EXAMS[e].name}</h2>
            {subs.map((s) => (
              <div key={s.id} className="card tight" style={{ borderLeft: `5px solid ${s.color}` }}>
                <div className="row" style={{ paddingBottom: 4 }}>
                  <Badge id={s.id} size="sm" />
                  <h3>{s.name}</h3>
                </div>
                <div className="list">
                  {lessons
                    .filter((l) => l.subject === s.id)
                    .map((l) => (
                      <Link key={l.id} to={`/lesson/${l.id}`} className="list-item">
                        <span className="grow">
                          {l.title}
                          {l.sample && <span className="xsmall muted"> · sample</span>}
                          <br />
                          <span className="xsmall muted">{qCounts[l.id!] ?? 0} questions</span>
                        </span>
                        <span aria-hidden="true">›</span>
                      </Link>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )
      })}
    </>
  )
}

type NoteMode = 'term' | 'blank' | 'list'

export function Notes() {
  const toast = useToast()
  const [mode, setMode] = useState<NoteMode>('term')
  const [subj, setSubj] = useState(SUBJECTS[0].id)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [mnemonic, setMnemonic] = useState('')
  const [sentence, setSentence] = useState('')
  const [list, setList] = useState('')
  const [error, setError] = useState('')
  const notes = useLiveQuery(() => db.cards.where('source').equals('note').reverse().sortBy('created'), [])

  const reset = () => {
    setFront('')
    setBack('')
    setMnemonic('')
    setSentence('')
    setList('')
    setError('')
  }

  const add = async () => {
    setError('')
    if (mode === 'term') {
      if (!front.trim() || !back.trim()) return setError('Fill in both the term and what it means.')
      await db.cards.add(newCard({ subject: subj, front: front.trim(), back: back.trim(), mnemonic: mnemonic.trim() || undefined, source: 'note' }))
      toast('Card added. It shows up in today’s review.')
    } else if (mode === 'blank') {
      const blanks = [...sentence.matchAll(/\[([^\]]+)\]/g)]
      if (!blanks.length) return setError('Put the word to hide in square brackets, like [Professionalization].')
      const f = sentence.replace(/\[([^\]]+)\]/g, '______')
      const b = blanks.map((m) => m[1]).join(', ')
      await db.cards.add(newCard({ subject: subj, front: f.trim(), back: `${b}\n\n${sentence.replace(/\[|\]/g, '').trim()}`, mnemonic: mnemonic.trim() || undefined, source: 'note' }))
      toast('Fill-in-the-blank card added')
    } else {
      const lines = list.split('\n').map((l) => l.trim()).filter(Boolean)
      const pairs = lines.map((l) => {
        const m = l.match(/^(.+?)\s+[-–—:]\s+(.+)$/) ?? l.match(/^(.+?)\t(.+)$/)
        return m ? [m[1].trim(), m[2].trim()] : null
      })
      const bad = pairs.findIndex((p) => !p)
      if (!lines.length) return setError('Paste at least one line.')
      if (bad >= 0) return setError(`Line ${bad + 1} needs a dash between the term and its meaning: "term - meaning".`)
      await db.cards.bulkAdd(pairs.map((p) => newCard({ subject: subj, front: p![0], back: p![1], source: 'note' })))
      toast(`${pairs.length} cards added`)
    }
    reset()
  }

  return (
    <>
      <div className="card stack">
        <h2>Add something to memorize</h2>
        <div className="seg">
          {(
            [
              ['term', 'Term and meaning'],
              ['blank', 'Fill in the blank'],
              ['list', 'Paste a list'],
            ] as const
          ).map(([m, label]) => (
            <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          Subject
          <select className="input" value={subj} onChange={(e) => setSubj(e.target.value)}>
            {EXAM_ORDER.map((e) => (
              <optgroup key={e} label={EXAMS[e].name}>
                {subjectsFor(e).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {mode === 'term' && (
          <>
            <label className="field">
              Term or question
              <input className="input" value={front} onChange={(e) => setFront(e.target.value)} />
            </label>
            <label className="field">
              Meaning or answer
              <textarea className="input" style={{ minHeight: 90 }} value={back} onChange={(e) => setBack(e.target.value)} />
            </label>
          </>
        )}
        {mode === 'blank' && (
          <label className="field">
            Sentence
            <span className="hint">Put the part to hide in square brackets: RA 7836 is the Philippine Teachers [Professionalization] Act of 1994</span>
            <textarea className="input" style={{ minHeight: 90 }} value={sentence} onChange={(e) => setSentence(e.target.value)} />
          </label>
        )}
        {mode === 'list' && (
          <label className="field">
            One card per line
            <span className="hint">Write each line as: term - meaning</span>
            <textarea className="input" value={list} onChange={(e) => setList(e.target.value)} placeholder={'Id - pleasure principle\nEgo - reality principle\nSuperego - conscience'} />
          </label>
        )}
        {mode !== 'list' && (
          <label className="field">
            Memory trick <span className="hint">Optional. An acronym, rhyme or picture that helps you remember.</span>
            <input className="input" value={mnemonic} onChange={(e) => setMnemonic(e.target.value)} />
          </label>
        )}
        {error && <p className="notice warn small" role="alert">{error}</p>}
        <button className="btn primary" onClick={add}>
          <Icon name="plus" /> Add {mode === 'list' ? 'cards' : 'card'}
        </button>
      </div>

      <div className="stack">
        <h2>Your notes ({notes?.length ?? 0})</h2>
        {notes?.length ? (
          <div className="card tight list">
            {notes.map((n) => (
              <div key={n.id} className="list-item" style={{ cursor: 'default' }}>
                <span className="badge sm" style={{ background: subject(n.subject).color }} aria-hidden="true">{subject(n.subject).short}</span>
                <span className="grow">
                  <strong>{n.front}</strong>
                  <br />
                  <span className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{n.back.split('\n')[0]}</span>
                </span>
                <button
                  className="btn icon-btn ghost"
                  aria-label={`Delete ${n.front}`}
                  title="Delete"
                  onClick={async () => {
                    await db.cards.delete(n.id!)
                    toast('Note deleted')
                  }}
                >
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">Notes you add appear here and in your Flashcards.</p>
        )}
      </div>
      <SubjectChipLegend />
    </>
  )
}

const SubjectChipLegend = () => (
  <p className="xsmall muted">
    Each subject keeps one color everywhere, so the color itself reminds you of the subject. Example: <SubjectChip id="rizal" />
  </p>
)

export function NotesPage() {
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link to="/cards" className="btn ghost small">‹ Flashcards</Link>
          <h1>My notes</h1>
          <p>Type anything you want to memorize. It becomes a flashcard right away.</p>
        </div>
      </div>
      <Notes />
    </div>
  )
}
