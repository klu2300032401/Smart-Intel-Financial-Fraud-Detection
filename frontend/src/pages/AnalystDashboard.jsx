import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const AnalystDashboard = () => {
  const { showToast } = useToast();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchDashboard = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const response = await api.get('/analyst/dashboard');
      if (response.data?.success) {
        setData(response.data.data);
        setLastUpdated(new Date());
        if (isManualRefresh) {
          showToast('Analyst dashboard refreshed.', 'success');
        }
      } else {
        const msg = response.data?.message || 'Unable to load dashboard summary.';
        setError(msg);
        showToast(msg, 'error');
      }
    } catch (err) {
      console.error('Failed to load analyst dashboard', err);
      const msg = err.response?.data?.message || 'Error loading Analyst Dashboard data from server.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const formatAmount = (amt) => {
    if (amt === null || amt === undefined) return '$0.00';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  const formatTimestamp = (timeStr) => {
    if (!timeStr) return 'N/A';
    const dateObj = new Date(timeStr);
    if (Number.isNaN(dateObj.getTime())) return String(timeStr);
    return `${dateObj.toLocaleDateString()} ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  const getActivityBadge = (activityText) => {
    const text = (activityText || '').toLowerCase();
    if (text.includes('login') || text.includes('logged')) {
      return { label: 'Login', bg: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' };
    }
    if (text.includes('note')) {
      return { label: 'Note', bg: 'rgba(168, 85, 247, 0.14)', color: '#c084fc' };
    }
    if (text.includes('status')) {
      return { label: 'Status Update', bg: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' };
    }
    if (text.includes('created fraud case') || text.includes('case')) {
      return { label: 'Case', bg: 'rgba(239, 68, 68, 0.14)', color: '#f87171' };
    }
    if (text.includes('analyzed') || text.includes('scored') || text.includes('transaction')) {
      return { label: 'Analysis', bg: 'rgba(16, 185, 129, 0.14)', color: '#34d399' };
    }
    return { label: 'Audit', bg: 'rgba(148, 163, 184, 0.14)', color: '#cbd5e1' };
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'SUSPICIOUS':
        return { background: 'rgba(245, 158, 11, 0.12)', color: 'var(--warning)', border: '1px solid rgba(245, 158, 11, 0.25)' };
      case 'UNDER_INVESTIGATION':
        return { background: 'rgba(59, 130, 246, 0.12)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.25)' };
      case 'CONFIRMED_FRAUD':
        return { background: 'rgba(239, 68, 68, 0.12)', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.25)' };
      case 'LEGITIMATE':
        return { background: 'rgba(16, 185, 129, 0.12)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.25)' };
      default:
        return { background: 'rgba(148, 163, 184, 0.12)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)' };
    }
  };

  if (loading && !data) {
    return (
      <div className="dashboard-panel" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>
        <div style={{ fontSize: '20px', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '8px' }}>
          Loading Fraud Intelligence Dashboard...
        </div>
        <div style={{ fontSize: '14px' }}>Fetching live case metrics, risk distributions, and audit records from MySQL.</div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="dashboard-panel" style={{ padding: '40px', textAlign: 'center' }}>
        <h3 style={{ color: 'var(--danger)', marginBottom: '10px' }}>Unable to Load Analyst Dashboard</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '20px' }}>{error}</p>
        <button
          type="button"
          onClick={() => fetchDashboard(false)}
          className="btn-primary"
          style={{ width: 'auto', marginTop: 0, padding: '10px 24px' }}
        >
          Retry Loading
        </button>
      </div>
    );
  }

  const safeData = data || {
    totalSuspicious: 0,
    pendingInvestigations: 0,
    casesUnderInvestigation: 0,
    confirmedFraud: 0,
    legitimateReviewed: 0,
    recentAlerts: [],
    highRiskTransactions: [],
    recentActivity: [],
    statusDistribution: {},
    riskDistribution: {},
    dailyTrend: [],
  };

  // 1. Five Core Summary Cards (strictly from backend counts)
  const cards = [
    { title: 'Total Flagged Cases', value: safeData.totalSuspicious ?? 0, desc: 'Assigned fraud cases in ledger', type: 'primary' },
    { title: 'Pending Actions', value: safeData.pendingInvestigations ?? 0, desc: 'Awaiting initial triage', type: 'warning' },
    { title: 'Under Investigation', value: safeData.casesUnderInvestigation ?? 0, desc: 'Active analyst reviews', type: 'info' },
    { title: 'Confirmed Fraud', value: safeData.confirmedFraud ?? 0, desc: 'Verified fraudulent events', type: 'danger' },
    { title: 'Legitimate Cases', value: safeData.legitimateReviewed ?? 0, desc: 'Cleared genuine transactions', type: 'success' },
  ];

  // 2. Status Doughnut Chart (fix zero-case center count bug: never display 1 when total is 0)
  const statusDist = safeData.statusDistribution || {};
  const statusValues = [
    { label: 'Suspicious', value: statusDist['SUSPICIOUS'] ?? 0, color: 'var(--warning)' },
    { label: 'Investigating', value: statusDist['UNDER_INVESTIGATION'] ?? 0, color: '#3b82f6' },
    { label: 'Confirmed Fraud', value: statusDist['CONFIRMED_FRAUD'] ?? 0, color: 'var(--danger)' },
    { label: 'Legitimate', value: statusDist['LEGITIMATE'] ?? 0, color: 'var(--success)' },
  ];
  const rawTotalCases = statusValues.reduce((sum, item) => sum + item.value, 0);
  const donutDenominator = rawTotalCases > 0 ? rawTotalCases : 1;
  const circumference = 2 * Math.PI * 35; // ~219.91

  // 3. Risk Level Distribution
  const riskDist = safeData.riskDistribution || {};
  const riskValues = [
    { label: 'Low', value: riskDist['LOW'] ?? 0, color: '#10b981' },
    { label: 'Medium', value: riskDist['MEDIUM'] ?? 0, color: '#f59e0b' },
    { label: 'High', value: riskDist['HIGH'] ?? 0, color: '#ef4444' },
    { label: 'Critical', value: riskDist['CRITICAL'] ?? 0, color: '#991b1b' },
  ];
  const totalRiskCount = riskValues.reduce((sum, r) => sum + r.value, 0);
  const maxRiskVal = Math.max(...riskValues.map((r) => r.value), 1);

  // 4. Recent Fraud Alert Trends (Past 7 Days)
  const trendPoints = safeData.dailyTrend || [];
  const rawMaxTrend = trendPoints.length > 0 ? Math.max(...trendPoints.map((t) => Number(t.alerts) || 0)) : 0;
  const hasTrendAlerts = rawMaxTrend > 0;
  const maxTrendScale = hasTrendAlerts ? rawMaxTrend : 1;

  const highRiskAlerts = safeData.highRiskTransactions || [];
  const recentAlerts = safeData.recentAlerts || [];
  const recentActivity = safeData.recentActivity || [];

  return (
    <div>
      {/* Welcome & Refresh Header */}
      <div className="welcome-banner" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 className="welcome-title" style={{ marginBottom: '6px' }}>Analyst Fraud Operations Dashboard</h2>
          <p className="welcome-subtitle" style={{ margin: 0 }}>
            Live case monitoring and investigation workspace for <strong>{user?.fullName || 'Fraud Analyst'}</strong>.
            {lastUpdated && (
              <span style={{ marginLeft: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>
                Last synced: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={() => fetchDashboard(true)}
            disabled={refreshing}
            className="logout-btn"
            style={{
              padding: '9px 16px',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              background: 'rgba(255,255,255,0.04)',
              fontSize: '13px',
              fontWeight: '600',
              cursor: refreshing ? 'wait' : 'pointer',
            }}
          >
            {refreshing ? '↻ Refreshing...' : '↻ Refresh'}
          </button>
          <Link
            to="/fraud-alerts"
            className="btn-primary"
            style={{ textDecoration: 'none', width: 'auto', marginTop: 0, padding: '9px 18px', fontSize: '13px' }}
          >
            View All Alerts →
          </Link>
        </div>
      </div>

      {/* Non-blocking API error banner when stale data exists */}
      {error && data && (
        <div style={{
          marginBottom: '20px',
          padding: '12px 16px',
          borderRadius: '10px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          color: '#fca5a5',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          fontSize: '13px',
        }}>
          <span>⚠️ {error}</span>
          <button type="button" onClick={() => fetchDashboard(true)} className="logout-btn" style={{ padding: '4px 12px', fontSize: '12px' }}>
            Retry
          </button>
        </div>
      )}

      {/* Five Core Statistics Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        {cards.map((card, idx) => (
          <div key={idx} className={`kpi-card ${card.type}`}>
            <div className="kpi-header">
              <span className="kpi-title">{card.title}</span>
            </div>
            <div className="kpi-value">{Number(card.value).toLocaleString()}</div>
            <div className="kpi-desc">{card.desc}</div>
          </div>
        ))}
      </div>

      {/* Three Dashboard Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '24px', marginBottom: '28px' }}>

        {/* Chart A: Cases Distribution by Status (Doughnut) */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-primary)', marginBottom: '20px' }}>
            Cases Distribution by Status
          </h4>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: '16px', flexWrap: 'wrap' }}>
            <svg width="150" height="150" viewBox="0 0 100 100" aria-label="Cases distribution by status doughnut chart">
              <circle cx="50" cy="50" r="35" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="12" />
              {rawTotalCases > 0 && (() => {
                let accumulatedLength = 0;
                return statusValues.map((item, idx) => {
                  if (item.value === 0) return null;
                  const segLength = (item.value / donutDenominator) * circumference;
                  const dashArray = `${segLength} ${circumference}`;
                  const dashOffset = -accumulatedLength;
                  accumulatedLength += segLength;
                  return (
                    <circle
                      key={idx}
                      cx="50"
                      cy="50"
                      r="35"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="12"
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 50 50)"
                    />
                  );
                });
              })()}
              <text x="50" y="48" textAnchor="middle" fill="var(--text-primary)" fontSize="14" fontWeight="800">
                {rawTotalCases}
              </text>
              <text x="50" y="61" textAnchor="middle" fill="var(--text-secondary)" fontSize="8" fontWeight="600">
                {rawTotalCases === 1 ? 'Case' : 'Cases'}
              </text>
            </svg>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', minWidth: '160px' }}>
              {statusValues.map((item, idx) => {
                const pct = rawTotalCases > 0 ? Math.round((item.value / rawTotalCases) * 100) : 0;
                return (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: item.color }} />
                      {item.label}
                    </span>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {item.value} <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '500' }}>({pct}%)</span>
                    </strong>
                  </div>
                );
              })}
              {rawTotalCases === 0 && (
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  No assigned cases yet.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chart B: Risk Level Distribution */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
              Risk Level Distribution
            </h4>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{totalRiskCount} total</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {riskValues.map((risk, idx) => {
              const widthPct = totalRiskCount > 0 ? (risk.value / maxRiskVal) * 100 : 0;
              const pct = totalRiskCount > 0 ? Math.round((risk.value / totalRiskCount) * 100) : 0;
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px' }}>
                  <div style={{ width: '62px', color: 'var(--text-secondary)', fontWeight: '600' }}>{risk.label}</div>
                  <div style={{ flexGrow: 1, background: 'rgba(255,255,255,0.04)', height: '12px', borderRadius: '6px', overflow: 'hidden' }}>
                    <div style={{ width: `${widthPct}%`, background: risk.color, height: '100%', borderRadius: '6px', transition: 'width 0.4s ease' }} />
                  </div>
                  <div style={{ width: '58px', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>
                    {risk.value} <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '400' }}>({pct}%)</span>
                  </div>
                </div>
              );
            })}
            {totalRiskCount === 0 && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '6px' }}>
                No flagged transactions assigned for risk distribution.
              </div>
            )}
          </div>
        </div>

        {/* Chart C: Recent Fraud Alert Trends (Past 7 Days) */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
              Recent Fraud Alert Trends (7 Days)
            </h4>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              Peak: {rawMaxTrend}
            </span>
          </div>

          {trendPoints.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', padding: '28px 12px' }}>
              No trend timeline available.
            </div>
          ) : (
            <div>
              <svg width="100%" height="105" viewBox="0 0 140 42" preserveAspectRatio="none" aria-label="7-day fraud alert trends line chart">
                <line x1="0" y1="8" x2="140" y2="8" stroke="rgba(255,255,255,0.04)" strokeWidth="0.5" />
                <line x1="0" y1="21" x2="140" y2="21" stroke="rgba(255,255,255,0.04)" strokeWidth="0.5" />
                <line x1="0" y1="35" x2="140" y2="35" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" />

                {(() => {
                  const denom = Math.max(trendPoints.length - 1, 1);
                  const points = trendPoints.map((t, idx) => {
                    const count = Number(t.alerts) || 0;
                    const x = trendPoints.length === 1 ? 70 : (idx / denom) * 140;
                    const y = hasTrendAlerts ? 35 - (count / maxTrendScale) * 26 : 35;
                    return { x, y, date: t.date, count };
                  });
                  const pathD = points.length === 1
                    ? `M 0 ${points[0].y} L 140 ${points[0].y}`
                    : `M ${points.map((p) => `${p.x} ${p.y}`).join(' L ')}`;

                  return (
                    <>
                      <defs>
                        <linearGradient id="analystTrendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--danger)" />
                          <stop offset="100%" stopColor="rgba(239, 68, 68, 0)" />
                        </linearGradient>
                      </defs>
                      {hasTrendAlerts && (
                        <path d={`${pathD} L 140 36 L 0 36 Z`} fill="url(#analystTrendGrad)" opacity="0.16" />
                      )}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={hasTrendAlerts ? 'var(--danger)' : 'rgba(148,163,184,0.35)'}
                        strokeWidth="1.5"
                      />
                      {points.map((p, idx) => (
                        <circle
                          key={idx}
                          cx={p.x}
                          cy={p.y}
                          r={hasTrendAlerts ? '2' : '1.4'}
                          fill={hasTrendAlerts ? 'var(--danger)' : 'rgba(148,163,184,0.5)'}
                          stroke="#0f172a"
                          strokeWidth="0.5"
                        >
                          <title>{`${p.date}: ${p.count} alert(s)`}</title>
                        </circle>
                      ))}
                    </>
                  );
                })()}
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                {trendPoints.map((t, idx) => {
                  const parts = String(t.date || '').split('-');
                  const label = parts.length > 2 ? `${parts[1]}/${parts[2]}` : t.date;
                  return (
                    <span key={idx} title={`${t.date}: ${t.alerts} alert(s)`}>
                      {label}
                    </span>
                  );
                })}
              </div>
              {!hasTrendAlerts && (
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '8px' }}>
                  No fraud alerts detected in the past 7 days.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Alerts Tables (Left) & Audit Trail (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>

        {/* Left Column: Critical/High-Risk Alerts + Recent Suspicious Alerts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

          {/* Critical and High-Risk Alerts */}
          <div className="dashboard-panel" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
                🚨 Critical & High-Risk Alerts
              </h4>
              <Link to="/fraud-alerts" style={{ fontSize: '13px', color: 'var(--primary)', textDecoration: 'none', fontWeight: '600' }}>
                View All Alerts →
              </Link>
            </div>

            {highRiskAlerts.length === 0 ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '24px 12px', textAlign: 'center', background: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                No critical or high-risk alerts currently assigned to you.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)' }}>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Alert ID</th>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Transaction ID</th>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Customer ID</th>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Risk Level</th>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Risk Score</th>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Detection Time</th>
                      <th style={{ padding: '10px 10px', fontWeight: '600' }}>Alert Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {highRiskAlerts.map((c) => {
                      const txn = c.transaction || {};
                      return (
                        <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '11px 10px', fontWeight: '700' }}>
                            <Link to={`/investigation/${txn.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                              ALT-{c.id}
                            </Link>
                          </td>
                          <td style={{ padding: '11px 10px', fontWeight: '600' }}>
                            <Link to={`/investigation/${txn.transactionId}`} style={{ color: 'var(--text-primary)', textDecoration: 'none' }}>
                              {txn.transactionId}
                            </Link>
                          </td>
                          <td style={{ padding: '11px 10px' }}>
                            <div style={{ fontWeight: '600' }}>{txn.customerId}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{txn.customerName}</div>
                          </td>
                          <td style={{ padding: '11px 10px' }}>
                            <span style={{
                              display: 'inline-block',
                              fontSize: '10px',
                              fontWeight: '800',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: c.riskLevel === 'CRITICAL' ? 'rgba(127,29,29,0.35)' : 'rgba(239,68,68,0.15)',
                              color: c.riskLevel === 'CRITICAL' ? '#f87171' : 'var(--danger)',
                              border: c.riskLevel === 'CRITICAL' ? '1px solid rgba(248,113,113,0.4)' : '1px solid rgba(239,68,68,0.25)',
                            }}>
                              {c.riskLevel}
                            </span>
                          </td>
                          <td style={{ padding: '11px 10px', color: '#f43f5e', fontWeight: '700' }}>
                            {Number(c.riskScore || 0).toFixed(1)}
                            <div style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '500' }}>
                              {c.scoringSource === 'ML_ENGINE' && c.fraudProbability != null
                                ? `ML ${(c.fraudProbability * 100).toFixed(0)}%`
                                : 'Heuristic'}
                            </div>
                          </td>
                          <td style={{ padding: '11px 10px', color: 'var(--text-secondary)', fontSize: '11.5px', whiteSpace: 'nowrap' }}>
                            {formatTimestamp(c.createdAt)}
                          </td>
                          <td style={{ padding: '11px 10px' }}>
                            <span style={{
                              display: 'inline-block',
                              fontSize: '10px',
                              fontWeight: '700',
                              padding: '2px 8px',
                              borderRadius: '99px',
                              ...getStatusBadgeStyle(c.status),
                            }}>
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Fraud Alerts (Pending Triage) */}
          <div className="dashboard-panel" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
                🛡️ Recent Suspicious Queue
              </h4>
              <Link to="/fraud-alerts" style={{ fontSize: '12px', color: 'var(--primary)', textDecoration: 'none', fontWeight: '600' }}>
                Open Queue →
              </Link>
            </div>

            {recentAlerts.length === 0 ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '20px', textAlign: 'center', background: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                No pending suspicious alerts assigned.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)' }}>
                      <th style={{ padding: '10px 12px', fontWeight: '600' }}>Txn ID</th>
                      <th style={{ padding: '10px 12px', fontWeight: '600' }}>Merchant</th>
                      <th style={{ padding: '10px 12px', fontWeight: '600' }}>Amount</th>
                      <th style={{ padding: '10px 12px', fontWeight: '600' }}>Detected</th>
                      <th style={{ padding: '10px 12px', fontWeight: '600' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAlerts.map((c) => (
                      <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '11px 12px', fontWeight: '600' }}>
                          <Link to={`/investigation/${c.transaction?.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                            {c.transaction?.transactionId}
                          </Link>
                        </td>
                        <td style={{ padding: '11px 12px' }}>{c.transaction?.merchantName}</td>
                        <td style={{ padding: '11px 12px', fontWeight: '600' }}>{formatAmount(c.transaction?.amount)}</td>
                        <td style={{ padding: '11px 12px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>{formatTimestamp(c.createdAt)}</td>
                        <td style={{ padding: '11px 12px' }}>
                          <span style={{
                            display: 'inline-block',
                            fontSize: '10px',
                            fontWeight: '700',
                            padding: '2px 8px',
                            borderRadius: '99px',
                            ...getStatusBadgeStyle(c.status),
                          }}>
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: System Investigation Audit Trail */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
              📝 System Investigation Audit Trail
            </h4>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {recentActivity.length} recent {recentActivity.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          {recentActivity.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '24px 12px', textAlign: 'center', background: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              No audit activities recorded for your analyst account yet.
            </div>
          ) : (
            <div className="timeline" style={{ maxHeight: '480px', overflowY: 'auto', paddingRight: '8px' }}>
              {recentActivity.map((log) => {
                const badge = getActivityBadge(log.activity);
                return (
                  <div key={log.id} className="timeline-item" style={{ gap: '12px' }}>
                    <div className="timeline-marker">
                      <span className="timeline-dot" style={{ width: '8px', height: '8px' }}></span>
                      <span className="timeline-line"></span>
                    </div>
                    <div className="timeline-content" style={{ padding: '10px 14px', width: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>{log.userName}</strong>
                        <span style={{
                          fontSize: '10px',
                          fontWeight: '700',
                          padding: '2px 7px',
                          borderRadius: '99px',
                          background: badge.bg,
                          color: badge.color,
                        }}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="timeline-text" style={{ fontSize: '13px', margin: '0 0 4px 0', color: 'var(--text-secondary)' }}>
                        {log.activity}
                      </p>
                      <span className="timeline-time" style={{ fontSize: '11px' }}>{formatTimestamp(log.timestamp)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalystDashboard;
