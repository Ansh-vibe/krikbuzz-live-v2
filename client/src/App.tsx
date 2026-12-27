import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, WifiOff } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import Header, { NAV } from './components/Header';
import { EmptyState, SkeletonCard } from './components/ui';
/* Route-level code splitting: each page chunk loads on demand. */
const Home = lazy(() => import('./pages/Home'));
const MatchCentre = lazy(() => import('./pages/MatchCentre'));
const LiveScores = lazy(() => import('./pages/MatchCentre').then((m) => ({ default: m.LiveScores })));
const Schedule = lazy(() => import('./pages/Fixtures').then((m) => ({ default: m.Schedule })));
const Results = lazy(() => import('./pages/Fixtures').then((m) => ({ default: m.Results })));
const PointsPage = lazy(() => import('./pages/Fixtures').then((m) => ({ default: m.PointsPage })));
const SeriesList = lazy(() => import('./pages/Fixtures').then((m) => ({ default: m.SeriesList })));
const SeriesDetail = lazy(() => import('./pages/Fixtures').then((m) => ({ default: m.SeriesDetail })));
const NewsList = lazy(() => import('./pages/News').then((m) => ({ default: m.NewsList })));
const Article = lazy(() => import('./pages/News').then((m) => ({ default: m.Article })));
const Teams = lazy(() => import('./pages/Directory').then((m) => ({ default: m.Teams })));
const TeamProfile = lazy(() => import('./pages/Directory').then((m) => ({ default: m.TeamProfile })));
const Players = lazy(() => import('./pages/Directory').then((m) => ({ default: m.Players })));
const PlayerProfile = lazy(() => import('./pages/Directory').then((m) => ({ default: m.PlayerProfile })));
const Rankings = lazy(() => import('./pages/Directory').then((m) => ({ default: m.Rankings })));
const Videos = lazy(() => import('./pages/Directory').then((m) => ({ default: m.Videos })));
const SearchResults = lazy(() => import('./pages/Directory').then((m) => ({ default: m.SearchResults })));
const Fantasy = lazy(() => import('./pages/Play').then((m) => ({ default: m.Fantasy })));
const FanZone = lazy(() => import('./pages/Play').then((m) => ({ default: m.FanZone })));
const Predictions = lazy(() => import('./pages/Play').then((m) => ({ default: m.Predictions })));
const AskAI = lazy(() => import('./pages/Play').then((m) => ({ default: m.AskAI })));
const AuthPage = lazy(() => import('./pages/System').then((m) => ({ default: m.AuthPage })));
const Admin = lazy(() => import('./pages/System').then((m) => ({ default: m.Admin })));
const About = lazy(() => import('./pages/System').then((m) => ({ default: m.About })));
const NotFound = lazy(() => import('./pages/System').then((m) => ({ default: m.NotFound })));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  return null;
}

