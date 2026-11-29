
import React, { useState } from 'react';
import {
  Cpu, Eye, EyeOff, Mail, Lock, User, ArrowRight
} from 'lucide-react';
import './Login.css';
import './Register.css';

export default function Register({ onRegister, onBackToLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Please fill in all the fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    onRegister({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
  };

  return (
    <div className="login-page">
      <div className="login-grid"></div>
      <div className="login-glow login-glow-one"></div>
      <div className="login-glow login-glow-two"></div>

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
            INTELLIGENT IoT MONITORING
          </div>

          <h1>
            Build your
            <br />
            workspace. <span>Connect</span>
            <br />
            your world.
          </h1>

          <p>
            Create your NexusFlow account and bring
            your IoT devices, telemetry and alerts
            together in one intelligent workspace.
          </p>

          <div className="brand-features">
            <div><span className="feature-icon">⌁</span> Real-time telemetry</div>
            <div><span className="feature-icon">◇</span> Visual rule engine</div>
            <div><span className="feature-icon">◈</span> Intelligent alerts</div>
          </div>
        </div>

        <div className="brand-footer">
          <span>© 2026 NexusFlow</span>
          <span>VISUAL IoT TELEMETRY & RULE ENGINE</span>
        </div>
      </section>

      <section className="login-form-section">
        <div className="login-card register-card">
          <div className="mobile-brand">
            <Cpu size={25} />
            <span>NexusFlow</span>
          </div>

          <div className="login-heading">
            <span className="welcome-label">GET STARTED</span>
            <h2>Create your account</h2>
            <p>Enter your details to set up your workspace.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="register-name">Full Name</label>
              <div className="login-input-wrapper">
                <User size={18} />
                <input
                  id="register-name"
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="register-email">Email Address</label>
              <div className="login-input-wrapper">
                <Mail size={18} />
                <input
                  id="register-email"
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="register-password">Password</label>
              <div className="login-input-wrapper">
                <Lock size={18} />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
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

            <div className="login-field">
              <label htmlFor="confirm-password">Confirm Password</label>
              <div className="login-input-wrapper">
                <Lock size={18} />
                <input
                  id="confirm-password"
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            {error && <div className="login-error">{error}</div>}

            <button type="submit" className="login-submit">
              Create Account
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="register-login-link">
            Already have an account?{' '}
            <button type="button" onClick={onBackToLogin}>
              Sign In
            </button>
          </div>

          <div className="login-security">
            <Lock size={13} />
            <span>Create your NexusFlow workspace</span>
          </div>
        </div>
      </section>
    </div>
  );
}
