import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserCheck,
  AlertCircle,
  ShieldCheck,
  GitBranch,
  Zap,
  FileCode
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import './AuthPages.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, loginAsGuest } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Please enter your work email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    const result = login({ email, password });
    setIsSubmitting(false);

    if (result.success) {
      navigate('/', { replace: true });
    } else {
      setError(result.error);
    }
  };

  const handleGuestBypass = () => {
    loginAsGuest();
    navigate('/', { replace: true });
  };

  const handleFillDemo = () => {
    setEmail('operator@nexusflow.io');
    setPassword('password123');
    setError('');
  };

  return (
    <div className="nf-auth-page">
      <div className="nf-auth-backdrop" />

      <div className="nf-auth-container">
        {/* Left Industrial Showcase */}
        <section className="nf-auth-hero">
          <div className="nf-auth-brand">
            <div className="nf-auth-logo-wrap">
              <Cpu size={24} className="nf-auth-logo-icon" />
            </div>
            <div className="nf-auth-brand-text">
              <span className="nf-auth-brand-name">NexusFlow</span>
              <span className="nf-auth-brand-sub">IIoT Visual Graph Studio</span>
            </div>
          </div>

          <h1 className="nf-auth-headline">
            Design Real-Time <span>Industrial Telemetry</span> Pipelines Visually.
          </h1>

          <p className="nf-auth-lead">
            Build Directed Acyclic Graph (DAG) stream workflows with 16 specialized IIoT nodes, run instant client-side topological checks, and export RxJS-ready pipeline JSON.
          </p>

          <div className="nf-auth-preview-card">
            <div className="nf-preview-top">
              <span>PIPELINE // TURBINE-SAFETY-V1</span>
              <span className="nf-preview-live">
                <span className="nf-preview-dot" />
                TOPOLOGY VALID
              </span>
            </div>
            <div className="nf-preview-flow">
              <span className="nf-preview-node nf-preview-node--source">Turbine RPM</span>
              <span className="nf-preview-arrow">→</span>
              <span className="nf-preview-node nf-preview-node--proc">Moving Avg (10)</span>
              <span className="nf-preview-arrow">→</span>
              <span className="nf-preview-node nf-preview-node--cond">&gt; 2200 RPM</span>
              <span className="nf-preview-arrow">→</span>
              <span className="nf-preview-node nf-preview-node--act">SMS Alert</span>
            </div>
          </div>

          <div className="nf-auth-features">
            <div className="nf-auth-feature-item">
              <GitBranch size={16} className="nf-auth-feature-icon" />
              <span>Drag &amp; Drop DAG Canvas</span>
            </div>
            <div className="nf-auth-feature-item">
              <ShieldCheck size={16} className="nf-auth-feature-icon" />
              <span>10-Rule Cycle Validator</span>
            </div>
            <div className="nf-auth-feature-item">
              <Zap size={16} className="nf-auth-feature-icon" />
              <span>16 IIoT Custom Nodes</span>
            </div>
            <div className="nf-auth-feature-item">
              <FileCode size={16} className="nf-auth-feature-icon" />
              <span>One-Click JSON Export</span>
            </div>
          </div>
        </section>

        {/* Right Sign-In Card */}
        <section className="nf-auth-card" aria-label="Sign in panel">
          <div className="nf-auth-card__header">
            <span className="nf-auth-card__eyebrow">Operator Access</span>
            <h2 className="nf-auth-card__title">Sign in to NexusFlow</h2>
            <p className="nf-auth-card__subtitle">
              Authenticate to manage pipelines or bypass login immediately with Guest access.
            </p>
          </div>

          {error && (
            <div className="nf-auth-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="nf-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="nf-auth-field">
              <div className="nf-auth-label-row">
                <label htmlFor="login-email" className="nf-auth-label">
                  Work Email
                </label>
                <button
                  type="button"
                  className="nf-auth-demo-chip"
                  onClick={handleFillDemo}
                >
                  Fill Demo Operator
                </button>
              </div>
              <div className="nf-auth-input-wrap">
                <Mail size={16} className="nf-auth-input-icon" />
                <input
                  id="login-email"
                  type="email"
                  className="nf-auth-input"
                  placeholder="operator@nexusflow.io"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="nf-auth-field">
              <label htmlFor="login-password" className="nf-auth-label">
                Password
              </label>
              <div className="nf-auth-input-wrap">
                <Lock size={16} className="nf-auth-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="nf-auth-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="nf-auth-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="nf-auth-submit-btn"
              disabled={isSubmitting}
            >
              <LogIn size={17} />
              <span>{isSubmitting ? 'Signing in...' : 'Sign In to Studio'}</span>
            </button>
          </form>

          <div className="nf-auth-divider">or</div>

          <button
            type="button"
            className="nf-guest-btn"
            onClick={handleGuestBypass}
          >
            <UserCheck size={18} className="nf-guest-btn__icon" />
            <span>Continue as Guest</span>
            <span className="nf-guest-tag">Bypass Login</span>
          </button>

          <div className="nf-auth-footer">
            <span>New to NexusFlow?</span>
            <Link to="/register" className="nf-auth-link">
              Create an Account
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
