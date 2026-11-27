import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const AdminDashboard = () => {
  const { showToast } = useToast();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [mlHealth, setMlHealth] = useState(null);
  const [mlMetrics, setMlMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const [dashRes, healthRes, metricsRes] = await Promise.all([
          api.get('/admin/dashboard'),
          api.get('/admin/ml/health').catch(() => null),
          api.get('/admin/ml/metrics').catch(() => null),
        ]);
        if (dashRes.data?.success) {
          setData(dashRes.data.data);
        }
        if (healthRes?.data?.success) {
          setMlHealth(healthRes.data.data);
        }
        if (metricsRes?.data?.success) {
          setMlMetrics(metricsRes.data.data);
        }
      } catch (error) {
        console.error('Failed to load admin dashboard data', error);
        showToast('Error loading Admin Dashboard metrics.', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [showToast]);

  const formatAmount = (amt) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  const formatTimestamp = (timeStr) => {
    if (!timeStr) return '';
    const dateObj = new Date(timeStr);
    return dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>Loading Admin Security Control Center...</div>;
  }

  if (!data) {
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>No admin dashboard data loaded.</div>;
  }

  // Summary Metrics Cards
  const cards = [
    { title: 'Total Transactions', value: data.totalTransactions, desc: 'Overall ledger transactions count', type: 'primary' },
    { title: 'Legitimate Reviewed', value: data.legitimateTransactions, desc: 'Transactions marked genuine', type: 'success' },
    { title: 'Suspicious Flagged', value: data.suspiciousTransactions, desc: 'Unreviewed flagged cases', type: 'warning' },
    { title: 'Confirmed Fraud', value: data.confirmedFraudTransactions, desc: 'Malicious attacks confirmed', type: 'danger' },
    { title: 'Under Investigation', value: data.underInvestigationTransactions, desc: 'Cases currently being audited', type: 'info' },
    { title: 'High/Critical Risk', value: data.highRiskTransactions, desc: 'Transactions with high score', type: 'danger' },
  ];

  // SVG Chart 1: Fraud vs Legitimate (Donut Chart)
  const totalCases = (data.legitimateTransactions + data.confirmedFraudTransactions) || 1;
  const legitPct = (data.legitimateTransactions / totalCases) * 100;
  const fraudPct = (data.confirmedFraudTransactions / totalCases) * 100;

  // SVG Chart 2: Fraud Cases by Status (Bar Chart heights)
  const statusValues = [
    { label: 'Legitimate', value: data.statusDistribution['LEGITIMATE'] || 0, color: 'var(--success)' },
    { label: 'Suspicious', value: data.statusDistribution['SUSPICIOUS'] || 0, color: 'var(--warning)' },
    { label: 'Investigating', value: data.statusDistribution['UNDER_INVESTIGATION'] || 0, color: '#3b82f6' },
    { label: 'Confirmed Fraud', value: data.statusDistribution['CONFIRMED_FRAUD'] || 0, color: 'var(--danger)' },
  ];
  const maxStatusVal = Math.max(...statusValues.map(s => s.value), 1);

  // SVG Chart 3: Risk Level Distribution (Bar Chart heights)
  const riskValues = [
    { label: 'Low', value: data.riskDistribution['LOW'] || 0, color: '#10b981' },
    { label: 'Medium', value: data.riskDistribution['MEDIUM'] || 0, color: '#f59e0b' },
    { label: 'High', value: data.riskDistribution['HIGH'] || 0, color: '#ef4444' },
    { label: 'Critical', value: data.riskDistribution['CRITICAL'] || 0, color: '#7f1d1d' },
  ];
  const maxRiskVal = Math.max(...riskValues.map(r => r.value), 1);

  // SVG Chart 4: Trends Over Time (Daily line points)
  const trendPoints = data.trendsOverTime || [];
  const maxTotalTrend = Math.max(...trendPoints.map(t => t.total), 1);
  const maxFraudTrend = Math.max(...trendPoints.map(t => t.fraud), 1);
  const maxTrendScale = Math.max(maxTotalTrend, maxFraudTrend, 1);

  return (
    <div>
      {/* Welcome Banner */}
      <div className="welcome-banner" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="welcome-title">Security Control Center: Admin Controls</h1>
          <p className="welcome-subtitle">
            Real-time transactional audit trail metrics. Logged in as <strong>{user?.fullName} (Admin)</strong>.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{
            fontSize: '12px',
            fontWeight: '700',
            padding: '6px 12px',
            borderRadius: '99px',
            background: mlHealth?.reachable ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
            color: mlHealth?.reachable ? 'var(--success)' : 'var(--warning)',
            border: mlHealth?.reachable ? '1px solid rgba(16,185,129,0.25)' : '1px solid rgba(245,158,11,0.25)'
          }}>
            {mlHealth?.reachable ? `ML Engine: UP (${mlHealth.primary_model})` : 'ML Engine: Fallback Mode'}
          </span>
          <Link to="/analytics" className="logout-btn" style={{ textDecoration: 'none', border: '1px solid var(--border-color)', color: 'var(--primary)', fontSize: '12px', padding: '6px 12px' }}>
            Model Metrics →
          </Link>
        </div>
      </div>

      {/* Live ML Model Performance Strip (when reachable) */}
      {mlMetrics?.available && mlMetrics?.metrics?.models && (
        <div className="dashboard-panel" style={{ padding: '16px 20px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: '700' }}>
              Active ML Pipeline ({mlMetrics.metrics.selected_primary_model} + Isolation Forest)
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '4px' }}>
              {mlMetrics.metrics.models.map((m) => (
                <span key={m.model_name} style={{ marginRight: '16px', display: 'inline-block' }}>
                  <strong>{m.model_name}:</strong> AUC {m.roc_auc.toFixed(3)} / F1 {m.f1_score.toFixed(3)}
                </span>
              ))}
            </div>
          </div>
          <Link to="/reports" style={{ fontSize: '12px', color: 'var(--primary)', textDecoration: 'none', fontWeight: '600' }}>
            Generate Compliance Reports →
          </Link>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        {cards.map((card, idx) => (
          <div key={idx} className={`kpi-card ${card.type}`}>
            <div className="kpi-header">
              <span className="kpi-title">{card.title}</span>
            </div>
            <div className="kpi-value">{card.value.toLocaleString()}</div>
            <div className="kpi-desc">{card.desc}</div>
          </div>
        ))}
      </div>

      {/* Row of Charts (SVG layouts) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        
        {/* Chart 1: Fraud vs Legitimate Ratio */}
        <div className="dashboard-panel" style={{ padding: '20px' }}>
          <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Genuine vs Confirmed Fraud Cases Ratio
          </h4>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: '12px' }}>
            <svg width="120" height="120" viewBox="0 0 42 42">
              <circle cx="21" cy="21" r="15.915" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
              {/* Legitimate segment */}
              <circle
                cx="21"
                cy="21"
                r="15.915"
                fill="none"
                stroke="var(--success)"
                strokeWidth="6"
                strokeDasharray={`${legitPct} ${100 - legitPct}`}
                strokeDashoffset="25"
              />
              {/* Fraud segment */}
              <circle
                cx="21"
                cy="21"
                r="15.915"
                fill="none"
                stroke="var(--danger)"
                strokeWidth="6"
                strokeDasharray={`${fraudPct} ${100 - fraudPct}`}
                strokeDashoffset={125 - legitPct}
              />
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)' }} />
                <span style={{ color: 'var(--text-secondary)' }}>Genuine:</span>
                <strong style={{ color: 'var(--text-primary)' }}>{data.legitimateTransactions}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--danger)' }} />
                <span style={{ color: 'var(--text-secondary)' }}>Fraud:</span>
                <strong style={{ color: 'var(--text-primary)' }}>{data.confirmedFraudTransactions}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Chart 2: Status Bar chart */}
        <div className="dashboard-panel" style={{ padding: '20px' }}>
          <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Cases Count by Audit Status
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {statusValues.map((stat, idx) => {
              const widthPct = (stat.value / maxStatusVal) * 100;
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                  <div style={{ width: '90px', color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{stat.label}</div>
                  <div style={{ flexGrow: 1, background: 'rgba(255,255,255,0.03)', height: '10px', borderRadius: '5px', overflow: 'hidden' }}>
                    <div style={{ width: `${widthPct}%`, background: stat.color, height: '100%', borderRadius: '5px' }} />
                  </div>
                  <div style={{ width: '20px', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>{stat.value}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 3: Risk Level */}
        <div className="dashboard-panel" style={{ padding: '20px' }}>
          <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Risk Score Classifications
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {riskValues.map((risk, idx) => {
              const widthPct = (risk.value / maxRiskVal) * 100;
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                  <div style={{ width: '60px', color: 'var(--text-secondary)' }}>{risk.label}</div>
                  <div style={{ flexGrow: 1, background: 'rgba(255,255,255,0.03)', height: '10px', borderRadius: '5px', overflow: 'hidden' }}>
                    <div style={{ width: `${widthPct}%`, background: risk.color, height: '100%', borderRadius: '5px' }} />
                  </div>
                  <div style={{ width: '20px', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>{risk.value}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 4: Line Chart trends */}
        <div className="dashboard-panel" style={{ padding: '20px' }}>
          <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>
            7 Days Audit Alert Trends
          </h4>
          {trendPoints.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '12px', textAlign: 'center', padding: '15px' }}>No trend loaded.</div>
          ) : (
            <div>
              <svg width="100%" height="80" viewBox="0 0 140 40" preserveAspectRatio="none">
                {/* Paths */}
                {(() => {
                  const totalPoints = trendPoints.map((t, idx) => {
                    const x = (idx / (trendPoints.length - 1)) * 140;
                    const y = 35 - ((t.total / maxTrendScale) * 28);
                    return { x, y };
                  });
                  const fraudPoints = trendPoints.map((t, idx) => {
                    const x = (idx / (trendPoints.length - 1)) * 140;
                    const y = 35 - ((t.fraud / maxTrendScale) * 28);
                    return { x, y };
                  });

                  const totalD = `M ${totalPoints.map(p => `${p.x} ${p.y}`).join(' L ')}`;
                  const fraudD = `M ${fraudPoints.map(p => `${p.x} ${p.y}`).join(' L ')}`;

                  return (
                    <>
                      {/* Total Path */}
                      <path d={totalD} fill="none" stroke="var(--primary)" strokeWidth="1.2" />
                      {/* Fraud Path */}
                      <path d={fraudD} fill="none" stroke="var(--danger)" strokeWidth="1.2" />
                    </>
                  );
                })()}
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '8px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {trendPoints.map((t, idx) => {
                  const parts = t.date.split('-');
                  return <span key={idx}>{parts.length > 2 ? `${parts[1]}/${parts[2]}` : t.date}</span>;
                })}
              </div>
              <div style={{ display: 'flex', gap: '12px', fontSize: '10px', marginTop: '8px', justifyContent: 'center' }}>
                <span style={{ color: 'var(--primary)' }}>● Total Txns</span>
                <span style={{ color: 'var(--danger)' }}>● Confirmed Fraud</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Ledger Lists Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        
        {/* Left Card: Recent Transactions */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)' }}>
              💳 Recent Transactions Ledger
            </h3>
            <Link to="/transactions" style={{ fontSize: '12px', color: 'var(--primary)', textDecoration: 'none' }}>
              View All Ledger →
            </Link>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.01)' }}>
                  <th style={{ padding: '8px 10px' }}>Txn ID</th>
                  <th style={{ padding: '8px 10px' }}>Customer</th>
                  <th style={{ padding: '8px 10px' }}>Amount</th>
                  <th style={{ padding: '8px 10px' }}>Location</th>
                  <th style={{ padding: '8px 10px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentTransactions.map((t) => (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: '700' }}>
                      <Link to={`/transactions/details/${t.id}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                        {t.transactionId}
                      </Link>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{t.customerName}</td>
                    <td style={{ padding: '10px 8px', fontWeight: '600' }}>{formatAmount(t.amount)}</td>
                    <td style={{ padding: '10px 8px' }}>{t.location}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{
                        fontSize: '9px',
                        padding: '1px 6px',
                        borderRadius: '99px',
                        background: t.status === 'GENUINE' ? 'rgba(16,185,129,0.1)' : t.status === 'FRAUD_CONFIRMED' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                        color: t.status === 'GENUINE' ? 'var(--success)' : t.status === 'FRAUD_CONFIRMED' ? 'var(--danger)' : 'var(--warning)'
                      }}>
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Card: Recent Fraud Alerts */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)' }}>
              🚨 Recent Security Alerts
            </h3>
            <Link to="/fraud-alerts" style={{ fontSize: '12px', color: 'var(--primary)', textDecoration: 'none' }}>
              View All Alerts →
            </Link>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.01)' }}>
                  <th style={{ padding: '8px 10px' }}>Txn ID</th>
                  <th style={{ padding: '8px 10px' }}>Merchant</th>
                  <th style={{ padding: '8px 10px' }}>Risk Score</th>
                  <th style={{ padding: '8px 10px' }}>Risk Level</th>
                  <th style={{ padding: '8px 10px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentFraudAlerts.map((c) => (
                  <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: '700' }}>
                      <Link to={`/investigation/${c.transaction.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                        {c.transaction.transactionId}
                      </Link>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{c.transaction.merchantName}</td>
                    <td style={{ padding: '10px 8px', color: 'var(--danger)', fontWeight: '700' }}>{Number(c.riskScore || 0).toFixed(1)}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{
                        fontSize: '9px',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: c.riskLevel === 'CRITICAL' ? 'rgba(127,29,29,0.3)' : 'rgba(239,68,68,0.15)',
                        color: c.riskLevel === 'CRITICAL' ? '#f87171' : 'var(--danger)',
                      }}>
                        {c.riskLevel}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{
                        fontSize: '9px',
                        padding: '1px 6px',
                        borderRadius: '99px',
                        background: 'rgba(245,158,11,0.1)',
                        color: 'var(--warning)'
                      }}>
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Bottom Row: Recent Audit Activities */}
      <div className="dashboard-panel" style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)', marginBottom: '20px' }}>
          🛡️ Recent System Fraud Operations Activity Trail
        </h3>
        {data.recentFraudActivity.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>No audit activities recorded.</p>
        ) : (
          <div className="timeline" style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {data.recentFraudActivity.map((log) => (
              <div key={log.id} className="timeline-item" style={{ gap: '12px' }}>
                <div className="timeline-marker">
                  <span className="timeline-dot" style={{ width: '8px', height: '8px' }}></span>
                  <span className="timeline-line"></span>
                </div>
                <div className="timeline-content" style={{ padding: '6px 12px' }}>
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
  );
};

export default AdminDashboard;
