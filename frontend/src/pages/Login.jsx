
import React, { useState } from 'react';
import { Cpu, Eye, EyeOff, Mail, Lock, ArrowRight } from 'lucide-react';
import './Login.css';

export default function Login({ onLogin, onCreateAccount }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    onLogin(email, password, rememberMe);  };

  return (
    <div className="login-page">
      {/* Background effects */}
      <div className="login-grid"></div>
      <div className="login-glow login-glow-one"></div>
      <div className="login-glow login-glow-two"></div>

      {/* Left branding section */}
      <section className="login-brand">
        <div className="brand-logo">
          <div className="brand-icon">
            <Cpu size={28} />
          </div>
          <span>Nexus<span className="brand-accent">Flow</span></span>
        </div>

        <div className="brand-content">
          <div className="brand-tag">
            <span className="status-dot"></span>
            INTELLIGENT IOT MONITORING
          </div>

          <h1>
            Connect your
            <br />
            devices. <span>Control</span>
            <br />
            your data.
          </h1>

          <p>
            Monitor telemetry, visualize data pipelines,
            and automate your IoT ecosystem through
            one intelligent platform.
          </p>

          <div className="brand-features">
            <div>
              <span className="feature-icon">⌁</span>
              Real-time telemetry
            </div>
            <div>
              <span className="feature-icon">◇</span>
              Visual rule engine
            </div>
            <div>
              <span className="feature-icon">◈</span>
              Intelligent alerts
            </div>
          </div>
        </div>

        <div className="brand-footer">
          <span>© 2026 NexusFlow</span>
          <span>VISUAL IoT TELEMETRY & RULE ENGINE</span>
        </div>
      </section>

      {/* Login form section */}
      <section className="login-form-section">
        <div className="login-card">
          <div className="mobile-brand">
            <Cpu size={25} />
            <span>NexusFlow</span>
          </div>

          <div className="login-heading">
            <span className="welcome-label">WELCOME BACK</span>
            <h2>Sign in to NexusFlow</h2>
            <p>Enter your credentials to access your workspace.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="email">Email Address</label>
              <div className="login-input-wrapper">
                <Mail size={18} />
                <input
                  id="email"
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="login-field">
              <div className="password-label">
                <label htmlFor="password">Password</label>
                <button
                  type="button"
                  className="forgot-link"
                  onClick={() => setError('Password recovery will be available after authentication is integrated.')}
                >
                  Forgot password?
                </button>
              </div>

              <div className="login-input-wrapper">
                <Lock size={18} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <label className="remember-row">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me</span>
            </label>

            {error && <div className="login-error">{error}</div>}

            <button type="submit" className="login-submit">
              Sign In
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="register-login-link">
  Don't have an account?{' '}
  <button type="button" onClick={onCreateAccount}>
    Create Account
  </button>
</div>

<div className="login-security">
  <Lock size={13} />
  <span>Secure access to your IoT workspace</span>
</div>
        </div>
      </section>
    </div>
  );
}
