export type ExamType = 'genEd' | 'profEd'

export interface Subject {
  id: string
  name: string
  short: string
  exam: ExamType
  color: string
  /** items this subject contributes to a full 150-item exam */
  items: number
}

export const EXAMS: Record<ExamType, { name: string; items: number; minutes: number }> = {
  genEd: { name: 'General Education', items: 150, minutes: 120 },
  profEd: { name: 'Professional Education', items: 150, minutes: 180 },
}

export const SUBJECTS: Subject[] = [
  { id: 'eng', name: 'Purposive Communication (English)', short: 'EN', exam: 'genEd', color: '#2F6FDE', items: 15 },
  { id: 'fil', name: 'Komunikasyon sa Filipino', short: 'FI', exam: 'genEd', color: '#E8603C', items: 15 },
  { id: 'hist', name: 'Philippine History', short: 'PH', exam: 'genEd', color: '#9A6A3F', items: 15 },
  { id: 'rizal', name: 'Life and Works of Rizal', short: 'RZ', exam: 'genEd', color: '#9B2C47', items: 15 },
  { id: 'cw', name: 'The Contemporary World', short: 'CW', exam: 'genEd', color: '#14908A', items: 15 },
  { id: 'art', name: 'Art Appreciation', short: 'AR', exam: 'genEd', color: '#D4588F', items: 15 },
  { id: 'sci', name: 'Science and Technology', short: 'ST', exam: 'genEd', color: '#2E9E4F', items: 15 },
  { id: 'math', name: 'Mathematics', short: 'MA', exam: 'genEd', color: '#4B4FC4', items: 15 },
  { id: 'eth', name: 'Ethics', short: 'ET', exam: 'genEd', color: '#8A4FC4', items: 15 },
  { id: 'self', name: 'Understanding the Self', short: 'US', exam: 'genEd', color: '#D99A1E', items: 15 },
  { id: 'prof', name: 'The Teaching Profession', short: 'TP', exam: 'profEd', color: '#3D7BB8', items: 23 },
  { id: 'curr', name: 'Curriculum, Methods and EdTech', short: 'CM', exam: 'profEd', color: '#C2552F', items: 45 },
  { id: 'learn', name: 'Learners and Learning Principles', short: 'LL', exam: 'profEd', color: '#2C8F6E', items: 30 },
  { id: 'assess', name: 'Assessment of Learning', short: 'AS', exam: 'profEd', color: '#7A5BB0', items: 22 },
  { id: 'field', name: 'Field Study and Internship', short: 'FS', exam: 'profEd', color: '#B07A1E', items: 30 },
]

const byId = new Map(SUBJECTS.map((s) => [s.id, s]))
export const subject = (id: string): Subject =>
  byId.get(id) ?? { id, name: id, short: id.slice(0, 2).toUpperCase(), exam: 'genEd', color: '#6B7280', items: 0 }

export const subjectsFor = (exam: ExamType) => SUBJECTS.filter((s) => s.exam === exam)

/** Match a subject from a spreadsheet cell: id, short code or (part of) the name. */
export function findSubject(text: string): Subject | undefined {
  const t = text.trim().toLowerCase()
  if (!t) return undefined
  return (
    SUBJECTS.find((s) => s.id === t || s.short.toLowerCase() === t || s.name.toLowerCase() === t) ??
    SUBJECTS.find((s) => s.name.toLowerCase().includes(t) || t.includes(s.name.toLowerCase()))
  )
}
