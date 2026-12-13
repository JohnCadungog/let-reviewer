import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../App'
import { Icon, SubjectChip, useConfirm, useToast } from '../components/ui'
import { db, logActivity, type Question } from '../lib/db'
import { cardForMistake, cardForQuestion } from '../lib/srs'
import { clearSession, loadSession, saveSession, type SessionState } from '../lib/session'

const L = 'ABCD'
const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

export default function Runner() {
  const nav = useNavigate()
  const toast = useToast()
  const ask = useConfirm()
  const { focus, setFocus } = useApp()
  const [s, setS] = useState<SessionState | null>(() => loadSession())
  const [qs, setQs] = useState<Map<number, Question>>(new Map())
  const [hideTimer, setHideTimer] = useState(false)
  const [showPalette, setShowPalette] = useState(false)
  const itemStart = useRef(Date.now())
  const tickBase = useRef(Date.now())
  const finishing = useRef(false)

  useEffect(() => {
    if (!s) return
    db.questions.bulkGet(s.ids).then((list) => setQs(new Map(list.filter(Boolean).map((q) => [q!.id!, q!]))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => setFocus(false), [setFocus])

  const update = useCallback((fn: (p: SessionState) => SessionState) => {
    setS((prev) => {
      if (!prev) return prev
      const next = fn(prev)
      saveSession(next)
      return next
    })
  }, [])

  /** add time spent on the current item and overall */
  const commitTime = useCallback(() => {
    const now = Date.now()
    const spent = now - itemStart.current
    itemStart.current = now
    return spent
  }, [])

  const finish = useCallback(
    async (state: SessionState) => {
      if (finishing.current) return
      finishing.current = true
      const items = state.ids.map((id, i) => {
        const q = qs.get(id)
        const chosen = state.answers[i]
        return { questionId: id, chosen, correct: !!q && chosen === q.answer, ms: state.times[i] }
      })
      if (!state.feedback) {
        const at = Date.now()
        await db.attempts.bulkAdd(
          items.filter((it) => it.chosen !== null || state.mode === 'mock' || state.mode === 'subject').map((it) => {
            const q = qs.get(it.questionId)!
            return { questionId: it.questionId, subject: q.subject, lessonId: q.lessonId, correct: it.correct, ms: it.ms, at, mode: state.mode }
          }),
        )
        for (const it of items) if (!it.correct) await cardForMistake(qs.get(it.questionId)!)
        await logActivity(items.length, { answers: items.length })
      }
      const id = await db.results.add({ mode: state.mode, title: state.title, at: Date.now(), durationMs: state.elapsedMs, items })
      clearSession()
      nav(`/results/${id}`, { replace: true })
    },
    [qs, nav],
  )

  // overall clock
  useEffect(() => {
    if (!s) return
    tickBase.current = Date.now()
    const t = setInterval(() => {
      const now = Date.now()
      const d = now - tickBase.current
      tickBase.current = now
      update((p) => ({ ...p, elapsedMs: p.elapsedMs + d }))
    }, 1000)
    return () => clearInterval(t)
  }, [s?.startedAt, update]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s?.timeLimitMs && s.elapsedMs >= s.timeLimitMs && qs.size) {
      toast('Time is up. Here are your results.')
      finish(s)
    }
  }, [s, qs.size, finish, toast])

  const q = s ? qs.get(s.ids[s.index]) : undefined
  const chosen = s ? s.answers[s.index] : null
  const revealed = !!s?.feedback && chosen !== null

  const choose = useCallback(
    async (i: number) => {
      if (!s || !q || revealed) return
      if (s.feedback) {
        const spent = commitTime()
        const correct = i === q.answer
        update((p) => {
          const answers = [...p.answers]
          const times = [...p.times]
          answers[p.index] = i
          times[p.index] += spent
          return { ...p, answers, times }
        })
        await db.attempts.add({ questionId: q.id!, subject: q.subject, lessonId: q.lessonId, correct, ms: spent, at: Date.now(), mode: s.mode })
        if (!correct) await cardForMistake(q)
        await logActivity(1, { answers: 1 })
      } else {
        update((p) => {
          const answers = [...p.answers]
          answers[p.index] = i
          return { ...p, answers }
        })
      }
    },
    [s, q, revealed, update, commitTime],
  )

  const go = useCallback(
    (to: number) => {
      if (!s) return
      if (to < 0 || to >= s.ids.length) return
      const spent = commitTime()
      update((p) => {
        const times = [...p.times]
        if (!p.feedback) times[p.index] += spent
        return { ...p, times, index: to }
      })
      setShowPalette(false)
      window.scrollTo({ top: 0 })
    },
    [s, update, commitTime],
  )

  const next = useCallback(async () => {
    if (!s) return
    if (s.index === s.ids.length - 1) {
      if (s.feedback) finish(s)
      else {
        const spent = commitTime()
        const times = [...s.times]
        times[s.index] += spent
        const left = s.answers.filter((a) => a === null).length
        if (left && !(await ask(`${left} item${left > 1 ? 's are' : ' is'} unanswered. Finish the exam anyway?`, 'Finish exam'))) return
        finish({ ...s, times })
      }
    } else go(s.index + 1)
  }, [s, go, finish, commitTime, ask])

  const toggleFlag = useCallback(async () => {
    if (!q) return
    const flagged = q.flagged === 1 ? 0 : 1
    await db.questions.update(q.id!, { flagged })
    setQs((m) => new Map(m).set(q.id!, { ...q, flagged }))
    toast(flagged ? 'Saved. Find it later under Practice, Saved for later.' : 'Removed from Saved for later')
  }, [q, toast])

  const makeCard = useCallback(async () => {
    if (!q) return
    toast((await cardForQuestion(q)) ? 'Added to your flashcards' : 'Already in your flashcards')
  }, [q, toast])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      const n = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k)
      if (n >= 0 && k.length === 1) {
        e.preventDefault()
        choose(n)
      } else if (k === 'enter' || k === 'arrowright') {
        if (s?.feedback && !revealed) return
        e.preventDefault()
        next()
      } else if (k === 'arrowleft' && !s?.feedback) go((s?.index ?? 0) - 1)
      else if (k === 'f') toggleFlag()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, next, go, toggleFlag, s, revealed])

  if (!s)
    return (
      <div className="page">
        <div className="card empty">
          <h2>No session running</h2>
          <p className="muted">Pick a drill or exam to start.</p>
          <Link className="btn primary" to="/practice">Go to Practice</Link>
        </div>
      </div>
    )
  if (!q) return <div className="page" aria-busy="true" />

  const remaining = s.timeLimitMs ? s.timeLimitMs - s.elapsedMs : null
  const answered = s.answers.filter((a) => a !== null).length
  const isLast = s.index === s.ids.length - 1

  return (
    <div className="page" style={{ gap: 16 }}>
      <div className="q-head">
        <div className="row" style={{ gap: 6 }}>
          <button className="btn ghost small" onClick={() => nav('/')} title="Your place is saved">
            <Icon name="pause" /> Save and exit
          </button>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {!hideTimer && (
            <span className={`timer small ${remaining !== null && remaining < 60_000 ? 'low' : ''}`} aria-label="Timer">
              {remaining !== null ? `${fmt(remaining)} left` : fmt(s.elapsedMs)}
            </span>
          )}
          <button className={`btn icon-btn ghost ${hideTimer ? '' : ''}`} onClick={() => setHideTimer((v) => !v)} aria-label={hideTimer ? 'Show timer' : 'Hide timer'} title={hideTimer ? 'Show timer' : 'Hide timer'}>
            <Icon name="clock" />
          </button>
          <button className={`btn icon-btn ghost ${focus ? 'on' : ''}`} onClick={() => setFocus(!focus)} aria-pressed={focus} aria-label="Focus mode" title="Focus mode: hide everything but the question">
            <Icon name="focus" />
          </button>
        </div>
      </div>

      <div className="stack" style={{ gap: 6 }}>
        <div className="row between small muted">
          <span>{s.title}</span>
          <button className="btn ghost small num" onClick={() => setShowPalette((v) => !v)} aria-expanded={showPalette} disabled={s.feedback}>
            {s.index + 1} / {s.ids.length}
            {!s.feedback && ` · ${answered} answered`}
          </button>
        </div>
        <div className="progress-line" aria-hidden="true">
          <span style={{ width: `${((s.index + (revealed || (!s.feedback && chosen !== null) ? 1 : 0)) / s.ids.length) * 100}%` }} />
        </div>
      </div>

      {showPalette && !s.feedback && (
        <div className="card tight palette" aria-label="Jump to item">
          {s.ids.map((id, i) => (
            <button key={id} className={`${s.answers[i] !== null ? 'done' : ''} ${i === s.index ? 'cur' : ''}`} onClick={() => go(i)} aria-label={`Item ${i + 1}${s.answers[i] !== null ? ', answered' : ''}`}>
              {i + 1}
            </button>
          ))}
        </div>
      )}

      {s.index === 0 && s.shortBy ? (
        <p className="notice small">Your bank has {s.ids.length} items for this, so the time is scaled to match the real exam pace.</p>
      ) : null}

      <div className="card stack" style={{ borderTop: `5px solid var(--line)` }}>
        <div className="row between">
          <SubjectChip id={q.subject} />
          <span className="xsmall muted">{q.difficulty}</span>
        </div>
        <p className="q-stem">{q.stem}</p>
        <div className="choices" role="radiogroup" aria-label="Choices">
          {q.choices.map((c, i) => {
            let cls = ''
            let mark = ''
            if (revealed) {
              if (i === q.answer) {
                cls = 'right'
                mark = '✓'
              } else if (i === chosen) {
                cls = 'wrong'
                mark = '✗'
              }
            } else if (i === chosen) cls = 'picked'
            return (
              <button key={i} className={`choice ${cls}`} onClick={() => choose(i)} disabled={revealed} role="radio" aria-checked={i === chosen}>
                <span className="letter">{L[i]}</span>
                <span>{c}</span>
                {mark && <span className="mark-icon" aria-label={mark === '✓' ? 'Correct answer' : 'Your answer'}>{mark}</span>}
              </button>
            )
          })}
        </div>
        {revealed && (
          <div className={`explain ${chosen === q.answer ? 'good' : 'bad'}`} role="status">
            <strong>{chosen === q.answer ? 'Correct.' : `Not quite. The answer is ${L[q.answer]}.`}</strong>
            {q.explanation && <p style={{ marginTop: 4 }}>{q.explanation}</p>}
            {chosen !== q.answer && <p className="small muted" style={{ marginTop: 6 }}>Added to your Mistakes deck so it comes back for review.</p>}
          </div>
        )}
        <div className="row">
          <button className={`btn small ${q.flagged ? 'on' : ''}`} onClick={toggleFlag} aria-pressed={q.flagged === 1}>
            <Icon name="flag" /> {q.flagged ? 'Saved for later' : 'Save for later'}
          </button>
          <button className="btn small" onClick={makeCard}>
            <Icon name="card_add" /> Make flashcard
          </button>
        </div>
      </div>

      <div className="action-bar">
        {!s.feedback && (
          <button className="btn big" style={{ width: 'auto', flex: '0 0 30%' }} onClick={() => go(s.index - 1)} disabled={s.index === 0}>
            Back
          </button>
        )}
        <button className="btn primary big" onClick={next} disabled={s.feedback && !revealed}>
          {isLast ? (s.feedback ? 'See results' : 'Finish exam') : s.feedback ? 'Next question' : 'Next'}
        </button>
      </div>
      <p className="xsmall muted center keys-hint">
        Keys: <kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>Enter</kbd> next · <kbd>F</kbd> save for later
      </p>
    </div>
  )
}
