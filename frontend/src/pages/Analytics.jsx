import React, { useState, useEffect, useCallback } from 'react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Analytics = () => {
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [mlMetrics, setMlMetrics] = useState(null);
  const [mlHealth, setMlHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rescoring, setRescoring] = useState(false);
  const [range, setRange] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = { range };
      if (range === 'CUSTOM') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }

      const [analyticsRes, metricsRes, healthRes] = await Promise.all([
        api.get('/admin/analytics', { params }),
        api.get('/admin/ml/metrics').catch(() => null),
        api.get('/admin/ml/health').catch(() => null),
      ]);

      if (analyticsRes.data?.success) {
        setData(analyticsRes.data.data);
      }
      if (metricsRes?.data?.success) {
        setMlMetrics(metricsRes.data.data);
      }
      if (healthRes?.data?.success) {
        setMlHealth(healthRes.data.data);
      }
    } catch (error) {
      console.error('Failed to load analytics', error);
      showToast('Error loading analytics dataset.', 'error');
    } finally {
      setLoading(false);
    }
  }, [range, startDate, endDate, showToast]);

  useEffect(() => {
    if (range !== 'CUSTOM') {
      fetchAnalytics();
    }
  }, [range, fetchAnalytics]);

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    fetchAnalytics();
  };

  const handleRescoreAll = async () => {
    setRescoring(true);
    try {
      const response = await api.post('/admin/ml/rescore');
      if (response.data?.success) {
        const res = response.data.data;
        showToast(
          `Re-evaluated ${res.evaluatedCases} case(s): ${res.mlScored} ML-scored, ${res.fallbackScored} fallback.`,
          'success'
        );
        fetchAnalytics();
      }
    } catch (error) {
      console.error('Rescore failed', error);
      showToast('Failed to trigger ML re-evaluation.', 'error');
    } finally {
      setRescoring(false);
    }
  };

  const formatAmount = (amt) => {
    if (!amt) return '$0.00';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  if (loading && !data) {
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>Loading Fraud Intelligence Analytics...</div>;
  }

  const stats = data || {
    totalTransactions: 0,
    totalAmount: 0,
    fraudTransactions: 0,
    suspiciousTransactions: 0,
    legitimateTransactions: 0,
    fraudRate: 0,
    mlScoredCount: 0,
    fallbackScoredCount: 0,
    predictedFraudCount: 0,
    predictedGenuineCount: 0,
    statusDistribution: {},
    riskDistribution: {},
    paymentMethodDistribution: {},
    merchantDistribution: {},
    categoryDistribution: {},
    locationDistribution: {},
    dailyTrend: [],
  };

  const totalStatus = (stats.legitimateTransactions + stats.fraudTransactions + stats.suspiciousTransactions) || 1;
  const statusLabels = [
    { label: 'Legitimate', value: stats.legitimateTransactions, color: 'var(--success)' },
    { label: 'Suspicious / Open', value: stats.suspiciousTransactions, color: 'var(--warning)' },
    { label: 'Confirmed Fraud', value: stats.fraudTransactions, color: 'var(--danger)' },
  ];

  const riskLabels = [
    { label: 'Low', value: stats.riskDistribution?.['LOW'] || 0, color: '#10b981' },
    { label: 'Medium', value: stats.riskDistribution?.['MEDIUM'] || 0, color: '#f59e0b' },
    { label: 'High', value: stats.riskDistribution?.['HIGH'] || 0, color: '#ef4444' },
    { label: 'Critical', value: stats.riskDistribution?.['CRITICAL'] || 0, color: '#7f1d1d' },
  ];
  const maxRisk = Math.max(...riskLabels.map((r) => r.value), 1);

  const detailedStatus = [
    { label: 'LEGITIMATE', value: stats.statusDistribution?.['LEGITIMATE'] || 0, color: 'var(--success)' },
    { label: 'SUSPICIOUS', value: stats.statusDistribution?.['SUSPICIOUS'] || 0, color: 'var(--warning)' },
    { label: 'UNDER_INVESTIGATION', value: stats.statusDistribution?.['UNDER_INVESTIGATION'] || 0, color: '#3b82f6' },
    { label: 'CONFIRMED_FRAUD', value: stats.statusDistribution?.['CONFIRMED_FRAUD'] || 0, color: 'var(--danger)' },
  ];
  const maxStatus = Math.max(...detailedStatus.map((s) => s.value), 1);

  const toBarList = (mapObj, color) => {
    const entries = Object.keys(mapObj || {}).map((k) => ({ label: k, value: mapObj[k], color }));
    entries.sort((a, b) => b.value - a.value);
    return entries.slice(0, 8);
  };

  const paymentMethods = toBarList(stats.paymentMethodDistribution, '#a855f7');
  const maxPayment = Math.max(...paymentMethods.map((p) => p.value), 1);

  const categories = toBarList(stats.categoryDistribution, '#06b6d4');
  const maxCategory = Math.max(...categories.map((c) => c.value), 1);

  const locations = toBarList(stats.locationDistribution, '#3b82f6');
  const maxLocation = Math.max(...locations.map((l) => l.value), 1);

  const trendPoints = stats.dailyTrend || [];
  const maxTrendTotal = Math.max(...trendPoints.map((t) => t.total), 1);
  const maxTrendFraud = Math.max(...trendPoints.map((t) => (t.fraud || 0) + (t.suspicious || 0)), 1);
  const maxTrendScale = Math.max(maxTrendTotal, maxTrendFraud, 1);

  const mlModelList = mlMetrics?.available && mlMetrics?.metrics?.models ? mlMetrics.metrics.models : [];
  const primaryModelName = mlMetrics?.metrics?.selected_primary_model || '';
  const rocColors = ['#38bdf8', '#10b981', '#f59e0b', '#f43f5e'];

  const renderBarChart = (items, maxVal, emptyText) =>
    items.length === 0 ? (
      <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', padding: '20px' }}>{emptyText}</div>
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {items.map((item, idx) => {
          const widthPct = (item.value / maxVal) * 100;
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px' }}>
              <div style={{ width: '115px', color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={item.label}>
                {item.label}
              </div>
              <div style={{ flexGrow: 1, background: 'rgba(255,255,255,0.03)', height: '12px', borderRadius: '6px', overflow: 'hidden' }}>
                <div style={{ width: `${widthPct}%`, background: item.color, height: '100%', borderRadius: '6px' }} />
              </div>
              <div style={{ width: '28px', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>{item.value}</div>
            </div>
          );
        })}
      </div>
    );

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Fraud Analytics & ML Model Monitoring</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Real-time database statistics, risk distributions, transaction trends, and ML model evaluation metrics.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            fontSize: '12px',
            fontWeight: '700',
            padding: '6px 12px',
            borderRadius: '99px',
            background: mlHealth?.reachable ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
            color: mlHealth?.reachable ? 'var(--success)' : 'var(--danger)',
            border: mlHealth?.reachable ? '1px solid rgba(16,185,129,0.25)' : '1px solid rgba(239,68,68,0.25)',
          }}>
            {mlHealth?.reachable ? `ML API UP (${mlHealth.primary_model})` : 'ML API OFFLINE'}
          </span>
          <button
            type="button"
            onClick={handleRescoreAll}
            disabled={rescoring}
            className="btn-primary"
            style={{ width: 'auto', marginTop: 0, padding: '8px 16px', fontSize: '13px' }}
          >
            {rescoring ? 'Re-scoring...' : '↻ Sync ML Scores'}
          </button>
        </div>
      </div>

      {/* Date Filters */}
      <div className="dashboard-panel" style={{ padding: '20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {['ALL', 'TODAY', '7DAYS', '30DAYS', '3MONTHS', 'CUSTOM'].map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className="logout-btn"
                style={{
                  padding: '8px 16px',
                  background: range === r ? 'var(--primary)' : 'rgba(255,255,255,0.02)',
                  color: range === r ? '#fff' : 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                  fontWeight: range === r ? '700' : '500',
                }}
              >
                {r === 'ALL' ? 'All Time' : r === '7DAYS' ? '7 Days' : r === '30DAYS' ? '30 Days' : r === '3MONTHS' ? '3 Months' : r}
              </button>
            ))}
          </div>

          {range === 'CUSTOM' && (
            <form onSubmit={handleCustomSubmit} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
              <div className="form-group" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label style={{ margin: 0, fontSize: '13px' }}>Start</label>
                <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ width: '150px', padding: '6px 12px' }} />
              </div>
              <div className="form-group" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label style={{ margin: 0, fontSize: '13px' }}>End</label>
                <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ width: '150px', padding: '6px 12px' }} />
              </div>
              <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '8px 20px', fontSize: '13px' }}>
                Apply Range
              </button>
            </form>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        <div className="kpi-card primary">
          <div className="kpi-header"><span className="kpi-title">Total Transactions</span></div>
          <div className="kpi-value">{stats.totalTransactions.toLocaleString()}</div>
          <div className="kpi-desc">Volume: {formatAmount(stats.totalAmount)}</div>
        </div>
        <div className="kpi-card success">
          <div className="kpi-header"><span className="kpi-title">Genuine Cases</span></div>
          <div className="kpi-value">{stats.legitimateTransactions.toLocaleString()}</div>
          <div className="kpi-desc">Cleared / legitimate</div>
        </div>
        <div className="kpi-card warning">
          <div className="kpi-header"><span className="kpi-title">Suspicious / Open</span></div>
          <div className="kpi-value">{stats.suspiciousTransactions.toLocaleString()}</div>
          <div className="kpi-desc">Suspicious or under investigation</div>
        </div>
        <div className="kpi-card danger">
          <div className="kpi-header"><span className="kpi-title">Confirmed Fraud</span></div>
          <div className="kpi-value">{stats.fraudTransactions.toLocaleString()}</div>
          <div className="kpi-desc">Flagged rate: {stats.fraudRate}%</div>
        </div>
        <div className="kpi-card info">
          <div className="kpi-header"><span className="kpi-title">ML Engine Coverage</span></div>
          <div className="kpi-value">{stats.mlScoredCount.toLocaleString()}</div>
          <div className="kpi-desc">Fallback: {stats.fallbackScoredCount} | ML Fraud: {stats.predictedFraudCount}</div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            1. Genuine vs Suspicious & Fraud Distribution
          </h4>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: '16px' }}>
            <svg width="130" height="130" viewBox="0 0 42 42">
              <circle cx="21" cy="21" r="15.915" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
              {(() => {
                let accumulatedPct = 0;
                return statusLabels.map((item, idx) => {
                  if (item.value === 0) return null;
                  const pct = (item.value / totalStatus) * 100;
                  const dashArray = `${pct} ${100 - pct}`;
                  const offset = 125 - accumulatedPct;
                  accumulatedPct += pct;
                  return (
                    <circle
                      key={idx}
                      cx="21"
                      cy="21"
                      r="15.915"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="6"
                      strokeDasharray={dashArray}
                      strokeDashoffset={offset}
                    />
                  );
                });
              })()}
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
              {statusLabels.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: item.color }} />
                  <span style={{ color: 'var(--text-secondary)' }}>{item.label}:</span>
                  <strong style={{ color: 'var(--text-primary)' }}>{item.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            2. Risk-Level Distribution
          </h4>
          {renderBarChart(riskLabels, maxRisk, 'No risk cases recorded.')}
        </div>

        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            3. Fraud Case Status Breakdown
          </h4>
          {renderBarChart(detailedStatus, maxStatus, 'No case status data.')}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            4. Transactions by Payment Method
          </h4>
          {renderBarChart(paymentMethods, maxPayment, 'No payment methods logged.')}
        </div>

        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            5. Transactions by Merchant Category
          </h4>
          {renderBarChart(categories, maxCategory, 'No categories logged.')}
        </div>

        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            6. Top Locations
          </h4>
          {renderBarChart(locations, maxLocation, 'No location records.')}
        </div>
      </div>

      {/* Charts Row 3: Trends */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            7. Suspicious & Confirmed Fraud Trend
          </h4>
          {trendPoints.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', padding: '20px' }}>No trend data in selected range.</div>
          ) : (
            <div>
              <svg width="100%" height="110" viewBox="0 0 200 40" preserveAspectRatio="none">
                {(() => {
                  const denom = Math.max(trendPoints.length - 1, 1);
                  const points = trendPoints.map((t, idx) => {
                    const x = trendPoints.length === 1 ? 100 : (idx / denom) * 200;
                    const val = (t.fraud || 0) + (t.suspicious || 0);
                    const y = 35 - (val / maxTrendScale) * 28;
                    return { x, y };
                  });
                  const pathD = points.length === 1 ? `M 0 ${points[0].y} L 200 ${points[0].y}` : `M ${points.map((p) => `${p.x} ${p.y}`).join(' L ')}`;
                  return (
                    <>
                      <path d={`${pathD} L 200 38 L 0 38 Z`} fill="rgba(239, 68, 68, 0.08)" />
                      <path d={pathD} fill="none" stroke="var(--danger)" strokeWidth="1.5" />
                    </>
                  );
                })()}
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                <span>{trendPoints[0]?.date}</span>
                <span>{trendPoints[Math.floor(trendPoints.length / 2)]?.date}</span>
                <span>{trendPoints[trendPoints.length - 1]?.date}</span>
              </div>
            </div>
          )}
        </div>

        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            8. Transaction Volume Trend
          </h4>
          {trendPoints.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', padding: '20px' }}>No trend data in selected range.</div>
          ) : (
            <div>
              <svg width="100%" height="110" viewBox="0 0 200 40" preserveAspectRatio="none">
                {(() => {
                  const denom = Math.max(trendPoints.length - 1, 1);
                  const points = trendPoints.map((t, idx) => {
                    const x = trendPoints.length === 1 ? 100 : (idx / denom) * 200;
                    const y = 35 - (t.total / maxTrendScale) * 28;
                    return { x, y };
                  });
                  const pathD = points.length === 1 ? `M 0 ${points[0].y} L 200 ${points[0].y}` : `M ${points.map((p) => `${p.x} ${p.y}`).join(' L ')}`;
                  return (
                    <>
                      <path d={`${pathD} L 200 38 L 0 38 Z`} fill="rgba(59, 130, 246, 0.08)" />
                      <path d={pathD} fill="none" stroke="var(--primary)" strokeWidth="1.5" />
                    </>
                  );
                })()}
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                <span>{trendPoints[0]?.date}</span>
                <span>{trendPoints[Math.floor(trendPoints.length / 2)]?.date}</span>
                <span>{trendPoints[trendPoints.length - 1]?.date}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ML Model Performance Metrics & ROC Comparison */}
      <div className="dashboard-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: '700', textTransform: 'uppercase', margin: 0 }}>
              🤖 ML Model Performance & Held-Out Test Comparison
            </h3>
            {mlMetrics?.available && mlMetrics?.metrics?.dataset_summary && (
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                Evaluated on {mlMetrics.metrics.dataset_summary.test_rows} held-out test records (trained on {mlMetrics.metrics.dataset_summary.train_rows} records, {mlMetrics.metrics.dataset_summary.encoded_feature_count} engineered features). Primary: <strong>{primaryModelName}</strong>.
              </p>
            )}
          </div>
        </div>

        {!mlMetrics?.available ? (
          <div style={{ padding: '24px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: '8px', color: '#fcd34d', fontSize: '13px' }}>
            {mlMetrics?.message || 'Python ML service is unreachable. Start the ML service to inspect live model evaluation metrics.'}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '24px', alignItems: 'start' }}>
            {/* Metrics Table */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '10px 12px' }}>Algorithm</th>
                    <th style={{ padding: '10px 12px' }}>Type</th>
                    <th style={{ padding: '10px 12px' }}>Accuracy</th>
                    <th style={{ padding: '10px 12px' }}>Precision</th>
                    <th style={{ padding: '10px 12px' }}>Recall</th>
                    <th style={{ padding: '10px 12px' }}>F1-Score</th>
                    <th style={{ padding: '10px 12px' }}>ROC-AUC</th>
                    <th style={{ padding: '10px 12px' }}>Confusion Matrix (TN/FP/FN/TP)</th>
                  </tr>
                </thead>
                <tbody>
                  {mlModelList.map((m) => {
                    const isPrimary = m.model_name === primaryModelName;
                    const cm = m.confusion_matrix || {};
                    return (
                      <tr key={m.model_name} style={{ borderBottom: '1px solid var(--border-color)', background: isPrimary ? 'rgba(59,130,246,0.06)' : 'none' }}>
                        <td style={{ padding: '12px', fontWeight: '700' }}>
                          {m.model_name}{' '}
                          {isPrimary && (
                            <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(16,185,129,0.15)', color: 'var(--success)', marginLeft: '4px' }}>
                              PRIMARY
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '12px', color: 'var(--text-secondary)', fontSize: '12px' }}>{m.model_type}</td>
                        <td style={{ padding: '12px' }}>{(m.accuracy * 100).toFixed(2)}%</td>
                        <td style={{ padding: '12px' }}>{(m.precision * 100).toFixed(2)}%</td>
                        <td style={{ padding: '12px' }}>{(m.recall * 100).toFixed(2)}%</td>
                        <td style={{ padding: '12px', fontWeight: '700', color: 'var(--primary)' }}>{m.f1_score.toFixed(4)}</td>
                        <td style={{ padding: '12px', fontWeight: '700', color: 'var(--success)' }}>{m.roc_auc.toFixed(4)}</td>
                        <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-secondary)' }}>
                          TN={cm.tn}, FP={cm.fp}, FN={cm.fn}, TP={cm.tp}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ROC Curves SVG */}
            <div style={{ background: 'rgba(255,255,255,0.015)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                ROC Curve Comparison
              </div>
              <svg width="100%" height="190" viewBox="0 0 110 110">
                <line x1="10" y1="100" x2="100" y2="100" stroke="rgba(148,163,184,0.3)" strokeWidth="0.6" />
                <line x1="10" y1="10" x2="10" y2="100" stroke="rgba(148,163,184,0.3)" strokeWidth="0.6" />
                <line x1="10" y1="100" x2="100" y2="10" stroke="rgba(148,163,184,0.3)" strokeDasharray="2,2" strokeWidth="0.6" />
                {mlModelList.map((m, idx) => {
                  const pts = m.roc_curve || [];
                  if (pts.length === 0) return null;
                  const d = 'M ' + pts.map((p) => `${10 + p.fpr * 90} ${100 - p.tpr * 90}`).join(' L ');
                  return <path key={m.model_name} d={d} fill="none" stroke={rocColors[idx % rocColors.length]} strokeWidth="1.4" />;
                })}
                <text x="55" y="108" textAnchor="middle" fill="#94a3b8" fontSize="5">False Positive Rate</text>
                <text x="4" y="55" textAnchor="middle" fill="#94a3b8" fontSize="5" transform="rotate(-90 4 55)">True Positive Rate</text>
              </svg>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', marginTop: '8px' }}>
                {mlModelList.map((m, idx) => (
                  <div key={m.model_name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: rocColors[idx % rocColors.length], display: 'inline-block' }} />
                      {m.model_name}
                    </span>
                    <strong style={{ color: 'var(--text-primary)' }}>AUC {m.roc_auc.toFixed(3)}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Analytics;
