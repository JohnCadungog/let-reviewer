import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { subject } from '../lib/subjects'

const paths: Record<string, ReactNode> = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  practice: <><path d="M9 11l2 2 4-4" /><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 17h8" /></>,
  cards: <><rect x="3" y="7" width="14" height="13" rx="2" /><path d="M7 4h12a2 2 0 0 1 2 2v11" /></>,
  lessons: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5" /><path d="M9 8h6" /></>,
  progress: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  close: <><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  focus: <><path d="M4 9V5a1 1 0 0 1 1-1h4" /><path d="M15 4h4a1 1 0 0 1 1 1v4" /><path d="M20 15v4a1 1 0 0 1-1 1h-4" /><path d="M9 20H5a1 1 0 0 1-1-1v-4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  back: <path d="M15 18l-6-6 6-6" />,
  card_add: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M12 9v6" /><path d="M9 12h6" /></>,
  moon: <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  trash: <><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13" /><path d="M9 7V4h6v3" /></>,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /></>,
  pause: <><path d="M9 5v14" /><path d="M15 5v14" /></>,
}

export function Icon({ name, label }: { name: keyof typeof paths | string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
      {paths[name]}
    </svg>
  )
}

export function Badge({ id, size }: { id: string; size?: 'sm' }) {
  const s = subject(id)
  return (
    <span className={`badge ${size ?? ''}`} style={{ background: s.color }} aria-hidden="true">
      {s.short}
    </span>
  )
}

export function SubjectChip({ id }: { id: string }) {
  const s = subject(id)
  return (
    <span className="chip" style={{ boxShadow: `inset 3px 0 0 ${s.color}` }}>
      <Badge id={id} size="sm" />
      {s.name}
    </span>
  )
}

const ToastCtx = createContext<(msg: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const show = useCallback((m: string) => setMsg(m), [])
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 2400)
    return () => clearTimeout(t)
  }, [msg])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="sr-only">{msg}</div>
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  )
}

export function Bar({ value, color, floor = true }: { value: number | null; color?: string; floor?: boolean }) {
  const pct = value === null ? 0 : Math.round(value * 100)
  return (
    <div className="bar" role="img" aria-label={value === null ? 'No answers yet' : `${pct}% correct`}>
      <span style={{ width: `${pct}%`, background: color ?? 'var(--blue)' }} />
      {floor && <i className="mark" style={{ left: '50%' }} title="50% floor" />}
      {floor && <i className="mark target" style={{ left: '75%' }} title="75% target" />}
    </div>
  )
}

export const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)}%`)

type Ask = { msg: string; yes: string; resolve: (v: boolean) => void }
const ConfirmCtx = createContext<(msg: string, yes?: string) => Promise<boolean>>(async () => true)
export const useConfirm = () => useContext(ConfirmCtx)

/** In-page confirm dialog (browser confirm() is blocked in embedded viewers). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null)
  const confirm = useCallback((msg: string, yes = 'Continue') => new Promise<boolean>((resolve) => setAsk({ msg, yes, resolve })), [])
  const done = (v: boolean) => {
    ask?.resolve(v)
    setAsk(null)
  }
  useEffect(() => {
    if (!ask) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        ask.resolve(false)
        setAsk(null)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [ask])
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {ask && (
        <div className="scrim" onClick={() => done(false)}>
          <div className="card stack dialog" role="alertdialog" aria-modal="true" aria-label="Confirm" onClick={(e) => e.stopPropagation()}>
            <p>{ask.msg}</p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => done(false)}>Cancel</button>
              <button className="btn primary" autoFocus onClick={() => done(true)}>{ask.yes}</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  )
}
