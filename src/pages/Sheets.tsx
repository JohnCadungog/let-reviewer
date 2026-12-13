import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Lapis, useLine } from '../components/Lapis'
import { Badge, Icon, useConfirm, useToast } from '../components/ui'
import { db, type CheatSheet, type SheetBlock, type SheetBlockType } from '../lib/db'
import { EXAMS, EXAM_ORDER, subject, subjectsFor } from '../lib/subjects'
import { BLOCK_TYPES, buildSheet, lessonSheet, saveSheet, sheetToCards, topicSheet, uid, type Scope } from '../services/sheets'

const asText = (s: CheatSheet) =>
  [s.title.toUpperCase(), '', ...s.blocks.flatMap((b) => [`## ${b.title}`, ...(b.type === 'text' ? (b.text ?? '').split('\n') : b.items.map((i) => `- ${i.a}: ${i.b}`)), ''])].join('\n')

function SheetActions({ sheet }: { sheet: CheatSheet }) {
  const toast = useToast()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(sheet))
      toast('Copied. Paste it into your notes or a document.')
    } catch {
      toast('Copy was blocked here.')
    }
  }
  const print = () => {
    try {
      window.print()
    } catch {
      toast('Printing is blocked here. Open the app in its own tab to print.')
    }
  }
  const toCards = async () => {
    const n = await sheetToCards(sheet)
    toast(n ? `Added ${n} flashcards to your daily review.` : 'These lines are already flashcards.')
  }
  return (
    <div className="row no-print">
      <button className="btn small" onClick={print}>Print or save as PDF</button>
      <button className="btn small" onClick={copy}>Copy as text</button>
      <button className="btn small" onClick={toCards}>Turn into flashcards</button>
    </div>
  )
}

