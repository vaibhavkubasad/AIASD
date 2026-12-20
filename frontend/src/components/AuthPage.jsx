import React, { useState } from 'react';
import { apiRequest, getErrorMessage } from '../api.js';
import chigariLogo from '../assets/chigari-logo.png';

function toUserId(phoneInput) {
  return phoneInput.trim().replace(/[\s+]/g, '');
}

export default function AuthPage({ initialMode = 'login', onBack, onLoginSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    try {
      const userId = toUserId(phone);
      const r = await apiRequest('POST', '/auth/login', {
        body: { user_id: userId, password },
      });
      if (r.ok && r.data.access_token) {
        onLoginSuccess(r.data.access_token, userId);
      } else {
        setMsg({
          type: 'err',
          text: getErrorMessage(r, 'Invalid phone number or password'),
        });
      }
    } catch {
      setMsg({ type: 'err', text: 'Unable to reach server. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    try {
      const cleanPhone = phone.trim();
      const userId = toUserId(cleanPhone);
      const r = await apiRequest('POST', '/auth/register', {
        body: { user_id: userId, password, phone: cleanPhone },
      });
      if (r.ok) {
        setMsg({
          type: 'ok',
          text: 'Account created. Please log in with your phone number and password.',
        });
        setPassword('');
        setMode('login');
      } else {
        setMsg({
          type: 'err',
          text: getErrorMessage(r, 'Check your phone number and password.'),
        });
      }
    } catch {
      setMsg({ type: 'err', text: 'Unable to reach server. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-page-box">
        <button type="button" className="link-btn back-link" onClick={onBack}>
          ← Back to Home
        </button>

        <div className="card auth-card">
          <div className="auth-brand">
            <img src={chigariLogo} alt="Chigari BRTS Logo" className="brand-logo" />
            <div>
              <h2>Chigari Digital Ticketing</h2>
              <p className="muted" style={{ marginBottom: 0 }}>Sign in or create an account</p>
            </div>
          </div>

          <div className="modal-tabs" style={{ marginTop: 18 }}>
            <button
              type="button"
              className={`modal-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => { setMode('login'); setMsg(null); }}
            >
              Login
            </button>
            <button
              type="button"
              className={`modal-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => { setMode('register'); setMsg(null); }}
            >
              Register
            </button>
          </div>

          <form className="form-stack" onSubmit={mode === 'login' ? handleLogin : handleRegister}>
            <div className="field">
              <label htmlFor="authPhone">Phone Number</label>
              <input
                id="authPhone"
                type="text"
                placeholder="Enter your phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="authPassword">Password</label>
              <input
                id="authPassword"
                type="password"
                minLength={mode === 'register' ? 8 : undefined}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading
                ? (mode === 'login' ? 'Signing in…' : 'Creating account…')
                : (mode === 'login' ? 'Login' : 'Register')}
            </button>
          </form>

          {msg && (
            <div className={`result-box ${msg.type}`}>
              {msg.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
