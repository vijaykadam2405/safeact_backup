import { Component, type ReactNode } from 'react'

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <main className="access-message" role="alert">
      <h1>This page could not be displayed</h1>
      <p>Reload to try again, or return to the fleet overview.</p>
      <button className="btn" onClick={() => window.location.reload()}>Reload page</button> <a href="/">Fleet overview</a>
    </main>
    return this.props.children
  }
}
