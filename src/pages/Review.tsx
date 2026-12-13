import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SubjectChip } from '../components/ui'
import { db, logActivity, type FlashCard } from '../lib/db'
import { endOfToday, previewIntervals, rate, Rating, type Grade } from '../lib/srs'
import { shuffle } from '../lib/session'
import { subject } from '../lib/subjects'

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: Rating.Again, label: 'Again', cls: 'again' },
  { g: Rating.Hard, label: 'Hard', cls: '' },
  { g: Rating.Good, label: 'Good', cls: 'good' },
  { g: Rating.Easy, label: 'Easy', cls: '' },
]

async function loadDeck(deck: string | null, all: boolean) {
  let cards: FlashCard[]
  if (deck?.startsWith('subject:')) cards = await db.cards.where('subject').equals(deck.slice(8)).toArray()
  else if (deck?.startsWith('source:')) cards = await db.cards.where('source').equals(deck.slice(7)).toArray()
  else cards = await db.cards.toArray()
  const end = endOfToday()
  // interleave subjects: shuffle, so the review mixes topics like the real exam
  cards = cards.filter((c) => c.inReview !== 0)
  return shuffle(all ? cards : cards.filter((c) => c.dueAt <= end))
}

const deckName = (deck: string | null) => {
  if (deck?.startsWith('subject:')) return subject(deck.slice(8)).name
  const m: Record<string, string> = { note: 'My Notes', mistake: 'Mistakes', lesson: 'Lesson key terms', question: 'Saved questions' }
  if (deck?.startsWith('source:')) return m[deck.slice(7)] ?? 'Deck'
  return 'Daily Review'
}

export default function Review() {
  const [params] = useSearchParams()
  const deck = params.get('deck')
  const [all, setAll] = useState(false)
  const [queue, setQueue] = useState<FlashCard[] | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [done, setDone] = useState(0)
  const [ivl, setIvl] = useState<Record<number, string>>({})

  useEffect(() => {
    loadDeck(deck, all).then(setQueue)
    setDone(0)
  }, [deck, all])

  const card = queue?.[0]
  useEffect(() => {
    // clearing the whole Daily Review counts toward the daily goal
    if (!deck && !all && queue && queue.length === 0 && done > 0) logActivity(0, { reviewCleared: true })
  }, [queue, done, deck, all])
  useEffect(() => {
    setFlipped(false)
    if (card) previewIntervals(card).then(setIvl)
  }, [card])

  const grade = useCallback(
    async (g: Grade) => {
      if (!card) return
      await rate(card, g)
      setDone((d) => d + 1)
      setQueue((q) => {
        if (!q) return q
        const rest = q.slice(1)
        // "Again" brings the card back later in this same session
        if (g === Rating.Again) rest.splice(Math.min(rest.length, 3), 0, card)
        return rest
      })
      if (g === Rating.Again) db.cards.get(card.id!).then((fresh) => fresh && setQueue((q) => q && q.map((c) => (c.id === fresh.id ? fresh : c))))
    },
    [card],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!card || e.metaKey || e.ctrlKey) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (flipped && '1234'.includes(e.key) && e.key.length === 1) {
        grade(GRADES[Number(e.key) - 1].g)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, flipped, grade])

  if (!queue) return <div className="page" aria-busy="true" />

  if (!card)
    return (
      <div className="page">
        <div className="card empty">
          <h2>{done ? `Done. ${done} reviews today.` : 'Nothing due in this deck'}</h2>
          <p className="muted">{done ? 'Cards you know well come back later; shaky ones come back sooner.' : 'Cards come back on the day you are about to forget them.'}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            {!all && !done && (
              <button className="btn" onClick={() => setAll(true)}>
                Study every card in this deck anyway
              </button>
            )}
            <Link className="btn primary" to="/cards">Back to Flashcards</Link>
          </div>
        </div>
      </div>
    )

  const s = subject(card.subject)

  return (
    <div className="page" style={{ gap: 16 }}>
      <div className="row between">
        <Link to="/cards" className="btn ghost small">‹ {deckName(deck)}</Link>
        <span className="small muted num">{queue.length} left · {done} done</span>
      </div>

      <div
        className="card flash"
        style={{ borderTopColor: s.color }}
        onClick={() => setFlipped((f) => !f)}
        role="button"
        tabIndex={0}
        aria-label={flipped ? 'Card answer. Tap to see the question again.' : 'Card question. Tap to show the answer.'}
      >
        <SubjectChip id={card.subject} />
        <div className="front">{card.front}</div>
        {flipped ? (
          <>
            <hr className="divider" style={{ alignSelf: 'stretch' }} />
            <div className="back">{card.back}</div>
            {card.mnemonic && (
              <p className="small" style={{ alignSelf: 'stretch', textAlign: 'left' }}>
                <mark>Memory trick</mark> {card.mnemonic}
              </p>
            )}
          </>
        ) : (
          <p className="hint">Say the answer in your head, then tap to check<span className="kbd-sep"> · </span><kbd>Space</kbd></p>
        )}
      </div>

      <div className="action-bar">
        {flipped ? (
          <div className="rate" style={{ width: '100%' }}>
            {GRADES.map((x, i) => (
              <button key={x.g} className={`btn ${x.cls}`} onClick={() => grade(x.g)}>
                {x.label}
                <small>
                  {ivl[x.g] ?? ''}<span className="kbd-sep"> · </span><kbd>{i + 1}</kbd>
                </small>
              </button>
            ))}
          </div>
        ) : (
          <button className="btn primary big" onClick={() => setFlipped(true)}>
            Show answer
          </button>
        )}
      </div>
    </div>
  )
}
