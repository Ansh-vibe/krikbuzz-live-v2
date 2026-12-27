import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root element');

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <main style={{ padding: 32, fontFamily: 'Poppins, system-ui, sans-serif', maxWidth: 560, margin: '10vh auto' }}>
          <h1>Krikbuzz Live hit a snag</h1>
          <p>The live match is still running on the server. Reload to reconnect — your last ball sequence is remembered.</p>
          <p style={{ opacity: 0.7 }}>{this.state.error.message}</p>
          <button type="button" onClick={() => window.location.reload()}
            style={{ padding: '12px 24px', borderRadius: 999, border: 0, background: '#0e7a3d', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
            Reload
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* Offline shell is a bonus; the app works without it. */
    });
  });
}
