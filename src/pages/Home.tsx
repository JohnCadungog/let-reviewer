import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/ui'
import { db, getSetting, streak } from '../lib/db'
import { endOfToday } from '../lib/srs'
import { loadSession, saveSession, startSession } from '../lib/session'

export default function Home() {
  const nav = useNavigate()
  const due = useLiveQuery(() => db.cards.where('dueAt').belowOrEqual(endOfToday()).count(), [], 0)
  const total = useLiveQuery(() => db.cards.count(), [], 0)
  const examDate = useLiveQuery(() => getSetting<string | null>('examDate', null), [], null)
  const days = useLiveQuery(() => streak(), [], 0)
  const answeredToday = useLiveQuery(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return db.attempts.where('at').aboveOrEqual(d.getTime()).count()
  }, [], 0)
  const active = loadSession()

  const daysLeft = examDate ? Math.ceil((Date.parse(examDate + 'T08:00:00') - Date.now()) / 86_400_000) : null

  const quick = async () => {
    const s = await startSession({ mode: 'quick', subject: 'genEd', count: 10 })
    if (s) {
      saveSession(s)
      nav('/run')
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Today</h1>
          <p>
            {days > 0 ? `${days}-day streak` : 'Start a streak today'} · {answeredToday} questions answered today
          </p>
        </div>
        <Link to="/manage" className="btn icon-btn" aria-label="Settings and content" title="Settings and content">
          <Icon name="settings" />
        </Link>
      </div>

      {active && (
        <div className="card row between">
          <div className="grow">
            <h3>Continue where you left off</h3>
            <p className="muted small">
              {active.title} · item {active.index + 1} of {active.ids.length}
            </p>
          </div>
          <Link to="/run" className="btn primary">Resume</Link>
        </div>
      )}

      <div className="card stack center" style={{ padding: 24 }}>
        <p className="muted">Cards due today</p>
        <div className="big-number">{due}</div>
        {due > 0 ? (
          <Link to="/review" className="btn primary big">Start Daily Review</Link>
        ) : total > 0 ? (
          <p className="notice ok">All caught up. Drill some questions or add new cards.</p>
        ) : (
          <Link to="/lessons" className="btn primary big">Add something to memorize</Link>
        )}
      </div>

      <div className="stack">
        <h2>Practice now</h2>
        <div className="subject-grid">
          <button className="subject-tile" style={{ borderLeftColor: 'var(--blue)' }} onClick={quick}>
            <span className="grow">
              Quick Drill
              <br />
              <span className="meta">10 mixed Gen Ed questions</span>
            </span>
          </button>
          <Link to="/practice?mode=weak" className="subject-tile" style={{ borderLeftColor: 'var(--coral)' }}>
            <span className="grow">
              Weak-Spot Drill
              <br />
              <span className="meta">Your most-missed questions</span>
            </span>
          </Link>
          <Link to="/practice?mode=mock" className="subject-tile" style={{ borderLeftColor: 'var(--green)' }}>
            <span className="grow">
              Mock Board Exam
              <br />
              <span className="meta">Timed, like the real LET</span>
            </span>
          </Link>
        </div>
      </div>

      <div className="card row between">
        <div className="grow">
          <h3>{daysLeft === null ? 'Set your exam date' : daysLeft > 0 ? `${daysLeft} days to the board exam` : daysLeft === 0 ? 'Exam day. You’ve got this.' : 'Exam date has passed'}</h3>
          <p className="muted small">
            {daysLeft === null ? 'Flashcard reviews get scheduled so everything is reviewed before exam day.' : `Exam on ${new Date(examDate + 'T00:00:00').toLocaleDateString(undefined, { dateStyle: 'long' })}`}
          </p>
        </div>
        <Link to="/manage#settings" className="btn small">{daysLeft === null ? 'Set date' : 'Change'}</Link>
      </div>
    </div>
  )
}
