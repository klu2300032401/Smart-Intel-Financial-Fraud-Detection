import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const InvestigationNotes = () => {
  const { showToast } = useToast();

  const [notes, setNotes] = useState([]);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [caseStatus, setCaseStatus] = useState('ALL');

  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchNotesAndCases = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (caseStatus !== 'ALL') params.caseStatus = caseStatus;

      const [notesRes, casesRes] = await Promise.all([
        api.get('/analyst/notes', { params }),
        api.get('/analyst/alerts', { params: { page: 0, size: 50, sortBy: 'date', direction: 'DESC' } }),
      ]);

      if (notesRes.data?.success) {
        setNotes(notesRes.data.data || []);
      }
      if (casesRes.data?.success) {
        const list = casesRes.data.data?.content || [];
        setCases(list);
        if (list.length > 0 && !selectedCaseId) {
          setSelectedCaseId(String(list[0].id));
        }
      }
    } catch (error) {
      console.error('Failed to load investigation notes', error);
      showToast('Error loading investigation notes.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, caseStatus, selectedCaseId, showToast]);

  useEffect(() => {
    fetchNotesAndCases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseStatus]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!selectedCaseId || !noteContent.trim()) {
      showToast('Please select a case and enter note text.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post(`/analyst/cases/${selectedCaseId}/notes`, {
        content: noteContent.trim(),
      });
      if (response.data?.success) {
        showToast('Investigation note saved to MySQL.', 'success');
        setNoteContent('');
        fetchNotesAndCases();
      }
    } catch (error) {
      console.error('Failed to add note', error);
      showToast(error.response?.data?.message || 'Error saving note.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimestamp = (ts) => {
    if (!ts) return 'N/A';
    const d = new Date(ts);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '4px' }}>Investigation Notes Log</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>
          Record audit findings and search investigation notes across your assigned fraud cases.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 1fr) 1.7fr', gap: '24px', alignItems: 'start' }}>
        {/* Left: Add Note Panel */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '16px' }}>
            ✍️ Add Investigation Note
          </h3>
          {cases.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              No fraud cases are currently assigned to your account. Once an Admin assigns cases to you, you can log notes here.
            </div>
          ) : (
            <form onSubmit={handleAddNote}>
              <div className="form-group">
                <label>Target Fraud Case</label>
                <select
                  className="form-select"
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  required
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      CASE-{c.id} | {c.transaction?.transactionId} ({c.transaction?.customerName}) - {c.status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Audit Note Content</label>
                <textarea
                  rows="5"
                  className="form-input"
                  placeholder="Document verification findings, customer outreach, device/travel confirmation, or escalation rationale..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  style={{ resize: 'vertical' }}
                  required
                />
              </div>

              <button type="submit" disabled={submitting || !noteContent.trim()} className="btn-primary" style={{ width: '100%', marginTop: 0 }}>
                {submitting ? 'Saving Note...' : 'Save Note to Case'}
              </button>
            </form>
          )}
        </div>

        {/* Right: Notes History & Search */}
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <form onSubmit={(e) => { e.preventDefault(); fetchNotesAndCases(); }} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Search notes, transaction ID, or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flexGrow: 1, minWidth: '200px', padding: '8px 14px' }}
            />
            <select
              className="form-select"
              value={caseStatus}
              onChange={(e) => setCaseStatus(e.target.value)}
              style={{ width: '180px', padding: '8px 12px' }}
            >
              <option value="ALL">All Case Statuses</option>
              <option value="SUSPICIOUS">SUSPICIOUS</option>
              <option value="UNDER_INVESTIGATION">UNDER_INVESTIGATION</option>
              <option value="CONFIRMED_FRAUD">CONFIRMED_FRAUD</option>
              <option value="LEGITIMATE">LEGITIMATE</option>
            </select>
            <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0, padding: '8px 18px', fontSize: '13px' }}>
              Search
            </button>
          </form>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading investigation notes...</div>
          ) : notes.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No investigation notes recorded matching your filters.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '560px', overflowY: 'auto', paddingRight: '4px' }}>
              {notes.map((n) => {
                const fc = n.fraudCase || {};
                const txn = fc.transaction || {};
                return (
                  <div key={n.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '14px 16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                        <strong style={{ color: 'var(--primary)' }}>
                          <Link to={`/investigation/${txn.transactionId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                            CASE-{fc.id} ({txn.transactionId})
                          </Link>
                        </strong>
                        <span style={{ color: 'var(--text-secondary)' }}>• {txn.customerName}</span>
                        <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '99px', background: 'rgba(59,130,246,0.12)', color: '#60a5fa', fontWeight: '700' }}>
                          {fc.status}
                        </span>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {n.analyst?.fullName} • {formatTimestamp(n.createdAt)}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-primary)', lineHeight: '1.55', whiteSpace: 'pre-wrap' }}>
                      {n.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InvestigationNotes;
