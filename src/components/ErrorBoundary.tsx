import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : 'Terjadi kesalahan tak terduga saat memuat tampilan.';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  override componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('CaterWise render error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetLocalData = (): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith('caterwise_')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      }
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          backgroundColor: '#f7f9fc',
          color: '#0f172a',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '28px',
            boxShadow: '0 8px 24px rgba(0, 47, 99, 0.08)',
          }}
        >
          <p
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#b91c1c',
              marginBottom: '8px',
            }}
          >
            CaterWise · Pemulihan Tampilan
          </p>
          <h1
            style={{
              fontSize: '20px',
              fontWeight: 800,
              color: '#002f63',
              margin: '0 0 8px 0',
            }}
          >
            Terjadi gangguan saat memuat halaman
          </h1>
          <p
            style={{
              fontSize: '14px',
              lineHeight: 1.55,
              color: '#475569',
              margin: '0 0 16px 0',
            }}
          >
            Aplikasi mengalami kendala saat membaca sesi atau memuat modul terbaru. Silakan muat ulang halaman, atau bersihkan cache data lokal bila masalah berlanjut.
          </p>
          {this.state.errorMessage && (
            <div
              style={{
                fontSize: '12px',
                fontFamily: 'monospace',
                backgroundColor: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '10px 12px',
                color: '#334155',
                marginBottom: '20px',
                wordBreak: 'break-word',
              }}
            >
              {this.state.errorMessage}
            </div>
          )}
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#002f63',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Muat Ulang Halaman
            </button>
            <button
              type="button"
              onClick={this.handleResetLocalData}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset Data Lokal &amp; Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
