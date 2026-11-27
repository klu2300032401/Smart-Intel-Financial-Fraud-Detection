import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const FraudCases = () => {
  const { showToast } = useToast();

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [statusTab, setStatusTab] = useState('ALL');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [search, setSearch] = useState('');

  const fetchCases = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 10, sortBy: 'date', direction: 'DESC' };
      if (statusTab !== 'ALL') params.status = statusTab;
      if (riskLevel !== 'ALL') params.riskLevel = riskLevel;
      if (search.trim()) params.search = search.trim();

      const response = await api.get('/analyst/alerts', { params });
      if (response.data?.success) {
        const pageData = response.data.data;
        setCases(pageData.content || []);
        setTotalPages(pageData.totalPages || 0);
        setTotalElements(pageData.totalElements || 0);
      }
    } catch (error) {
      console.error('Failed to load fraud cases', error);
      showToast('Error loading assigned fraud cases.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, statusTab, riskLevel, search, showToast]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  const handleStatusChange = async (caseId, newStatus) => {
    setUpdatingId(caseId);
    try {
      const response = await api.put(`/analyst/cases/${caseId}/status`, { status: newStatus });
      if (response.data?.success) {
        showToast(`Case CASE-${caseId} updated to ${newStatus}.`, 'success');
        fetchCases();
      }
    } catch (error) {
      console.error('Status update failed', error);
      showToast(error.response?.data?.message || 'Failed to update case status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const formatAmount = (amt) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt || 0);
  const formatTimestamp = (ts) => {
    if (!ts) return 'N/A';
    const d = new Date(ts);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '4px' }}>Assigned Fraud Cases Workbench</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>
          Manage investigation lifecycle across your assigned fraud cases ({totalElements} total matching).
        </p>
      </div>

      {/* Status Tabs & Search */}
      <div className="dashboard-panel" style={{ padding: '20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
          {['ALL', 'SUSPICIOUS', 'UNDER_INVESTIGATION', 'CONFIRMED_FRAUD', 'LEGITIMATE'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => { setStatusTab(st); setPage(0); }}
              className="logout-btn"
              style={{
                padding: '7px 14px',
                background: statusTab === st ? 'var(--primary)' : 'rgba(255,255,255,0.02)',
                color: statusTab === st ? '#fff' : 'var(--text-secondary)',
                border: '1px solid var(--border-color)',
                fontWeight: statusTab === st ? '700' : '500',
                fontSize: '12px',
              }}
            >
              {st === 'ALL' ? 'All Cases' : st.replace('_', ' ')}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); setPage(0); fetchCases(); }} style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Search by Transaction ID, Customer, or Merchant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flexGrow: 1, minWidth: '220px', padding: '8px 14px' }}
          />
          <select
            className="form-select"
            value={riskLevel}
            onChange={(e) => { setRiskLevel(e.target.value); setPage(0); }}
            style={{ width: '160px', padding: '8px 12px' }}
          >
            <option value="ALL">All Risk Levels</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '8px 20px', fontSize: '13px' }}>
            Filter Cases
          </button>
        </form>
      </div>

      {/* Cases Table */}
      <div className="dashboard-panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading assigned cases...</div>
        ) : cases.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No fraud cases assigned matching your filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '14px 18px' }}>Case ID</th>
                  <th style={{ padding: '14px 18px' }}>Transaction</th>
                  <th style={{ padding: '14px 18px' }}>Customer</th>
                  <th style={{ padding: '14px 18px' }}>Amount</th>
                  <th style={{ padding: '14px 18px' }}>Risk / ML</th>
                  <th style={{ padding: '14px 18px' }}>Status</th>
                  <th style={{ padding: '14px 18px' }}>Updated</th>
                  <th style={{ padding: '14px 18px', textAlign: 'right' }}>Workflow Actions</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => {
                  const txn = c.transaction || {};
                  return (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '14px 18px', fontWeight: '700' }}>CASE-{c.id}</td>
                      <td style={{ padding: '14px 18px', fontWeight: '600' }}>
                        <Link to={`/investigation/${txn.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                          {txn.transactionId}
                        </Link>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{txn.merchantName}</div>
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <div>{txn.customerName}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{txn.customerId}</div>
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: '600' }}>{formatAmount(txn.amount)}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <strong style={{ color: c.riskLevel === 'CRITICAL' || c.riskLevel === 'HIGH' ? 'var(--danger)' : 'var(--warning)' }}>
                          {Number(c.riskScore || 0).toFixed(1)} ({c.riskLevel})
                        </strong>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {c.scoringSource === 'ML_ENGINE' && c.fraudProbability != null
                            ? `${c.modelName}: ${(c.fraudProbability * 100).toFixed(1)}% prob`
                            : 'Heuristic Fallback'}
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: '700' }}>{c.status}</td>
                      <td style={{ padding: '14px 18px', color: 'var(--text-secondary)', fontSize: '12px' }}>{formatTimestamp(c.updatedAt)}</td>
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {c.status === 'SUSPICIOUS' && (
                            <button
                              type="button"
                              disabled={updatingId === c.id}
                              onClick={() => handleStatusChange(c.id, 'UNDER_INVESTIGATION')}
                              className="logout-btn"
                              style={{ padding: '5px 10px', fontSize: '11px', color: '#60a5fa', borderColor: 'rgba(59,130,246,0.4)' }}
                            >
                              Start Review
                            </button>
                          )}
                          {c.status === 'UNDER_INVESTIGATION' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === c.id}
                                onClick={() => handleStatusChange(c.id, 'CONFIRMED_FRAUD')}
                                className="logout-btn"
                                style={{ padding: '5px 10px', fontSize: '11px', color: '#f87171', borderColor: 'rgba(239,68,68,0.4)' }}
                              >
                                Confirm Fraud
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === c.id}
                                onClick={() => handleStatusChange(c.id, 'LEGITIMATE')}
                                className="logout-btn"
                                style={{ padding: '5px 10px', fontSize: '11px', color: '#34d399', borderColor: 'rgba(16,185,129,0.4)' }}
                              >
                                Legitimate
                              </button>
                            </>
                          )}
                          <Link
                            to={`/investigation/${txn.transactionId}`}
                            className="btn-primary"
                            style={{ textDecoration: 'none', padding: '5px 12px', fontSize: '11px', marginTop: 0, width: 'auto' }}
                          >
                            Details →
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderTop: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Page {page + 1} of {totalPages}</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="logout-btn" style={{ padding: '6px 14px' }}>Previous</button>
              <button disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)} className="logout-btn" style={{ padding: '6px 14px' }}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FraudCases;
