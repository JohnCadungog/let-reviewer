import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Ring, Stars } from '../components/Ring'
import { Icon, SubjectChip, useConfirm, useToast } from '../components/ui'
import { db } from '../lib/db'
import { addPathCard, BOSS, deleteTopic, topicPath, type LevelInfo } from '../services/content'
import { subject } from '../lib/subjects'

export default function TopicPage() {
  const { id } = useParams()
  const topicId = Number(id)
  const nav = useNavigate()
  const toast = useToast()
  const ask = useConfirm()
  const path = useLiveQuery(() => topicPath(topicId), [topicId])
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [lvl, setLvl] = useState(0)

  if (path === undefined) return <div className="page" aria-busy="true" />
  if (path === null)
    return (
      <div className="page">
        <div className="card empty">
          <h2>Topic not found</h2>
          <Link to="/subjects" className="btn">Back to Subjects</Link>
        </div>
      </div>
    )

  const s = subject(path.topic.subject)
  const nodes: LevelInfo[] = path.boss.state !== 'locked' || path.levels.length ? [...path.levels, path.boss] : path.levels
  const hasBoss = path.total > path.levels.length || path.boss.questions > 0

  return (
    <div className="page" style={{ ['--c' as string]: s.color }}>
      <div className="subject-hero">
        <Link to={`/subject/${s.id}`} className="btn ghost small back">‹ {s.name}</Link>
        <div className="row between" style={{ flexWrap: 'nowrap' }}>
          <div className="grow">
            <h1>{path.topic.title}</h1>
            <p className="small">
              TOS code {path.topic.code} · {path.passed} of {path.total} levels · <Stars n={Math.min(3, Math.round((path.stars / Math.max(1, path.maxStars)) * 3))} />
            </p>
          </div>
          <Ring value={path.total ? path.passed / path.total : 0} color={s.color} size={56} />
        </div>
        <div className="row">
          {path.next && (
            <Link to={`/play/${topicId}/${path.next.level === BOSS ? 'boss' : path.next.level}`} className="btn primary">
              {path.next.level === BOSS ? 'Take the Boss quiz' : path.passed ? `Continue: Level ${path.next.level}` : 'Start Level 1'}
            </Link>
          )}
          <Link to={`/sheet/topic/${topicId}`} className="btn">
            <Icon name="lessons" /> Cheat sheet
          </Link>
        </div>
      </div>

      {path.levels.length === 0 ? (
        <div className="card empty">
          <p className="muted">This topic has no flashcards yet. Add some below, or import them with the spreadsheet template.</p>
        </div>
      ) : (
        <ol className="trail" aria-label="Level path">
          {nodes.map((l, i) => {
            const isBoss = l.level === BOSS
            if (isBoss && !hasBoss) return null
            const label = isBoss ? 'Boss quiz' : `Level ${l.level}`
            const detail = isBoss ? `${path.boss.questions ? `${path.boss.questions} questions + ` : ''}cards from every level` : `${l.cards.length} cards`
            const inner = (
              <>
                <span className={`node ${l.state} ${isBoss ? 'boss' : ''}`} aria-hidden="true">
                  {l.state === 'done' ? '✓' : l.state === 'locked' ? <LockIcon /> : isBoss ? '★' : l.level}
                </span>
                <span className="grow">
                  <strong>{label}</strong>
                  <br />
                  <span className="small muted">
                    {l.state === 'locked' ? (isBoss ? 'Finish every level to unlock' : `Pass Level ${l.level - 1} to unlock`) : detail}
                    {l.progress ? ` · best ${Math.round(l.progress.best * 100)}%` : ''}
                  </span>
                </span>
                {l.progress && <Stars n={l.progress.stars} />}
              </>
            )
            return (
              <li key={l.code} className={`trail-step ${l.state} ${i % 2 ? 'alt' : ''}`}>
                {l.state === 'locked' ? (
                  <div className="trail-card" aria-disabled="true">{inner}</div>
                ) : (
                  <Link className="trail-card" to={`/play/${topicId}/${isBoss ? 'boss' : l.level}`} aria-label={`${label}, ${l.state === 'done' ? 'passed, play again' : 'start'}`}>
                    {inner}
                  </Link>
                )}
              </li>
            )
          })}
        </ol>
      )}

      <details className="card">
        <summary><strong>Manage this topic’s cards</strong></summary>
        <div className="stack" style={{ marginTop: 14 }}>
          {path.levels.map((l) => (
            <div key={l.code} className="stack" style={{ gap: 4 }}>
              <h3>Level {l.level} <span className="xsmall muted">{l.code}</span></h3>
              <div className="list">
                {l.cards.map((c) => (
                  <div key={c.id} className="list-item" style={{ cursor: 'default' }}>
                    <span className="grow small">
                      <strong>{c.front}</strong> · <span className="muted">{c.back}</span>
                    </span>
                    <button className="btn icon-btn ghost" aria-label={`Delete ${c.front}`} onClick={() => db.cards.delete(c.id!)}>
                      <Icon name="trash" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="card tight stack" style={{ background: 'var(--surface-2)' }}>
            <h3>Add a card</h3>
            <label className="field">
              Front (term or question)
              <input className="input" value={front} onChange={(e) => setFront(e.target.value)} />
            </label>
            <label className="field">
              Back (meaning or answer)
              <input className="input" value={back} onChange={(e) => setBack(e.target.value)} />
            </label>
            <label className="field">
              Level
              <select className="input" value={lvl} onChange={(e) => setLvl(Number(e.target.value))}>
                <option value={0}>Automatic (fills levels of 10)</option>
                {[...path.levels.map((l) => l.level), (path.levels.at(-1)?.level ?? 0) + 1].map((n) => (
                  <option key={n} value={n}>Level {n}</option>
                ))}
              </select>
            </label>
            <button
              className="btn primary"
              disabled={!front.trim() || !back.trim()}
              onClick={async () => {
                await addPathCard(topicId, { front, back, level: lvl || undefined })
                setFront('')
                setBack('')
                toast('Card added to the path')
              }}
            >
              <Icon name="plus" /> Add card
            </button>
          </div>
          <button
            className="btn danger"
            style={{ alignSelf: 'flex-start' }}
            onClick={async () => {
              if (!(await ask(`Delete the topic "${path.topic.title}" and its level cards? Your questions and lessons stay.`, 'Delete topic'))) return
              await deleteTopic(topicId)
              nav(`/subject/${s.id}`)
            }}
          >
            <Icon name="trash" /> Delete topic
          </button>
        </div>
      </details>
      <p className="xsmall muted"><SubjectChip id={s.id} /> Pass a level with 80% to unlock the next. Passed cards join your Daily Review.</p>
    </div>
  )
}

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)
