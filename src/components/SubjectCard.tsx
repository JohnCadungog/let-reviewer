import { Link } from 'react-router-dom'
import { Badge } from './ui'
import { subject } from '../lib/subjects'

export interface SubjectStat {
  answered: number
  right: number
  due: number
  lessons: number
}

export function SubjectCard({ id, stat }: { id: string; stat?: SubjectStat }) {
  const s = subject(id)
  const acc = stat && stat.answered ? stat.right / stat.answered : null
  return (
    <Link to={`/subject/${id}`} className="subject-card" style={{ ['--c' as string]: s.color }}>
      <span className="top">
        <Badge id={id} />
        <span className="name">{s.name}</span>
      </span>
      <span className="meter" aria-hidden="true">
        <span style={{ width: `${Math.round((acc ?? 0) * 100)}%` }} />
      </span>
      <span className="meta">
        {acc === null ? 'Not started' : `${Math.round(acc * 100)}% correct`}
        {stat && stat.due > 0 ? ` · ${stat.due} cards to review` : ''}
      </span>
    </Link>
  )
}
