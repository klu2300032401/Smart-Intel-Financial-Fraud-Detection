import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLocation } from 'react-router-dom';

const Navbar = () => {
  const { logout, user } = useAuth();
  const location = useLocation();

  const getPageTitle = (pathname) => {
    switch (pathname) {
      case '/dashboard':
        return 'Monitoring Dashboard';
      case '/profile':
        return 'User Account Profile';
      case '/transactions':
        return 'Transaction Management (Upcoming)';
      case '/fraud-detection':
        return 'ML Fraud Intelligence (Upcoming)';
      case '/analytics':
        return 'Risk Analytics Suite (Upcoming)';
      case '/reports':
        return 'Audit & Compliance Reports (Upcoming)';
      default:
        return 'Financial Intelligence Hub';
    }
  };

  return (
    <nav className="navbar">
      <h2 className="navbar-title">{getPageTitle(location.pathname)}</h2>
      
      <div className="navbar-actions">
        <div className="system-status">
          <span className="status-dot"></span>
          <span>Security Engine: Active</span>
        </div>
        
        {user && (
          <button onClick={logout} className="logout-btn">
            Log Out
          </button>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
