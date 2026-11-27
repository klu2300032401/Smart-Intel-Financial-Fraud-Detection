import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import FraudAnalysisCard from '../components/FraudAnalysisCard';
import api from '../services/api';

const InvestigationDetails = () => {
  const { transactionId } = useParams();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [fraudCase, setFraudCase] = useState(null);
  const [notes, setNotes] = useState([]);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [activeAnalysts, setActiveAnalysts] = useState([]);
  const [assigning, setAssigning] = useState(false);

  const fetchInvestigationData = useCallback(async () => {
    try {
      const response = await api.get(`/analyst/investigations/${transactionId}`);
      if (response.data?.success) {
        const caseData = response.data.data;
        setFraudCase(caseData);
        
        // Fetch case notes
        const notesResponse = await api.get(`/analyst/cases/${caseData.id}/notes`);
        if (notesResponse.data?.success) {
          setNotes(notesResponse.data.data || []);
        }
      }
    } catch (error) {
      console.error('Failed to retrieve investigation details', error);
      showToast('Error loading case metadata details.', 'error');
    } finally {
      setLoading(false);
    }
  }, [transactionId, showToast]);

  useEffect(() => {
    setLoading(true);
    fetchInvestigationData();
  }, [fetchInvestigationData]);

  useEffect(() => {
    const fetchActiveAnalysts = async () => {
      if (user?.role === 'ROLE_ADMIN') {
        try {
          const response = await api.get('/admin/analysts');
          if (response.data?.success) {
            // Only list ACTIVE analysts
            const activeList = (response.data.data || []).filter(a => a.active);
            setActiveAnalysts(activeList);
          }
        } catch (error) {
          console.error('Failed to load analysts', error);
        }
      }
    };
    fetchActiveAnalysts();
  }, [user]);

  const handleAssignAnalyst = async (analystId) => {
    if (!fraudCase || !analystId) return;
    setAssigning(true);
    try {
      const isReassign = !!fraudCase.assignedAnalyst;
      const endpoint = `/admin/cases/${fraudCase.id}/${isReassign ? 'reassign' : 'assign'}`;
      const response = isReassign
        ? await api.put(endpoint, { analystId })
        : await api.post(endpoint, { analystId });
      if (response.data?.success) {
        showToast(`Case successfully ${isReassign ? 'reassigned' : 'assigned'}.`, 'success');
        fetchInvestigationData();
      }
    } catch (error) {
      console.error('Failed to assign case', error);
      showToast('Error setting case assignment.', 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleStatusUpdate = async (newStatus) => {
    if (!fraudCase) return;
    setUpdatingStatus(true);
    try {
      const response = await api.put(`/analyst/cases/${fraudCase.id}/status`, { status: newStatus });
      if (response.data?.success) {
        showToast(`Case investigation status updated to: ${newStatus}`, 'success');
        fetchInvestigationData();
      }
    } catch (error) {
      console.error('Status update failed', error);
      showToast(error.response?.data?.message || 'Failed to update status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleNoteSubmit = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !fraudCase) return;

    setSubmittingNote(true);
    try {
      const response = await api.post(`/analyst/cases/${fraudCase.id}/notes`, { content: newNote.trim() });
      if (response.data?.success) {
        showToast('Investigation note posted successfully.', 'success');
        setNewNote('');
        fetchInvestigationData();
      }
    } catch (error) {
      console.error('Failed to post note', error);
      showToast('Error saving note log.', 'error');
    } finally {
      setSubmittingNote(false);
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
    return <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>Loading investigation layout...</div>;
  }

  if (!fraudCase) {
    return (
      <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>
        <h3>Alert Not Found</h3>
        <p>No logged suspicious record matching transaction ID: {transactionId}</p>
        <Link to="/fraud-alerts" style={{ color: 'var(--primary)' }}>Back to Alerts</Link>
      </div>
    );
  }

  const txn = fraudCase.transaction;
  const isSuspicious = fraudCase.status === 'SUSPICIOUS';
  const isInvestigating = fraudCase.status === 'UNDER_INVESTIGATION';

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <Link to="/fraud-alerts" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '14px', display: 'inline-block', marginBottom: '8px' }}>
            ← Back to Fraud Alerts
          </Link>
          <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Case Investigation: {txn.transactionId}</h2>
        </div>
        
        {/* Case State Badges */}
        <span style={{
          fontSize: '14px',
          fontWeight: '700',
          padding: '6px 16px',
          borderRadius: '99px',
          background: fraudCase.status === 'SUSPICIOUS' ? 'rgba(245, 158, 11, 0.15)' : fraudCase.status === 'UNDER_INVESTIGATION' ? 'rgba(59, 130, 246, 0.15)' : fraudCase.status === 'CONFIRMED_FRAUD' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
          color: fraudCase.status === 'SUSPICIOUS' ? 'var(--warning)' : fraudCase.status === 'UNDER_INVESTIGATION' ? '#3b82f6' : fraudCase.status === 'CONFIRMED_FRAUD' ? 'var(--danger)' : 'var(--success)',
          border: fraudCase.status === 'SUSPICIOUS' ? '1px solid rgba(245, 158, 11, 0.25)' : fraudCase.status === 'UNDER_INVESTIGATION' ? '1px solid rgba(59, 130, 246, 0.25)' : fraudCase.status === 'CONFIRMED_FRAUD' ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)'
        }}>
          {fraudCase.status}
        </span>
      </div>

      {/* Main Grid: Left Side has details/controls, Right Side has notes timeline */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '24px' }}>
        
        {/* Left Side Col */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Card 1: Transaction Metadata */}
          <div className="dashboard-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
              💳 Transaction Details
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', fontSize: '14px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Amount: </span>
                <strong style={{ fontSize: '16px', color: 'var(--text-primary)' }}>{formatAmount(txn.amount)}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Location: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{txn.location}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Customer Name: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{txn.customerName}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Customer ID: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{txn.customerId}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Merchant: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{txn.merchantName} ({txn.merchantCategory})</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Payment Type: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{txn.paymentMethod} ({txn.transactionType})</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Device Type: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{txn.deviceType}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Timestamp: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{formatTimestamp(txn.transactionTime)}</strong>
              </div>
            </div>
          </div>

          {/* Card 2: ML Fraud Prediction, Explainability & Customer Behaviour */}
          <FraudAnalysisCard fraudCase={fraudCase} onRescored={() => fetchInvestigationData()} />

          {/* Card 3: Case Management Verdict Controls */}
          <div className="dashboard-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
              🎯 Case Operations Verdict
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              <div>
                Assigned Analyst: <strong>{fraudCase.assignedAnalyst?.fullName || 'Unassigned'}</strong>
              </div>
              <div>
                Trigger Date: <strong>{formatTimestamp(fraudCase.createdAt)}</strong>
              </div>
              <div>
                Last Updated: <strong>{formatTimestamp(fraudCase.updatedAt)}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {user?.role === 'ROLE_ADMIN' ? (
                <div style={{ width: '100%' }}>
                  <label style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>
                    Assign/Reassign Case to Active Analyst:
                  </label>
                  <select
                    className="form-select"
                    value={fraudCase.assignedAnalyst?.id || ''}
                    onChange={(e) => handleAssignAnalyst(e.target.value)}
                    disabled={assigning}
                    style={{ width: '100%', padding: '10px 14px' }}
                  >
                    <option value="" disabled>-- Select Active Analyst --</option>
                    {activeAnalysts.map(anl => (
                      <option key={anl.id} value={anl.id}>
                        {anl.fullName} (ANL-{anl.id}) - {anl.pendingCases} pending
                      </option>
                    ))}
                  </select>
                  <div style={{ marginTop: '12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    ℹ️ Admins can assign/reassign cases but cannot execute investigations.
                  </div>
                </div>
              ) : (
                <>
                  {isSuspicious && (
                    <button
                      onClick={() => handleStatusUpdate('UNDER_INVESTIGATION')}
                      disabled={updatingStatus}
                      className="btn-primary"
                      style={{ width: 'auto', background: '#3b82f6', marginTop: 0, padding: '10px 20px' }}
                    >
                      ⚡ Start Investigation
                    </button>
                  )}
                  {isInvestigating && (
                    <>
                      <button
                        onClick={() => handleStatusUpdate('CONFIRMED_FRAUD')}
                        disabled={updatingStatus}
                        className="btn-primary"
                        style={{ width: 'auto', background: 'var(--danger)', marginTop: 0, padding: '10px 20px' }}
                      >
                        🔒 Confirm Fraud
                      </button>
                      <button
                        onClick={() => handleStatusUpdate('LEGITIMATE')}
                        disabled={updatingStatus}
                        className="btn-primary"
                        style={{ width: 'auto', background: 'var(--success)', marginTop: 0, padding: '10px 20px' }}
                      >
                        ✅ Mark as Legitimate
                      </button>
                    </>
                  )}
                  {!isSuspicious && !isInvestigating && (
                    <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', width: '100%' }}>
                      ℹ️ This case has been locked with a status of <strong>{fraudCase.status}</strong>.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

        </div>

        {/* Right Side Col: Notes & Comments history */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          
          <div className="dashboard-panel" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', padding: '24px', minHeight: '400px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
              📝 Investigation History & Notes
            </h3>

            {/* Notes List Thread */}
            <div style={{ flexGrow: 1, overflowY: 'auto', maxHeight: '350px', display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px', paddingRight: '4px' }}>
              {notes.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', margin: 'auto' }}>
                  No comments logged. Write an audit note below to update case files.
                </div>
              ) : (
                notes.map((note) => (
                  <div key={note.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', padding: '12px 16px', borderRadius: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                      <span>👤 {note.analyst.fullName}</span>
                      <span>{formatTimestamp(note.createdAt)}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                      {note.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Note Post Form */}
            {user?.role === 'ROLE_ADMIN' ? (
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', width: '100%', fontSize: '13px', color: 'var(--text-secondary)' }}>
                ℹ️ Read-Only Mode: Administrators cannot append new notes.
              </div>
            ) : (
              (isSuspicious || isInvestigating) && (
                <form onSubmit={handleNoteSubmit}>
                  <div className="form-group" style={{ marginBottom: '12px' }}>
                    <textarea
                      rows="3"
                      className="form-input"
                      placeholder="Type notes content here (e.g. details from phone call, credit limit anomalies)..."
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      style={{ resize: 'vertical' }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingNote || !newNote.trim()}
                    className="btn-primary"
                    style={{ width: '100%', marginTop: 0 }}
                  >
                    {submittingNote ? 'Saving Note Log...' : 'Add Note to Case'}
                  </button>
                </form>
              )
            )}
          </div>

        </div>

      </div>

    </div>
  );
};

export default InvestigationDetails;
