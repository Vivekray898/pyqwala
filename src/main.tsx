163514
import React from 'react';

// deploy marker: visible in prod to confirm which build is live
(window as unknown as { __BUILD__: string }).__BUILD__ = 'v7-ping-cjs';
import ReactDOM from 'react-dom/client';
import { Router } from './Router';
import { AuthProvider } from './auth/AuthProvider';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <Router />
    </AuthProvider>
  </React.StrictMode>
);
