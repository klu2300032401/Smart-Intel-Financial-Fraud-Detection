import React, { useState, useEffect } from 'react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const AnalystManagement = () => {
  const { showToast } = useToast();

  const [analysts, setAnalysts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('ADD'); // ADD or EDIT or PERFORMANCE
  const [currentAnalyst, setCurrentAnalyst] = useState(null);

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(true);

  const fetchAnalysts = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/analysts');
      if (response.data?.success) {
        setAnalysts(response.data.data || []);
      }
    } catch (error) {
      console.error('Failed to query analysts', error);
      showToast('Error loading Analysts list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysts();
  }, []);

  const handleOpenAdd = () => {
    setModalMode('ADD');
    setFullName('');
    setEmail('');
    setPassword('');
    setActive(true);
    setCurrentAnalyst(null);
    setShowModal(true);
  };

  const handleOpenEdit = (analyst) => {
    setModalMode('EDIT');
    setFullName(analyst.fullName);
    setEmail(analyst.email);
    setPassword('');
    setActive(analyst.active);
    setCurrentAnalyst(analyst);
    setShowModal(true);
  };

  const handleOpenPerformance = (analyst) => {
    setModalMode('PERFORMANCE');
    setCurrentAnalyst(analyst);
    setShowModal(true);
  };

  const handleToggleStatus = async (analyst) => {
    try {
      const newStatus = !analyst.active;
      const response = await api.put(`/admin/analysts/${analyst.id}/status`, null, {
        params: { active: newStatus }
      });
      if (response.data?.success) {
        showToast(`Analyst account ${newStatus ? 'activated' : 'deactivated'} successfully.`, 'success');
        fetchAnalysts();
      }
    } catch (error) {
      console.error('Failed to toggle status', error);
      showToast('Error toggling Analyst status.', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      showToast('Please fill in name and email.', 'warning');
      return;
    }

    try {
      if (modalMode === 'ADD') {
        if (!password.trim()) {
          showToast('Password is required for new accounts.', 'warning');
          return;
        }
        const response = await api.post('/admin/analysts', {
          fullName: fullName.trim(),
          email: email.trim(),
          password: password.trim(),
          active
        });
        if (response.data?.success) {
          showToast('Analyst account created successfully.', 'success');
          setShowModal(false);
          fetchAnalysts();
        }
      } else {
        const payload = {
          fullName: fullName.trim(),
          email: email.trim(),
          active
        };
        if (password.trim()) {
          payload.password = password.trim();
        }
        const response = await api.put(`/admin/analysts/${currentAnalyst.id}`, payload);
        if (response.data?.success) {
          showToast('Analyst details updated successfully.', 'success');
          setShowModal(false);
          fetchAnalysts();
        }
      }
    } catch (error) {
      console.error('Failed to submit analyst form', error);
      showToast(error.response?.data?.message || 'Error processing request.', 'error');
    }
  };

  const filteredAnalysts = analysts.filter(a => 
    a.fullName.toLowerCase().includes(search.toLowerCase()) ||
    a.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Analyst Management</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Register, configure, and monitor performance parameters of Fraud Analysts.
          </p>
        </div>
        <button onClick={handleOpenAdd} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
          ➕ Add New Analyst
        </button>
      </div>

      {/* Search Filter Panel */}
      <div className="dashboard-panel" style={{ padding: '20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div className="form-group" style={{ marginBottom: 0, flexGrow: 1 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Search analysts by name or email address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Analysts grid/table */}
      <div className="dashboard-panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Retrieving analysts details...
          </div>
        ) : filteredAnalysts.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No analyst accounts registered yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '16px 24px' }}>Analyst ID</th>
                  <th style={{ padding: '16px 24px' }}>Name</th>
                  <th style={{ padding: '16px 24px' }}>Username</th>
                  <th style={{ padding: '16px 24px' }}>Email</th>
                  <th style={{ padding: '16px 24px' }}>Account Status</th>
                  <th style={{ padding: '16px 24px' }}>Assigned Cases</th>
                  <th style={{ padding: '16px 24px' }}>Completed Cases</th>
                  <th style={{ padding: '16px 24px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAnalysts.map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid var(--border-color)' }} className="table-row-hover">
                    <td style={{ padding: '16px 24px', fontWeight: '700' }}>ANL-{a.id}</td>
                    <td style={{ padding: '16px 24px', fontWeight: '600' }}>{a.fullName}</td>
                    <td style={{ padding: '16px 24px' }}>
                      <code style={{ background: 'rgba(255,255,255,0.06)', padding: '2px 6px', borderRadius: '4px', fontSize: '12px' }}>
                        {a.username || a.email.split('@')[0]}
                      </code>
                    </td>
                    <td style={{ padding: '16px 24px' }}>{a.email}</td>
                    <td style={{ padding: '16px 24px' }}>
                      <span style={{
                        display: 'inline-block',
                        fontSize: '11px',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '99px',
                        background: a.active ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                        color: a.active ? 'var(--success)' : 'var(--danger)',
                        border: a.active ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(239, 68, 68, 0.2)'
                      }}>
                        {a.active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td style={{ padding: '16px 24px', fontWeight: '600' }}>{a.totalAssignedCases}</td>
                    <td style={{ padding: '16px 24px', fontWeight: '600', color: 'var(--success)' }}>{a.completedCases}</td>
                    <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button
                          onClick={() => handleOpenPerformance(a)}
                          className="logout-btn"
                          style={{ fontSize: '12px', padding: '6px 12px', border: '1px solid var(--border-color)', color: 'var(--primary)' }}
                        >
                          📈 Stats
                        </button>
                        <button
                          onClick={() => handleOpenEdit(a)}
                          className="logout-btn"
                          style={{ fontSize: '12px', padding: '6px 12px', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => handleToggleStatus(a)}
                          className="logout-btn"
                          style={{
                            fontSize: '12px',
                            padding: '6px 12px',
                            border: '1px solid var(--border-color)',
                            color: a.active ? 'var(--danger)' : 'var(--success)'
                          }}
                        >
                          {a.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Dialog */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: 'rgba(0,0,0,0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div className="dashboard-panel" style={{ width: '450px', padding: '28px', border: '1px solid var(--border-color)' }}>
            
            {/* Modal Title */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>
                {modalMode === 'ADD' ? 'Add New Analyst' : modalMode === 'EDIT' ? 'Edit Analyst Details' : 'Analyst Performance Statistics'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '20px' }}
              >
                ✕
              </button>
            </div>

            {/* Performance Mode Content */}
            {modalMode === 'PERFORMANCE' && currentAnalyst && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '14px' }}>
                <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                  <div style={{ fontWeight: '700', fontSize: '16px' }}>{currentAnalyst.fullName}</div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{currentAnalyst.email}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div style={{ background: 'rgba(255,255,255,0.01)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Total Assigned</div>
                    <div style={{ fontSize: '18px', fontWeight: '700' }}>{currentAnalyst.totalAssignedCases}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.01)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Pending Cases</div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: 'var(--warning)' }}>{currentAnalyst.pendingCases}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.01)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Under Investigation</div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: '#3b82f6' }}>{currentAnalyst.underInvestigationCases}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.01)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Completed Reviews</div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: 'var(--success)' }}>{currentAnalyst.completedCases}</div>
                  </div>
                </div>
                
                <div style={{ background: 'rgba(239,68,68,0.02)', padding: '12px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.1)', marginTop: '4px', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: '#f87171' }}>Confirmed Fraud Encounters</div>
                  <div style={{ fontSize: '22px', fontWeight: '800', color: 'var(--danger)' }}>{currentAnalyst.confirmedFraudCases}</div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                  <button onClick={() => setShowModal(false)} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
                    Close Profile
                  </button>
                </div>
              </div>
            )}

            {/* Add / Edit Form Content */}
            {modalMode !== 'PERFORMANCE' && (
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    className="form-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Password {modalMode === 'EDIT' && '(leave blank to keep current)'}</label>
                  <input
                    type="password"
                    className="form-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={modalMode === 'EDIT' ? '••••••••' : 'Password@123'}
                    required={modalMode === 'ADD'}
                  />
                </div>

                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                  <input
                    type="checkbox"
                    id="analystActive"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  <label htmlFor="analystActive" style={{ margin: 0, cursor: 'pointer' }}>
                    Account Active (allows logs and API query access)
                  </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="logout-btn"
                    style={{ border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
                    {modalMode === 'ADD' ? 'Create Account' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}
    </div>
  );
};

export default AnalystManagement;
