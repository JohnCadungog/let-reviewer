import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { Badge } from '../components/ui'
import { db, type CardSource } from '../lib/db'
import { endOfToday } from '../lib/srs'
import { EXAMS, subjectsFor, type ExamType } from '../lib/subjects'

const SOURCES: { id: CardSource; name: string; desc: string; color: string }[] = [
  { id: 'note', name: 'My Notes', desc: 'Things you typed in to memorize', color: 'var(--blue)' },
  { id: 'mistake', name: 'Mistakes', desc: 'Questions you got wrong in drills', color: 'var(--coral)' },
  { id: 'lesson', name: 'Lesson key terms', desc: 'Highlighted terms from your lessons', color: '#D99A1E' },
  { id: 'question', name: 'Saved questions', desc: 'Questions you turned into cards', color: 'var(--green)' },
]

export default function Cards() {
  const stats = useLiveQuery(async () => {
    const all = await db.cards.toArray()
    const end = endOfToday()
    const by = (key: (c: (typeof all)[number]) => string) => {
      const m: Record<string, { due: number; total: number }> = {}
      for (const c of all) {
        const k = key(c)
        m[k] ??= { due: 0, total: 0 }
        m[k].total++
        if (c.dueAt <= end) m[k].due++
      }
      return m
    }
    return { due: all.filter((c) => c.dueAt <= end).length, total: all.length, subject: by((c) => c.subject), source: by((c) => c.source) }
  }, [])

  if (!stats) return <div className="page" aria-busy="true" />

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Flashcards</h1>
          <p>{stats.total} cards · reviews scheduled with spaced repetition</p>
        </div>
        <Link to="/lessons?tab=notes" className="btn small">+ Add card</Link>
      </div>

      <div className="card row between" style={{ padding: 20 }}>
        <div>
          <div className="big-number" style={{ fontSize: '2.4rem' }}>{stats.due}</div>
          <p className="muted small">due today, all subjects mixed</p>
        </div>
        {stats.due > 0 ? (
          <Link to="/review" className="btn primary">Start review</Link>
        ) : (
          <span className="notice ok small">All caught up</span>
        )}
      </div>

      <div className="stack">
        <h2>Decks</h2>
        <div className="subject-grid">
          {SOURCES.map((s) => {
            const v = stats.source[s.id] ?? { due: 0, total: 0 }
            return (
              <Link key={s.id} to={`/review?deck=source:${s.id}`} className="subject-tile" style={{ borderLeftColor: s.color }}>
                <span className="grow">
                  {s.name}
                  <br />
                  <span className="meta">
                    {v.due} due · {v.total} cards
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      {(Object.keys(EXAMS) as ExamType[]).map((e) => (
        <div key={e} className="stack">
          <h2>{EXAMS[e].name}</h2>
          <div className="subject-grid">
            {subjectsFor(e).map((s) => {
              const v = stats.subject[s.id] ?? { due: 0, total: 0 }
              return (
                <Link key={s.id} to={`/review?deck=subject:${s.id}`} className="subject-tile" style={{ borderLeftColor: s.color }}>
                  <Badge id={s.id} />
                  <span className="grow">
                    {s.name}
                    <br />
                    <span className="meta">
                      {v.due} due · {v.total} cards
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
