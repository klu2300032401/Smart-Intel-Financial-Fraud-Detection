package com.smartintel.frauddet.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "fraud_cases")
public class FraudCase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "transaction_id", nullable = false, unique = true)
    private Transaction transaction;

    @Column(name = "risk_score", nullable = false)
    private Double riskScore;

    @Column(name = "risk_level", nullable = false, length = 50)
    private String riskLevel; // LOW, MEDIUM, HIGH, CRITICAL

    @Column(nullable = false, length = 50)
    private String status = "SUSPICIOUS"; // SUSPICIOUS, UNDER_INVESTIGATION, CONFIRMED_FRAUD, LEGITIMATE

    @Column(name = "fraud_indicators", length = 500)
    private String fraudIndicators;

    @Column(columnDefinition = "TEXT")
    private String reasons;

    @Column(name = "predicted_fraud_class")
    private Integer predictedFraudClass;

    @Column(name = "fraud_probability")
    private Double fraudProbability;

    @Column(name = "model_confidence")
    private Double modelConfidence;

    @Column(name = "scoring_source", length = 50)
    private String scoringSource;

    @Column(name = "model_name", length = 100)
    private String modelName;

    @Column(name = "risk_score_type", length = 50)
    private String riskScoreType;

    @Column(name = "anomaly_score")
    private Double anomalyScore;

    @Column(name = "is_anomaly")
    private Boolean isAnomaly;

    @Column(name = "behaviour_summary", columnDefinition = "TEXT")
    private String behaviourSummary;

    @Column(name = "explanation_details", columnDefinition = "TEXT")
    private String explanationDetails;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "assigned_analyst_id")
    private User assignedAnalyst;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public FraudCase() {
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Transaction getTransaction() {
        return transaction;
    }

    public void setTransaction(Transaction transaction) {
        this.transaction = transaction;
    }

    public Double getRiskScore() {
        return riskScore;
    }

    public void setRiskScore(Double riskScore) {
        this.riskScore = riskScore;
    }

    public String getRiskLevel() {
        return riskLevel;
    }

    public void setRiskLevel(String riskLevel) {
        this.riskLevel = riskLevel;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getFraudIndicators() {
        return fraudIndicators;
    }

    public void setFraudIndicators(String fraudIndicators) {
        this.fraudIndicators = fraudIndicators;
    }

    public String getReasons() {
        return reasons;
    }

    public void setReasons(String reasons) {
        this.reasons = reasons;
    }

    public User getAssignedAnalyst() {
        return assignedAnalyst;
    }

    public void setAssignedAnalyst(User assignedAnalyst) {
        this.assignedAnalyst = assignedAnalyst;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Integer getPredictedFraudClass() {
        return predictedFraudClass;
    }

    public void setPredictedFraudClass(Integer predictedFraudClass) {
        this.predictedFraudClass = predictedFraudClass;
    }

    public Double getFraudProbability() {
        return fraudProbability;
    }

    public void setFraudProbability(Double fraudProbability) {
        this.fraudProbability = fraudProbability;
    }

    public Double getModelConfidence() {
        return modelConfidence;
    }

    public void setModelConfidence(Double modelConfidence) {
        this.modelConfidence = modelConfidence;
    }

    public String getScoringSource() {
        return scoringSource;
    }

    public void setScoringSource(String scoringSource) {
        this.scoringSource = scoringSource;
    }

    public String getModelName() {
        return modelName;
    }

    public void setModelName(String modelName) {
        this.modelName = modelName;
    }

    public String getRiskScoreType() {
        return riskScoreType;
    }

    public void setRiskScoreType(String riskScoreType) {
        this.riskScoreType = riskScoreType;
    }

    public Double getAnomalyScore() {
        return anomalyScore;
    }

    public void setAnomalyScore(Double anomalyScore) {
        this.anomalyScore = anomalyScore;
    }

    public Boolean getIsAnomaly() {
        return isAnomaly;
    }

    public void setIsAnomaly(Boolean isAnomaly) {
        this.isAnomaly = isAnomaly;
    }

    public String getBehaviourSummary() {
        return behaviourSummary;
    }

    public void setBehaviourSummary(String behaviourSummary) {
        this.behaviourSummary = behaviourSummary;
    }

    public String getExplanationDetails() {
        return explanationDetails;
    }

    public void setExplanationDetails(String explanationDetails) {
        this.explanationDetails = explanationDetails;
    }
}
