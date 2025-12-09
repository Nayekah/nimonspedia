import { Component } from 'react';
import PropTypes from 'prop-types';
import '../../styles/ErrorBoundary.css';

/**
 * ErrorBoundary Component
 * Catch JavaScript errors di component tree dan display fallback UI
 * 
 * Usage:
 * <ErrorBoundary>
 *   <AuctionDetail />
 * </ErrorBoundary>
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorCount: 0
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    this.setState(prev => ({
      error,
      errorInfo,
      errorCount: prev.errorCount + 1
    }));

    // Optional: Send error to logging service
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback({
          error: this.state.error,
          errorInfo: this.state.errorInfo,
          reset: this.handleReset
        });
      }

      // Default fallback UI
      return (
        <div className="error-boundary">
          <div className="error-boundary-content">
            <div className="error-icon">
              <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            
            <h1>Oops! Terjadi Kesalahan</h1>
            <p className="error-message">
              Mohon maaf, terjadi kesalahan yang tidak terduga. 
              Silakan coba refresh halaman atau hubungi support jika masalah berlanjut.
            </p>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="error-details">
                <summary>Detail Error (Development Only)</summary>
                <div className="error-stack">
                  <strong>{this.state.error.toString()}</strong>
                  <pre>{this.state.errorInfo?.componentStack}</pre>
                </div>
              </details>
            )}

            <div className="error-actions">
              <button className="btn-primary" onClick={this.handleReset}>
                Coba Lagi
              </button>
              <button className="btn-secondary" onClick={this.handleReload}>
                Refresh Halaman
              </button>
            </div>

            {this.state.errorCount > 2 && (
              <div className="error-warning">
                ⚠ Error terjadi {this.state.errorCount} kali. Mungkin ada masalah serius.
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

ErrorBoundary.propTypes = {
  children: PropTypes.node.isRequired,
  fallback: PropTypes.func,
  onError: PropTypes.func
};

export default ErrorBoundary;
