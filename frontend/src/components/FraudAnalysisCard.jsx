import React, { useState } from 'react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const safeParseJson = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const FraudAnalysisCard = ({ fraudCase, onRescored }) => {
  const { showToast } = useToast();
  const [rescoring, setRescoring] = useState(false);

  if (!fraudCase) return null;

  const behaviour = safeParseJson(fraudCase.behaviourSummary);
  const explanation = safeParseJson(fraudCase.explanationDetails);
  const isMlScored = fraudCase.scoringSource === 'ML_ENGINE';
  const topFactors = explanation?.top_factors || [];
  const modelBreakdown = explanation?.model_breakdown || null;
  const contextAdj = explanation?.contextual_adjustment || null;
  const anomalyDetection = explanation?.anomaly_detection || null;

  const maxAbsContribution = Math.max(
    ...topFactors.map((f) => Math.abs(Number(f.contribution) || 0)),
    0.01
  );

  const handleRescore = async () => {
    const txnId = fraudCase.transaction?.transactionId;
    if (!txnId) return;
    setRescoring(true);
    try {
      const response = await api.post(`/analyst/investigations/${txnId}/rescore`);
      if (response.data?.success) {
        showToast('Transaction re-evaluated using the scoring engine.', 'success');
        if (onRescored) onRescored(response.data.data);
      }
    } catch (error) {
      console.error('Re-evaluation failed', error);
      showToast('Unable to re-evaluate transaction.', 'error');
    } finally {
      setRescoring(false);
    }
  };

  const riskColor =
    fraudCase.riskLevel === 'CRITICAL'
      ? '#f87171'
      : fraudCase.riskLevel === 'HIGH'
      ? '#ef4444'
      : fraudCase.riskLevel === 'MEDIUM'
      ? '#f59e0b'
      : '#10b981';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Card A: ML Prediction, Composite Risk Score & Explainability */}
      <div className="dashboard-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
            🛡️ Explainable Fraud Detection & Risk Scoring
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              fontSize: '11px',
              fontWeight: '700',
              padding: '3px 10px',
              borderRadius: '99px',
              background: isMlScored ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              color: isMlScored ? 'var(--success)' : 'var(--warning)',
              border: isMlScored ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(245, 158, 11, 0.25)'
            }}>
              {isMlScored ? `ML Engine: ${fraudCase.modelName || 'Active'}` : 'Heuristic Fallback (ML Offline)'}
            </span>
            <button
              type="button"
              onClick={handleRescore}
              disabled={rescoring}
              className="logout-btn"
              style={{ fontSize: '11px', padding: '4px 10px', border: '1px solid var(--border-color)', color: 'var(--primary)' }}
            >
              {rescoring ? 'Scoring...' : '↻ Re-evaluate'}
            </button>
          </div>
        </div>

        {/* Top Score & Prediction Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '16px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', background: 'rgba(255,255,255,0.02)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ position: 'relative', width: '64px', height: '64px', flexShrink: 0 }}>
              <svg width="64" height="64" viewBox="0 0 36 36">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="3.5"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke={riskColor}
                  strokeWidth="3.5"
                  strokeDasharray={`${Math.min(100, Math.max(0, fraudCase.riskScore || 0))}, 100`}
                />
              </svg>
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontWeight: '800', fontSize: '13px' }}>
                {Number(fraudCase.riskScore || 0).toFixed(1)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                {fraudCase.riskScoreType === 'COMPOSITE_RISK_INDEX' ? 'Composite Risk Index' : 'Heuristic Rule Score'}
              </div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: riskColor }}>
                {fraudCase.riskLevel}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                Scale 0-100 (Not a probability)
              </div>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>
              ML Model Prediction
            </div>
            {isMlScored && fraudCase.predictedFraudClass !== null && fraudCase.predictedFraudClass !== undefined ? (
              <>
                <div style={{ fontSize: '18px', fontWeight: '800', color: fraudCase.predictedFraudClass === 1 ? 'var(--danger)' : 'var(--success)' }}>
                  {fraudCase.predictedFraudClass === 1 ? 'FRAUD (Class 1)' : 'GENUINE (Class 0)'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Fraud Prob: <strong>{(fraudCase.fraudProbability * 100).toFixed(1)}%</strong> | Confidence: <strong>{(fraudCase.modelConfidence * 100).toFixed(1)}%</strong>
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--warning)' }}>
                  ML Unavailable
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Heuristic rule score only; no probability estimate available.
                </div>
              </>
            )}
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>
              Isolation Forest Anomaly
            </div>
            {fraudCase.anomalyScore !== null && fraudCase.anomalyScore !== undefined ? (
              <>
                <div style={{ fontSize: '18px', fontWeight: '800', color: fraudCase.isAnomaly ? '#f59e0b' : 'var(--success)' }}>
                  {fraudCase.isAnomaly ? 'ANOMALY FLAGGED' : 'INLIER PATTERN'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Anomaly Index: <strong>{Number(fraudCase.anomalyScore).toFixed(1)}/100</strong>
                  {anomalyDetection?.raw_score !== undefined ? ` (raw ${anomalyDetection.raw_score})` : ''}
                </div>
              </>
            ) : (
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                Anomaly detector unavailable in fallback mode.
              </div>
            )}
          </div>
        </div>

        {/* Cross-Model Agreement Pills */}
        {modelBreakdown && (
          <div style={{ marginBottom: '18px', padding: '12px', background: 'rgba(255,255,255,0.015)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px', fontWeight: '600' }}>
              Multi-Model Comparison Probabilities
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '12px' }}>
              <span style={{ padding: '4px 10px', borderRadius: '6px', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)' }}>
                Logistic Regression: <strong>{(modelBreakdown.logistic_regression_probability * 100).toFixed(1)}%</strong>
              </span>
              <span style={{ padding: '4px 10px', borderRadius: '6px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
                Random Forest: <strong>{(modelBreakdown.random_forest_probability * 100).toFixed(1)}%</strong>
              </span>
              <span style={{ padding: '4px 10px', borderRadius: '6px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}>
                XGBoost: <strong>{(modelBreakdown.xgboost_probability * 100).toFixed(1)}%</strong>
              </span>
              <span style={{ padding: '4px 10px', borderRadius: '6px', background: modelBreakdown.isolation_forest_anomaly ? 'rgba(239,68,68,0.1)' : 'rgba(148,163,184,0.1)', border: '1px solid rgba(148,163,184,0.2)' }}>
                Isolation Forest: <strong>{modelBreakdown.isolation_forest_anomaly ? 'Anomaly (-1)' : 'Normal (+1)'}</strong>
              </span>
            </div>
          </div>
        )}

        {/* Flagged Indicators */}
        <div style={{ marginBottom: '16px' }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '13px', display: 'block', marginBottom: '6px' }}>
            Investigation Indicators:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(fraudCase.fraudIndicators || 'Standard Pattern').split(',').map((ind, i) => (
              <span key={i} style={{ background: 'rgba(239,68,68,0.1)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.25)', padding: '3px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                ⚠️ {ind.trim()}
              </span>
            ))}
          </div>
        </div>

        {/* Summary Explanation */}
        <div style={{ marginBottom: topFactors.length > 0 ? '20px' : 0 }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Explanation Summary:</span>
          <p style={{ color: 'var(--text-primary)', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', margin: '6px 0 0 0', fontSize: '13px', lineHeight: '1.6' }}>
            {fraudCase.reasons}
          </p>
        </div>

        {/* Feature Attribution / SHAP Chart */}
        {topFactors.length > 0 && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>
                Top Contributing Factors ({explanation?.method || 'Feature Attributions'})
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                Red = increases fraud risk | Green = decreases fraud risk
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topFactors.map((factor, idx) => {
                const contrib = Number(factor.contribution) || 0;
                const widthPct = Math.min(100, Math.max(4, (Math.abs(contrib) / maxAbsContribution) * 100));
                const isPositive = contrib >= 0;
                return (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '190px 1fr 110px', alignItems: 'center', gap: '12px', fontSize: '12px' }}>
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`${factor.display_name}: ${factor.value}`}>
                      <strong style={{ color: 'var(--text-primary)' }}>{factor.display_name}</strong>
                      <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{factor.value}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.03)', height: '10px', borderRadius: '5px', overflow: 'hidden' }}>
                      <div style={{
                        width: `${widthPct}%`,
                        height: '100%',
                        borderRadius: '5px',
                        background: isPositive ? 'var(--danger)' : 'var(--success)'
                      }} />
                    </div>
                    <div style={{ textAlign: 'right', fontWeight: '700', color: isPositive ? '#f87171' : '#34d399', fontFamily: 'monospace' }}>
                      {isPositive ? '+' : ''}{contrib.toFixed(4)}
                      {factor.shap_log_odds_xgb !== undefined && (
                        <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '500' }}>
                          XGB SHAP: {factor.shap_log_odds_xgb >= 0 ? '+' : ''}{Number(factor.shap_log_odds_xgb).toFixed(3)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Card B: Customer Behaviour Analysis */}
      {behaviour && (
        <div className="dashboard-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-primary)', margin: 0 }}>
              👤 Customer Behaviour Context Analysis
            </h3>
            <span style={{
              fontSize: '11px',
              fontWeight: '700',
              padding: '3px 10px',
              borderRadius: '99px',
              background: behaviour.has_sufficient_history ? 'rgba(59,130,246,0.12)' : 'rgba(245,158,11,0.12)',
              color: behaviour.has_sufficient_history ? '#60a5fa' : 'var(--warning)',
              border: behaviour.has_sufficient_history ? '1px solid rgba(59,130,246,0.25)' : '1px solid rgba(245,158,11,0.25)'
            }}>
              {behaviour.history_status} ({behaviour.prior_transaction_count} prior txns)
            </span>
          </div>

          {!behaviour.has_sufficient_history ? (
            <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', padding: '14px', borderRadius: '8px', fontSize: '13px', color: '#fcd34d', marginBottom: '14px' }}>
              {behaviour.prior_transaction_count === 0
                ? 'Insufficient Historical Data: No prior transactions exist for this customer in the database. No customer spending baseline has been fabricated.'
                : `Limited Historical Data: Only ${behaviour.prior_transaction_count} prior transaction(s) found. Behavioural deviations are weighted conservatively.`}
            </div>
          ) : null}

          {behaviour.prior_transaction_count > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '16px', fontSize: '13px' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Historical Avg Spend</div>
                <strong style={{ fontSize: '15px' }}>${Number(behaviour.average_amount || 0).toFixed(2)}</strong>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Amount vs Avg Ratio</div>
                <strong style={{ fontSize: '15px', color: (behaviour.amount_to_avg_ratio || 1) >= 3 ? 'var(--danger)' : 'var(--text-primary)' }}>
                  {behaviour.amount_to_avg_ratio ?? 'N/A'}x
                </strong>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>24h Frequency</div>
                <strong style={{ fontSize: '15px' }}>{behaviour.transactions_last_24h} prior txns</strong>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Since Last Txn</div>
                <strong style={{ fontSize: '15px' }}>
                  {behaviour.hours_since_last_transaction !== null && behaviour.hours_since_last_transaction !== undefined
                    ? `${behaviour.hours_since_last_transaction} hrs`
                    : 'N/A'}
                </strong>
              </div>
            </div>
          )}

          {behaviour.prior_transaction_count > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <div>
                <strong>Known Locations:</strong> {(behaviour.known_locations || []).join(', ') || 'None'}{' '}
                {behaviour.is_new_location && <span style={{ color: '#f59e0b', fontWeight: '700' }}>(New Location)</span>}
              </div>
              <div>
                <strong>Known Devices:</strong> {(behaviour.known_devices || []).join(', ') || 'None'}{' '}
                {behaviour.is_new_device && <span style={{ color: '#f59e0b', fontWeight: '700' }}>(New Device)</span>}
              </div>
              <div>
                <strong>Known Categories:</strong> {(behaviour.known_categories || []).join(', ') || 'None'}{' '}
                {behaviour.is_new_merchant_category && <span style={{ color: '#f59e0b', fontWeight: '700' }}>(New Category)</span>}
              </div>
              <div>
                <strong>Known Methods:</strong> {(behaviour.known_payment_methods || []).join(', ') || 'None'}{' '}
                {behaviour.is_new_payment_method && <span style={{ color: '#f59e0b', fontWeight: '700' }}>(New Method)</span>}
              </div>
            </div>
          )}

          {contextAdj?.context_notes?.length > 0 && (
            <div style={{ marginTop: '14px', padding: '10px 12px', background: 'rgba(59,130,246,0.06)', borderRadius: '8px', border: '1px solid rgba(59,130,246,0.2)', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <strong>Contextual Calibration ({contextAdj.adjustment_points >= 0 ? '+' : ''}{contextAdj.adjustment_points} pts):</strong>{' '}
              {contextAdj.context_notes.join(' ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FraudAnalysisCard;
