import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const FraudAlerts = () => {
  const { showToast } = useToast();
  const { user } = useAuth();

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const size = 10;

  // Search & filter state
  const [search, setSearch] = useState('');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState('date');
  const [direction, setDirection] = useState('DESC');

  const [activeAnalysts, setActiveAnalysts] = useState([]);

  useEffect(() => {
    const fetchActiveAnalysts = async () => {
      if (user?.role === 'ROLE_ADMIN') {
        try {
          const response = await api.get('/admin/analysts');
          if (response.data?.success) {
            setActiveAnalysts((response.data.data || []).filter(a => a.active));
          }
        } catch (error) {
          console.error('Failed to load active analysts', error);
        }
      }
    };
    fetchActiveAnalysts();
  }, [user]);

  const handleAssignAnalyst = async (caseId, analystId, currentAssigned) => {
    if (!caseId) return;
    try {
      if (!analystId) {
        showToast('Please select a valid Analyst for assignment.', 'warning');
        return;
      }
      const isReassign = !!currentAssigned;
      const endpoint = `/admin/cases/${caseId}/${isReassign ? 'reassign' : 'assign'}`;
      const response = isReassign
        ? await api.put(endpoint, { analystId })
        : await api.post(endpoint, { analystId });
      if (response.data?.success) {
        showToast(`Case successfully ${isReassign ? 'reassigned' : 'assigned'}.`, 'success');
        fetchAlerts();
      }
    } catch (error) {
      console.error('Failed to assign case', error);
      showToast('Error setting case assignment.', 'error');
    }
  };

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        size,
        sortBy,
        direction,
      };

      if (search.trim()) params.search = search.trim();
      if (riskLevel !== 'ALL') params.riskLevel = riskLevel;
      if (status !== 'ALL') params.status = status;

      const endpoint = user?.role === 'ROLE_ADMIN' ? '/admin/fraud-alerts' : '/analyst/alerts';
      const response = await api.get(endpoint, { params });
      if (response.data?.success) {
        const pageData = response.data.data;
        setAlerts(pageData.content || []);
        setTotalPages(pageData.totalPages || 0);
        setTotalElements(pageData.totalElements || 0);
      }
    } catch (error) {
      console.error('Failed to load fraud alerts', error);
      showToast('Error loading active fraud alerts.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, riskLevel, status, sortBy, direction, user, showToast]);

  useEffect(() => {
    fetchAlerts();
  }, [page, sortBy, direction, fetchAlerts]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    fetchAlerts();
  };

  const handleReset = () => {
    setSearch('');
    setRiskLevel('ALL');
    setStatus('ALL');
    setSortBy('date');
    setDirection('DESC');
    setPage(0);
  };

  const formatAmount = (amt) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  const formatTimestamp = (timeStr) => {
    if (!timeStr) return '';
    const dateObj = new Date(timeStr);
    return dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Active Fraud Alerts</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Evaluate flagged transactions and monitor active security case investigations. Total active: {totalElements}
        </p>
      </div>

      {/* Advanced Filter Panel */}
      <div className="dashboard-panel" style={{ marginBottom: '24px', padding: '20px' }}>
        <form onSubmit={handleSearchSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Search Transaction / Customer</label>
              <input
                type="text"
                className="form-input"
                placeholder="TXN-xxx or Customer Name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Risk Level</label>
              <select
                className="form-select"
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value)}
              >
                <option value="ALL">All Levels</option>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Case Status</label>
              <select
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="SUSPICIOUS">SUSPICIOUS</option>
                <option value="UNDER_INVESTIGATION">UNDER_INVESTIGATION</option>
                <option value="CONFIRMED_FRAUD">CONFIRMED_FRAUD</option>
                <option value="LEGITIMATE">LEGITIMATE</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Sort By</label>
              <select
                className="form-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="date">Date & Time</option>
                <option value="riskScore">Risk Score</option>
                <option value="amount">Amount</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Direction</label>
              <select
                className="form-select"
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
              >
                <option value="DESC">Descending</option>
                <option value="ASC">Ascending</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button type="button" onClick={handleReset} className="logout-btn" style={{ border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              Reset
            </button>
            <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '10px 24px' }}>
              Filter Alerts
            </button>
          </div>
        </form>
      </div>

      {/* Alerts Table */}
      <div className="dashboard-panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Retrieving fraud alerts queue...
          </div>
        ) : alerts.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No flagged transactions matched the current filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Alert ID</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Account Info</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Type</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Amount</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>ML Prediction</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Risk Index</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Risk Level</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Status</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Assigned Analyst</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((c) => {
                  const isHighOrCritical = c.riskLevel === 'HIGH' || c.riskLevel === 'CRITICAL';
                  return (
                    <tr 
                      key={c.id} 
                      style={{ 
                        borderBottom: '1px solid var(--border-color)',
                        background: isHighOrCritical ? 'rgba(239, 68, 68, 0.02)' : 'none',
                        transition: 'background 0.2s' 
                      }} 
                      className="table-row-hover"
                    >
                      <td style={{ padding: '16px 24px', fontWeight: '700' }}>
                        <Link to={`/investigation/${c.transaction.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                          {c.transaction.transactionId}
                        </Link>
                      </td>
                      <td style={{ padding: '16px 24px' }}>
                        <div style={{ fontWeight: '500', color: isHighOrCritical ? '#f87171' : 'inherit' }}>{c.transaction.customerName}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>ID: {c.transaction.customerId}</div>
                      </td>
                      <td style={{ padding: '16px 24px' }}>{c.transaction.transactionType}</td>
                      <td style={{ padding: '16px 24px', fontWeight: '600' }}>{formatAmount(c.transaction.amount)}</td>
                      <td style={{ padding: '16px 24px', fontSize: '12px' }}>
                        {c.scoringSource === 'ML_ENGINE' && c.fraudProbability != null ? (
                          <div>
                            <span style={{
                              fontWeight: '700',
                              color: c.predictedFraudClass === 1 ? 'var(--danger)' : 'var(--success)'
                            }}>
                              {c.predictedFraudClass === 1 ? 'FRAUD' : 'GENUINE'} ({(c.fraudProbability * 100).toFixed(1)}%)
                            </span>
                            <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{c.modelName}</div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '11px', color: 'var(--warning)' }}>Fallback Rule</span>
                        )}
                      </td>
                      <td style={{ 
                        padding: '16px 24px', 
                        fontWeight: '800', 
                        color: c.riskLevel === 'CRITICAL' ? '#f87171' : c.riskLevel === 'HIGH' ? '#ef4444' : '#f59e0b' 
                      }}>
                        {Number(c.riskScore || 0).toFixed(1)}
                      </td>
                      <td style={{ padding: '16px 24px' }}>
                        <span style={{
                          display: 'inline-block',
                          fontSize: '11px',
                          fontWeight: '800',
                          padding: '3px 10px',
                          borderRadius: '4px',
                          background: c.riskLevel === 'CRITICAL' ? 'rgba(127,29,29,0.3)' : c.riskLevel === 'HIGH' ? 'rgba(239,68,68,0.15)' : c.riskLevel === 'MEDIUM' ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)',
                          color: c.riskLevel === 'CRITICAL' ? '#f87171' : c.riskLevel === 'HIGH' ? '#ef4444' : c.riskLevel === 'MEDIUM' ? '#f59e0b' : '#10b981',
                          border: c.riskLevel === 'CRITICAL' ? '1px solid rgba(127,29,29,0.5)' : c.riskLevel === 'HIGH' ? '1px solid rgba(239,68,68,0.25)' : c.riskLevel === 'MEDIUM' ? '1px solid rgba(245,158,11,0.25)' : '1px solid rgba(16,185,129,0.25)'
                        }}>
                          {c.riskLevel}
                        </span>
                      </td>
                      <td style={{ padding: '16px 24px' }}>
                        <span style={{
                          display: 'inline-block',
                          fontSize: '11px',
                          fontWeight: '700',
                          padding: '2px 8px',
                          borderRadius: '99px',
                          background: c.status === 'SUSPICIOUS' ? 'rgba(245, 158, 11, 0.12)' : c.status === 'UNDER_INVESTIGATION' ? 'rgba(59, 130, 246, 0.12)' : c.status === 'CONFIRMED_FRAUD' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                          color: c.status === 'SUSPICIOUS' ? 'var(--warning)' : c.status === 'UNDER_INVESTIGATION' ? '#3b82f6' : c.status === 'CONFIRMED_FRAUD' ? 'var(--danger)' : 'var(--success)',
                          border: c.status === 'SUSPICIOUS' ? '1px solid rgba(245, 158, 11, 0.2)' : c.status === 'UNDER_INVESTIGATION' ? '1px solid rgba(59, 130, 246, 0.2)' : c.status === 'CONFIRMED_FRAUD' ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid rgba(16, 185, 129, 0.2)'
                        }}>
                          {c.status}
                        </span>
                      </td>
                      <td style={{ padding: '16px 24px' }}>
                        {user?.role === 'ROLE_ADMIN' ? (
                          <select
                            className="form-select"
                            style={{ fontSize: '12px', padding: '4px 8px', width: 'auto', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                            value={c.assignedAnalyst?.id || ''}
                            onChange={(e) => handleAssignAnalyst(c.id, e.target.value, c.assignedAnalyst)}
                          >
                            <option value="">-- Unassigned --</option>
                            {activeAnalysts.map(anl => (
                              <option key={anl.id} value={anl.id}>
                                {anl.fullName} (ANL-{anl.id})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span style={{ fontWeight: '500' }}>
                            {c.assignedAnalyst?.fullName || 'Unassigned'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                        <Link to={`/investigation/${c.transaction.transactionId}`} className="btn-primary" style={{ textDecoration: 'none', padding: '6px 14px', fontSize: '13px', marginTop: 0 }}>
                          Investigate
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderTop: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.01)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Alerts {page * size + 1} - {Math.min((page + 1) * size, totalElements)} of {totalElements}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
                className="logout-btn"
                style={{ padding: '8px 16px', opacity: page === 0 ? 0.5 : 1, cursor: page === 0 ? 'not-allowed' : 'pointer' }}
              >
                Previous
              </button>
              <button
                disabled={page === totalPages - 1}
                onClick={() => setPage(page + 1)}
                className="logout-btn"
                style={{ padding: '8px 16px', opacity: page === totalPages - 1 ? 0.5 : 1, cursor: page === totalPages - 1 ? 'not-allowed' : 'pointer' }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FraudAlerts;
