import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error("UI ErrorBoundary:", error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="container">
          <div className="card">
            <h2>Ocurrió un error en esta vista</h2>
            <p style={{ color: "#dc2626" }}>{this.state.error?.message || "Error inesperado"}</p>
            <button className="btn" onClick={() => this.setState({ hasError: false, error: null })}>Reintentar</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
