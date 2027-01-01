import { Component, type ReactNode } from 'react'

/** Keeps a fault in one page or widget from taking anything else down with it. */
export class Safe extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() {
    return this.state.broken ? <div className="stack" role="alert"><p>This part didn’t load. What you’ve saved is safe.</p><button type="button" onClick={() => this.setState({ broken: false })}>Try again</button></div> : this.props.children
  }
}
