import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { SubjectCard } from '../components/SubjectCard'
import { subjectStats } from '../lib/stats'
import { EXAMS, EXAM_ORDER, subjectsFor } from '../lib/subjects'

export default function Subjects() {
  const stats = useLiveQuery(() => subjectStats(), [], {} as Awaited<ReturnType<typeof subjectStats>>)
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Subjects</h1>
          <p>Pick a subject to read its lessons, review cards or take a quiz.</p>
        </div>
        <div className="row"><Link to="/sheets" className="btn small">Cheat sheets</Link><Link to="/manage#content" className="btn small">+ Add lessons</Link></div>
      </div>
      {EXAM_ORDER.map((e) => (
        <section key={e} className="stack">
          <h2>{EXAMS[e].name}</h2>
          <div className="subject-cards">
            {subjectsFor(e).map((s) => (
              <SubjectCard key={s.id} id={s.id} stat={stats[s.id]} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
