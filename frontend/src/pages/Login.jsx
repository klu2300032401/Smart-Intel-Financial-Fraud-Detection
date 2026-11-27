import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const Login = () => {
  const [role, setRole] = useState('ROLE_ADMIN'); // 'ROLE_ADMIN' or 'ROLE_ANALYST'
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('admin');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const { login, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  // Read role from URL query param if present (?role=analyst or ?role=admin)
  useEffect(() => {
    const queryRole = searchParams.get('role');
    const registeredUser = searchParams.get('registered');
    if (queryRole === 'analyst') {
      setRole('ROLE_ANALYST');
      setIdentifier(registeredUser || '');
      setPassword('');
      if (registeredUser) {
        showToast(`Registration completed for ${registeredUser}! Please enter your password to sign in.`, 'success');
      }
    } else if (queryRole === 'admin') {
      setRole('ROLE_ADMIN');
      setIdentifier('admin');
      setPassword('admin');
    }
  }, [searchParams, showToast]);

  // Display session expired warning if redirected
  useEffect(() => {
    if (searchParams.get('expired') === 'true') {
      showToast('Your session has expired. Please log in again.', 'warning');
    }
  }, [searchParams, showToast]);

  const handleRoleChange = (newRole) => {
    setRole(newRole);
    setErrors({});
    if (newRole === 'ROLE_ADMIN') {
      setIdentifier('admin');
      setPassword('admin');
    } else {
      setIdentifier('');
      setPassword('');
    }
  };

  const handleAutoFillAdmin = () => {
    setIdentifier('admin');
    setPassword('admin');
    setErrors({});
    showToast('Loaded Admin credentials (admin / admin)', 'info');
  };

  const validate = () => {
    const tempErrors = {};
    if (!identifier.trim()) {
      tempErrors.identifier = role === 'ROLE_ADMIN' 
        ? 'Admin username is required' 
        : 'Analyst username or email is required';
    }
    if (!password) {
      tempErrors.password = 'Password is required';
    }
    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    const result = await login(identifier.trim(), password, role);
    setSubmitting(false);

    if (result.success) {
      showToast(
        role === 'ROLE_ADMIN' 
          ? 'Welcome, Administrator! Access granted.' 
          : 'Welcome back! Analyst authenticated successfully.', 
        'success'
      );
      navigate('/dashboard');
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
          Two-role enterprise access portal supporting System Administrator command center 
          and Fraud Analyst investigation workspaces.
        </p>

        <div className="auth-feature-list">
          <div className="auth-feature-item">
            <div className="auth-feature-icon">🛡️</div>
            <div className="auth-feature-text">
              <h4>Single Administrator Model</h4>
              <p>Strictly 1 system admin permitted (credentials: admin / admin). No public registration.</p>
            </div>
          </div>
          <div className="auth-feature-item">
            <div className="auth-feature-icon">🔍</div>
            <div className="auth-feature-text">
              <h4>Multi-Analyst Registration</h4>
              <p>Fraud analysts can register freely as Analyst 1, Analyst 2, and collaborate on cases.</p>
            </div>
          </div>
          <div className="auth-feature-item">
            <div className="auth-feature-icon">✓</div>
            <div className="auth-feature-text">
              <h4>Role-Enforced Access Control</h4>
              <p>Stateless JWT tokens strictly validating role claims against protected endpoints.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Form Right Panel */}
      <div className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-header">
            <h2>{role === 'ROLE_ADMIN' ? 'Admin Portal' : 'Analyst Portal'}</h2>
            <p>Select your authorized role to access system modules</p>
          </div>

          {/* Role Switcher Tabs */}
          <div className="auth-role-tabs">
            <button
              type="button"
              className={`role-tab-btn ${role === 'ROLE_ADMIN' ? 'active admin-tab' : ''}`}
              onClick={() => handleRoleChange('ROLE_ADMIN')}
            >
              <span>🛡️</span>
              <span>Admin</span>
              <span className="role-tab-badge">Single Admin</span>
            </button>
            <button
              type="button"
              className={`role-tab-btn ${role === 'ROLE_ANALYST' ? 'active' : ''}`}
              onClick={() => handleRoleChange('ROLE_ANALYST')}
            >
              <span>🔍</span>
              <span>Analyst</span>
              <span className="role-tab-badge">Analyst 1, 2...</span>
            </button>
          </div>

          {/* Role Info / Quick-Fill Card */}
          {role === 'ROLE_ADMIN' ? (
            <div className="role-info-card admin-card">
              <div className="role-info-header">
                <span className="role-info-title">
                  <span>🛡️</span> Administrator Account
                </span>
                <button
                  type="button"
                  onClick={handleAutoFillAdmin}
                  className="auto-fill-btn"
                  title="Click to fill admin / admin"
                >
                  ⚡ Auto-fill
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '12px', lineHeight: '1.5' }}>
                Credentials: <strong>admin</strong> / <strong>admin</strong>. Exactly 1 system administrator exists.
              </p>
            </div>
          ) : (
            <div className="role-info-card" style={{ borderLeft: '4px solid #3b82f6' }}>
              <div className="role-info-header">
                <span className="role-info-title">
                  <span>ℹ️</span> Analyst Account
                </span>
                <Link
                  to="/register"
                  className="auto-fill-btn"
                  style={{
                    background: 'rgba(59, 130, 246, 0.15)',
                    borderColor: 'rgba(59, 130, 246, 0.3)',
                    color: '#60a5fa',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '600'
                  }}
                >
                  Register First →
                </Link>
              </div>
              <p style={{ margin: 0, fontSize: '12px', lineHeight: '1.5', color: 'var(--text-secondary)' }}>
                Please register your Analyst account first, then sign in with your username and password.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="identifier">Username</label>
              <div className="input-container">
                <input
                  type="text"
                  id="identifier"
                  className="form-input"
                  placeholder={role === 'ROLE_ADMIN' ? 'admin' : 'Username or email (e.g. analyst1)'}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                />
              </div>
              {errors.identifier && (
                <span style={{ color: '#ef4444', fontSize: '13px', marginTop: '6px', display: 'block' }}>
                  {errors.identifier}
                </span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-container">
                <input
                  type="password"
                  id="password"
                  className="form-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
              {errors.password && (
                <span style={{ color: '#ef4444', fontSize: '13px', marginTop: '6px', display: 'block' }}>
                  {errors.password}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary"
              style={role === 'ROLE_ADMIN' ? { background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' } : {}}
            >
              {submitting
                ? 'Authenticating Credentials...'
                : role === 'ROLE_ADMIN'
                ? 'Sign In as Administrator'
                : 'Sign In as Analyst'}
            </button>
          </form>

          <div className="auth-footer">
            {role === 'ROLE_ADMIN' ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                Admin accounts cannot be registered. Only 1 administrator exists. <br />
                <button
                  type="button"
                  onClick={() => handleRoleChange('ROLE_ANALYST')}
                  className="auth-link"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}
                >
                  Switch to Analyst Sign In →
                </button>
              </p>
            ) : (
              <p>
                New analyst profile?{' '}
                <Link to="/register" className="auth-link">
                  Register as Analyst (Analyst 1, Analyst 2) →
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
