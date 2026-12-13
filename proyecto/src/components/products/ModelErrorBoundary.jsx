import { Component } from 'react'

/**
 * Si un modelo GLB no se puede cargar (archivo ausente, red, formato),
 * muestra `fallback` en su lugar en vez de romper toda la escena.
 */
export default class ModelErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn(`[modelo] ${this.props.name ?? 'GLB'}: se usa la versión procedural.`, error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
