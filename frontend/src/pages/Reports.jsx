import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { downloadTablePdf } from '../utils/pdfExport';
import api from '../services/api';

const Reports = () => {
  const { showToast } = useToast();

  const [reportType, setReportType] = useState('FRAUD_CASES');
  const [records, setRecords] = useState([]);
  const [transactionRecords, setTransactionRecords] = useState([]);
  const [analystReports, setAnalystReports] = useState([]);
  const [loading, setLoading] = useState(false);

  const [summary, setSummary] = useState({
    totalRecords: 0,
    totalAmount: 0,
    totalFraud: 0,
    totalSuspicious: 0,
    totalLegitimate: 0,
  });

  // Filter fields
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [paymentMethod, setPaymentMethod] = useState('ALL');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = { reportType };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (riskLevel !== 'ALL') params.riskLevel = riskLevel;
      if (status !== 'ALL') params.status = status;
      if (paymentMethod !== 'ALL') params.paymentMethod = paymentMethod;

      const response = await api.get('/admin/reports', { params });
      if (response.data?.success) {
        const payload = response.data.data;
        setRecords(payload.records || []);
        setTransactionRecords(payload.transactionRecords || []);
        setAnalystReports(payload.analystReports || []);
        setSummary({
          totalRecords: payload.totalRecords || 0,
          totalAmount: payload.totalAmount || 0,
          totalFraud: payload.totalFraud || 0,
          totalSuspicious: payload.totalSuspicious || 0,
          totalLegitimate: payload.totalLegitimate || 0,
        });
      }
    } catch (error) {
      console.error('Failed to query report data', error);
      showToast('Error querying report records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate, riskLevel, status, paymentMethod, showToast]);

  useEffect(() => {
    setStatus('ALL');
  }, [reportType]);

  useEffect(() => {
    fetchReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType]);

  const handleQuerySubmit = (e) => {
    e.preventDefault();
    fetchReports();
  };

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const handleDownloadCsv = () => {
    let headers = [];
    let rows = [];

    if (reportType === 'TRANSACTIONS') {
      if (transactionRecords.length === 0) {
        showToast('No transaction records available to export.', 'warning');
        return;
      }
      headers = ['Transaction ID', 'Customer ID', 'Customer Name', 'Amount', 'Merchant', 'Category', 'Type', 'Payment Method', 'Device', 'Location', 'Timestamp', 'Status'];
      rows = transactionRecords.map((t) => [
        t.transactionId,
        t.customerId,
        escapeCsv(t.customerName),
        t.amount,
        escapeCsv(t.merchantName),
        escapeCsv(t.merchantCategory),
        t.transactionType,
        t.paymentMethod,
        t.deviceType,
        escapeCsv(t.location),
        t.transactionTime,
        t.status,
      ]);
    } else if (reportType === 'ANALYST_INVESTIGATIONS') {
      if (analystReports.length === 0) {
        showToast('No analyst investigation records available to export.', 'warning');
        return;
      }
      headers = ['Analyst ID', 'Full Name', 'Username', 'Email', 'Active', 'Assigned Cases', 'Suspicious', 'Investigating', 'Confirmed Fraud', 'Legitimate', 'Notes Count', 'Resolution Rate %'];
      rows = analystReports.map((a) => [
        `ANL-${a.analystId}`,
        escapeCsv(a.fullName),
        a.username,
        a.email,
        a.active ? 'ACTIVE' : 'INACTIVE',
        a.totalAssigned,
        a.pending,
        a.underInvestigation,
        a.confirmedFraud,
        a.legitimate,
        a.notesCount,
        a.resolutionRatePct,
      ]);
    } else {
      if (records.length === 0) {
        showToast('No fraud case records available to export.', 'warning');
        return;
      }
      headers = ['Transaction ID', 'Customer Name', 'Customer ID', 'Amount', 'Merchant Name', 'Category', 'Payment Method', 'Location', 'Timestamp', 'Scoring Source', 'Model Name', 'Fraud Prob', 'Risk Score', 'Risk Level', 'Status', 'Assigned Analyst'];
      rows = records.map((r) => [
        r.transaction.transactionId,
        escapeCsv(r.transaction.customerName),
        r.transaction.customerId,
        r.transaction.amount,
        escapeCsv(r.transaction.merchantName),
        escapeCsv(r.transaction.merchantCategory),
        r.transaction.paymentMethod,
        escapeCsv(r.transaction.location),
        r.transaction.transactionTime,
        r.scoringSource || 'LEGACY',
        escapeCsv(r.modelName || 'N/A'),
        r.fraudProbability !== null && r.fraudProbability !== undefined ? `${(r.fraudProbability * 100).toFixed(1)}%` : 'N/A',
        r.riskScore,
        r.riskLevel,
        r.status,
        escapeCsv(r.assignedAnalyst?.fullName || 'Unassigned'),
      ]);
    }

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart_intel_${reportType.toLowerCase()}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('CSV report downloaded successfully.', 'success');
  };

  const handleDownloadPdf = () => {
    const dateTag = new Date().toISOString().split('T')[0];
    const filterSubtitle = `Date: ${startDate || 'All'} to ${endDate || 'All'} | Risk: ${riskLevel} | Status: ${status} | Method: ${paymentMethod}`;

    if (reportType === 'TRANSACTIONS') {
      if (transactionRecords.length === 0) {
        showToast('No records available to export.', 'warning');
        return;
      }
      downloadTablePdf({
        title: 'Smart Intel - Transaction Audit Report',
        subtitle: filterSubtitle,
        summaryLines: [`Total Transactions: ${summary.totalRecords} | Volume: ${formatAmount(summary.totalAmount)} | Fraud Confirmed: ${summary.totalFraud} | Pending: ${summary.totalSuspicious}`],
        columns: [
          { label: 'Txn ID', width: 12 },
          { label: 'Customer', width: 18 },
          { label: 'Amount', width: 11 },
          { label: 'Merchant', width: 18 },
          { label: 'Method', width: 12 },
          { label: 'Location', width: 14 },
          { label: 'Timestamp', width: 16 },
          { label: 'Status', width: 15 },
        ],
        rows: transactionRecords.map((t) => [
          t.transactionId,
          t.customerName,
          formatAmount(t.amount),
          t.merchantName,
          t.paymentMethod,
          t.location,
          String(t.transactionTime || '').replace('T', ' ').slice(0, 16),
          t.status,
        ]),
        filename: `smart_intel_transactions_${dateTag}.pdf`,
      });
    } else if (reportType === 'ANALYST_INVESTIGATIONS') {
      if (analystReports.length === 0) {
        showToast('No analyst records available to export.', 'warning');
        return;
      }
      downloadTablePdf({
        title: 'Smart Intel - Analyst Investigation Performance Report',
        subtitle: filterSubtitle,
        summaryLines: [`Active/Registered Analysts: ${analystReports.length} | Assigned Cases in Filter: ${summary.totalRecords} | Confirmed Fraud: ${summary.totalFraud}`],
        columns: [
          { label: 'ID', width: 8 },
          { label: 'Analyst Name', width: 20 },
          { label: 'Status', width: 9 },
          { label: 'Assigned', width: 9 },
          { label: 'Open', width: 7 },
          { label: 'Fraud', width: 7 },
          { label: 'Legit', width: 7 },
          { label: 'Notes', width: 7 },
          { label: 'Resolved%', width: 10 },
        ],
        rows: analystReports.map((a) => [
          `ANL-${a.analystId}`,
          a.fullName,
          a.active ? 'ACTIVE' : 'INACTIVE',
          a.totalAssigned,
          (a.pending || 0) + (a.underInvestigation || 0),
          a.confirmedFraud,
          a.legitimate,
          a.notesCount,
          `${a.resolutionRatePct}%`,
        ]),
        filename: `smart_intel_analyst_investigations_${dateTag}.pdf`,
      });
    } else {
      if (records.length === 0) {
        showToast('No fraud case records available to export.', 'warning');
        return;
      }
      downloadTablePdf({
        title: 'Smart Intel - Fraud Cases & ML Scoring Report',
        subtitle: filterSubtitle,
        summaryLines: [`Cases: ${summary.totalRecords} | Volume: ${formatAmount(summary.totalAmount)} | Confirmed Fraud: ${summary.totalFraud} | Open/Suspicious: ${summary.totalSuspicious}`],
        columns: [
          { label: 'Txn ID', width: 12 },
          { label: 'Customer', width: 16 },
          { label: 'Amount', width: 10 },
          { label: 'Method', width: 11 },
          { label: 'Source', width: 10 },
          { label: 'Score', width: 7 },
          { label: 'Level', width: 9 },
          { label: 'Status', width: 19 },
          { label: 'Analyst', width: 14 },
        ],
        rows: records.map((r) => [
          r.transaction.transactionId,
          r.transaction.customerName,
          formatAmount(r.transaction.amount),
          r.transaction.paymentMethod,
          r.scoringSource === 'ML_ENGINE' ? 'ML_ENGINE' : 'FALLBACK',
          Number(r.riskScore || 0).toFixed(1),
          r.riskLevel,
          r.status,
          r.assignedAnalyst?.fullName || 'Unassigned',
        ]),
        filename: `smart_intel_fraud_cases_${dateTag}.pdf`,
      });
    }
    showToast('PDF report downloaded successfully.', 'success');
  };

  const formatAmount = (amt) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amt || 0);
  };

  const formatTimestamp = (timeStr) => {
    if (!timeStr) return '';
    const dateObj = new Date(timeStr);
    return dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Compliance & Investigation Reports</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Generate Transaction, Fraud-Case, and Analyst Investigation reports from live database records with CSV & PDF export.
        </p>
      </div>

      {/* Report Type Selector Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
        {[
          { id: 'FRAUD_CASES', label: '🛡️ Fraud-Case Reports' },
          { id: 'TRANSACTIONS', label: '💳 Transaction Reports' },
          { id: 'ANALYST_INVESTIGATIONS', label: '👨‍💼 Analyst Investigation Reports' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setReportType(tab.id)}
            className="logout-btn"
            style={{
              padding: '10px 18px',
              background: reportType === tab.id ? 'var(--primary)' : 'rgba(255,255,255,0.02)',
              color: reportType === tab.id ? '#fff' : 'var(--text-secondary)',
              border: '1px solid var(--border-color)',
              fontWeight: reportType === tab.id ? '700' : '500',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Panel */}
      <div className="dashboard-panel" style={{ padding: '20px', marginBottom: '24px' }}>
        <form onSubmit={handleQuerySubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '16px', marginBottom: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Start Date</label>
              <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>End Date</label>
              <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>

            {reportType !== 'TRANSACTIONS' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Risk Level</label>
                <select className="form-select" value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)}>
                  <option value="ALL">All Levels</option>
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Status</label>
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="ALL">All Statuses</option>
                {reportType === 'TRANSACTIONS' ? (
                  <>
                    <option value="PENDING">PENDING</option>
                    <option value="GENUINE">GENUINE</option>
                    <option value="FRAUD_CONFIRMED">FRAUD_CONFIRMED</option>
                  </>
                ) : (
                  <>
                    <option value="SUSPICIOUS">SUSPICIOUS</option>
                    <option value="UNDER_INVESTIGATION">UNDER_INVESTIGATION</option>
                    <option value="CONFIRMED_FRAUD">CONFIRMED_FRAUD</option>
                    <option value="LEGITIMATE">LEGITIMATE</option>
                  </>
                )}
              </select>
            </div>

            {reportType !== 'ANALYST_INVESTIGATIONS' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Payment Method</label>
                <select className="form-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="ALL">All Methods</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="Debit Card">Debit Card</option>
                  <option value="Bank Wire">Bank Wire</option>
                  <option value="Paypal">Paypal</option>
                  <option value="ATM">ATM</option>
                </select>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="logout-btn"
              style={{ border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '10px 18px' }}
            >
              📥 Export CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="logout-btn"
              style={{ border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', padding: '10px 18px' }}
            >
              📄 Export PDF
            </button>
            <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '10px 24px' }}>
              Generate Report
            </button>
          </div>
        </form>
      </div>

      {/* Aggregated Summaries Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Matched Records</div>
          <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--text-primary)' }}>{summary.totalRecords}</div>
        </div>
        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Total Amount Volume</div>
          <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--success)' }}>{formatAmount(summary.totalAmount)}</div>
        </div>
        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Confirmed Fraud</div>
          <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--danger)' }}>{summary.totalFraud}</div>
        </div>
        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Suspicious / Pending</div>
          <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--warning)' }}>{summary.totalSuspicious}</div>
        </div>
        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Legitimate / Genuine</div>
          <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--success)' }}>{summary.totalLegitimate}</div>
        </div>
      </div>

      {/* Report Table */}
      <div className="dashboard-panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Querying database records...
          </div>
        ) : reportType === 'TRANSACTIONS' ? (
          transactionRecords.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No transactions matched the chosen filters.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '12px 16px' }}>Transaction ID</th>
                    <th style={{ padding: '12px 16px' }}>Customer</th>
                    <th style={{ padding: '12px 16px' }}>Amount</th>
                    <th style={{ padding: '12px 16px' }}>Merchant</th>
                    <th style={{ padding: '12px 16px' }}>Method</th>
                    <th style={{ padding: '12px 16px' }}>Device</th>
                    <th style={{ padding: '12px 16px' }}>Location</th>
                    <th style={{ padding: '12px 16px' }}>Timestamp</th>
                    <th style={{ padding: '12px 16px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionRecords.map((t) => (
                    <tr key={t.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '12px 16px', fontWeight: '700' }}>
                        <Link to={`/transactions/details/${t.id}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>{t.transactionId}</Link>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div>{t.customerName}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.customerId}</div>
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: '600' }}>{formatAmount(t.amount)}</td>
                      <td style={{ padding: '12px 16px' }}>{t.merchantName} ({t.merchantCategory})</td>
                      <td style={{ padding: '12px 16px' }}>{t.paymentMethod}</td>
                      <td style={{ padding: '12px 16px' }}>{t.deviceType}</td>
                      <td style={{ padding: '12px 16px' }}>{t.location}</td>
                      <td style={{ padding: '12px 16px' }}>{formatTimestamp(t.transactionTime)}</td>
                      <td style={{ padding: '12px 16px' }}>{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : reportType === 'ANALYST_INVESTIGATIONS' ? (
          analystReports.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No analysts registered yet.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '12px 16px' }}>Analyst</th>
                    <th style={{ padding: '12px 16px' }}>Status</th>
                    <th style={{ padding: '12px 16px' }}>Assigned</th>
                    <th style={{ padding: '12px 16px' }}>Suspicious</th>
                    <th style={{ padding: '12px 16px' }}>Investigating</th>
                    <th style={{ padding: '12px 16px' }}>Confirmed Fraud</th>
                    <th style={{ padding: '12px 16px' }}>Legitimate</th>
                    <th style={{ padding: '12px 16px' }}>Notes Written</th>
                    <th style={{ padding: '12px 16px' }}>Resolution Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {analystReports.map((a) => (
                    <tr key={a.analystId} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: '700' }}>{a.fullName} (ANL-{a.analystId})</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{a.email}</div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>{a.active ? 'ACTIVE' : 'INACTIVE'}</td>
                      <td style={{ padding: '12px 16px', fontWeight: '700' }}>{a.totalAssigned}</td>
                      <td style={{ padding: '12px 16px', color: 'var(--warning)' }}>{a.pending}</td>
                      <td style={{ padding: '12px 16px', color: '#3b82f6' }}>{a.underInvestigation}</td>
                      <td style={{ padding: '12px 16px', color: 'var(--danger)', fontWeight: '700' }}>{a.confirmedFraud}</td>
                      <td style={{ padding: '12px 16px', color: 'var(--success)', fontWeight: '700' }}>{a.legitimate}</td>
                      <td style={{ padding: '12px 16px' }}>{a.notesCount}</td>
                      <td style={{ padding: '12px 16px', fontWeight: '700' }}>{a.resolutionRatePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : records.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No fraud cases matched the chosen compliance filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px 16px' }}>Transaction ID</th>
                  <th style={{ padding: '12px 16px' }}>Customer</th>
                  <th style={{ padding: '12px 16px' }}>Amount</th>
                  <th style={{ padding: '12px 16px' }}>Merchant</th>
                  <th style={{ padding: '12px 16px' }}>Scoring</th>
                  <th style={{ padding: '12px 16px' }}>Risk Index</th>
                  <th style={{ padding: '12px 16px' }}>Risk Level</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  <th style={{ padding: '12px 16px' }}>Analyst</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '12px 16px', fontWeight: '700' }}>
                      <Link to={`/investigation/${r.transaction.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                        {r.transaction.transactionId}
                      </Link>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontWeight: '500' }}>{r.transaction.customerName}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{r.transaction.customerId}</div>
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: '600' }}>{formatAmount(r.transaction.amount)}</td>
                    <td style={{ padding: '12px 16px' }}>{r.transaction.merchantName}</td>
                    <td style={{ padding: '12px 16px', fontSize: '11px' }}>
                      {r.scoringSource === 'ML_ENGINE' ? (
                        <span style={{ color: 'var(--success)' }}>
                          {r.modelName} ({r.fraudProbability != null ? `${(r.fraudProbability * 100).toFixed(0)}% prob` : 'ML'})
                        </span>
                      ) : (
                        <span style={{ color: 'var(--warning)' }}>Heuristic Fallback</span>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: '700', color: 'var(--danger)' }}>{Number(r.riskScore).toFixed(1)}</td>
                    <td style={{ padding: '12px 16px' }}>{r.riskLevel}</td>
                    <td style={{ padding: '12px 16px' }}>{r.status}</td>
                    <td style={{ padding: '12px 16px' }}>{r.assignedAnalyst?.fullName || 'Unassigned'}</td>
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

export default Reports;
