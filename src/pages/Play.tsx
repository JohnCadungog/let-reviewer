import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../App'
import { Lapis, useLine } from '../components/Lapis'
import { Stars } from '../components/Ring'
import { Icon, SubjectChip } from '../components/ui'
import { setSetting, type FlashCard } from '../lib/db'
import { cardForMistake } from '../lib/srs'
import { db } from '../lib/db'
import { shuffle } from '../lib/session'
import { BOSS, topicPath } from '../services/content'
import { bossItems, finishBoss, finishLevel, TIMER_MODES, timerMode, type BossItem, type LevelOutcome, type TimerMode } from '../services/study'
import { subject } from '../lib/subjects'

const L = 'ABCD'

export default function Play() {
  const { topicId: tid, level: lv } = useParams()
  const topicId = Number(tid)
  const isBoss = lv === 'boss'
  const level = isBoss ? BOSS : Number(lv)
  const path = useLiveQuery(() => topicPath(topicId), [topicId])
  const savedMode = useLiveQuery(() => timerMode(), [], 'relaxed' as TimerMode)
  const [mode, setMode] = useState<TimerMode | null>(null)
  const [started, setStarted] = useState(false)
  const [run, setRun] = useState(0)

  if (!path) return <div className="page" aria-busy="true" />
  const info = isBoss ? path.boss : path.levels.find((l) => l.level === level)
  const s = subject(path.topic.subject)
  if (!info || info.state === 'locked')
    return (
      <div className="page">
        <div className="card empty">
          <h2>{info ? 'This level is still locked' : 'Level not found'}</h2>
          <Link to={`/topic/${topicId}`} className="btn primary">Back to the path</Link>
        </div>
      </div>
    )

  const m = mode ?? savedMode
  const title = isBoss ? 'Boss quiz' : `Level ${level}`

  if (!started)
    return (
      <div className="page" style={{ ['--c' as string]: s.color }}>
        <Link to={`/topic/${topicId}`} className="btn ghost small" style={{ alignSelf: 'flex-start' }}>‹ {path.topic.title}</Link>
        <div className="card stack center" style={{ alignItems: 'center', borderTop: `6px solid ${s.color}` }}>
          <SubjectChip id={s.id} />
          <h1>{title}</h1>
          <p className="muted">
            {isBoss
              ? 'Multiple-choice questions on the whole topic, the way the board exam asks them.'
              : `${info.cards.length} cards. Say the answer in your head, flip, then mark Got it or Not yet.`}
          </p>
          <p className="small muted">Score 80% to pass. 90% earns 2 stars. A perfect timed run earns 3.</p>
          {info.progress && <Stars n={info.progress.stars} />}
        </div>
        <div className="stack">
          <h3>Time limit</h3>
          <div className="subject-grid">
            {(Object.keys(TIMER_MODES) as TimerMode[]).map((k) => (
              <button key={k} className={`subject-tile ${m === k ? 'on' : ''}`} style={{ borderLeftColor: k === 'relaxed' ? 'var(--green)' : k === 'exam' ? 'var(--blue)' : 'var(--coral)' }} aria-pressed={m === k} onClick={() => { setMode(k); setSetting('timerMode', k) }}>
                <span className="grow">
                  {TIMER_MODES[k].name}
                  <br />
                  <span className="meta">{TIMER_MODES[k].desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="action-bar">
          <button className="btn primary big" onClick={() => setStarted(true)}>Start {title}</button>
        </div>
      </div>
    )

  return isBoss ? (
    <BossRun key={run} topicId={topicId} color={s.color} subjectId={s.id} mode={m} onAgain={() => setRun((r) => r + 1)} />
  ) : (
    <LevelRun key={run} topicId={topicId} level={level} cards={info.cards} color={s.color} subjectId={s.id} mode={m} onAgain={() => setRun((r) => r + 1)} />
  )
}

function useCountdown(totalMs: number | null, onEnd: () => void) {
  const [left, setLeft] = useState(totalMs)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    if (totalMs === null) return
    const start = Date.now()
    const t = setInterval(() => {
      const l = totalMs - (Date.now() - start)
      setLeft(l)
      if (l <= 0) {
        clearInterval(t)
        end.current()
      }
    }, 250)
    return () => clearInterval(t)
  }, [totalMs])
  return left
}

function TimerBar({ left, total }: { left: number | null; total: number | null }) {
  if (left === null || total === null) return null
  const pct = Math.max(0, left / total)
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="progress-line" aria-hidden="true">
        <span style={{ width: `${pct * 100}%`, background: pct < 0.2 ? 'var(--coral)' : 'var(--blue)' }} />
      </div>
      <span className={`xsmall timer ${pct < 0.2 ? 'low' : ''}`}>{Math.ceil(Math.max(0, left) / 1000)}s left</span>
    </div>
  )
}

function useFocus() {
  const { setFocus } = useApp()
  useEffect(() => {
    setFocus(true)
    return () => setFocus(false)
  }, [setFocus])
}

function LevelRun({ topicId, level, cards, color, subjectId, mode, onAgain }: { topicId: number; level: number; cards: FlashCard[]; color: string; subjectId: string; mode: TimerMode; onAgain: () => void }) {
  useFocus()
  const [queue, setQueue] = useState<FlashCard[]>(() => [...cards])
  const [flipped, setFlipped] = useState(false)
  const [got, setGot] = useState(new Set<number>())
  const [missed, setMissed] = useState(new Set<number>())
  const [out, setOut] = useState<LevelOutcome | null>(null)
  const sec = TIMER_MODES[mode].secondsPerItem
  const total = useMemo(() => (sec ? sec * cards.length * 1000 : null), [sec, cards.length])
  const timedOut = useRef(false)

  const finish = useCallback(
    async (gotSet: Set<number>) => {
      setOut(await finishLevel(topicId, level, cards, gotSet, !!total && !timedOut.current))
    },
    [topicId, level, cards, total],
  )
  const left = useCountdown(out ? null : total, () => {
    timedOut.current = true
    finish(got)
  })

  const card = queue[0]
  const mark = useCallback(
    (ok: boolean) => {
      if (!card) return
      const firstTry = !missed.has(card.id!)
      const nextGot = new Set(got)
      if (ok && firstTry) nextGot.add(card.id!)
      if (!ok) setMissed((m) => new Set(m).add(card.id!))
      setGot(nextGot)
      const rest = queue.slice(1)
      if (!ok) rest.push(card) // "Not yet" cards come back at the end
      setQueue(rest)
      setFlipped(false)
      if (!rest.length) finish(nextGot)
    },
    [card, queue, got, missed, finish],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (out || !card) return
      if (e.key === ' ' || (e.key === 'Enter' && !flipped)) {
        e.preventDefault()
        setFlipped(true)
      } else if (flipped && (e.key === '1' || e.key.toLowerCase() === 'n')) mark(false)
      else if (flipped && (e.key === '2' || e.key.toLowerCase() === 'g' || e.key === 'Enter')) mark(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, flipped, mark, out])

  if (out) return <LevelDone topicId={topicId} out={out} title={`Level ${level}`} onAgain={onAgain} />

  const done = cards.length - new Set(queue.map((c) => c.id)).size
  return (
    <div className="page" style={{ gap: 14, ['--c' as string]: color }}>
      <div className="row between">
        <Link to={`/topic/${topicId}`} className="btn ghost small"><Icon name="close" /> Quit</Link>
        <span className="small muted num">Level {level} · {done} of {cards.length}</span>
      </div>
      <div className="progress-line" aria-hidden="true"><span style={{ width: `${(done / cards.length) * 100}%`, background: color }} /></div>
      <TimerBar left={left} total={total} />
      {card && (
        <div className="card flash" style={{ borderTopColor: color }} onClick={() => setFlipped(true)} role="button" tabIndex={0} aria-label={flipped ? 'Answer shown' : 'Tap to show the answer'}>
          <SubjectChip id={subjectId} />
          <div className="front">{card.front}</div>
          {flipped ? (
            <>
              <hr className="divider" style={{ alignSelf: 'stretch' }} />
              <div className="back">{card.back}</div>
              {card.mnemonic && <p className="small" style={{ alignSelf: 'stretch', textAlign: 'left' }}><mark>Memory trick</mark> {card.mnemonic}</p>}
            </>
          ) : (
            <p className="hint">Answer in your head, then tap to check</p>
          )}
          {missed.has(card.id!) && !flipped && <p className="xsmall muted">You saw this one already. Try again.</p>}
        </div>
      )}
      <div className="action-bar">
        {flipped ? (
          <div className="rate" style={{ width: '100%', gridTemplateColumns: '1fr 1fr' }}>
            <button className="btn again" onClick={() => mark(false)}>Not yet<small>comes back at the end</small></button>
            <button className="btn good" onClick={() => mark(true)}>Got it<small>next card</small></button>
          </div>
        ) : (
          <button className="btn primary big" onClick={() => setFlipped(true)}>Show answer</button>
        )}
      </div>
    </div>
  )
}

function BossRun({ topicId, color, subjectId, mode, onAgain }: { topicId: number; color: string; subjectId: string; mode: TimerMode; onAgain: () => void }) {
  useFocus()
  const line = useLine()
  const [items, setItems] = useState<BossItem[] | null>(null)
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const [out, setOut] = useState<LevelOutcome | null>(null)
  useEffect(() => {
    bossItems(topicId).then((x) => setItems(shuffle(x)))
  }, [topicId])
  const sec = TIMER_MODES[mode].secondsPerItem
  const total = items && sec ? sec * items.length * 1000 : null
  const timedOut = useRef(false)
  const finish = useCallback(
    async (r: number) => {
      if (!items) return
      setOut(await finishBoss(topicId, items.length ? r / items.length : 0, !!total && !timedOut.current))
    },
    [items, topicId, total],
  )
  const left = useCountdown(out || !items ? null : total, () => {
    timedOut.current = true
    finish(right)
  })

  if (!items) return <div className="page" aria-busy="true" />
  if (out) return <LevelDone topicId={topicId} out={out} title="Boss quiz" onAgain={onAgain} />
  if (!items.length)
    return (
      <div className="page">
        <div className="card empty"><p>Not enough cards or questions for a Boss quiz yet.</p><Link className="btn" to={`/topic/${topicId}`}>Back</Link></div>
      </div>
    )
  const q = items[i]
  const choose = async (c: number) => {
    if (chosen !== null) return
    setChosen(c)
    const ok = c === q.answer
    if (ok) setRight((r) => r + 1)
    if (q.questionId) {
      const full = await db.questions.get(q.questionId)
      if (full) {
        await db.attempts.add({ questionId: full.id!, subject: full.subject, lessonId: full.lessonId, correct: ok, ms: 0, at: Date.now(), mode: 'boss' })
        if (!ok) await cardForMistake(full)
      }
    }
  }
  const next = () => {
    if (i === items.length - 1) finish(right)
    else {
      setI(i + 1)
      setChosen(null)
    }
  }
  return (
    <div className="page" style={{ gap: 14, ['--c' as string]: color }}>
      <div className="row between">
        <Link to={`/topic/${topicId}`} className="btn ghost small"><Icon name="close" /> Quit</Link>
        <span className="small muted num">Boss quiz · {i + 1} of {items.length}</span>
      </div>
      <TimerBar left={left} total={total} />
      <div className="card stack" style={{ borderTop: `6px solid ${color}` }}>
        <SubjectChip id={subjectId} />
        <p className="q-stem">{q.stem}</p>
        <div className="choices">
          {q.choices.map((c, k) => {
            const cls = chosen === null ? '' : k === q.answer ? 'right' : k === chosen ? 'wrong' : ''
            return (
              <button key={k} className={`choice ${cls}`} disabled={chosen !== null} onClick={() => choose(k)}>
                <span className="letter">{L[k]}</span>
                <span>{c}</span>
                {cls && <span className="mark-icon">{cls === 'right' ? '✓' : '✗'}</span>}
              </button>
            )
          })}
        </div>
        {chosen !== null && chosen !== q.answer && <Lapis mood="think" size={52} line={line('wrong', q.explanation ? ` ${q.explanation}` : '')} />}
        {chosen !== null && chosen === q.answer && q.explanation && <p className="explain good small">{q.explanation}</p>}
      </div>
      <div className="action-bar">
        <button className="btn primary big" disabled={chosen === null} onClick={next}>{i === items.length - 1 ? 'See my score' : 'Next question'}</button>
      </div>
    </div>
  )
}

function LevelDone({ topicId, out, title, onAgain }: { topicId: number; out: LevelOutcome; title: string; onAgain: () => void }) {
  const nav = useNavigate()
  const line = useLine()
  const path = useLiveQuery(() => topicPath(topicId), [topicId, out])
  const next = path?.next
  return (
    <div className="page">
      <div className="card stack center" style={{ alignItems: 'center', padding: 28 }}>
        <Lapis mood={out.passed ? 'celebrate' : 'think'} size={96} line={out.passed ? line(out.score >= 1 ? 'perfect' : 'passed') : line('retry')} />
        <h1>{out.passed ? `${title} passed` : `${Math.round(out.score * 100)}%, 80% passes`}</h1>
        <p className="big-number" style={{ fontSize: '2.6rem' }}>{Math.round(out.score * 100)}%</p>
        <Stars n={out.stars} />
        {out.firstPass && title !== 'Boss quiz' && <p className="small muted">These cards now join your Daily Review.</p>}
      </div>
      <div className="stack">
        {out.passed && next && (
          <button className="btn primary big" onClick={() => nav(`/play/${topicId}/${next.level === BOSS ? 'boss' : next.level}`)}>
            {next.level === BOSS ? 'Take the Boss quiz' : `Next: Level ${next.level}`}
          </button>
        )}
        {(!out.passed || out.stars < 3) && <button className={`btn big ${out.passed ? '' : 'primary'}`} onClick={onAgain}>{out.passed ? 'Play again for more stars' : 'Try again'}</button>}
        <Link to={`/topic/${topicId}`} className="btn big">Back to the path</Link>
      </div>
    </div>
  )
}
