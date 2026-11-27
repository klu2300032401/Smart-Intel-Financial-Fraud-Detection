import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const AddTransaction = () => {
  const { id } = useParams(); // present if editing
  const navigate = useNavigate();
  const { showToast } = useToast();

  const isEdit = !!id;

  // Form fields state
  const [transactionId, setTransactionId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [amount, setAmount] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [merchantCategory, setMerchantCategory] = useState('');
  const [transactionType, setTransactionType] = useState('Purchase');
  const [paymentMethod, setPaymentMethod] = useState('Credit Card');
  const [deviceType, setDeviceType] = useState('Mobile');
  const [location, setLocation] = useState('');
  const [transactionTime, setTransactionTime] = useState('');
  const [status, setStatus] = useState('PENDING');

  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(isEdit);

  // Fetch transaction details if in Edit mode
  useEffect(() => {
    if (isEdit) {
      const fetchTransaction = async () => {
        try {
          const response = await api.get(`/transactions/${id}`);
          if (response.data?.success) {
            const t = response.data.data;
            setTransactionId(t.transactionId || '');
            setCustomerId(t.customerId || '');
            setCustomerName(t.customerName || '');
            setAmount(t.amount || '');
            setMerchantName(t.merchantName || '');
            setMerchantCategory(t.merchantCategory || '');
            setTransactionType(t.transactionType || 'Purchase');
            setPaymentMethod(t.paymentMethod || 'Credit Card');
            setDeviceType(t.deviceType || 'Mobile');
            setLocation(t.location || '');
            setStatus(t.status || 'PENDING');

            // Format LocalDateTime string to fit datetime-local input field (YYYY-MM-DDTHH:MM)
            if (t.transactionTime) {
              const dt = new Date(t.transactionTime);
              const tzOffset = dt.getTimezoneOffset() * 60000; // offset in milliseconds
              const localISOTime = (new Date(dt - tzOffset)).toISOString().slice(0, 16);
              setTransactionTime(localISOTime);
            }
          }
        } catch (error) {
          console.error('Failed to load transaction details', error);
          showToast('Error loading transaction details.', 'error');
          navigate('/transactions');
        } finally {
          setLoading(false);
        }
      };

      fetchTransaction();
    }
  }, [id, isEdit, navigate, showToast]);

  const validate = () => {
    if (!customerId.trim()) {
      showToast('Customer ID is required.', 'warning');
      return false;
    }
    if (!customerName.trim()) {
      showToast('Customer Name is required.', 'warning');
      return false;
    }
    if (!amount || parseFloat(amount) <= 0) {
      showToast('Amount must be a positive decimal value.', 'warning');
      return false;
    }
    if (!merchantName.trim()) {
      showToast('Merchant Name is required.', 'warning');
      return false;
    }
    if (!merchantCategory.trim()) {
      showToast('Merchant Category is required.', 'warning');
      return false;
    }
    if (!location.trim()) {
      showToast('Transaction Location is required.', 'warning');
      return false;
    }
    if (!transactionTime) {
      showToast('Transaction Date & Time is required.', 'warning');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        customerId: customerId.trim(),
        customerName: customerName.trim(),
        amount: parseFloat(amount),
        merchantName: merchantName.trim(),
        merchantCategory: merchantCategory.trim(),
        transactionType,
        paymentMethod,
        deviceType,
        location: location.trim(),
        transactionTime: new Date(transactionTime).toISOString().slice(0, 19),
        status,
      };

      if (!isEdit && transactionId.trim()) {
        payload.transactionId = transactionId.trim();
      }

      let response;
      if (isEdit) {
        response = await api.put(`/transactions/${id}`, payload);
      } else {
        response = await api.post('/transactions', payload);
      }

      if (response.data?.success) {
        showToast(
          isEdit ? 'Transaction details updated successfully.' : 'New transaction added to ledger.',
          'success'
        );
        navigate('/transactions');
      }
    } catch (error) {
      console.error('Submit transaction failed', error);
      showToast(
        error.response?.data?.message || 'Failed to submit transaction details. Please check constraints.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>Loading details...</div>;
  }

  return (
    <div className="profile-container" style={{ maxWidth: '750px' }}>
      <h2 style={{ marginBottom: '8px' }}>{isEdit ? 'Modify Transaction Record' : 'Record New Transaction'}</h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: '15px', marginBottom: '32px' }}>
        {isEdit
          ? `Editing record code ${transactionId}. Ensure audit trails remain consistent.`
          : 'Manually record an individual transaction event inside the monitoring database.'}
      </p>

      <form onSubmit={handleSubmit}>
        <div className="profile-section-title">Core Indicators</div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '24px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-id">Transaction ID</label>
            <input
              type="text"
              id="t-id"
              className="form-input"
              style={{ opacity: isEdit ? 0.6 : 1, cursor: isEdit ? 'not-allowed' : 'text' }}
              placeholder="Auto-generated if empty"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              disabled={isEdit}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-custid">Customer ID</label>
            <input
              type="text"
              id="t-custid"
              className="form-input"
              placeholder="CUST-1025"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-custname">Customer Name</label>
            <input
              type="text"
              id="t-custname"
              className="form-input"
              placeholder="John Doe"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '32px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-amount">Transaction Amount ($)</label>
            <input
              type="number"
              step="0.01"
              id="t-amount"
              className="form-input"
              placeholder="150.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-time">Transaction DateTime</label>
            <input
              type="datetime-local"
              id="t-time"
              className="form-input"
              value={transactionTime}
              onChange={(e) => setTransactionTime(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-status">Investigation Status</label>
            <select
              id="t-status"
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="PENDING">PENDING</option>
              <option value="GENUINE">GENUINE</option>
              <option value="FRAUD_CONFIRMED">FRAUD_CONFIRMED</option>
            </select>
          </div>
        </div>

        <div className="profile-section-title">Merchant & Terminal Information</div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '24px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-merchant">Merchant Name</label>
            <input
              type="text"
              id="t-merchant"
              className="form-input"
              placeholder="Walmart Inc"
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-category">Merchant Category</label>
            <input
              type="text"
              id="t-category"
              className="form-input"
              placeholder="Retail"
              value={merchantCategory}
              onChange={(e) => setMerchantCategory(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-location">Transaction Location</label>
            <input
              type="text"
              id="t-location"
              className="form-input"
              placeholder="Chicago, US"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '32px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-type">Transaction Type</label>
            <select
              id="t-type"
              className="form-select"
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value)}
            >
              <option value="Purchase">Purchase</option>
              <option value="Withdrawal">Withdrawal</option>
              <option value="Transfer">Transfer</option>
              <option value="Deposit">Deposit</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-method">Payment Method</label>
            <select
              id="t-method"
              className="form-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Credit Card">Credit Card</option>
              <option value="Debit Card">Debit Card</option>
              <option value="Bank Wire">Bank Wire</option>
              <option value="Paypal">Paypal</option>
              <option value="ATM">ATM</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="t-device">Device / Terminal Type</label>
            <select
              id="t-device"
              className="form-select"
              value={deviceType}
              onChange={(e) => setDeviceType(e.target.value)}
            >
              <option value="Mobile">Mobile</option>
              <option value="Desktop">Desktop</option>
              <option value="Tablet">Tablet</option>
              <option value="ATM Machine">ATM Machine</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px' }}>
          <Link to="/transactions" className="logout-btn" style={{ textDecoration: 'none', padding: '12px 28px', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', textAlign: 'center' }}>
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '12px 36px' }}>
            {submitting ? 'Saving Ledger Entry...' : isEdit ? 'Update Details' : 'Record Transaction'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddTransaction;
