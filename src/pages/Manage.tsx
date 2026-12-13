import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useApp } from '../App'
import { Badge, Icon, useConfirm, useToast } from '../components/ui'
import { db, getSetting, setSetting, type Difficulty, type Question } from '../lib/db'
import { download, importCsv, templateCsv, type ImportReport } from '../lib/csv'
import { exportBackup, importBackup } from '../lib/backup'
import { removeSamples } from '../lib/seed'
import { EXAMS, EXAM_ORDER, subject, subjectsFor } from '../lib/subjects'
import { GOALS, type Goal } from '../services/streak'
import { TIMER_MODES, timerMode, type TimerMode } from '../services/study'

function useCopy() {
  const toast = useToast()
  return async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast(done)
    } catch {
      toast('Copy was blocked here. Use the Download button instead.')
    }
  }
}

function SubjectSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {EXAM_ORDER.map((e) => (
        <optgroup key={e} label={EXAMS[e].name}>
          {subjectsFor(e).map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

export default function Manage() {
  const loc = useLocation()
  useEffect(() => {
    if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [loc.hash])

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link to="/" className="btn ghost small">‹ Home</Link>
          <h1>Settings and content</h1>
          <p>Your exam date, your subjects and lessons, and backups</p>
        </div>
      </div>
      <Settings />
      <ImportSection />
      <AddLesson />
      <QuestionEditor />
      <Backup />
    </div>
  )
}

function Choice<T extends string>({ label, hint, value, options, onPick }: { label: string; hint?: string; value: T | undefined; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{label}</span>
      {hint && <span className="hint">{hint}</span>}
      <div className="seg wrap">
        {options.map(([v, name]) => (
          <button key={v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>{name}</button>
        ))}
      </div>
    </div>
  )
}

function StudySettings() {
  const goal = useLiveQuery(() => getSetting<Goal>('goal', 'light'), [])
  const timer = useLiveQuery(() => timerMode(), [])
  const mascot = useLiveQuery(() => getSetting<boolean>('mascot', true), [])
  const lang = useLiveQuery(() => getSetting<'en' | 'tl'>('lapisLang', 'en'), [])
  return (
    <>
      <Choice label="Daily goal" hint={goal ? GOALS[goal].desc : ''} value={goal} options={(Object.keys(GOALS) as Goal[]).map((g) => [g, GOALS[g].name])} onPick={(v) => setSetting('goal', v)} />
      <Choice label="Default timer for levels" hint={timer ? TIMER_MODES[timer].desc : ''} value={timer} options={(Object.keys(TIMER_MODES) as TimerMode[]).map((t) => [t, TIMER_MODES[t].name])} onPick={(v) => setSetting('timerMode', v)} />
      <Choice label="Lapis, your study buddy" value={mascot === undefined ? undefined : mascot ? 'on' : 'off'} options={[['on', 'Show'], ['off', 'Hide']]} onPick={(v) => setSetting('mascot', v === 'on')} />
      <Choice label="Lapis talks in" value={lang} options={[['en', 'English'], ['tl', 'Taglish']]} onPick={(v) => setSetting('lapisLang', v)} />
    </>
  )
}

function Settings() {
  const { theme, setTheme } = useApp()
  const toast = useToast()
  const saved = useLiveQuery(() => getSetting<string | null>('examDate', null), [])
  const [date, setDate] = useState('')
  useEffect(() => setDate(saved ?? ''), [saved])
  return (
    <section id="settings" className="card stack">
      <h2>Settings</h2>
      <label className="field">
        Board exam date
        <span className="hint">Flashcard reviews are spaced so every card comes back at least once before this day.</span>
        <div className="row">
          <input className="input grow" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 260 }} />
          <button
            className="btn"
            onClick={async () => {
              await setSetting('examDate', date || null)
              toast(date ? 'Exam date saved' : 'Exam date cleared')
            }}
          >
            Save date
          </button>
        </div>
      </label>
      <StudySettings />
      <div className="field" role="group" aria-label="Appearance">
        <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Appearance</span>
        <div className="seg">
          {(['light', 'dark', 'system'] as const).map((t) => (
            <button key={t} className={theme === t ? 'on' : ''} onClick={() => setTheme(t)}>
              <Icon name={t === 'dark' ? 'moon' : 'sun'} /> {t === 'system' ? 'Match device' : t === 'dark' ? 'Dark (night study)' : 'Light'}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function ImportSection() {
  const copy = useCopy()
  const [report, setReport] = useState<ImportReport | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)
  return (
    <section id="content" className="card stack">
      <h2>Import your subjects and lessons</h2>
      <p className="small muted">
        Fill in the spreadsheet template in Excel or Google Sheets, save it as CSV, then choose the file here. Each row is a <strong>lesson</strong> (its text), a <strong>term</strong> (a key term and its meaning) or a <strong>question</strong> (four choices and the answer letter).
      </p>
      <div className="row">
        <button className="btn" onClick={() => download('let-reviewer-template.csv', '\uFEFF' + templateCsv())}>
          Download template
        </button>
        <button className="btn" onClick={() => copy(templateCsv(), 'Template copied. Paste it into cell A1 of a new Google Sheet or Excel file.')}>
          Copy template
        </button>
        <button className="btn primary" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? 'Importing…' : 'Choose CSV file'}
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            setBusy(true)
            setErr('')
            try {
              setReport(await importCsv(await f.text()))
            } catch {
              setErr('That file could not be read. Save it as CSV (comma separated) and try again.')
            } finally {
              setBusy(false)
              e.target.value = ''
            }
          }}
        />
      </div>
      <details className="small">
        <summary>Subject names the importer accepts</summary>
        <p className="muted" style={{ marginTop: 6 }}>
          Use the full name or the two-letter code:{' '}
          {Object.values(EXAMS).length && subjectsFor('genEd').concat(subjectsFor('profEd')).map((s) => `${s.name} (${s.short})`).join(', ')}.
        </p>
      </details>
      {err && <p className="notice warn small" role="alert">{err}</p>}
      {report && (
        <div className={`notice ${report.skipped.length ? 'warn' : 'ok'} small`} role="status">
          Imported {report.topics} new topics, {report.cards} level cards, {report.lessons} new lessons, {report.terms} key terms and {report.questions} questions.
          {report.skipped.length > 0 && (
            <>
              {' '}
              {report.skipped.length} rows were skipped:
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {report.skipped.slice(0, 8).map((s) => (
                  <li key={s.line}>
                    Row {s.line}: {s.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  )
}

function AddLesson() {
  const toast = useToast()
  const [subj, setSubj] = useState('eng')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  return (
    <section className="card stack">
      <h2>Add a lesson</h2>
      <label className="field">
        Subject
        <SubjectSelect value={subj} onChange={setSubj} />
      </label>
      <label className="field">
        Lesson title
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        Lesson text <span className="hint">Leave a blank line between paragraphs. Add key terms after saving.</span>
        <textarea className="input" value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <button
        className="btn primary"
        disabled={!title.trim()}
        onClick={async () => {
          const id = await db.lessons.add({ subject: subj, title: title.trim(), body, created: Date.now() })
          setTitle('')
          setBody('')
          toast('Lesson saved')
          location.hash = `#/lesson/${id}`
        }}
      >
        Save lesson
      </button>
    </section>
  )
}

const blankQ = (subj: string): Omit<Question, 'created'> => ({ subject: subj, stem: '', choices: ['', '', '', ''], answer: 0, explanation: '', difficulty: 'moderate', flagged: 0 })

function QuestionEditor() {
  const toast = useToast()
  const [q, setQ] = useState(blankQ('eng'))
  const [filter, setFilter] = useState('eng')
  const [err, setErr] = useState('')
  const lessons = useLiveQuery(() => db.lessons.where('subject').equals(q.subject).toArray(), [q.subject], [])
  const list = useLiveQuery(() => db.questions.where('subject').equals(filter).toArray(), [filter], [])
  const formRef = useRef<HTMLDivElement>(null)

  const save = async () => {
    setErr('')
    if (!q.stem.trim() || q.choices.some((c) => !c.trim())) return setErr('Write the question and all four choices.')
    const row = { ...q, stem: q.stem.trim(), choices: q.choices.map((c) => c.trim()), explanation: q.explanation.trim() }
    if (q.id) await db.questions.update(q.id, row)
    else await db.questions.add({ ...row, created: Date.now() })
    toast(q.id ? 'Question updated' : 'Question added to the bank')
    setFilter(q.subject)
    setQ(blankQ(q.subject))
  }

  return (
    <section className="card stack">
      <div ref={formRef} className="stack">
        <h2>{q.id ? 'Edit question' : 'Add a question'}</h2>
        <div className="row">
          <label className="field grow">
            Subject
            <SubjectSelect value={q.subject} onChange={(v) => setQ({ ...q, subject: v, lessonId: undefined })} />
          </label>
          <label className="field grow">
            Lesson <span className="hint">Optional</span>
            <select className="input" value={q.lessonId ?? ''} onChange={(e) => setQ({ ...q, lessonId: e.target.value ? Number(e.target.value) : undefined })}>
              <option value="">No lesson</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>{l.title}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          Question
          <textarea className="input" style={{ minHeight: 80 }} value={q.stem} onChange={(e) => setQ({ ...q, stem: e.target.value })} />
        </label>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: 6 }}>Choices · select the correct one</legend>
          {q.choices.map((c, i) => (
            <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
              <label className="row" style={{ gap: 6, flex: 'none' }}>
                <input type="radio" name="answer" checked={q.answer === i} onChange={() => setQ({ ...q, answer: i })} style={{ width: 20, height: 20 }} />
                <strong>{'ABCD'[i]}</strong>
              </label>
              <input
                className="input"
                aria-label={`Choice ${'ABCD'[i]}`}
                value={c}
                onChange={(e) => {
                  const choices = [...q.choices]
                  choices[i] = e.target.value
                  setQ({ ...q, choices })
                }}
              />
            </div>
          ))}
        </fieldset>
        <label className="field">
          Explanation <span className="hint">Why the answer is right. Shown after answering.</span>
          <textarea className="input" style={{ minHeight: 70 }} value={q.explanation} onChange={(e) => setQ({ ...q, explanation: e.target.value })} />
        </label>
        <div className="field">
          <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Difficulty</span>
          <div className="seg">
            {(['easy', 'moderate', 'difficult'] as Difficulty[]).map((d) => (
              <button key={d} className={q.difficulty === d ? 'on' : ''} onClick={() => setQ({ ...q, difficulty: d })}>
                {d[0].toUpperCase() + d.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {err && <p className="notice warn small" role="alert">{err}</p>}
        <div className="row">
          <button className="btn primary" onClick={save}>
            {q.id ? 'Save changes' : 'Add question'}
          </button>
          {q.id && <button className="btn" onClick={() => setQ(blankQ(q.subject))}>Cancel edit</button>}
        </div>
      </div>

      <hr className="divider" />
      <div className="row between">
        <h3>Question bank</h3>
        <div style={{ minWidth: 220 }}>
          <SubjectSelect value={filter} onChange={setFilter} />
        </div>
      </div>
      {list.length ? (
        <div className="list">
          {list.map((x) => (
            <div key={x.id} className="list-item" style={{ cursor: 'default' }}>
              <Badge id={x.subject} size="sm" />
              <span className="grow small">
                {x.stem}
                {x.sample && <span className="xsmall muted"> · sample</span>}
              </span>
              <button
                className="btn icon-btn ghost"
                aria-label="Edit question"
                title="Edit"
                onClick={() => {
                  setQ(x)
                  formRef.current?.scrollIntoView({ block: 'start' })
                }}
              >
                <Icon name="edit" />
              </button>
              <button
                className="btn icon-btn ghost"
                aria-label="Delete question"
                title="Delete"
                onClick={async () => {
                  await db.questions.delete(x.id!)
                  await db.cards.where('questionId').equals(x.id!).delete()
                  toast('Question deleted')
                }}
              >
                <Icon name="trash" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted small">No questions in {subject(filter).name} yet.</p>
      )}
    </section>
  )
}

function Backup() {
  const copy = useCopy()
  const toast = useToast()
  const ask = useConfirm()
  const input = useRef<HTMLInputElement>(null)
  const sampleCount = useLiveQuery(() => db.questions.filter((q) => !!q.sample).count(), [], 0)
  return (
    <section className="card stack">
      <h2>Backup and reset</h2>
      <p className="small muted">Everything is saved on this device only. Download a backup to move to a new phone or keep it safe.</p>
      <div className="row">
        <button
          className="btn"
          onClick={async () => download(`let-reviewer-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup(), 'application/json')}
        >
          Download backup
        </button>
        <button className="btn" onClick={async () => copy(await exportBackup(), 'Backup copied. Paste it into a note or file named backup.json.')}>
          Copy backup
        </button>
        <button className="btn" onClick={() => input.current?.click()}>
          Restore from backup
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            if (!(await ask('Restoring replaces everything on this device with the backup.', 'Restore'))) return
            try {
              await importBackup(await f.text())
              toast('Backup restored')
            } catch (er) {
              toast(er instanceof Error ? er.message : 'Could not restore that file')
            }
          }}
        />
      </div>
      {sampleCount > 0 && (
        <div className="row between">
          <p className="small muted grow">Remove the {sampleCount} sample questions, sample lessons and their cards once your own content is in.</p>
          <button
            className="btn danger"
            onClick={async () => {
              if (!(await ask('Remove all sample questions, lessons and their flashcards?', 'Remove samples'))) return
              await removeSamples()
              toast('Sample content removed')
            }}
          >
            Remove samples
          </button>
        </div>
      )}
    </section>
  )
}
