import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const CustomerBehavior = () => {
  const { showToast } = useToast();

  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchDetail = useCallback(async (customerId) => {
    if (!customerId) return;
    setSelectedCustomerId(customerId);
    setLoadingDetail(true);
    try {
      const response = await api.get(`/analyst/customer-behavior/${encodeURIComponent(customerId)}`);
      if (response.data?.success) {
        setDetail(response.data.data);
      }
    } catch (error) {
      console.error('Failed to load customer detail', error);
      showToast('Unable to load customer behaviour details.', 'error');
    } finally {
      setLoadingDetail(false);
    }
  }, [showToast]);

  const fetchCustomers = useCallback(async (query = '') => {
    setLoadingList(true);
    try {
      const params = query.trim() ? { search: query.trim() } : {};
      const response = await api.get('/analyst/customer-behavior', { params });
      if (response.data?.success) {
        const list = response.data.data || [];
        setCustomers(list);
        if (list.length > 0) {
          fetchDetail(list[0].customerId);
        } else {
          setDetail(null);
          setSelectedCustomerId(null);
        }
      }
    } catch (error) {
      console.error('Failed to load customer behaviour profiles', error);
      showToast('Error loading customer behaviour profiles.', 'error');
    } finally {
      setLoadingList(false);
    }
  }, [fetchDetail, showToast]);

  useEffect(() => {
    fetchCustomers('');
  }, [fetchCustomers]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCustomers(search);
  };

  const formatAmount = (amt) => {
    if (amt === null || amt === undefined) return '$0.00';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  const formatTimestamp = (timeStr) => {
    if (!timeStr) return 'N/A';
    const d = new Date(timeStr);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  const renderDistBars = (distMap, color) => {
    const entries = Object.entries(distMap || {}).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      return <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No records</div>;
    }
    const max = Math.max(...entries.map(([, v]) => v), 1);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {entries.map(([label, count]) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
            <div style={{ width: '105px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={label}>
              {label}
            </div>
            <div style={{ flexGrow: 1, background: 'rgba(255,255,255,0.04)', height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${(count / max) * 100}%`, background: color, height: '100%' }} />
            </div>
            <div style={{ width: '24px', textAlign: 'right', fontWeight: '600' }}>{count}</div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '4px' }}>Customer Behavior Analysis</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>
            Inspect historical spending patterns, frequencies, locations, devices, and travel context from real transaction history.
          </p>
        </div>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Search Customer ID or Name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '240px', padding: '8px 14px' }}
          />
          <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '8px 18px', fontSize: '13px' }}>
            Search
          </button>
        </form>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) 2fr', gap: '24px', alignItems: 'start' }}>
        {/* Left: Customer Directory */}
        <div className="dashboard-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', margin: 0 }}>
              Customers ({customers.length})
            </h4>
          </div>

          {loadingList ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '24px', textAlign: 'center' }}>
              Loading customer profiles...
            </div>
          ) : customers.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '24px', textAlign: 'center' }}>
              No customer records matched your search.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '640px', overflowY: 'auto', paddingRight: '4px' }}>
              {customers.map((c) => {
                const isSelected = c.customerId === selectedCustomerId;
                return (
                  <button
                    key={c.customerId}
                    type="button"
                    onClick={() => fetchDetail(c.customerId)}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                      background: isSelected ? 'rgba(59,130,246,0.12)' : 'rgba(255,255,255,0.02)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <strong style={{ fontSize: '14px' }}>{c.customerName}</strong>
                      <span style={{
                        fontSize: '10px',
                        fontWeight: '700',
                        padding: '2px 7px',
                        borderRadius: '99px',
                        background: c.hasSufficientHistory ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
                        color: c.hasSufficientHistory ? 'var(--success)' : 'var(--warning)',
                      }}>
                        {c.transactionCount} txns
                      </span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      {c.customerId} • Avg {formatAmount(c.averageAmount)}
                    </div>
                    <div style={{ fontSize: '11px', color: c.flaggedCount > 0 ? '#f87171' : 'var(--text-muted)' }}>
                      {c.flaggedCount > 0 ? `⚠️ ${c.flaggedCount} flagged alert(s)` : 'No flagged alerts'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Customer Behavioural Profile */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {loadingDetail ? (
            <div className="dashboard-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              Analyzing customer transaction history...
            </div>
          ) : !detail ? (
            <div className="dashboard-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              Select a customer to view behavioural patterns and transaction history.
            </div>
          ) : (
            <>
              {/* Profile KPIs */}
              <div className="dashboard-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
                  <div>
                    <h3 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>{detail.customerName}</h3>
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Customer ID: {detail.customerId}</span>
                  </div>
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    padding: '4px 12px',
                    borderRadius: '99px',
                    background: detail.hasSufficientHistory ? 'rgba(59,130,246,0.14)' : 'rgba(245,158,11,0.14)',
                    color: detail.hasSufficientHistory ? '#60a5fa' : 'var(--warning)',
                    border: detail.hasSufficientHistory ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(245,158,11,0.3)',
                  }}>
                    {detail.historyStatus} ({detail.transactionCount} recorded txns)
                  </span>
                </div>

                {!detail.hasSufficientHistory && (
                  <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', padding: '10px 14px', borderRadius: '8px', fontSize: '12.5px', color: '#fcd34d', marginBottom: '16px' }}>
                    Limited historical baseline ({detail.transactionCount} transaction(s)). Behavioural comparisons should be interpreted conservatively without inventing history.
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '18px' }}>
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Average Spend</div>
                    <strong style={{ fontSize: '17px' }}>{formatAmount(detail.averageAmount)}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Total Spend</div>
                    <strong style={{ fontSize: '17px', color: 'var(--success)' }}>{formatAmount(detail.totalAmount)}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Spend Range</div>
                    <strong style={{ fontSize: '14px' }}>{formatAmount(detail.minAmount)} – {formatAmount(detail.maxAmount)}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>24h Frequency (Latest)</div>
                    <strong style={{ fontSize: '17px' }}>{detail.latestBehaviourContext?.transactions_last_24h ?? 0} prior</strong>
                  </div>
                </div>

                {detail.latestBehaviourContext?.summary_note && (
                  <div style={{ padding: '10px 14px', background: 'rgba(59,130,246,0.07)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: '8px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Latest Contextual Assessment: </strong>
                    {detail.latestBehaviourContext.summary_note}
                  </div>
                )}
              </div>

              {/* Behavioural Distributions */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                <div className="dashboard-panel" style={{ padding: '18px' }}>
                  <h5 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>Merchant Categories</h5>
                  {renderDistBars(detail.categoryDistribution, '#06b6d4')}
                </div>
                <div className="dashboard-panel" style={{ padding: '18px' }}>
                  <h5 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>Payment Methods</h5>
                  {renderDistBars(detail.paymentMethodDistribution, '#a855f7')}
                </div>
                <div className="dashboard-panel" style={{ padding: '18px' }}>
                  <h5 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>Locations</h5>
                  {renderDistBars(detail.locationDistribution, '#3b82f6')}
                </div>
                <div className="dashboard-panel" style={{ padding: '18px' }}>
                  <h5 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>Devices</h5>
                  {renderDistBars(detail.deviceDistribution, '#10b981')}
                </div>
              </div>

              {/* Customer Transaction History */}
              <div className="dashboard-panel" style={{ padding: '20px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '14px' }}>
                  Transaction History ({detail.transactions?.length || 0})
                </h4>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)' }}>
                        <th style={{ padding: '10px 8px' }}>Txn ID</th>
                        <th style={{ padding: '10px 8px' }}>Time</th>
                        <th style={{ padding: '10px 8px' }}>Merchant</th>
                        <th style={{ padding: '10px 8px' }}>Amount</th>
                        <th style={{ padding: '10px 8px' }}>Location</th>
                        <th style={{ padding: '10px 8px' }}>Device / Method</th>
                        <th style={{ padding: '10px 8px' }}>Risk</th>
                        <th style={{ padding: '10px 8px' }}>Case</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.transactions || []).map(({ transaction: t, fraudCase: fc }) => (
                        <tr key={t.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '10px 8px', fontWeight: '700' }}>
                            <Link to={`/transactions/details/${t.id}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                              {t.transactionId}
                            </Link>
                          </td>
                          <td style={{ padding: '10px 8px', color: 'var(--text-secondary)' }}>{formatTimestamp(t.transactionTime)}</td>
                          <td style={{ padding: '10px 8px' }}>{t.merchantName} ({t.merchantCategory})</td>
                          <td style={{ padding: '10px 8px', fontWeight: '600' }}>{formatAmount(t.amount)}</td>
                          <td style={{ padding: '10px 8px' }}>{t.location}</td>
                          <td style={{ padding: '10px 8px' }}>{t.deviceType} / {t.paymentMethod}</td>
                          <td style={{ padding: '10px 8px', fontWeight: '700', color: fc?.riskLevel === 'HIGH' || fc?.riskLevel === 'CRITICAL' ? 'var(--danger)' : 'var(--text-primary)' }}>
                            {fc ? `${Number(fc.riskScore).toFixed(1)} (${fc.riskLevel})` : 'Unscored'}
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            <Link to={`/investigation/${t.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '600' }}>
                              Inspect →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerBehavior;
