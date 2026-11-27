import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const CsvUpload = () => {
  const { showToast } = useToast();

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (!selectedFile.name.endsWith('.csv')) {
        showToast('Please select a valid CSV spreadsheet file.', 'warning');
        return;
      }
      setFile(selectedFile);
      setSummary(null); // Clear previous summary
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      showToast('No file selected for upload.', 'warning');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/transactions/upload-csv', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data?.success) {
        const uploadResult = response.data.data;
        setSummary(uploadResult);
        if (uploadResult.failureCount === 0) {
          showToast(`Successfully processed all ${uploadResult.successCount} transaction records!`, 'success');
        } else if (uploadResult.successCount > 0) {
          showToast(`Partially uploaded: ${uploadResult.successCount} succeeded, ${uploadResult.failureCount} failed.`, 'warning');
        } else {
          showToast('Failed to import any records from the CSV file.', 'error');
        }
      }
    } catch (error) {
      console.error('CSV upload failed', error);
      showToast('Fatal error occurred during CSV parsing. Verify column formats.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const downloadSampleCsv = () => {
    const csvContent = 
      "customer_id,customer_name,amount,merchant_name,merchant_category,transaction_type,payment_method,device_type,location,transaction_time,transaction_id\n" +
      "CUST-2001,John Doe,150.75,Target Stores,Retail,Purchase,Credit Card,Mobile,\"Chicago, US\",2026-07-21 14:30:00,TXN-CSV001\n" +
      "CUST-2002,Jane Smith,950.00,Delta Airlines,Travel,Purchase,Credit Card,Desktop,\"Atlanta, US\",2026-07-21 15:45:00,\n" +
      "CUST-2003,Bob Johnson,20.00,Starbucks Coffee,Dining,Purchase,Debit Card,Mobile,\"Seattle, US\",2026-07-22 08:15:00,TXN-CSV003\n";

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "transaction_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ maxWidth: '850px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <Link to="/transactions" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '14px', display: 'inline-block', marginBottom: '8px' }}>
          ← Back to Ledger
        </Link>
        <h2 style={{ fontSize: '28px', fontWeight: '700' }}>CSV Bulk Import</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Upload comma-separated transaction records to perform high-volume ledger audits.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '32px' }}>
        {/* Upload Form Panel */}
        <div className="dashboard-panel" style={{ padding: '32px' }}>
          <form onSubmit={handleUploadSubmit}>
            <div style={{
              border: '2px dashed rgba(148, 163, 184, 0.3)',
              borderRadius: '16px',
              padding: '40px 20px',
              textAlign: 'center',
              background: 'rgba(15,23,42,0.3)',
              marginBottom: '24px',
              cursor: 'pointer',
              transition: 'border-color 0.2s',
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                const droppedFile = e.dataTransfer.files[0];
                if (droppedFile.name.endsWith('.csv')) {
                  setFile(droppedFile);
                  setSummary(null);
                } else {
                  showToast('Only CSV spreadsheets are supported.', 'warning');
                }
              }
            }}
            >
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📤</div>
              <h4 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
                {file ? file.name : 'Select Transaction CSV File'}
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                {file ? `${(file.size / 1024).toFixed(2)} KB` : 'Drag and drop your spreadsheet here or click to browse'}
              </p>
              
              <input
                type="file"
                id="file-select"
                accept=".csv"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="logout-btn"
                style={{ display: 'inline-block', padding: '8px 20px', fontSize: '13px' }}
                onClick={() => document.getElementById('file-select').click()}
              >
                Browse Files
              </button>
            </div>

            <button
              type="submit"
              disabled={uploading || !file}
              className="btn-primary"
              style={{ width: '100%', marginTop: 0 }}
            >
              {uploading ? 'Processing CSV Records...' : 'Start Import Pipeline'}
            </button>
          </form>

          {/* Results Summary Box */}
          {summary && (
            <div style={{ marginTop: '32px', paddingTop: '24px', borderTop: '1px solid var(--border-color)' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>Import Outcome Summary</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', textAlign: 'center', marginBottom: '24px' }}>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '20px', fontWeight: '700' }}>{summary.totalProcessed}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Processed</div>
                </div>
                <div style={{ background: 'rgba(16,185,129,0.05)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(16,185,129,0.2)' }}>
                  <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--success)' }}>{summary.successCount}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Successful</div>
                </div>
                <div style={{ background: 'rgba(239,68,68,0.05)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.2)' }}>
                  <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--danger)' }}>{summary.failureCount}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Rejected</div>
                </div>
              </div>

              {summary.errors.length > 0 && (
                <div>
                  <h4 style={{ fontSize: '13px', fontWeight: '600', color: 'var(--danger)', marginBottom: '8px' }}>Validation Logs ({summary.errors.length})</h4>
                  <div style={{
                    maxHeight: '160px',
                    overflowY: 'auto',
                    background: 'rgba(15,23,42,0.4)',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    color: '#f87171',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}>
                    {summary.errors.map((err, idx) => (
                      <div key={idx}>⚠️ {err}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Template / Guidelines Panel */}
        <div className="dashboard-panel" style={{ padding: '32px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Import Requirements</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: '1.6', marginBottom: '20px' }}>
            The CSV file must contain a header row with columns corresponding to the parameters below. You can download our compliant spreadsheet template to begin.
          </p>

          <button
            onClick={downloadSampleCsv}
            className="logout-btn"
            style={{ width: '100%', marginBottom: '24px', borderColor: 'var(--primary)', color: 'var(--primary)', fontWeight: '600' }}
          >
            📥 Download Template CSV
          </button>

          <h4 style={{ fontSize: '13px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '12px' }}>
            Columns Specifications
          </h4>
          <ol style={{
            fontSize: '13px',
            color: 'var(--text-secondary)',
            paddingLeft: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            lineHeight: '1.5',
          }}>
            <li><strong>customer_id</strong>: alphanumeric identifier</li>
            <li><strong>customer_name</strong>: full name string</li>
            <li><strong>amount</strong>: positive decimal count</li>
            <li><strong>merchant_name</strong>: merchant identifier</li>
            <li><strong>merchant_category</strong>: business classification</li>
            <li><strong>transaction_type</strong>: e.g. Purchase, Withdrawal, Transfer</li>
            <li><strong>payment_method</strong>: e.g. Credit Card, Debit Card, Paypal</li>
            <li><strong>device_type</strong>: Mobile, Desktop, Tablet, etc.</li>
            <li><strong>location</strong>: geographic location tag</li>
            <li><strong>transaction_time</strong>: format <code>yyyy-MM-dd HH:mm:ss</code></li>
            <li><strong>transaction_id</strong>: (Optional) unique record string</li>
          </ol>
        </div>
      </div>
    </div>
  );
};

export default CsvUpload;
