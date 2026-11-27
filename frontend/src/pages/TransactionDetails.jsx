import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import FraudAnalysisCard from '../components/FraudAnalysisCard';
import api from '../services/api';

const TransactionDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [transaction, setTransaction] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const [txnRes, analysisRes] = await Promise.all([
          api.get(`/transactions/${id}`),
          api.get(`/transactions/${id}/analysis`).catch(() => null),
        ]);
        if (txnRes.data?.success) {
          setTransaction(txnRes.data.data);
        }
        if (analysisRes?.data?.success) {
          setAnalysis(analysisRes.data.data);
        }
      } catch (error) {
        console.error('Failed to get transaction details', error);
        showToast('Error loading transaction details.', 'error');
        navigate('/transactions');
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [id, navigate, showToast]);

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to permanently delete transaction ${transaction?.transactionId}?`)) {
      return;
    }

    try {
      const response = await api.delete(`/transactions/${id}`);
      if (response.data?.success) {
        showToast(`Transaction ${transaction.transactionId} deleted successfully.`, 'success');
        navigate('/transactions');
      }
    } catch (error) {
      console.error('Failed to delete transaction', error);
      showToast('Unauthorized delete request.', 'error');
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

  if (loading) {
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>Loading ledger details...</div>;
  }

  if (!transaction) {
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>Record not found.</div>;
  }

  const isAdmin = user?.role === 'ROLE_ADMIN';

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <Link to="/transactions" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '14px', display: 'inline-block', marginBottom: '8px' }}>
            ← Back to Ledger
          </Link>
          <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Transaction {transaction.transactionId}</h2>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <Link to={`/investigation/${transaction.transactionId}`} className="logout-btn" style={{ textDecoration: 'none', padding: '10px 20px', borderColor: 'var(--primary)', color: 'var(--primary)' }}>
            🔍 Case Investigation
          </Link>
          <Link to={`/transactions/edit/${transaction.id}`} className="btn-primary" style={{ textDecoration: 'none', marginTop: 0, padding: '10px 20px' }}>
            ✏️ Edit Record
          </Link>
          {isAdmin && (
            <button onClick={handleDelete} className="logout-btn" style={{ padding: '10px 20px', borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              🗑️ Delete
            </button>
          )}
        </div>
      </div>

      <div className="dashboard-panel" style={{ padding: '32px' }}>
        {/* Core details */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px', borderBottom: '1px solid var(--border-color)', paddingBottom: '24px' }}>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>
              Transaction Amount
            </div>
            <div style={{ fontSize: '36px', fontWeight: '800', color: 'var(--text-primary)' }}>
              {formatAmount(transaction.amount)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px', textAlign: 'right' }}>
              Status
            </div>
            <span style={{
              display: 'inline-block',
              fontSize: '13px',
              fontWeight: '700',
              padding: '4px 12px',
              borderRadius: '99px',
              background: transaction.status === 'PENDING' ? 'rgba(245, 158, 11, 0.15)' : transaction.status === 'GENUINE' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: transaction.status === 'PENDING' ? 'var(--warning)' : transaction.status === 'GENUINE' ? 'var(--success)' : 'var(--danger)',
              border: transaction.status === 'PENDING' ? '1px solid rgba(245, 158, 11, 0.25)' : transaction.status === 'GENUINE' ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(239, 68, 68, 0.25)'
            }}>
              {transaction.status}
            </span>
          </div>
        </div>

        {/* Info Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '32px' }}>
          <div>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
              Customer Details
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Name: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.customerName}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>ID: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.customerId}</strong>
              </div>
            </div>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
              Merchant Information
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Merchant: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.merchantName}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Category: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.merchantCategory}</strong>
              </div>
            </div>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
              Technical Parameters
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Type: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.transactionType}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Payment Method: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.paymentMethod}</strong>
              </div>
            </div>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
              Terminal & Location
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Location: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.location}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Device: </span>
                <strong style={{ fontSize: '14px' }}>{transaction.deviceType}</strong>
              </div>
            </div>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
              Timestamp Details
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Event Time: </span>
                <strong style={{ fontSize: '14px' }}>{formatTimestamp(transaction.transactionTime)}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Audited: </span>
                <strong style={{ fontSize: '14px' }}>{formatTimestamp(transaction.createdAt)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {analysis && (
        <div style={{ marginTop: '24px' }}>
          <FraudAnalysisCard fraudCase={analysis} onRescored={(updated) => setAnalysis(updated)} />
        </div>
      )}
    </div>
  );
};

export default TransactionDetails;
