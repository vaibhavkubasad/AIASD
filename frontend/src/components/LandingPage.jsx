import React from 'react';
import chigariLogo from '../assets/chigari-logo.png';
import brtsHero from '../assets/brts-hero.jpg';

export default function LandingPage({ onNavigateAuth }) {
  return (
    <div className="landing-wrap">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img src={chigariLogo} alt="Chigari BRTS Logo" className="brand-logo" />
            <div>
              <h1>Hubballi–Dharwad BRTS</h1>
              <p className="subtitle">Chigari Digital Ticketing</p>
            </div>
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigateAuth('login')}>
            Login
          </button>
        </div>
      </header>

      <main className="landing-hero">
        <img src={brtsHero} alt="Hubballi-Dharwad BRTS Chigari Bus" className="landing-hero-img" />
        <div className="landing-hero-overlay">
          <div className="landing-hero-card">
            <img src={chigariLogo} alt="Chigari BRTS Logo" className="hero-logo" />
            <h2>Hubballi–Dharwad BRTS</h2>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onNavigateAuth('login')}>
              Login
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
