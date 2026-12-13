import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Badge, useConfirm, useToast } from '../components/ui'
import { db } from '../lib/db'
import { EXAMS, EXAM_ORDER, subjectsFor, type ExamType } from '../lib/subjects'
import { loadSession, saveSession, startSession, type Mode } from '../lib/session'

const MODES: { id: Mode; name: string; desc: string; color: string }[] = [
  { id: 'quick', name: 'Quick quiz', desc: '10 questions. See the answer right after each one.', color: 'var(--blue)' },
  { id: 'weak', name: 'Practice my mistakes', desc: 'Questions you got wrong before, until you get them right.', color: 'var(--coral)' },
  { id: 'subject', name: 'Practice test', desc: 'One subject, timed. See your score at the end.', color: '#8A4FC4' },
  { id: 'mock', name: 'Full practice exam', desc: '150 questions, timed like the real LET.', color: 'var(--green)' },
  { id: 'flagged', name: 'Saved for later', desc: 'Questions you flagged to come back to.', color: '#D99A1E' },
]

export default function Practice() {
  const [params, setParams] = useSearchParams()
  const mode = (params.get('mode') as Mode) || null
  const [exam, setExam] = useState<ExamType>('genEd')
  const [scope, setScope] = useState<string>('genEd')
  const [count, setCount] = useState(10)
  const nav = useNavigate()
  const toast = useToast()
  const ask = useConfirm()
  const counts = useLiveQuery(async () => {
    const all = await db.questions.toArray()
    const m: Record<string, number> = {}
    for (const q of all) m[q.subject] = (m[q.subject] ?? 0) + 1
    return { m, flagged: all.filter((q) => q.flagged === 1).length, total: all.length }
  }, [], { m: {} as Record<string, number>, flagged: 0, total: 0 })

  const pick = (m: Mode) => {
    setParams({ mode: m })
    setCount(m === 'subject' ? 15 : m === 'weak' ? 20 : 10)
    setScope(m === 'subject' ? subjectsFor(exam)[0].id : exam)
  }

  const start = async () => {
    if (!mode) return
    if (loadSession() && !(await ask('You have an unfinished session. Starting a new one replaces it.', 'Start new'))) return
    const s = await startSession({ mode, subject: mode === 'mock' ? exam : scope, count })
    if (!s) {
      toast('No questions here yet. Add some from Settings and content.')
      return
    }
    saveSession(s)
    nav('/run')
  }

  const examTotal = subjectsFor(exam).reduce((n, s) => n + (counts.m[s.id] ?? 0), 0)

  if (!mode)
    return (
      <div className="page">
        <div className="page-head">
          <div>
            <h1>All ways to practice</h1>
            <p>{counts.total} questions in your bank</p>
          </div>
        </div>
        <div className="stack">
          {MODES.map((m) => (
            <button key={m.id} className="subject-tile" style={{ borderLeftColor: m.color, minHeight: 76 }} onClick={() => pick(m.id)}>
              <span className="grow">
                {m.name}
                <br />
                <span className="meta">{m.id === 'flagged' ? `${counts.flagged} saved · ` : ''}{m.desc}</span>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      </div>
    )

  const meta = MODES.find((m) => m.id === mode)!
  const showScope = mode === 'quick' || mode === 'weak' || mode === 'subject'
  const counts_ = mode === 'subject' ? [15, 30] : mode === 'weak' ? [10, 20] : [10, 20]

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <button className="btn ghost small" onClick={() => setParams({})}>‹ Back</button>
          <h1>{meta.name}</h1>
          <p>{meta.desc}</p>
        </div>
      </div>

      {mode !== 'flagged' && (
        <div className="seg" role="tablist" aria-label="Exam">
          {EXAM_ORDER.map((e) => (
            <button
              key={e}
              role="tab"
              aria-selected={exam === e}
              className={exam === e ? 'on' : ''}
              onClick={() => {
                setExam(e)
                setScope(mode === 'subject' ? subjectsFor(e)[0].id : e)
              }}
            >
              {EXAMS[e].name}
            </button>
          ))}
        </div>
      )}

      {showScope && (
        <div className="stack">
          <h3>{mode === 'subject' ? 'Choose a subject' : 'What to drill'}</h3>
          <div className="subject-grid">
            {mode !== 'subject' && (
              <button className={`subject-tile ${scope === exam ? 'on' : ''}`} style={{ borderLeftColor: 'var(--ink-3)' }} onClick={() => setScope(exam)} aria-pressed={scope === exam}>
                <span className="grow">
                  All {EXAMS[exam].name}
                  <br />
                  <span className="meta">{examTotal} questions, mixed</span>
                </span>
              </button>
            )}
            {subjectsFor(exam).map((s) => (
              <button key={s.id} className={`subject-tile ${scope === s.id ? 'on' : ''}`} style={{ borderLeftColor: s.color }} onClick={() => setScope(s.id)} aria-pressed={scope === s.id}>
                <Badge id={s.id} />
                <span className="grow">
                  {s.name}
                  <br />
                  <span className="meta">{counts.m[s.id] ?? 0} questions</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {showScope && (
        <div className="row">
          <span className="muted small">Items</span>
          <div className="seg">
            {counts_.map((n) => (
              <button key={n} className={count === n ? 'on' : ''} onClick={() => setCount(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'mock' && (
        <div className="notice">
          {EXAMS[exam].items} items in {EXAMS[exam].minutes / 60} hours, split by the official subject weights, with about 30% easy, 50% moderate and 20% difficult items.
          {examTotal < EXAMS[exam].items && ` Your bank has ${examTotal} ${EXAMS[exam].name} questions, so this mock uses all of them with the time scaled to match.`}
        </div>
      )}

      <div className="action-bar">
        <button className="btn primary big" onClick={start}>
          Start {meta.name}
        </button>
      </div>
    </div>
  )
}
