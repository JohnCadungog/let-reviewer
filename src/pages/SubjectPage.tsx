import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Ring } from '../components/Ring'
import { addTopic, topicsFor } from '../services/content'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, Icon, pct, useToast } from '../components/ui'
import { db } from '../lib/db'
import { endOfToday } from '../lib/srs'
import { saveSession, startSession, type Mode } from '../lib/session'
import { subject } from '../lib/subjects'

export default function SubjectPage() {
  const { id = '' } = useParams()
  const s = subject(id)
  const nav = useNavigate()
  const toast = useToast()
  const data = useLiveQuery(async () => {
    const [lessons, questions, attempts, cards] = await Promise.all([
      db.lessons.where('subject').equals(id).toArray(),
      db.questions.where('subject').equals(id).count(),
      db.attempts.where('subject').equals(id).toArray(),
      db.cards.where('subject').equals(id).toArray(),
    ])
    const end = endOfToday()
    return {
      lessons,
      questions,
      acc: attempts.length ? attempts.filter((a) => a.correct).length / attempts.length : null,
      answered: attempts.length,
      due: cards.filter((c) => c.dueAt <= end && c.inReview !== 0).length,
      cards: cards.length,
    }
  }, [id])
  const topics = useLiveQuery(() => topicsFor(id), [id], [])
  const [newTopic, setNewTopic] = useState('')

  if (!data) return <div className="page" aria-busy="true" />

  const start = async (mode: Mode, count: number) => {
    const st = await startSession({ mode, subject: id, count })
    if (!st) return toast('No questions in this subject yet. Add some from Settings and content.')
    saveSession(st)
    nav('/run')
  }

  return (
    <div className="page" style={{ ['--c' as string]: s.color }}>
      <div className="subject-hero">
        <Link to="/subjects" className="btn ghost small back">‹ All subjects</Link>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <Badge id={id} />
          <h1>{s.name}</h1>
        </div>
        <p className="small">
          {data.answered ? `${pct(data.acc)} correct over ${data.answered} questions` : 'Not started yet'} · {data.questions} questions · {data.cards} flashcards
        </p>
      </div>

      <section className="stack">
        <div className="row between">
          <h2>Topics</h2>
          <span className="small muted">Finish each level path in order</span>
        </div>
        {topics.length ? (
          <div className="topic-list">
            {topics.map((t) => (
              <Link key={t.topic.id} to={`/topic/${t.topic.id}`} className="topic-row">
                <Ring value={t.total ? t.passed / t.total : 0} color={s.color} size={46} label={`${t.passed}/${t.total}`} />
                <span className="grow">
                  <strong>{t.topic.title}</strong>
                  <span className="small muted">
                    {t.total ? `${t.passed} of ${t.total} levels done` : 'No cards yet'}
                    {t.topic.sample ? ' · sample' : ''}
                  </span>
                </span>
                {t.stars > 0 && <span className="star-count" aria-label={`${t.stars} of ${t.maxStars} stars`}>★ {t.stars}/{t.maxStars}</span>}
                <span className="btn small primary">{t.next ? (t.passed ? 'Continue' : 'Start') : t.total ? 'Review' : 'Open'}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card empty small muted">No topics yet. Add one below, like a topic from the TOS.</div>
        )}
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!newTopic.trim()) return
            const tid = await addTopic(id, newTopic)
            setNewTopic('')
            nav(`/topic/${tid}`)
          }}
        >
          <input className="input grow" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} placeholder="New topic name, e.g. Measures of central tendency" aria-label="New topic name" />
          <button className="btn" disabled={!newTopic.trim()}><Icon name="plus" /> Add topic</button>
        </form>
      </section>

      <h2>More ways to study</h2>
      <div className="actions-grid">
        <a href="#lessons" className="action-tile" onClick={(e) => { e.preventDefault(); document.getElementById('lessons')?.scrollIntoView({ behavior: 'smooth' }) }}>
          <span className="ic"><Icon name="lessons" /></span>
          <strong>Read lessons</strong>
          <span className="d">{data.lessons.length} {data.lessons.length === 1 ? 'lesson' : 'lessons'} with key terms highlighted</span>
        </a>
        <Link to={`/review?deck=subject:${id}`} className="action-tile">
          <span className="ic"><Icon name="cards" /></span>
          <strong>Flashcards</strong>
          <span className="d">{data.due ? `${data.due} ready to review` : `${data.cards} cards, none due now`}</span>
        </Link>
        <button className="action-tile" onClick={() => start('quick', 10)} disabled={!data.questions}>
          <span className="ic"><Icon name="practice" /></span>
          <strong>Quick quiz</strong>
          <span className="d">10 questions, answer shown after each one</span>
        </button>
        <button className="action-tile" onClick={() => start('subject', 15)} disabled={!data.questions}>
          <span className="ic"><Icon name="clock" /></span>
          <strong>Practice test</strong>
          <span className="d">15 questions, timed, score at the end</span>
        </button>
        <Link to="/sheets/new" className="action-tile">
          <span className="ic"><Icon name="edit" /></span>
          <strong>Cheat sheet</strong>
          <span className="d">One page of this subject’s key facts</span>
        </Link>
      </div>

      <section id="lessons" className="stack">
        <h2>Lessons</h2>
        {data.lessons.length ? (
          <div className="card tight list">
            {data.lessons.map((l) => (
              <Link key={l.id} to={`/lesson/${l.id}`} className="list-item">
                <span className="grow">
                  {l.title}
                  {l.sample && <span className="xsmall muted"> · sample</span>}
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card empty">
            <p className="muted">No lessons for this subject yet.</p>
            <Link to="/manage#content" className="btn primary">Add lessons</Link>
          </div>
        )}
      </section>
    </div>
  )
}
