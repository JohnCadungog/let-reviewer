import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SubjectCard } from '../components/SubjectCard'
import { Icon } from '../components/ui'
import { db, getSetting } from '../lib/db'
import { streakInfo } from '../services/streak'
import { continueLevel } from '../services/content'
import { Lapis, useLine, type Mood } from '../components/Lapis'
import { Ring } from '../components/Ring'
import { subject } from '../lib/subjects'
import { dueCollection } from '../lib/srs'
import { loadSession, saveSession, startSession } from '../lib/session'
import { subjectStats } from '../lib/stats'
import { EXAMS, EXAM_ORDER, subjectsFor, type ExamType } from '../lib/subjects'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Home() {
  const nav = useNavigate()
  const [exam, setExam] = useState<ExamType>('genEd')
  const due = useLiveQuery(() => dueCollection().count(), [], 0)
  const examDate = useLiveQuery(() => getSetting<string | null>('examDate', null), [], null)
  const st = useLiveQuery(() => streakInfo(), [])
  const next = useLiveQuery(() => continueLevel(), [])
  const say = useLine()
  const stats = useLiveQuery(() => subjectStats(), [], {} as Awaited<ReturnType<typeof subjectStats>>)
  const today = useLiveQuery(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return db.attempts.where('at').aboveOrEqual(d.getTime()).count()
  }, [], 0)
  const mistakes = useLiveQuery(() => db.cards.where('source').equals('mistake').count(), [], 0)
  const active = loadSession()
  const daysLeft = examDate ? Math.ceil((Date.parse(examDate + 'T08:00:00') - Date.now()) / 86_400_000) : null

  const go = async (mode: 'quick' | 'weak') => {
    const s = await startSession({ mode, subject: exam, count: 10 })
    if (s) {
      saveSession(s)
      nav('/run')
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{greeting()}</h1>
          <p>
            {daysLeft !== null && daysLeft > 0 ? `${daysLeft} days until your board exam` : 'Let’s get you ready for the LET'}
          </p>
        </div>
        <Link to="/manage" className="btn icon-btn" aria-label="Settings and content" title="Settings and content">
          <Icon name="settings" />
        </Link>
      </div>

      {(() => {
        const hour = new Date().getHours()
        const [mood, key]: [Mood, Parameters<typeof say>[0]] = st?.todayMet
          ? ['celebrate', 'goalDone']
          : daysLeft !== null && daysLeft > 0 && daysLeft <= 14
            ? ['cap', 'examClose']
            : st && st.current > 0 && hour >= 18
              ? ['think', 'streakRisk']
              : ['wave', 'hello']
        return <Lapis mood={mood} line={say(key)} size={64} />
      })()}

      {st && (
        <section className="card streak-card">
          <span className="streak-flame" aria-hidden="true">🔥</span>
          <div>
            <div className="streak-num">{st.current} {st.current === 1 ? 'day' : 'days'}</div>
            <div className="small muted">study streak</div>
          </div>
          <div className="week" aria-label="This week">
            {st.week.map((d) => (
              <span key={d.day} className={`d ${d.met ? 'met' : ''} ${d.frozen ? 'frozen' : ''} ${d.isToday ? 'today' : ''}`} title={d.frozen ? 'Streak freeze used' : d.met ? 'Goal met' : ''}>
                <span className="dot">{d.met ? '✓' : d.frozen ? '❄' : ''}</span>
                {d.label}
              </span>
            ))}
          </div>
          <div className="grow" style={{ minWidth: 150 }}>
            <div className="small"><strong>Today’s goal:</strong> {Math.min(st.todayPoints, st.goalPoints)} of {st.goalPoints} {st.todayMet ? '✓' : ''}</div>
            <div className="goal-bar"><i style={{ width: `${Math.min(1, st.todayPoints / st.goalPoints) * 100}%` }} /></div>
            <div className="xsmall muted">A level passed, review cleared, or 10 questions each count as 1</div>
          </div>
        </section>
      )}

      {next && (
        <Link to={`/play/${next.path.topic.id}/${next.level.level === 0 ? 'boss' : next.level.level}`} className="card continue-path" style={{ ['--c' as string]: subject(next.path.topic.subject).color }}>
          <Ring value={next.path.total ? next.path.passed / next.path.total : 0} color={subject(next.path.topic.subject).color} size={54} label={`${next.path.passed}/${next.path.total}`} />
          <span className="grow">
            <span className="xsmall muted">Continue your path · {subject(next.path.topic.subject).name}</span>
            <strong>{next.path.topic.title}</strong>
            <span className="small muted">{next.level.level === 0 ? 'Boss quiz' : `Level ${next.level.level}`} · {next.level.code}</span>
          </span>
          <span className="btn primary">Play</span>
        </Link>
      )}

      {active && (
        <div className="card row between" style={{ borderLeft: '5px solid var(--blue)' }}>
          <div className="grow">
            <h3>Continue where you left off</h3>
            <p className="muted small">
              {active.title} · question {active.index + 1} of {active.ids.length}
            </p>
          </div>
          <Link to="/run" className="btn primary">Continue</Link>
        </div>
      )}

      <section className="card">
        <h2>Today’s plan</h2>
        <p className="muted small">Three short steps. Do them every day and the facts stick.</p>
        <div className="plan-step">
          <span className="num-dot">{due === 0 ? '✓' : '1'}</span>
          <span className="grow">
            <strong>Review your flashcards</strong>
            <br />
            <span className="small muted">{due ? `${due} cards are ready for you` : 'All done for today'}</span>
          </span>
          {due > 0 && <Link to="/review" className="btn primary small">Start</Link>}
        </div>
        <div className={`plan-step ${today >= 10 ? 'done' : ''}`}>
          <span className="num-dot">{today >= 10 ? '✓' : '2'}</span>
          <span className="grow">
            <strong>Take a quick quiz</strong>
            <br />
            <span className="small muted">{today >= 10 ? `${today} questions answered today` : '10 mixed questions, answers shown right away'}</span>
          </span>
          <button className="btn small" onClick={() => go('quick')}>Start</button>
        </div>
        <div className="plan-step">
          <span className="num-dot">3</span>
          <span className="grow">
            <strong>Practice your mistakes</strong>
            <br />
            <span className="small muted">{mistakes ? 'Go over the questions you got wrong' : 'Nothing yet. Missed questions show up here.'}</span>
          </span>
          {mistakes > 0 && <button className="btn small" onClick={() => go('weak')}>Start</button>}
        </div>
      </section>

      <section className="stack">
        <div className="row between">
          <h2>Your subjects</h2>
          <div className="seg" role="tablist" aria-label="Exam part">
            {EXAM_ORDER.map((e) => (
              <button key={e} role="tab" aria-selected={exam === e} className={exam === e ? 'on' : ''} onClick={() => setExam(e)}>
                {EXAMS[e].short}
              </button>
            ))}
          </div>
        </div>
        <div className="subject-cards">
          {subjectsFor(exam).map((s) => (
            <SubjectCard key={s.id} id={s.id} stat={stats[s.id]} />
          ))}
        </div>
      </section>

      <section className="card row between" style={{ borderLeft: '5px solid var(--green)' }}>
        <div className="grow">
          <h3>Ready for a full practice exam?</h3>
          <p className="muted small">150 questions, timed like the real board exam.</p>
        </div>
        <div className="row">
          <Link to="/practice" className="btn ghost small">More ways to practice</Link>
          <Link to="/practice?mode=mock" className="btn primary small">Start exam</Link>
        </div>
      </section>

      {daysLeft === null && (
        <p className="small muted center">
          Know your exam date? <Link to="/manage#settings">Add it</Link> and your flashcards will be paced to finish before exam day.
        </p>
      )}
    </div>
  )
}
