import { createContext, useContext, useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { ConfirmProvider, Icon, ToastProvider } from './components/ui'
import { getSetting, setSetting } from './lib/db'
import { seedIfEmpty } from './lib/seed'
import Home from './pages/Home'
import Practice from './pages/Practice'
import Runner from './pages/Runner'
import Results from './pages/Results'
import Cards from './pages/Cards'
import Review from './pages/Review'
import Lessons from './pages/Lessons'
import LessonView from './pages/LessonView'
import Progress from './pages/Progress'
import Manage from './pages/Manage'

type Theme = 'light' | 'dark' | 'system'
interface AppCtx {
  focus: boolean
  setFocus: (v: boolean) => void
  theme: Theme
  setTheme: (t: Theme) => void
}
const Ctx = createContext<AppCtx>({ focus: false, setFocus: () => {}, theme: 'system', setTheme: () => {} })
export const useApp = () => useContext(Ctx)

const TABS = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/practice', label: 'Practice', icon: 'practice' },
  { to: '/cards', label: 'Flashcards', icon: 'cards' },
  { to: '/lessons', label: 'Lessons', icon: 'lessons' },
  { to: '/progress', label: 'Progress', icon: 'progress' },
]

export default function App() {
  const [ready, setReady] = useState(false)
  const [focus, setFocus] = useState(false)
  const [theme, setThemeState] = useState<Theme>('system')

  useEffect(() => {
    Promise.all([seedIfEmpty(), getSetting<Theme>('theme', 'system').then(setThemeState)]).finally(() => setReady(true))
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#15192B' : '#2F6FDE')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  const setTheme = (t: Theme) => {
    setThemeState(t)
    setSetting('theme', t)
  }

  return (
    <Ctx.Provider value={{ focus, setFocus, theme, setTheme }}>
      <ToastProvider>
        <ConfirmProvider>
        <HashRouter>
          <div className={`app ${focus ? 'focus-mode' : ''}`}>
            <nav className="tabbar" aria-label="Main">
              <a className="brand" href="#/">
                <img src="./favicon.svg" alt="" /> LET Reviewer
              </a>
              {TABS.map((t) => (
                <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
                  <Icon name={t.icon} />
                  <span>{t.label}</span>
                </NavLink>
              ))}
            </nav>
            <main className="main">
              {ready ? (
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/practice" element={<Practice />} />
                  <Route path="/run" element={<Runner />} />
                  <Route path="/results/:id" element={<Results />} />
                  <Route path="/cards" element={<Cards />} />
                  <Route path="/review" element={<Review />} />
                  <Route path="/lessons" element={<Lessons />} />
                  <Route path="/lesson/:id" element={<LessonView />} />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/manage" element={<Manage />} />
                  <Route path="*" element={<Home />} />
                </Routes>
              ) : null}
            </main>
          </div>
        </HashRouter>
      </ConfirmProvider>
      </ToastProvider>
    </Ctx.Provider>
  )
}
