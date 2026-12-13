import { db, getSetting, today, type Activity } from '../lib/db'

export type Goal = 'light' | 'regular' | 'serious'
export const GOALS: Record<Goal, { name: string; points: number; desc: string }> = {
  light: { name: 'Light', points: 1, desc: '1 level, or clear your review, or 10 questions' },
  regular: { name: 'Regular', points: 2, desc: 'Any two: a level, clearing review, 10 questions' },
  serious: { name: 'Serious', points: 3, desc: 'Three of them, for the last weeks before the exam' },
}

/** One point each for: every level passed, clearing Daily Review, every 10 questions answered. */
export const dayPoints = (a?: Activity) =>
  a ? (a.levels ?? 0) + (a.reviewCleared ? 1 : 0) + Math.floor((a.answers ?? a.count ?? 0) / 10) : 0

const weekKey = (d: Date) => {
  const m = new Date(d)
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7)) // Monday
  return today(m)
}

export interface DayCell {
  day: string
  label: string
  met: boolean
  frozen: boolean
  isToday: boolean
}

export interface StreakInfo {
  current: number
  goal: Goal
  goalPoints: number
  todayPoints: number
  todayMet: boolean
  week: DayCell[]
  freezeUsedThisWeek: boolean
}

export async function streakInfo(): Promise<StreakInfo> {
  const goal = await getSetting<Goal>('goal', 'light')
  const need = GOALS[goal].points
  const rows = new Map((await db.activity.toArray()).map((a) => [a.day, a]))
  const met = (day: string) => dayPoints(rows.get(day)) >= need
  const frozenDays = new Set<string>()
  const usedWeeks = new Set<string>()
  const d = new Date()
  const todayKey = today(d)
  let current = 0
  if (met(todayKey)) current++
  d.setDate(d.getDate() - 1)
  const earliest = [...rows.keys()].sort()[0] ?? todayKey
  while (today(d) >= earliest) {
    const key = today(d)
    if (met(key)) current++
    else if (current > 0 && !usedWeeks.has(weekKey(d))) {
      // one free streak freeze per week covers a single missed day
      usedWeeks.add(weekKey(d))
      frozenDays.add(key)
    } else break
    d.setDate(d.getDate() - 1)
  }
  // a freeze at the very start of the run protects nothing: drop it
  const week: DayCell[] = []
  for (let i = 6; i >= 0; i--) {
    const x = new Date()
    x.setDate(x.getDate() - i)
    const key = today(x)
    week.push({ day: key, label: x.toLocaleDateString(undefined, { weekday: 'narrow' }), met: met(key), frozen: frozenDays.has(key), isToday: i === 0 })
  }
  const todayPoints = dayPoints(rows.get(todayKey))
  return { current, goal, goalPoints: need, todayPoints, todayMet: todayPoints >= need, week, freezeUsedThisWeek: usedWeeks.has(weekKey(new Date())) }
}

export const streak = async () => (await streakInfo()).current
