import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, Bar, pct } from '../components/ui'
import { db, type Question } from '../lib/db'
import { subject } from '../lib/subjects'
import { saveSession, startSession } from '../lib/session'

const L = 'ABCD'

export default function Results() {
  const { id } = useParams()
  const nav = useNavigate()
  const data = useLiveQuery(async () => {
    const r = await db.results.get(Number(id))
    if (!r) return null
    const qs = (await db.questions.bulkGet(r.items.map((i) => i.questionId))).filter((q): q is Question => !!q)
    return { r, qs: new Map(qs.map((q) => [q.id!, q])) }
  }, [id])

  if (data === undefined) return <div className="page" aria-busy="true" />
  if (data === null)
    return (
      <div className="page">
        <div className="card empty">
          <h2>Result not found</h2>
          <Link className="btn" to="/progress">See all results</Link>
        </div>
      </div>
    )

  const { r, qs } = data
  const correct = r.items.filter((i) => i.correct).length
  const score = r.items.length ? correct / r.items.length : 0
  const missed = r.items.filter((i) => !i.correct)
  const bySubject = new Map<string, { right: number; total: number; ms: number }>()
  for (const it of r.items) {
    const q = qs.get(it.questionId)
    if (!q) continue
    const s = bySubject.get(q.subject) ?? { right: 0, total: 0, ms: 0 }
    s.total++
    s.ms += it.ms
    if (it.correct) s.right++
    bySubject.set(q.subject, s)
  }
  const avgSec = r.items.length ? Math.round(r.items.reduce((n, i) => n + i.ms, 0) / r.items.length / 1000) : 0
  const below = [...bySubject.entries()].filter(([, v]) => v.right / v.total < 0.5)

  const drillMissed = async () => {
    const s = await startSession({ mode: 'missed', ids: missed.map((m) => m.questionId) })
    if (s) {
      saveSession(s)
      nav('/run')
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p>{r.title}</p>
          <h1>{score >= 0.75 ? 'Passing pace. Keep it up.' : score >= 0.5 ? 'Above the floor. Push for 75%.' : 'Below 50%. Review the misses below.'}</h1>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card stat">
          <div className="v">{pct(score)}</div>
          <div className="l">Score · {correct} of {r.items.length}</div>
        </div>
        <div className="card stat">
          <div className="v">{avgSec}s</div>
          <div className="l">Average per item (exam pace is about 48s)</div>
        </div>
        <div className="card stat">
          <div className="v">{missed.length}</div>
          <div className="l">Missed, now in your Mistakes deck</div>
        </div>
      </div>

      {below.length > 0 && (
        <p className="notice warn">
          Below the 50% floor in {below.map(([s]) => subject(s).name).join(', ')}. On the real LET, any test under 50% fails even with a high average.
        </p>
      )}

      <div className="card stack">
        <div className="row between">
          <h2>By subject</h2>
          <span className="xsmall muted">Lines: 50% floor · 75% target</span>
        </div>
        {[...bySubject.entries()].map(([sid, v]) => (
          <div key={sid} className="stack" style={{ gap: 6 }}>
            <div className="row between small">
              <span className="row" style={{ gap: 8 }}>
                <Badge id={sid} size="sm" /> {subject(sid).name}
              </span>
              <span className="num">
                {v.right}/{v.total} · {Math.round(v.ms / v.total / 1000)}s each
              </span>
            </div>
            <Bar value={v.right / v.total} color={subject(sid).color} />
          </div>
        ))}
      </div>

      <div className="row">
        {missed.length > 0 && (
          <button className="btn primary" onClick={drillMissed}>
            Drill the {missed.length} you missed
          </button>
        )}
        <Link className="btn" to="/practice">Practice more</Link>
        <Link className="btn" to="/">Home</Link>
      </div>

      {missed.length > 0 && (
        <div className="stack">
          <h2>Review your misses</h2>
          {missed.map((m) => {
            const q = qs.get(m.questionId)
            if (!q) return null
            return (
              <div key={m.questionId} className="card stack" style={{ borderLeft: `5px solid ${subject(q.subject).color}` }}>
                <p style={{ fontWeight: 600 }}>{q.stem}</p>
                <p className="small">
                  {m.chosen === null ? <span className="muted">Not answered</span> : <span style={{ color: 'var(--coral-ink)' }}>✗ You chose {L[m.chosen]}. {q.choices[m.chosen]}</span>}
                </p>
                <p className="small" style={{ color: 'var(--green-ink)', fontWeight: 600 }}>
                  ✓ {L[q.answer]}. {q.choices[q.answer]}
                </p>
                {q.explanation && <p className="small muted">{q.explanation}</p>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