/** Read-only view of a sheet's blocks. */
function SheetBody({ sheet }: { sheet: CheatSheet }) {
  if (!sheet.blocks.length)
    return (
      <div className="card empty">
        <p className="muted">This sheet is empty. Add key terms or flashcards to the lesson or topic first.</p>
      </div>
    )
  return (
    <div className="sheet">
      {sheet.blocks.map((b) => (
        <section key={b.id} className={`sheet-block t-${b.type}`} style={{ ['--c' as string]: b.subject ? subject(b.subject).color : 'var(--blue)' }}>
          <h3>{b.title}</h3>
          {b.type === 'text' ? (
            <ul>{(b.text ?? '').split('\n').filter(Boolean).map((l, i) => <li key={i}>{l}</li>)}</ul>
          ) : b.type === 'compare' ? (
            <table>
              <tbody>{b.items.map((it, i) => <tr key={i}><td>{it.a}</td><td>{it.b}</td></tr>)}</tbody>
            </table>
          ) : (
            <dl>
              {b.items.map((it, i) => (
                <div key={i} className="pair">
                  <dt>{it.a}</dt>
                  <dd>{it.b}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </div>
  )
}

export default function Sheets() {
  const sheets = useLiveQuery(() => db.sheets.orderBy('updated').reverse().toArray(), [], [])
  const say = useLine()
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Cheat sheets</h1>
          <p>One page with the facts you need most. Print it or read it before the exam.</p>
        </div>
        <Link to="/sheets/new" className="btn primary"><Icon name="plus" /> New sheet</Link>
      </div>
      {sheets.length ? (
        <div className="card tight list">
          {sheets.map((s) => (
            <Link key={s.id} to={`/sheet/${s.id}`} className="list-item">
              <span className="grow">
                {s.title}
                <span className="xsmall muted"> · {s.blocks.reduce((n, b) => n + (b.type === 'text' ? 1 : b.items.length), 0)} lines</span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card empty">
          <Lapis mood="think" line={say('empty')} size={64} />
          <p className="muted">Every lesson and topic already has a ready-made sheet. Open one from its page, or make your own here.</p>
          <Link to="/sheets/new" className="btn primary">Make a cheat sheet</Link>
        </div>
      )}
    </div>
  )
}

/** Auto sheet for one lesson or topic, with a button to save an editable copy. */
export function SheetAuto() {
  const { kind = '', id } = useParams()
  const nav = useNavigate()
  const sheet = useLiveQuery(() => (kind === 'lesson' ? lessonSheet(Number(id)) : topicSheet(Number(id))), [kind, id])
  if (sheet === undefined) return <div className="page" aria-busy="true" />
  if (!sheet) return <div className="page"><div className="card empty"><h2>Not found</h2><Link to="/sheets" className="btn">Cheat sheets</Link></div></div>
  const back = kind === 'lesson' ? `/lesson/${id}` : `/topic/${id}`
  return (
    <div className="page">
      <Link to={back} className="btn ghost small back no-print">‹ Back</Link>
      <div className="page-head">
        <div>
          <h1>{sheet.title}</h1>
          <p className="no-print">Made from this {kind}’s flashcards and the questions you missed. Updates by itself.</p>
        </div>
        <button className="btn primary no-print" onClick={async () => nav(`/sheet/${await saveSheet(sheet)}`)}>
          <Icon name="edit" /> Save a copy to edit
        </button>
      </div>
      <SheetActions sheet={sheet} />
      <SheetBody sheet={sheet} />
    </div>
  )
}

/** Cheat Sheet Creator: pick what goes in, then edit. */
export function SheetNew() {
  const nav = useNavigate()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [scope, setScope] = useState<Scope>({ subjects: [], topics: [], lessons: [], missed: true })
  const topics = useLiveQuery(() => db.topics.toArray(), [], [])
  const lessons = useLiveQuery(() => db.lessons.toArray(), [], [])
  const toggle = <K extends 'subjects' | 'topics' | 'lessons'>(k: K, v: Scope[K][number]) =>
    setScope((s) => ({ ...s, [k]: (s[k] as unknown[]).includes(v) ? (s[k] as unknown[]).filter((x) => x !== v) : [...s[k], v] }))
  const picked = scope.subjects.length + scope.topics.length + scope.lessons.length
  const make = async (blank = false) => {
    const s = blank ? { title: title.trim() || 'My cheat sheet', blocks: [], created: Date.now(), updated: Date.now() } : await buildSheet(title, scope)
    if (!blank && !s.blocks.length) return toast('Nothing to put on the sheet yet. Pick a topic or lesson that has flashcards or key terms.')
    nav(`/sheet/${await saveSheet(s)}`)
  }
  return (
    <div className="page">
      <Link to="/sheets" className="btn ghost small back">‹ Cheat sheets</Link>
      <h1>New cheat sheet</h1>
      <div className="card stack">
        <label className="field">
          <span>Title</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week before the exam" />
        </label>
        <p className="small muted">Pick what goes on it. You can edit every line after.</p>
        {EXAM_ORDER.map((e) => (
          <details key={e} className="pick-part" open={e === 'genEd'}>
            <summary><strong>{EXAMS[e].name}</strong></summary>
            {subjectsFor(e).map((s) => {
              const ts = topics.filter((t) => t.subject === s.id)
              const ls = lessons.filter((l) => l.subject === s.id)
              return (
                <div key={s.id} className="pick-subject">
                  <label className="check">
                    <input type="checkbox" checked={scope.subjects.includes(s.id)} onChange={() => toggle('subjects', s.id)} />
                    <Badge id={s.id} size="sm" /> <span>{s.name}: everything</span>
                  </label>
                  {!scope.subjects.includes(s.id) &&
                    [...ts.map((t) => ({ k: 'topics' as const, id: t.id!, label: t.title, tag: 'topic' })), ...ls.map((l) => ({ k: 'lessons' as const, id: l.id!, label: l.title, tag: 'lesson' }))].map((x) => (
                      <label key={x.k + x.id} className="check indent">
                        <input type="checkbox" checked={(scope[x.k] as number[]).includes(x.id)} onChange={() => toggle(x.k, x.id)} />
                        <span>{x.label} <span className="xsmall muted">{x.tag}</span></span>
                      </label>
                    ))}
                </div>
              )
            })}
          </details>
        ))}
        <label className="check">
          <input type="checkbox" checked={scope.missed} onChange={() => setScope((s) => ({ ...s, missed: !s.missed }))} />
          <span>Add the questions I got wrong</span>
        </label>
        <div className="row">
          <button className="btn primary" disabled={!picked} onClick={() => make()}>Make sheet{picked ? ` from ${picked} ${picked === 1 ? 'pick' : 'picks'}` : ''}</button>
          <button className="btn ghost" onClick={() => make(true)}>Start blank</button>
        </div>
      </div>
    </div>
  )
}

/** Edit a saved sheet: rename, edit lines, move or delete blocks, add blocks. */
export function SheetEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const ask = useConfirm()
  const stored = useLiveQuery(() => db.sheets.get(Number(id)), [id])
  const [s, setS] = useState<CheatSheet | null>(null)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (stored && !s) setS(stored)
  }, [stored, s])
  useEffect(() => {
    if (!s || !editing) return
    const t = setTimeout(() => saveSheet(s), 400)
    return () => clearTimeout(t)
  }, [s, editing])

  if (stored === undefined && !s) return <div className="page" aria-busy="true" />
  if (!s) return <div className="page"><div className="card empty"><h2>Sheet not found</h2><Link to="/sheets" className="btn">Cheat sheets</Link></div></div>

  const setBlock = (bid: string, f: (b: SheetBlock) => SheetBlock) => setS({ ...s, blocks: s.blocks.map((b) => (b.id === bid ? f(b) : b)) })
  const move = (i: number, d: number) => {
    const bs = [...s.blocks]
    const [b] = bs.splice(i, 1)
    bs.splice(i + d, 0, b)
    setS({ ...s, blocks: bs })
  }
  const add = (type: SheetBlockType) =>
    setS({ ...s, blocks: [...s.blocks, { id: uid(), type, title: BLOCK_TYPES[type].name, items: type === 'text' ? [] : [{ a: '', b: '' }], text: type === 'text' ? '' : undefined }] })

  return (
    <div className="page">
      <Link to="/sheets" className="btn ghost small back no-print">‹ Cheat sheets</Link>
      <div className="page-head">
        {editing ? (
          <input className="input title-input" value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} aria-label="Sheet title" />
        ) : (
          <h1>{s.title}</h1>
        )}
        <button className={`btn ${editing ? 'primary' : ''} no-print`} onClick={() => { if (editing) saveSheet(s); setEditing(!editing) }}>
          {editing ? 'Done' : <><Icon name="edit" /> Edit</>}
        </button>
      </div>
      {!editing && <SheetActions sheet={s} />}
      {!editing ? (
        <SheetBody sheet={s} />
      ) : (
        <div className="stack">
          {s.blocks.map((b, i) => (
            <div key={b.id} className="card stack sheet-edit">
              <div className="row between">
                <input className="input grow" value={b.title} onChange={(e) => setBlock(b.id, (x) => ({ ...x, title: e.target.value }))} aria-label="Block title" />
                <div className="row">
                  <button className="btn small ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                  <button className="btn small ghost" disabled={i === s.blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  <button className="btn small ghost" aria-label="Delete block" onClick={() => setS({ ...s, blocks: s.blocks.filter((x) => x.id !== b.id) })}><Icon name="trash" /></button>
                </div>
              </div>
              {b.type === 'text' ? (
                <textarea className="input" rows={5} value={b.text ?? ''} placeholder="One idea per line" onChange={(e) => setBlock(b.id, (x) => ({ ...x, text: e.target.value }))} />
              ) : (
                <>
                  {b.items.map((it, j) => (
                    <div key={j} className="pair-edit">
                      <input className="input" value={it.a} placeholder={b.type === 'timeline' ? 'Year' : 'Term'} onChange={(e) => setBlock(b.id, (x) => ({ ...x, items: x.items.map((y, k) => (k === j ? { ...y, a: e.target.value } : y)) }))} />
                      <input className="input" value={it.b} placeholder={b.type === 'timeline' ? 'Event' : 'Meaning'} onChange={(e) => setBlock(b.id, (x) => ({ ...x, items: x.items.map((y, k) => (k === j ? { ...y, b: e.target.value } : y)) }))} />
                      <button className="btn small ghost" aria-label="Delete line" onClick={() => setBlock(b.id, (x) => ({ ...x, items: x.items.filter((_, k) => k !== j) }))}><Icon name="close" /></button>
                    </div>
                  ))}
                  <button className="btn small ghost" onClick={() => setBlock(b.id, (x) => ({ ...x, items: [...x.items, { a: '', b: '' }] }))}><Icon name="plus" /> Add line</button>
                </>
              )}
            </div>
          ))}
          <div className="card stack">
            <strong>Add a block</strong>
            <div className="row">
              {(['terms', 'timeline', 'compare', 'text'] as SheetBlockType[]).map((t) => (
                <button key={t} className="btn small" onClick={() => add(t)} title={BLOCK_TYPES[t].desc}><Icon name="plus" /> {BLOCK_TYPES[t].name}</button>
              ))}
            </div>
          </div>
          <button
            className="btn ghost danger"
            onClick={async () => {
              if (!(await ask(`Delete the cheat sheet "${s.title}"?`, 'Delete sheet'))) return
              await db.sheets.delete(Number(id))
              nav('/sheets')
            }}
          >
            <Icon name="trash" /> Delete this sheet
          </button>
        </div>
      )}
    </div>
  )
}
