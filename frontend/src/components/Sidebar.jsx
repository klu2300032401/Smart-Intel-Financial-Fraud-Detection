import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Sidebar = () => {
  const { user, logout } = useAuth();

  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const getRoleLabel = (role) => {
    if (role === 'ROLE_ADMIN') return 'Admin';
    if (role === 'ROLE_ANALYST') return 'Analyst';
    return 'User';
  };

  const menuItems = user?.role === 'ROLE_ADMIN' ? [
    { path: '/dashboard', label: 'Dashboard', icon: '📊' },
    { path: '/transactions', label: 'Transactions', icon: '💳' },
    { path: '/transactions/upload', label: 'CSV Bulk Upload', icon: '📤' },
    { path: '/fraud-alerts', label: 'Fraud Alerts', icon: '🛡️' },
    { path: '/analytics', label: 'Analytics', icon: '📈' },
    { path: '/reports', label: 'Reports', icon: '📄' },
    { path: '/analysts', label: 'Analyst Management', icon: '👨‍💼' },
    { path: '/profile', label: 'Profile', icon: '👤' },
  ] : [
    { path: '/dashboard', label: 'Dashboard', icon: '📊' },
    { path: '/customer-behavior', label: 'Customer Behavior', icon: '🧠' },
    { path: '/transactions', label: 'Transactions', icon: '💳' },
    { path: '/real-time-monitoring', label: 'Real-Time Monitoring', icon: '📡' },
    { path: '/fraud-alerts', label: 'Fraud Alerts', icon: '🛡️' },
    { path: '/fraud-cases', label: 'Fraud Cases', icon: '📁' },
    { path: '/investigation-notes', label: 'Investigation Notes', icon: '📝' },
    { path: '/profile', label: 'Profile', icon: '👤' },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">S</div>
        <div className="brand-name">Smart Intel</div>
      </div>

      {user && (
        <div className="sidebar-profile">
          <div className="profile-avatar">{getInitials(user.fullName)}</div>
          <div className="profile-details">
            <h4 className="profile-name" title={user.fullName}>{user.fullName}</h4>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
              @{user.username || user.email?.split('@')[0]}
            </div>
            <span className={`profile-role-badge ${user.role === 'ROLE_ADMIN' ? 'admin' : 'analyst'}`}>
              {getRoleLabel(user.role)}
            </span>
          </div>
        </div>
      )}

      <ul className="sidebar-menu">
        {menuItems.map((item) => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}
            >
              <span className="menu-item-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.placeholder && <span className="menu-item-tag">Soon</span>}
            </NavLink>
          </li>
        ))}
        
        <li style={{ marginTop: 'auto' }}>
          <button onClick={logout} className="menu-item" style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}>
            <span className="menu-item-icon">🚪</span>
            <span style={{ color: '#ef4444' }}>Logout</span>
          </button>
        </li>
      </ul>
    </aside>
  );
};

export default Sidebar;
