import React, { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('STUDY HUB render error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100vh', padding: '28px 18px', background: '#090e1d', color: '#fff', fontFamily: 'Arial,sans-serif' }}>
          <section style={{ maxWidth: 620, margin: '8vh auto', padding: 24, border: '1px solid #d4af37', borderRadius: 18, background: '#141b2e' }}>
            <h1 style={{ color: '#f4d477', marginBottom: 12 }}>STUDY HUB temporarily unavailable</h1>
            <p style={{ lineHeight: 1.6, marginBottom: 16 }}>Page load karte waqt error aaya. Neeche error code/message diya hai—iska screenshot bhej dein.</p>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 12, borderRadius: 10, background: '#080d19', color: '#ffb4b4', fontSize: 12 }}>{String(this.state.error?.message || this.state.error)}</pre>
            <button onClick={() => window.location.reload()} style={{ marginTop: 18, padding: '12px 18px', border: 0, borderRadius: 10, background: '#d4af37', color: '#151515', fontWeight: 700 }}>Reload website</button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  )
}
