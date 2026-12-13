import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Bar, pct } from '../components/ui'
import { db } from '../lib/db'
import { streak } from '../services/streak'
import { saveSession, startSession } from '../lib/session'
import { EXAMS, EXAM_ORDER, subject, subjectsFor } from '../lib/subjects'

export default function Progress() {
  const nav = useNavigate()
  const data = useLiveQuery(async () => {
    const attempts = await db.attempts.toArray()
    const lessons = new Map((await db.lessons.toArray()).map((l) => [l.id!, l]))
    const subj: Record<string, { right: number; total: number }> = {}
    const les: Record<number, { right: number; total: number }> = {}
    for (const a of attempts) {
      subj[a.subject] ??= { right: 0, total: 0 }
      subj[a.subject].total++
      if (a.correct) subj[a.subject].right++
      if (a.lessonId) {
        les[a.lessonId] ??= { right: 0, total: 0 }
        les[a.lessonId].total++
        if (a.correct) les[a.lessonId].right++
      }
    }
    const weak = [
      ...Object.entries(subj).map(([id, v]) => ({ kind: 'subject' as const, id, name: subject(id).name, subject: id, acc: v.right / v.total, n: v.total })),
      ...Object.entries(les)
        .filter(([id]) => lessons.has(Number(id)))
        .map(([id, v]) => ({ kind: 'lesson' as const, id, name: lessons.get(Number(id))!.title, subject: lessons.get(Number(id))!.subject, acc: v.right / v.total, n: v.total })),
    ]
      .filter((w) => w.acc < 0.75)
      .sort((a, b) => a.acc - b.acc)
      .slice(0, 5)
    const cards = await db.cards.toArray()
    return {
      answered: attempts.length,
      acc: attempts.length ? attempts.filter((a) => a.correct).length / attempts.length : null,
      subj,
      weak,
      learned: cards.filter((c) => c.srs.reps > 0 && c.srs.stability >= 21).length,
      cards: cards.length,
      streak: await streak(),
      results: await db.results.orderBy('at').reverse().limit(10).toArray(),
    }
  }, [])

  if (!data) return <div className="page" aria-busy="true" />

  const drill = async (w: (typeof data.weak)[number]) => {
    const s = w.kind === 'lesson' ? await startSession({ mode: 'quick', lessonId: Number(w.id), count: 20 }) : await startSession({ mode: 'weak', subject: w.id, count: 20 })
    if (s) {
      saveSession(s)
      nav('/run')
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Progress</h1>
          <p>Aim for 75% in every subject. Under 50% in any test fails the LET.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card stat">
          <div className="v">{pct(data.acc)}</div>
          <div className="l">Overall accuracy</div>
        </div>
        <div className="card stat">
          <div className="v">{data.answered}</div>
          <div className="l">Questions answered</div>
        </div>
        <div className="card stat">
          <div className="v">{data.learned}<span className="small muted">/{data.cards}</span></div>
          <div className="l">Cards well learned (3+ weeks)</div>
        </div>
        <div className="card stat">
          <div className="v">{data.streak}</div>
          <div className="l">Day streak</div>
        </div>
      </div>

      <div className="card stack">
        <h2>Weakest topics</h2>
        {data.weak.length ? (
          <div className="list">
            {data.weak.map((w) => (
              <div key={w.kind + w.id} className="list-item" style={{ cursor: 'default' }}>
                <Badge id={w.subject} size="sm" />
                <span className="grow">
                  {w.name}
                  <br />
                  <span className="xsmall muted">
                    {w.kind === 'lesson' ? 'Lesson' : 'Subject'} · {pct(w.acc)} of {w.n}
                  </span>
                </span>
                {w.kind === 'lesson' && (
                  <Link className="btn small ghost" to={`/lesson/${w.id}`}>Read</Link>
                )}
                <button className="btn small" onClick={() => drill(w)}>Drill</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">{data.answered ? 'Nothing under 75% right now. Nice work.' : 'Answer some questions and your weak spots show up here.'}</p>
        )}
      </div>

      {EXAM_ORDER.map((e) => (
        <div key={e} className="card stack">
          <div className="row between">
            <h2>{EXAMS[e].name}</h2>
            <span className="xsmall muted">Lines: 50% floor · 75% target</span>
          </div>
          {subjectsFor(e).map((s) => {
            const v = data.subj[s.id]
            return (
              <div key={s.id} className="stack" style={{ gap: 6 }}>
                <div className="row between small">
                  <span className="row" style={{ gap: 8 }}>
                    <Badge id={s.id} size="sm" /> {s.name}
                  </span>
                  <span className="num muted">{v ? `${pct(v.right / v.total)} · ${v.total}` : 'not started'}</span>
                </div>
                <Bar value={v ? v.right / v.total : null} color={s.color} />
              </div>
            )
          })}
        </div>
      ))}

      <div className="card stack">
        <h2>Recent results</h2>
        {data.results.length ? (
          <div className="list">
            {data.results.map((r) => {
              const c = r.items.filter((i) => i.correct).length
              return (
                <Link key={r.id} to={`/results/${r.id}`} className="list-item">
                  <span className="grow">
                    {r.title}
                    <br />
                    <span className="xsmall muted">{new Date(r.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </span>
                  <strong className="num">{pct(r.items.length ? c / r.items.length : 0)}</strong>
                </Link>
              )
            })}
          </div>
        ) : (
          <p className="muted small">Finished drills and exams appear here.</p>
        )}
      </div>
    </div>
  )
}
