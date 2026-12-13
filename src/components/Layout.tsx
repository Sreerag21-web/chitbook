import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, DatabaseBackup, Home, Plus } from 'lucide-react'

const navItem = (active: boolean) =>
  `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition ${
    active ? 'text-brand-700' : 'text-slate-400'
  }`

export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const isHome = location.pathname === '/'

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      <header
        className="sticky top-0 z-20 flex items-center gap-2 border-b border-slate-200/80 bg-white/90 px-4 pb-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        {!isHome ? (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="-ml-2 rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="Back"
          >
            <ChevronLeft size={22} />
          </button>
        ) : null}
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-800 text-sm font-black text-white">
            C
          </span>
          <span className="text-[17px] font-black tracking-tight text-slate-900">
            ChitBook
          </span>
        </Link>
        <span className="ml-auto text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Offline
        </span>
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">
        <Outlet />
      </main>

      <nav className="safe-bottom fixed bottom-0 left-1/2 z-20 flex w-full max-w-md -translate-x-1/2 border-t border-slate-200 bg-white/95 backdrop-blur">
        <NavLink to="/" end className={({ isActive }) => navItem(isActive)}>
          <Home size={20} />
          Home
        </NavLink>
        <NavLink to="/new" className={({ isActive }) => navItem(isActive)}>
          <Plus size={20} />
          New fund
        </NavLink>
        <NavLink to="/backup" className={({ isActive }) => navItem(isActive)}>
          <DatabaseBackup size={20} />
          Backup
        </NavLink>
      </nav>
    </div>
  )
}
