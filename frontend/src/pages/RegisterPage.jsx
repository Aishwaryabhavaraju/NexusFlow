import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Cpu,
  User,
  Mail,
  Lock,
  Briefcase,
  Eye,
  EyeOff,
  UserPlus,
  UserCheck,
  AlertCircle,
  ShieldCheck,
  GitBranch,
  Zap,
  FileCode
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import './AuthPages.css';

function getPasswordStrength(pwd) {
  if (!pwd) return { score: 0, label: '' };
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10 || (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd))) score++;
  if (/[^A-Za-z0-9]/.test(pwd) && pwd.length >= 8) score++;
  const labels = ['', 'Weak', 'Fair', 'Strong'];
  return { score, label: labels[score] };
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, loginAsGuest } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Control Engineer');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid work email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify both fields.');
      return;
    }

    setIsSubmitting(true);
    const result = register({ name, email, password, role });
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
            Empower Your Plant With <span>Zero-Code</span> Stream Rules.
          </h1>

          <p className="nf-auth-lead">
            Register an engineering workspace profile to save telemetry pipelines locally, validate multi-branch topologies, and collaborate across the NexusFlow stack.
          </p>

          <div className="nf-auth-features">
            <div className="nf-auth-feature-item">
              <GitBranch size={16} className="nf-auth-feature-icon" />
              <span>Visual DAG Pipeline Editor</span>
            </div>
            <div className="nf-auth-feature-item">
              <ShieldCheck size={16} className="nf-auth-feature-icon" />
              <span>Instant Cycle Verification</span>
            </div>
            <div className="nf-auth-feature-item">
              <Zap size={16} className="nf-auth-feature-icon" />
              <span>Pre-Built IIoT Templates</span>
            </div>
            <div className="nf-auth-feature-item">
              <FileCode size={16} className="nf-auth-feature-icon" />
              <span>RxJS Compiler Ready JSON</span>
            </div>
          </div>
        </section>

        {/* Right Registration Card */}
        <section className="nf-auth-card" aria-label="Create account panel">
          <div className="nf-auth-card__header">
            <span className="nf-auth-card__eyebrow">New Operator Registration</span>
            <h2 className="nf-auth-card__title">Create your account</h2>
            <p className="nf-auth-card__subtitle">
              Set up your NexusFlow workspace credentials or enter immediately as a Guest.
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
              <label htmlFor="reg-name" className="nf-auth-label">
                Full Name
              </label>
              <div className="nf-auth-input-wrap">
                <User size={16} className="nf-auth-input-icon" />
                <input
                  id="reg-name"
                  type="text"
                  className="nf-auth-input"
                  placeholder="e.g. Sankalpa Hegde"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="nf-auth-field">
              <label htmlFor="reg-email" className="nf-auth-label">
                Work Email
              </label>
              <div className="nf-auth-input-wrap">
                <Mail size={16} className="nf-auth-input-icon" />
                <input
                  id="reg-email"
                  type="email"
                  className="nf-auth-input"
                  placeholder="engineer@plant.io"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="nf-auth-field">
              <label htmlFor="reg-role" className="nf-auth-label">
                Engineering Role
              </label>
              <div className="nf-auth-input-wrap">
                <Briefcase size={16} className="nf-auth-input-icon" />
                <select
                  id="reg-role"
                  className="nf-auth-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="Control Engineer">Control Engineer</option>
                  <option value="Plant Operator">Plant Operator</option>
                  <option value="SCADA Administrator">SCADA Administrator</option>
                  <option value="Reliability Analyst">Reliability Analyst</option>
                </select>
              </div>
            </div>

            <div className="nf-auth-field">
              <label htmlFor="reg-password" className="nf-auth-label">
                Password
              </label>
              <div className="nf-auth-input-wrap">
                <Lock size={16} className="nf-auth-input-icon" />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  className="nf-auth-input"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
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
              {password && (
                <div className="nf-strength-wrap">
                  <div className="nf-strength-bars">
                    {[1, 2, 3].map((lvl) => (
                      <span
                        key={lvl}
                        className={`nf-strength-bar ${
                          strength.score >= lvl
                            ? strength.score === 1
                              ? 'nf-strength-bar--weak'
                              : strength.score === 2
                              ? 'nf-strength-bar--fair'
                              : 'nf-strength-bar--strong'
                            : ''
                        }`}
                      />
                    ))}
                  </div>
                  <span className="nf-strength-label">{strength.label}</span>
                </div>
              )}
            </div>

            <div className="nf-auth-field">
              <label htmlFor="reg-confirm" className="nf-auth-label">
                Confirm Password
              </label>
              <div className="nf-auth-input-wrap">
                <Lock size={16} className="nf-auth-input-icon" />
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  className="nf-auth-input"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <button
              type="submit"
              className="nf-auth-submit-btn"
              disabled={isSubmitting}
            >
              <UserPlus size={17} />
              <span>{isSubmitting ? 'Creating account...' : 'Create Account'}</span>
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
            <span>Already have an account?</span>
            <Link to="/login" className="nf-auth-link">
              Sign In
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
