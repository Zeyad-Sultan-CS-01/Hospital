import { Component } from 'react';

/**
 * Catches render-time errors anywhere in the routed tree so that a single
 * failing screen can never blank the whole application.
 *
 * @param {{ children: import('react').ReactNode }} props
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.reset = this.reset.bind(this);
  }

  /** @param {Error} error */
  static getDerivedStateFromError(error) {
    return { error };
  }

  /**
   * @param {Error} error
   * @param {import('react').ErrorInfo} info
   */
  componentDidCatch(error, info) {
    // Kept intentionally: logging render crashes is the only signal we get
    // without a backend error reporter. No user data is included.
    console.error('ErrorBoundary caught a render error:', error, info);
  }

  reset() {
    this.setState({ error: null });
  }

  render() {
    if (this.state.error) {
      return (
        <main className="container app-main">
          <div className="card state state--error" role="alert">
            <h1>حدث خطأ غير متوقع</h1>
            <p className="muted">
              نعتذر، تعذّر عرض هذه الصفحة. يمكنك إعادة المحاولة أو العودة إلى الصفحة الرئيسية.
            </p>
            <div className="row">
              <button className="btn btn--primary" type="button" onClick={this.reset}>
                إعادة المحاولة
              </button>
              <a className="btn btn--secondary" href="/">
                العودة للرئيسية
              </a>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