function Shell() {
  const { loading, loadError, snapshot, reload, online, transport, toasts } = useApp();
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 700);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="visually-hidden focus:!static focus:p-3 font-semibold">Skip to content</a>
      <Header />
      {(!online || transport === 'offline') && (
        <p className="max-w-7xl w-[calc(100%-2rem)] mx-auto mt-4 rounded-2xl px-5 py-3.5 flex items-center gap-2.5 font-medium"
          style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }} role="status">
          <WifiOff size={18} /> You appear to be offline. Showing the last saved scorecard — live updates resume automatically when you reconnect.
        </p>
      )}
      <main id="main" className="w-full max-w-7xl mx-auto px-4 py-8 pb-20 flex-1">
        {loading && !snapshot ? <SkeletonCard /> : !snapshot && loadError ? (
          <EmptyState title="Match unavailable" text={loadError}
            action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Retry</button>} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={window.location.pathname}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
              <Suspense fallback={<SkeletonCard />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/live" element={<LiveScores />} />
                <Route path="/match/demo" element={<MatchCentre />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/results" element={<Results />} />
                <Route path="/news" element={<NewsList />} />
                <Route path="/news/:slug" element={<Article />} />
                <Route path="/series" element={<SeriesList />} />
                <Route path="/series/:id" element={<SeriesDetail />} />
                <Route path="/teams" element={<Teams />} />
                <Route path="/team/:id" element={<TeamProfile />} />
                <Route path="/players" element={<Players />} />
                <Route path="/player/:id" element={<PlayerProfile />} />
                <Route path="/rankings" element={<Rankings />} />
                <Route path="/videos" element={<Videos />} />
                <Route path="/points" element={<PointsPage />} />
                <Route path="/search" element={<SearchResults />} />
                <Route path="/fantasy" element={<Fantasy />} />
                <Route path="/fanzone" element={<FanZone />} />
                <Route path="/predictions" element={<Predictions />} />
                <Route path="/ask" element={<AskAI />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/about" element={<About />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <footer className="border-t mt-8" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
        <div className="max-w-7xl mx-auto px-4 pt-12 pb-28 lg:pb-12">
          <p className="display font-bold leading-none" style={{ fontSize: 'clamp(2.6rem, 7vw, 5rem)' }}>
            KRIKBUZZ<span style={{ color: 'var(--lime)' }}>.</span>
            <span className="align-top text-sm font-extrabold uppercase tracking-[.22em] ml-2" style={{ color: 'var(--red)' }}>Live</span>
          </p>
          <p className="muted mt-3 max-w-xl">Every ball. Every run. Every moment. Simulated demo match and labelled demo datasets — real engineering, honest data. Original branding; not affiliated with any cricket board or broadcaster.</p>
          <div className="grid sm:grid-cols-3 gap-8 mt-10">
            <nav aria-label="Cricket">
              <h2 className="text-xs font-extrabold uppercase tracking-[.18em] mb-3" style={{ color: 'var(--muted)' }}>Cricket</h2>
              <ul className="grid gap-2">
                {NAV.slice(0, 6).map((n) => (
                  <li key={n.to}><Link to={n.to} className="no-underline font-medium" style={{ color: 'var(--text)' }}>{n.label}</Link></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Explore">
              <h2 className="text-xs font-extrabold uppercase tracking-[.18em] mb-3" style={{ color: 'var(--muted)' }}>Explore</h2>
              <ul className="grid gap-2">
                {NAV.slice(6).map((n) => (
                  <li key={n.to}><Link to={n.to} className="no-underline font-medium" style={{ color: 'var(--text)' }}>{n.label}</Link></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Company">
              <h2 className="text-xs font-extrabold uppercase tracking-[.18em] mb-3" style={{ color: 'var(--muted)' }}>Krikbuzz Live</h2>
              <ul className="grid gap-2">
                <li><Link to="/about" className="no-underline font-medium" style={{ color: 'var(--text)' }}>About & editorial policy</Link></li>
                <li><Link to="/about" className="no-underline font-medium" style={{ color: 'var(--text)' }}>Privacy & terms</Link></li>
                <li><Link to="/admin" className="no-underline font-medium" style={{ color: 'var(--text)' }}>Admin</Link></li>
                <li><a href="https://github.com/Ansh-vibe/krikbuzz-live-v2" target="_blank" rel="noreferrer" className="no-underline font-medium" style={{ color: 'var(--text)' }}>GitHub repository</a></li>
              </ul>
            </nav>
          </div>
          <p className="muted text-sm mt-10 pt-6 border-t" style={{ borderColor: 'var(--border)' }}>
            © 2026 Krikbuzz Live. Demo content is fictional and labelled; photography via Unsplash.
          </p>
        </div>
      </footer>

      {showTop && (
        <button type="button" aria-label="Back to top"
          className="fixed right-4 bottom-24 lg:bottom-6 z-40 btn btn-navy !px-3.5 shadow-2xl"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <ArrowUp size={18} />
        </button>
      )}
      <div className="toast-wrap" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.p key={t.id} className="toast"
              initial={{ opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.25 }}>
              {t.text}
            </motion.p>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ScrollTop />
        <Shell />
      </AppProvider>
    </BrowserRouter>
  );
}
