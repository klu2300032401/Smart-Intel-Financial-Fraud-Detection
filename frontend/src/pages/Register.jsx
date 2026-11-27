import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const Register = () => {
  const [selectedRole, setSelectedRole] = useState('ROLE_ANALYST'); // 'ROLE_ANALYST' or 'ROLE_ADMIN'
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const { register, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  const validate = () => {
    const tempErrors = {};
    if (!fullName.trim()) {
      tempErrors.fullName = 'Full name is required (e.g. Analyst 1, Analyst 2)';
    } else if (fullName.trim().length < 2) {
      tempErrors.fullName = 'Full name must be at least 2 characters';
    }

    if (!username.trim()) {
      tempErrors.username = 'Username is required (e.g. analyst1, analyst2)';
    } else if (username.trim().length < 2) {
      tempErrors.username = 'Username must be at least 2 characters';
    } else if (username.trim().toLowerCase() === 'admin') {
      tempErrors.username = "Username 'admin' is reserved for the system administrator";
    }

    if (!email.trim()) {
      tempErrors.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(email.trim())) {
      tempErrors.email = 'Email format is invalid';
    }

    if (!password) {
      tempErrors.password = 'Password is required';
    } else if (password.length < 4) {
      tempErrors.password = 'Password must be at least 4 characters';
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (selectedRole === 'ROLE_ADMIN') {
      showToast('Administrator registration is prohibited. Exactly 1 system admin exists.', 'error');
      return;
    }

    if (!validate()) return;

    setSubmitting(true);
    const result = await register(
      fullName.trim(),
      username.trim(),
      email.trim(),
      password,
      'ROLE_ANALYST'
    );
    setSubmitting(false);

    if (result.success) {
      showToast('Analyst registration successful! Please log in with your credentials.', 'success');
      navigate(`/login?role=analyst&registered=${encodeURIComponent(username.trim())}`);
    } else {
      showToast(result.message, 'error');
    }
  };

  return (
    <div className="auth-page">
      {/* Visual Left Banner Panel */}
      <div className="auth-side-panel">
        <span className="auth-side-badge">Secured Gateway</span>
        <h1 className="auth-side-title">
          Smart Intel Financial <br />
          Fraud Detection System
        </h1>
        <p className="auth-side-desc">
          Register new Fraud Analyst workspaces to join the monitoring and case investigation network.
        </p>

        <div className="auth-feature-list">
          <div className="auth-feature-item">
            <div className="auth-feature-icon">🔍</div>
            <div className="auth-feature-text">
              <h4>Analyst Team Onboarding</h4>
              <p>Register as Analyst 1, Analyst 2, or custom profile to access triage dashboards.</p>
            </div>
          </div>
          <div className="auth-feature-item">
            <div className="auth-feature-icon">🛡️</div>
            <div className="auth-feature-text">
              <h4>Strict Administrator Invariant</h4>
              <p>Only 1 system administrator exists (admin / admin). Public admin registration is blocked.</p>
            </div>
          </div>
          <div className="auth-feature-item">
            <div className="auth-feature-icon">✓</div>
            <div className="auth-feature-text">
              <h4>Encrypted Hash Storage</h4>
              <p>All passwords stored securely using BCrypt cryptographic standards.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Form Right Panel */}
      <div className="auth-form-panel">
        <div className="auth-card" style={{ padding: '36px 40px' }}>
          <div className="auth-header" style={{ marginBottom: '20px' }}>
            <h2>Create Account</h2>
            <p>Select role to configure account credentials</p>
          </div>

          {/* Role Switcher Tabs */}
          <div className="auth-role-tabs">
            <button
              type="button"
              className={`role-tab-btn ${selectedRole === 'ROLE_ANALYST' ? 'active' : ''}`}
              onClick={() => setSelectedRole('ROLE_ANALYST')}
            >
              <span>🔍</span>
              <span>Analyst</span>
              <span className="role-tab-badge">Open</span>
            </button>
            <button
              type="button"
              className={`role-tab-btn ${selectedRole === 'ROLE_ADMIN' ? 'active admin-tab' : ''}`}
              onClick={() => setSelectedRole('ROLE_ADMIN')}
            >
              <span>🛡️</span>
              <span>Admin</span>
              <span className="role-tab-badge" style={{ background: 'rgba(0,0,0,0.3)' }}>🔒 1 Only</span>
            </button>
          </div>

          {selectedRole === 'ROLE_ADMIN' ? (
            /* Admin Restriction View */
            <div style={{ textAlign: 'center', padding: '10px 0' }}>
              <div className="role-info-card admin-card" style={{ textAlign: 'left', marginBottom: '24px' }}>
                <div className="role-info-header">
                  <span className="role-info-title" style={{ color: '#ef4444' }}>
                    🔒 Admin Registration Prohibited
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
                  The system enforces a <strong>single administrator invariant</strong>. Exactly 1 system administrator is allowed and already pre-configured in the platform.
                </p>
                <div style={{
                  background: 'rgba(0,0,0,0.2)',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  marginTop: '8px',
                  border: '1px solid rgba(239, 68, 68, 0.2)'
                }}>
                  <div style={{ fontSize: '12px', color: '#f87171', fontWeight: '700' }}>
                    Administrator Credentials:
                  </div>
                  <div style={{ fontSize: '13px', marginTop: '4px' }}>
                    Username: <strong>admin</strong> | Password: <strong>admin</strong>
                  </div>
                </div>
              </div>

              <Link
                to="/login?role=admin"
                className="btn-primary"
                style={{
                  display: 'inline-block',
                  textDecoration: 'none',
                  background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                  padding: '14px 24px',
                  borderRadius: '12px',
                  fontWeight: '700'
                }}
              >
                Sign In as Administrator →
              </Link>

              <div style={{ marginTop: '20px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedRole('ROLE_ANALYST')}
                  className="auth-link"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', font: 'inherit' }}
                >
                  ← Or Register as Fraud Analyst
                </button>
              </div>
            </div>
          ) : (
            /* Analyst Registration Form */
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label htmlFor="fullName">Full Name</label>
                <input
                  type="text"
                  id="fullName"
                  className="form-input"
                  placeholder="e.g. Analyst 1 or Analyst 2"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                {errors.fullName && (
                  <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    {errors.fullName}
                  </span>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label htmlFor="username">Username</label>
                <input
                  type="text"
                  id="username"
                  className="form-input"
                  placeholder="e.g. analyst1 or analyst2"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                />
                {errors.username && (
                  <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    {errors.username}
                  </span>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label htmlFor="email">Email Address</label>
                <input
                  type="email"
                  id="email"
                  className="form-input"
                  placeholder="e.g. analyst1@smartintel.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
                {errors.email && (
                  <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    {errors.email}
                  </span>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  className="form-input"
                  placeholder="Enter password (min 4 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                {errors.password && (
                  <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    {errors.password}
                  </span>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label>Assigned Role</label>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid rgba(59, 130, 246, 0.25)',
                  padding: '10px 14px',
                  borderRadius: '10px'
                }}>
                  <span style={{ fontSize: '18px' }}>🔍</span>
                  <div>
                    <div style={{ fontWeight: '700', fontSize: '13px', color: 'var(--text-primary)' }}>
                      Fraud Analyst (ROLE_ANALYST)
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      Full access to investigation dashboard, fraud alerts, and case notes
                    </div>
                  </div>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: '10px' }}>
                {submitting ? 'Registering Analyst Profile...' : 'Complete Analyst Registration'}
              </button>
            </form>
          )}

          <div className="auth-footer" style={{ marginTop: '20px' }}>
            <p>
              Already registered?{' '}
              <Link to="/login" className="auth-link">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
