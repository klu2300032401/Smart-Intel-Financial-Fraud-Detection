import React from 'react';

const PlaceholderPage = ({ title, moduleName, description, icon }) => {
  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={iconStyle}>{icon}</div>
        <h2 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '12px' }}>{title}</h2>
        <span style={badgeStyle}>Module: {moduleName}</span>
        <p style={descStyle}>{description}</p>
        
        <div style={dividerStyle}></div>
        
        <h4 style={sectionTitleStyle}>Planned Phase Features</h4>
        <ul style={listStyle}>
          <li>
            <strong>Real-time API Bindings:</strong> High-throughput REST controllers linking transaction streams from core banking gateways.
          </li>
          <li>
            <strong>ML Feature Preprocessing:</strong> Dynamic vectorization of client demographics, transaction volumes, geographic velocities, and device fingerprints.
          </li>
          <li>
            <strong>Heuristic Rules Engine:</strong> Complex Event Processing (CEP) to flag high-risk accounts instantly prior to final authorization.
          </li>
        </ul>
      </div>
    </div>
  );
};

// Explicit styles for a sleek developer preview card
const containerStyle = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  minHeight: '60vh',
};

const cardStyle = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  boxShadow: 'var(--glass-shadow)',
  padding: '48px',
  borderRadius: '20px',
  maxWidth: '680px',
  width: '100%',
  textAlign: 'center',
};

const iconStyle = {
  fontSize: '64px',
  marginBottom: '20px',
  animation: 'pulseGlow 2s infinite',
};

const badgeStyle = {
  display: 'inline-block',
  background: 'rgba(59, 130, 246, 0.15)',
  color: 'var(--primary)',
  border: '1px solid rgba(59, 130, 246, 0.3)',
  padding: '4px 12px',
  borderRadius: '99px',
  fontSize: '13px',
  fontWeight: '600',
  marginBottom: '24px',
  textTransform: 'uppercase',
};

const descStyle = {
  color: 'var(--text-secondary)',
  fontSize: '16px',
  lineHeight: '1.6',
  marginBottom: '24px',
};

const dividerStyle = {
  height: '1px',
  background: 'var(--border-color)',
  margin: '24px 0',
};

const sectionTitleStyle = {
  textAlign: 'left',
  fontSize: '15px',
  fontWeight: '600',
  color: 'var(--text-primary)',
  marginBottom: '12px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const listStyle = {
  textAlign: 'left',
  color: 'var(--text-secondary)',
  fontSize: '14px',
  lineHeight: '1.6',
  paddingLeft: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

export const Transactions = () => (
  <PlaceholderPage
    title="Transaction Management"
    moduleName="Transactions"
    description="This view will stream financial transactions from banking databases. Analysts will be able to search, filter by risk level, and drill down into details for individual transactions."
    icon="💳"
  />
);

export const FraudDetection = () => (
  <PlaceholderPage
    title="Fraud Intelligence Engine"
    moduleName="Fraud Detection"
    description="This view will list transaction risk analysis items, trigger Python ML models, and display feature importance charts highlighting why a transaction was flagged as fraudulent."
    icon="🛡️"
  />
);

export const Analytics = () => (
  <PlaceholderPage
    title="Risk Analytics Suite"
    moduleName="Analytics"
    description="Interactive charts showing temporal fraud trends, geographical heatmaps of suspect activities, risk distribution spreads, and model accuracy dashboards."
    icon="📈"
  />
);

export const Reports = () => (
  <PlaceholderPage
    title="Audit & Compliance Reports"
    moduleName="Reports"
    description="Generate and export compliance reports for financial authorities, including SAR (Suspicious Activity Reports) PDFs, and historical analysis snapshots."
    icon="📄"
  />
);
