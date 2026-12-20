import React, { useState } from 'react';
import { apiRequest, decodeJwtPayload } from './api.js';
import chigariLogo from './assets/chigari-logo.png';
import LandingPage from './components/LandingPage.jsx';
import AuthPage from './components/AuthPage.jsx';
import JourneyTab from './components/JourneyTab.jsx';
import CardTab from './components/CardTab.jsx';
import AdminTab from './components/AdminTab.jsx';

export default function App() {
  const [page, setPage] = useState('landing');
  const [authMode, setAuthMode] = useState('login');
  const [token, setToken] = useState(() => sessionStorage.getItem('brts_token') || '');
  const [userId, setUserId] = useState(() => sessionStorage.getItem('brts_user') || '');
  const [role, setRole] = useState(() => sessionStorage.getItem('brts_role') || '');
  const [activeTab, setActiveTab] = useState(() =>
    sessionStorage.getItem('brts_role') === 'ADMIN' ? 'admin' : 'journey'
  );

  function handleLoginSuccess(newToken, fallbackUserId) {
    const claims = decodeJwtPayload(newToken);
    const sub = (claims && claims.sub) || fallbackUserId;
    const r = (claims && claims.role) || 'USER';
    setToken(newToken);
    setUserId(sub);
    setRole(r);
    setActiveTab(r === 'ADMIN' ? 'admin' : 'journey');
    sessionStorage.setItem('brts_token', newToken);
    sessionStorage.setItem('brts_user', sub);
    sessionStorage.setItem('brts_role', r);
  }

  async function handleLogout() {
    await apiRequest('POST', '/auth/logout', { token });
    setToken('');
    setUserId('');
    setRole('');
    sessionStorage.removeItem('brts_token');
    sessionStorage.removeItem('brts_user');
    sessionStorage.removeItem('brts_role');
    setPage('landing');
    setActiveTab('journey');
  }

  if (!token) {
    if (page === 'auth') {
      return (
        <AuthPage
          initialMode={authMode}
          onBack={() => setPage('landing')}
          onLoginSuccess={handleLoginSuccess}
        />
      );
    }
    return (
      <LandingPage
        onNavigateAuth={(mode) => {
          setAuthMode(mode);
          setPage('auth');
        }}
      />
    );
  }

  const isAdmin = role === 'ADMIN';
  const tabs = isAdmin
    ? [{ id: 'admin', label: 'Route & Fare Management' }]
    : [
        { id: 'journey', label: 'Book Journey' },
        { id: 'card', label: 'Chigari Card' },
      ];

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img src={chigariLogo} alt="Chigari BRTS Logo" className="brand-logo" />
            <div>
              <h1>Chigari Digital Ticketing</h1>
              <p className="subtitle">Hubballi–Dharwad Rapid Transit</p>
            </div>
          </div>

          <div className="auth-bar-group">
            <span className="pill pill-info">06:00 – 22:00 IST</span>
            <span className="user-chip">
              <span>{userId || 'Passenger'}</span>
              {role === 'ADMIN' && <span className="role-badge">ADMIN</span>}
            </span>
            <button className="btn btn-danger btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="container container-narrow">
        <nav className="tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              className={`tab ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {!isAdmin && activeTab === 'journey' && <JourneyTab token={token} />}
        {!isAdmin && activeTab === 'card' && <CardTab token={token} />}
        {isAdmin && <AdminTab token={token} />}
      </main>
    </>
  );
}
