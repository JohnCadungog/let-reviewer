import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting } from '../lib/db'

export type Mood = 'wave' | 'happy' | 'think' | 'celebrate' | 'sleepy' | 'cap'

/** Lapis, the study buddy: a small round pencil drawn from simple shapes (original character). */
export function LapisArt({ mood = 'wave', size = 72 }: { mood?: Mood; size?: number }) {
  const eyesClosed = mood === 'sleepy'
  const mouth =
    mood === 'think' ? <path d="M44 63 q4 -2 8 0" /> : mood === 'sleepy' ? <ellipse cx="48" cy="64" rx="3" ry="2.5" fill="#3a2a1a" stroke="none" /> : <path d={mood === 'celebrate' || mood === 'happy' ? 'M41 60 q7 9 14 0' : 'M42 61 q6 5 12 0'} />
  return (
    <svg className={`lapis lapis-${mood}`} width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      {/* eraser + band */}
      <rect x="30" y="10" width="36" height="14" rx="7" fill="#F4A3B4" />
      <rect x="28" y="22" width="40" height="8" rx="2" fill="#B9C2CF" />
      {/* body */}
      <rect x="28" y="28" width="40" height="44" rx="6" fill="#FFD25A" />
      <rect x="44" y="28" width="8" height="44" fill="#FFC23A" opacity="0.6" />
      {/* wood tip + lead */}
      <path d="M28 72 L68 72 L50 92 Q48 94 46 92 Z" fill="#F2C9A0" />
      <path d="M43.5 86 L52.5 86 L49.5 91 Q48 93 46.5 91 Z" fill="#3a2a1a" />
      {/* face */}
      <g stroke="#3a2a1a" strokeWidth="2.4" strokeLinecap="round" fill="none">
        {eyesClosed ? (
          <>
            <path d="M37 50 q3 3 6 0" />
            <path d="M53 50 q3 3 6 0" />
          </>
        ) : (
          <>
            <circle cx="40" cy="49" r="3.4" fill="#3a2a1a" stroke="none" />
            <circle cx="56" cy="49" r="3.4" fill="#3a2a1a" stroke="none" />
            <circle cx="41.2" cy="47.8" r="1.1" fill="#fff" stroke="none" />
            <circle cx="57.2" cy="47.8" r="1.1" fill="#fff" stroke="none" />
          </>
        )}
        {mouth}
      </g>
      <circle cx="34" cy="58" r="3.2" fill="#F4A3B4" opacity="0.7" />
      <circle cx="62" cy="58" r="3.2" fill="#F4A3B4" opacity="0.7" />
      {/* arms */}
      <g stroke="#3a2a1a" strokeWidth="2.4" strokeLinecap="round" fill="none">
        {mood === 'wave' && <><path d="M28 56 l-8 4" /><path d="M68 52 l9 -10" /></>}
        {(mood === 'happy' || mood === 'cap') && <><path d="M28 56 l-8 4" /><path d="M68 56 l8 4" /></>}
        {mood === 'celebrate' && <><path d="M28 50 l-9 -10" /><path d="M68 50 l9 -10" /></>}
        {mood === 'think' && <><path d="M28 56 l-8 4" /><path d="M68 60 q-6 4 -12 6" /></>}
        {mood === 'sleepy' && <><path d="M28 58 l-7 5" /><path d="M68 58 l7 5" /></>}
      </g>
      {mood === 'celebrate' && (
        <g fill="#FFC23A">
          <path d="M14 30 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1z" />
          <path d="M80 26 l1.6 4 4 .8 -3 2.4 .8 4 -3.4 -2.4 -3.4 2.4 .8 -4 -3 -2.4 4 -.8z" />
        </g>
      )}
      {mood === 'sleepy' && (
        <g fill="var(--ink-3, #6b7390)" fontSize="11" fontWeight="700" fontFamily="sans-serif">
          <text x="70" y="22">z</text>
          <text x="78" y="14">z</text>
        </g>
      )}
      {mood === 'cap' && (
        <g>
          <path d="M22 14 L48 4 L74 14 L48 24 Z" fill="#1F2A44" />
          <path d="M66 17 v10" stroke="#FFC23A" strokeWidth="2" />
          <circle cx="66" cy="28" r="2.2" fill="#FFC23A" />
        </g>
      )}
    </svg>
  )
}

/** Lapis with a speech bubble. Hidden when the student turned the mascot off. */
export function Lapis({ mood = 'wave', line, size = 72 }: { mood?: Mood; line: string; size?: number }) {
  const on = useLiveQuery(() => getSetting<boolean>('mascot', true), [], true)
  if (!on) return null
  return (
    <div className="lapis-row" role="status">
      <LapisArt mood={mood} size={size} />
      <p className="bubble">{line}</p>
    </div>
  )
}

type Lines = Record<string, { en: string; tl: string }>
export const LINES: Lines = {
  hello: { en: 'Ready for today’s level?', tl: 'Tara, isang level muna tayo?' },
  goalDone: { en: 'Daily goal done. See you tomorrow!', tl: 'Tapos na ang goal mo today. Galing!' },
  streakRisk: { en: 'One quick level keeps your streak alive.', tl: 'Isang level lang, buhay pa ang streak mo.' },
  examClose: { en: 'The exam is close. You’ve got this.', tl: 'Malapit na ang exam. Kaya mo ’yan!' },
  passed: { en: 'Level done! The next one is unlocked.', tl: 'Pasado! Bukas na ang susunod na level.' },
  perfect: { en: 'Perfect score. Ang galing!', tl: 'Perfect! Ang galing mo!' },
  retry: { en: 'Almost there. Try it once more.', tl: 'Konti na lang. Isa pa!' },
  wrong: { en: 'Almost. Let’s see why.', tl: 'Sayang! Tingnan natin kung bakit.' },
  empty: { en: 'Nothing here yet. Let’s add some.', tl: 'Wala pa dito. Dagdagan natin!' },
}
export function useLine() {
  const lang = useLiveQuery(() => getSetting<'en' | 'tl'>('lapisLang', 'en'), [], 'en')
  return (key: keyof typeof LINES, extra = '') => {
    const l = LINES[key]
    return (lang === 'tl' ? l.tl : l.en) + extra
  }
}
