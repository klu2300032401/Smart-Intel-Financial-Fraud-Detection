import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import FraudAnalysisCard from '../components/FraudAnalysisCard';
import api from '../services/api';

const RealTimeMonitoring = () => {
  const { showToast } = useToast();

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pollIntervalSec, setPollIntervalSec] = useState(0); // 0 = manual, 10 or 30 sec

  // Live Risk Evaluation Form
  const [customerId, setCustomerId] = useState('CUST-1001');
  const [customerName, setCustomerName] = useState('Alice Vance');
  const [amount, setAmount] = useState('3450.00');
  const [merchantName, setMerchantName] = useState('Crypto Exchange Co');
  const [merchantCategory, setMerchantCategory] = useState('Finance');
  const [transactionType, setTransactionType] = useState('Transfer');
  const [paymentMethod, setPaymentMethod] = useState('Bank Wire');
  const [deviceType, setDeviceType] = useState('Desktop');
  const [location, setLocation] = useState('London, UK');
  const [transactionTime, setTransactionTime] = useState(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now - offset).toISOString().slice(0, 16);
  });
  const [persistToLedger, setPersistToLedger] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState(null);

  const fetchSnapshot = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await api.get('/analyst/monitoring/live');
      if (response.data?.success) {
        setSnapshot(response.data.data);
      }
    } catch (error) {
      console.error('Failed to load live monitoring feed', error);
      if (!silent) showToast('Error loading real-time monitoring feed.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchSnapshot(false);
  }, [fetchSnapshot]);

  useEffect(() => {
    if (!pollIntervalSec) return undefined;
    const timer = setInterval(() => {
      fetchSnapshot(true);
    }, pollIntervalSec * 1000);
    return () => clearInterval(timer);
  }, [pollIntervalSec, fetchSnapshot]);

  const handleEvaluate = async (e) => {
    e.preventDefault();
    if (!customerId.trim() || !amount || parseFloat(amount) <= 0) {
      showToast('Customer ID and positive amount are required.', 'warning');
      return;
    }

    setEvaluating(true);
    try {
      const payload = {
        customerId: customerId.trim(),
        customerName: customerName.trim() || 'Unknown Customer',
        amount: parseFloat(amount),
        merchantName: merchantName.trim() || 'Unknown Merchant',
        merchantCategory: merchantCategory.trim() || 'Retail',
        transactionType,
        paymentMethod,
        deviceType,
        location: location.trim() || 'New York, US',
        transactionTime: new Date(transactionTime).toISOString().slice(0, 19),
        status: 'PENDING',
      };

      const response = await api.post(`/analyst/monitoring/evaluate?persist=${persistToLedger}`, payload);
      if (response.data?.success) {
        setEvaluationResult(response.data.data);
        showToast(
          persistToLedger ? 'Transaction persisted & scored in MySQL.' : 'Live risk preview evaluated.',
          'success'
        );
        if (persistToLedger) {
          fetchSnapshot(true);
        }
      }
    } catch (error) {
      console.error('Live evaluation failed', error);
      showToast(error.response?.data?.message || 'Failed to evaluate transaction.', 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const formatAmount = (amt) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt || 0);
  const formatTimestamp = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  const mlUp = snapshot?.mlHealth?.reachable;

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '4px' }}>Real-Time Transaction Monitoring</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>
            Live fraud stream inspection and interactive ML risk scoring with customer behavioural context.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{
            fontSize: '12px',
            fontWeight: '700',
            padding: '6px 12px',
            borderRadius: '99px',
            background: mlUp ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
            color: mlUp ? 'var(--success)' : 'var(--warning)',
            border: mlUp ? '1px solid rgba(16,185,129,0.25)' : '1px solid rgba(245,158,11,0.25)',
          }}>
            {mlUp ? `ML Engine UP (${snapshot.mlHealth.primary_model})` : 'Fallback Scorer Active'}
          </span>

          <select
            className="form-select"
            value={pollIntervalSec}
            onChange={(e) => setPollIntervalSec(Number(e.target.value))}
            style={{ width: 'auto', padding: '7px 12px', fontSize: '12px' }}
          >
            <option value={0}>Auto-Refresh: Off</option>
            <option value={10}>Auto-Refresh: 10s</option>
            <option value={30}>Auto-Refresh: 30s</option>
          </select>

          <button type="button" onClick={() => fetchSnapshot(false)} className="logout-btn" style={{ padding: '7px 14px', fontSize: '12px' }}>
            ↻ Refresh Feed
          </button>
        </div>
      </div>

      {/* Monitoring KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="kpi-card primary">
          <div className="kpi-header"><span className="kpi-title">Monitored Feed</span></div>
          <div className="kpi-value">{snapshot?.totalMonitored ?? 0}</div>
          <div className="kpi-desc">Latest ledger events</div>
        </div>
        <div className="kpi-card info">
          <div className="kpi-header"><span className="kpi-title">Last 24 Hours</span></div>
          <div className="kpi-value">{snapshot?.last24hCount ?? 0}</div>
          <div className="kpi-desc">Recent velocity window</div>
        </div>
        <div className="kpi-card success">
          <div className="kpi-header"><span className="kpi-title">ML-Scored</span></div>
          <div className="kpi-value">{snapshot?.mlScoredCount ?? 0}</div>
          <div className="kpi-desc">Fallback: {snapshot?.fallbackScoredCount ?? 0}</div>
        </div>
        <div className="kpi-card warning">
          <div className="kpi-header"><span className="kpi-title">Anomalies Flagged</span></div>
          <div className="kpi-value">{snapshot?.anomaliesDetected ?? 0}</div>
          <div className="kpi-desc">Isolation Forest alerts</div>
        </div>
        <div className="kpi-card danger">
          <div className="kpi-header"><span className="kpi-title">High / Critical</span></div>
          <div className="kpi-value">{snapshot?.highCriticalCount ?? 0}</div>
          <div className="kpi-desc">Priority escalation items</div>
        </div>
      </div>

      {/* Interactive Live Scoring Analyzer */}
      <div className="dashboard-panel" style={{ padding: '24px', marginBottom: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '16px' }}>
          ⚡ Live Transaction Risk Analyzer
        </h3>
        <form onSubmit={handleEvaluate}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Customer ID</label>
              <input className="form-input" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Customer Name</label>
              <input className="form-input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Amount ($)</label>
              <input type="number" step="0.01" className="form-input" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Merchant Name</label>
              <input className="form-input" value={merchantName} onChange={(e) => setMerchantName(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Category</label>
              <select className="form-select" value={merchantCategory} onChange={(e) => setMerchantCategory(e.target.value)}>
                <option value="Retail">Retail</option>
                <option value="Travel">Travel</option>
                <option value="Dining">Dining</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Finance">Finance</option>
                <option value="E-Commerce">E-Commerce</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Transaction Type</label>
              <select className="form-select" value={transactionType} onChange={(e) => setTransactionType(e.target.value)}>
                <option value="Purchase">Purchase</option>
                <option value="Transfer">Transfer</option>
                <option value="Withdrawal">Withdrawal</option>
                <option value="Deposit">Deposit</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Payment Method</label>
              <select className="form-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="Credit Card">Credit Card</option>
                <option value="Debit Card">Debit Card</option>
                <option value="Bank Wire">Bank Wire</option>
                <option value="Paypal">Paypal</option>
                <option value="ATM">ATM</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Device Type</label>
              <select className="form-select" value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
                <option value="Mobile">Mobile</option>
                <option value="Desktop">Desktop</option>
                <option value="Tablet">Tablet</option>
                <option value="ATM Machine">ATM Machine</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Location</label>
              <input className="form-input" value={location} onChange={(e) => setLocation(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Transaction Time</label>
              <input type="datetime-local" className="form-input" value={transactionTime} onChange={(e) => setTransactionTime(e.target.value)} required />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={persistToLedger}
                onChange={(e) => setPersistToLedger(e.target.checked)}
              />
              Save transaction & fraud case to MySQL ledger (unchecked = preview only)
            </label>
            <button type="submit" disabled={evaluating} className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '10px 24px' }}>
              {evaluating ? 'Scoring...' : 'Run Real-Time Analysis'}
            </button>
          </div>
        </form>

        {evaluationResult && (
          <div style={{ marginTop: '24px' }}>
            <FraudAnalysisCard fraudCase={evaluationResult} onRescored={(u) => setEvaluationResult(u)} />
          </div>
        )}
      </div>

      {/* Live Stream Table */}
      <div className="dashboard-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h4 style={{ fontSize: '15px', fontWeight: '700', textTransform: 'uppercase', margin: 0 }}>
            📡 Latest Scored Transaction Stream
          </h4>
        </div>

        {loading && !snapshot ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading monitoring stream...</div>
        ) : (snapshot?.feed || []).length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>No transactions found in the monitoring stream.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px 18px' }}>Txn ID</th>
                  <th style={{ padding: '12px 18px' }}>Customer</th>
                  <th style={{ padding: '12px 18px' }}>Amount</th>
                  <th style={{ padding: '12px 18px' }}>Merchant / Location</th>
                  <th style={{ padding: '12px 18px' }}>Time</th>
                  <th style={{ padding: '12px 18px' }}>Scoring</th>
                  <th style={{ padding: '12px 18px' }}>Risk Level</th>
                  <th style={{ padding: '12px 18px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {(snapshot?.feed || []).map(({ transaction: t, fraudCase: fc }) => (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '12px 18px', fontWeight: '700' }}>
                      <Link to={`/investigation/${t.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                        {t.transactionId}
                      </Link>
                    </td>
                    <td style={{ padding: '12px 18px' }}>
                      <div>{t.customerName}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.customerId}</div>
                    </td>
                    <td style={{ padding: '12px 18px', fontWeight: '600' }}>{formatAmount(t.amount)}</td>
                    <td style={{ padding: '12px 18px' }}>
                      <div>{t.merchantName}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.location} • {t.deviceType}</div>
                    </td>
                    <td style={{ padding: '12px 18px', color: 'var(--text-secondary)' }}>{formatTimestamp(t.transactionTime)}</td>
                    <td style={{ padding: '12px 18px', fontSize: '12px' }}>
                      {fc?.scoringSource === 'ML_ENGINE' && fc?.fraudProbability != null ? (
                        <div>
                          <strong style={{ color: fc.predictedFraudClass === 1 ? 'var(--danger)' : 'var(--success)' }}>
                            {fc.predictedFraudClass === 1 ? 'FRAUD' : 'GENUINE'} ({(fc.fraudProbability * 100).toFixed(1)}%)
                          </strong>
                          <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>Score: {Number(fc.riskScore).toFixed(1)}</div>
                        </div>
                      ) : fc ? (
                        <span style={{ color: 'var(--warning)' }}>Fallback ({Number(fc.riskScore).toFixed(1)})</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>Pending</span>
                      )}
                    </td>
                    <td style={{ padding: '12px 18px', fontWeight: '700', color: fc?.riskLevel === 'CRITICAL' || fc?.riskLevel === 'HIGH' ? 'var(--danger)' : 'var(--text-primary)' }}>
                      {fc?.riskLevel || 'N/A'}
                    </td>
                    <td style={{ padding: '12px 18px', textAlign: 'right' }}>
                      <Link to={`/investigation/${t.transactionId}`} className="logout-btn" style={{ textDecoration: 'none', padding: '5px 12px', fontSize: '12px', color: 'var(--primary)' }}>
                        Investigate →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default RealTimeMonitoring;
