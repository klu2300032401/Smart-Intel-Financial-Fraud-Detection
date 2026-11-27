import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Profile = () => {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [submitting, setSubmitting] = useState(false);
  const [userLogs, setUserLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setEmail(user.email || '');
    }
  }, [user]);

  // Fetch only this user's logs
  useEffect(() => {
    const fetchUserLogs = async () => {
      try {
        const response = await api.get('/activity-logs');
        if (response.data?.success) {
          setUserLogs(response.data.data);
        }
      } catch (error) {
        console.error("Failed to load user activity logs", error);
      } finally {
        setLoadingLogs(false);
      }
    };
    fetchUserLogs();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName || !email) {
      showToast('Name and Email are required fields.', 'error');
      return;
    }

    if (newPassword || currentPassword) {
      if (!currentPassword) {
        showToast('You must enter your current password to set a new password.', 'warning');
        return;
      }
      if (newPassword.length < 6) {
        showToast('New password must be at least 6 characters.', 'warning');
        return;
      }
      if (newPassword !== confirmPassword) {
        showToast('New password confirmation values do not match.', 'error');
        return;
      }
    }

    setSubmitting(true);
    const result = await updateProfile(fullName, email, currentPassword, newPassword);
    setSubmitting(false);

    if (result.success) {
      showToast(result.message, 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      
      // Refresh user log history
      try {
        const response = await api.get('/activity-logs');
        if (response.data?.success) {
          setUserLogs(response.data.data);
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      showToast(result.message, 'error');
    }
  };

  const getRoleText = (role) => {
    if (role === 'ROLE_ADMIN') return 'System Administrator';
    if (role === 'ROLE_ANALYST') return 'Fraud Analyst';
    return 'User';
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="profile-container">
      <h2 style={{ marginBottom: '8px' }}>Security Settings</h2>
      <p style={{ color: '#94a3b8', fontSize: '15px', marginBottom: '32px' }}>
        Manage profile identifiers, verify security roles, and update credentials.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="profile-section-title">General Information</div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="p-name">Full Display Name</label>
            <input
              type="text"
              id="p-name"
              className="form-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="p-email">Email Contact</label>
            <input
              type="email"
              id="p-email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '32px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Security Clearance Role</label>
            <input
              type="text"
              className="form-input"
              style={{ opacity: 0.6, cursor: 'not-allowed' }}
              value={getRoleText(user?.role)}
              disabled
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>System Account ID</label>
            <input
              type="text"
              className="form-input"
              style={{ opacity: 0.6, cursor: 'not-allowed' }}
              value={`#ID-${user?.id || 'PENDING'}`}
              disabled
            />
          </div>
        </div>

        <div className="profile-section-title">Change Password (Optional)</div>
        
        <div className="form-group">
          <label htmlFor="currentPassword">Current System Password</label>
          <input
            type="password"
            id="currentPassword"
            className="form-input"
            placeholder="Required to modify credential pass"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '32px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="newPassword">New Password</label>
            <input
              type="password"
              id="newPassword"
              className="form-input"
              placeholder="Min 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="confirmPassword">Confirm New Password</label>
            <input
              type="password"
              id="confirmPassword"
              className="form-input"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>

        <button type="submit" disabled={submitting} className="btn-primary" style={{ width: 'auto', padding: '12px 32px' }}>
          {submitting ? 'Updating Security Parameters...' : 'Save Profile Changes'}
        </button>
      </form>

      <div className="profile-section-title" style={{ marginTop: '48px' }}>Security Audit History</div>
      {loadingLogs ? (
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>Loading session logs...</p>
      ) : userLogs.length === 0 ? (
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>No audit history found for this account.</p>
      ) : (
        <div className="timeline" style={{ marginTop: '20px' }}>
          {userLogs.map((log) => (
            <div key={log.id} className="timeline-item">
              <div className="timeline-marker">
                <span className="timeline-dot" style={{ background: '#10b981', boxShadow: '0 0 6px #10b981' }}></span>
                <span className="timeline-line"></span>
              </div>
              <div className="timeline-content" style={{ background: 'rgba(16, 185, 129, 0.03)' }}>
                <p className="timeline-text">{log.activity}</p>
                <span className="timeline-time">{formatTimestamp(log.timestamp)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Profile;
