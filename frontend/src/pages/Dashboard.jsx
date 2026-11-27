import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import AnalystDashboard from './AnalystDashboard';
import AdminDashboard from './AdminDashboard';

const Dashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  if (user?.role === 'ROLE_ADMIN') {
    return <AdminDashboard />;
  }

  if (user?.role === 'ROLE_ANALYST') {
    return <AnalystDashboard />;
  }

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  // Fetch dashboard summary metrics
  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await api.get('/dashboard/summary');
        if (response.data?.success) {
          setSummary(response.data.data);
        }
      } catch (error) {
        console.error("Failed to load dashboard summary", error);
        showToast("Error retrieving dashboard statistics.", "error");
      } finally {
        setLoadingSummary(false);
      }
    };

    fetchSummary();
  }, [showToast]);

  // Fetch security activity logs
  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const response = await api.get('/activity-logs');
        if (response.data?.success) {
          setLogs(response.data.data);
        }
      } catch (error) {
        console.error("Failed to load activity logs", error);
      } finally {
        setLoadingLogs(false);
      }
    };

    fetchLogs();
  }, []);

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

  const formatAmount = (amt) => {
    if (amt === undefined || amt === null) return '$0.00';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  // Compile metrics
  const stats = [
    {
      title: 'Total Transactions',
      value: summary ? summary.totalTransactions.toLocaleString() : '0',
      desc: 'Overall transactions in registry',
      type: 'primary'
    },
    {
      title: "Today's Transactions",
      value: summary ? summary.todayTransactions.toLocaleString() : '0',
      desc: 'Recorded today',
      type: 'warning'
    },
    {
      title: 'Total Transaction Amount',
      value: summary ? formatAmount(summary.totalAmount) : '$0.00',
      desc: 'Aggregated volume value',
      type: 'success'
    },
    {
      title: 'Average Ticket Value',
      value: summary && summary.totalTransactions > 0 
        ? formatAmount(summary.totalAmount / summary.totalTransactions)
        : '$0.00',
      desc: 'Mean amount per transaction',
      type: 'danger'
    }
  ];

  return (
    <div>
      {/* Welcome Banner */}
      <div className="welcome-banner">
        <h1 className="welcome-title">Welcome back, {user?.fullName}!</h1>
        <p className="welcome-subtitle">
          Logged in as <strong>{getRoleText(user?.role)}</strong>. Real-time security heuristics are currently active.
        </p>
      </div>

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        {stats.map((stat, idx) => (
          <div key={idx} className={`kpi-card ${stat.type}`}>
            <div className="kpi-header">
              <span className="kpi-title">{stat.title}</span>
            </div>
            <div className="kpi-value">{loadingSummary ? '...' : stat.value}</div>
            <div className="kpi-desc">{stat.desc}</div>
          </div>
        ))}
      </div>

      {/* Two Column Grid */}
      <div className="dashboard-grid">
        {/* Left Column: Recent Transactions Table */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div className="panel-header" style={{ marginBottom: '16px' }}>
            <h3 className="panel-title">Recent Transactions</h3>
            <Link to="/transactions" style={{ fontSize: '13px', color: 'var(--primary)', textDecoration: 'none', fontWeight: '600' }}>
              View Ledger →
            </Link>
          </div>

          {loadingSummary ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Loading transactions...</p>
          ) : !summary || !summary.recentTransactions || summary.recentTransactions.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>No transactions recorded.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.01)' }}>
                    <th style={{ padding: '12px 16px', fontWeight: '600' }}>ID</th>
                    <th style={{ padding: '12px 16px', fontWeight: '600' }}>Customer</th>
                    <th style={{ padding: '12px 16px', fontWeight: '600' }}>Amount</th>
                    <th style={{ padding: '12px 16px', fontWeight: '600' }}>Merchant</th>
                    <th style={{ padding: '12px 16px', fontWeight: '600' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentTransactions.slice(0, 5).map((txn) => (
                    <tr key={txn.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '12px 16px', fontWeight: '600' }}>
                        <Link to={`/transactions/details/${txn.id}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                          {txn.transactionId}
                        </Link>
                      </td>
                      <td style={{ padding: '12px 16px' }}>{txn.customerName}</td>
                      <td style={{ padding: '12px 16px', fontWeight: '600' }}>{formatAmount(txn.amount)}</td>
                      <td style={{ padding: '12px 16px' }}>{txn.merchantName}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          display: 'inline-block',
                          fontSize: '10px',
                          fontWeight: '700',
                          padding: '1px 6px',
                          borderRadius: '99px',
                          background: txn.status === 'PENDING' ? 'rgba(245,158,11,0.1)' : txn.status === 'GENUINE' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                          color: txn.status === 'PENDING' ? 'var(--warning)' : txn.status === 'GENUINE' ? 'var(--success)' : 'var(--danger)'
                        }}>
                          {txn.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Activity Logs Timeline */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div className="panel-header" style={{ marginBottom: '16px' }}>
            <h3 className="panel-title">System Audit Stream</h3>
          </div>

          {loadingLogs ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Streaming timeline records...</p>
          ) : logs.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>No audit activities recorded.</p>
          ) : (
            <div className="timeline" style={{ maxHeight: '250px', overflowY: 'auto', paddingRight: '8px' }}>
              {logs.slice(0, 5).map((log) => (
                <div key={log.id} className="timeline-item" style={{ gap: '12px' }}>
                  <div className="timeline-marker">
                    <span className="timeline-dot" style={{ width: '8px', height: '8px' }}></span>
                    <span className="timeline-line"></span>
                  </div>
                  <div className="timeline-content" style={{ padding: '8px 12px' }}>
                    <p className="timeline-text" style={{ fontSize: '13px', margin: 0 }}>
                      <strong>{log.userName}</strong>: {log.activity}
                    </p>
                    <span className="timeline-time" style={{ fontSize: '10px' }}>{formatTimestamp(log.timestamp)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
