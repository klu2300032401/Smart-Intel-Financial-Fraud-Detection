import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Transactions = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const size = 10; // Page size

  // Filters State
  const [transactionId, setTransactionId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');

  // Fetch Transactions
  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        size,
      };

      if (transactionId.trim()) params.transactionId = transactionId.trim();
      if (customerName.trim()) params.customerName = customerName.trim();
      if (merchantName.trim()) params.merchantName = merchantName.trim();
      if (minAmount) params.minAmount = minAmount;
      if (maxAmount) params.maxAmount = maxAmount;
      if (paymentMethod) params.paymentMethod = paymentMethod;
      if (location.trim()) params.location = location.trim();
      if (date) params.date = date;

      const response = await api.get('/transactions', { params });
      if (response.data?.success) {
        const pageData = response.data.data;
        setTransactions(pageData.content || []);
        setTotalPages(pageData.totalPages || 0);
        setTotalElements(pageData.totalElements || 0);
      }
    } catch (error) {
      console.error('Failed to retrieve transactions', error);
      showToast('Error loading transaction history.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, transactionId, customerName, merchantName, minAmount, maxAmount, paymentMethod, location, date, showToast]);

  useEffect(() => {
    fetchTransactions();
  }, [page, fetchTransactions]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0); // Reset page to 0 on new search
    fetchTransactions();
  };

  const handleReset = () => {
    setTransactionId('');
    setCustomerName('');
    setMerchantName('');
    setMinAmount('');
    setMaxAmount('');
    setPaymentMethod('');
    setLocation('');
    setDate('');
    setPage(0);
  };

  const handleDelete = async (id, txnId) => {
    if (!window.confirm(`Are you sure you want to permanently delete transaction ${txnId}?`)) {
      return;
    }

    try {
      const response = await api.delete(`/transactions/${id}`);
      if (response.data?.success) {
        showToast(`Transaction ${txnId} deleted successfully.`, 'success');
        fetchTransactions();
      }
    } catch (error) {
      console.error('Delete transaction failed', error);
      showToast(error.response?.data?.message || 'Unauthorized delete request.', 'error');
    }
  };

  const formatAmount = (amt) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt);
  };

  const formatTimestamp = (timeStr) => {
    if (!timeStr) return '';
    const dateObj = new Date(timeStr);
    return dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isAdmin = user?.role === 'ROLE_ADMIN';

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Transaction Ledger</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            System contains {totalElements} monitored transaction records.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <Link to="/transactions/upload" className="btn-primary" style={{ textDecoration: 'none', background: '#059669', marginTop: 0, padding: '10px 18px' }}>
            📤 Upload CSV
          </Link>
          <Link to="/transactions/add" className="btn-primary" style={{ textDecoration: 'none', marginTop: 0, padding: '10px 18px' }}>
            ＋ Add Transaction
          </Link>
        </div>
      </div>

      {/* Advanced Filters Panel */}
      <div className="dashboard-panel" style={{ marginBottom: '24px', padding: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          🔍 Advanced Search Filters
        </h3>
        <form onSubmit={handleSearchSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Transaction ID</label>
              <input
                type="text"
                className="form-input"
                placeholder="TXN-827F38"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Customer Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="Alice Vance"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Merchant</label>
              <input
                type="text"
                className="form-input"
                placeholder="Apex Electronics"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Min Amount ($)</label>
              <input
                type="number"
                step="0.01"
                className="form-input"
                placeholder="0"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Max Amount ($)</label>
              <input
                type="number"
                step="0.01"
                className="form-input"
                placeholder="10000"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Payment Method</label>
              <select
                className="form-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="">All Methods</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Debit Card">Debit Card</option>
                <option value="Bank Wire">Bank Wire</option>
                <option value="Paypal">Paypal</option>
                <option value="ATM">ATM</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Location</label>
              <input
                type="text"
                className="form-input"
                placeholder="New York, US"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Transaction Date</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button type="button" onClick={handleReset} className="logout-btn" style={{ border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              Reset Filters
            </button>
            <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '10px 24px' }}>
              Search Records
            </button>
          </div>
        </form>
      </div>

      {/* Ledger Table */}
      <div className="dashboard-panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Retrieving ledger transactions...
          </div>
        ) : transactions.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No transaction records matched the filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Transaction ID</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Customer</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Amount</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Merchant</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Method</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Location</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Date & Time</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600' }}>Status</th>
                  <th style={{ padding: '16px 24px', fontWeight: '600', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((txn) => (
                  <tr key={txn.id} style={{ borderBottom: '1px solid var(--border-color)', transition: 'background 0.2s' }} className="table-row-hover">
                    <td style={{ padding: '16px 24px', fontWeight: '600' }}>
                      <Link to={`/transactions/details/${txn.id}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                        {txn.transactionId}
                      </Link>
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                      <div style={{ fontWeight: '500' }}>{txn.customerName}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{txn.customerId}</div>
                    </td>
                    <td style={{ padding: '16px 24px', fontWeight: '600' }}>{formatAmount(txn.amount)}</td>
                    <td style={{ padding: '16px 24px' }}>
                      <div>{txn.merchantName}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{txn.merchantCategory}</div>
                    </td>
                    <td style={{ padding: '16px 24px' }}>{txn.paymentMethod}</td>
                    <td style={{ padding: '16px 24px' }}>{txn.location}</td>
                    <td style={{ padding: '16px 24px', color: 'var(--text-secondary)' }}>{formatTimestamp(txn.transactionTime)}</td>
                    <td style={{ padding: '16px 24px' }}>
                      <span style={{
                        display: 'inline-block',
                        fontSize: '11px',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '99px',
                        background: txn.status === 'PENDING' ? 'rgba(245, 158, 11, 0.15)' : txn.status === 'GENUINE' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: txn.status === 'PENDING' ? 'var(--warning)' : txn.status === 'GENUINE' ? 'var(--success)' : 'var(--danger)',
                        border: txn.status === 'PENDING' ? '1px solid rgba(245, 158, 11, 0.25)' : txn.status === 'GENUINE' ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(239, 68, 68, 0.25)'
                      }}>
                        {txn.status}
                      </span>
                    </td>
                    <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <Link to={`/transactions/edit/${txn.id}`} className="logout-btn" style={{ textDecoration: 'none', padding: '6px 12px', borderColor: 'rgba(255,255,255,0.1)', color: 'var(--text-primary)' }}>
                          Edit
                        </Link>
                        {isAdmin && (
                          <button
                            onClick={() => handleDelete(txn.id, txn.transactionId)}
                            className="logout-btn"
                            style={{ padding: '6px 12px' }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderTop: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.01)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Page {page + 1} of {totalPages}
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
      
      {/* Dynamic inline styles for table row hover */}
      {typeof document !== 'undefined' && !document.getElementById('txn-table-styles') && (
        <style id="txn-table-styles">
          {`
            .table-row-hover:hover {
              background: rgba(255, 255, 255, 0.02) !important;
            }
          `}
        </style>
      )}
    </div>
  );
};

export default Transactions;
