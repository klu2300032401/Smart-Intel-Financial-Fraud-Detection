package com.smartintel.frauddet.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class AdminAnalyticsResponse {

    private long totalTransactions;
    private BigDecimal totalAmount;
    private long fraudTransactions;
    private long suspiciousTransactions;
    private long legitimateTransactions;
    private double fraudRate;
    private long mlScoredCount;
    private long fallbackScoredCount;
    private long predictedFraudCount;
    private long predictedGenuineCount;

    private Map<String, Long> statusDistribution;
    private Map<String, Long> riskDistribution;
    private Map<String, Long> paymentMethodDistribution;
    private Map<String, Long> merchantDistribution;
    private Map<String, Long> categoryDistribution;
    private Map<String, Long> locationDistribution;
    private Map<String, Long> scoringSourceDistribution;
    private List<Map<String, Object>> dailyTrend;

    public AdminAnalyticsResponse() {
    }

    public long getTotalTransactions() {
        return totalTransactions;
    }

    public void setTotalTransactions(long totalTransactions) {
        this.totalTransactions = totalTransactions;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    public long getFraudTransactions() {
        return fraudTransactions;
    }

    public void setFraudTransactions(long fraudTransactions) {
        this.fraudTransactions = fraudTransactions;
    }

    public long getSuspiciousTransactions() {
        return suspiciousTransactions;
    }

    public void setSuspiciousTransactions(long suspiciousTransactions) {
        this.suspiciousTransactions = suspiciousTransactions;
    }

    public long getLegitimateTransactions() {
        return legitimateTransactions;
    }

    public void setLegitimateTransactions(long legitimateTransactions) {
        this.legitimateTransactions = legitimateTransactions;
    }

    public Map<String, Long> getStatusDistribution() {
        return statusDistribution;
    }

    public void setStatusDistribution(Map<String, Long> statusDistribution) {
        this.statusDistribution = statusDistribution;
    }

    public Map<String, Long> getRiskDistribution() {
        return riskDistribution;
    }

    public void setRiskDistribution(Map<String, Long> riskDistribution) {
        this.riskDistribution = riskDistribution;
    }

    public Map<String, Long> getPaymentMethodDistribution() {
        return paymentMethodDistribution;
    }

    public void setPaymentMethodDistribution(Map<String, Long> paymentMethodDistribution) {
        this.paymentMethodDistribution = paymentMethodDistribution;
    }

    public Map<String, Long> getMerchantDistribution() {
        return merchantDistribution;
    }

    public void setMerchantDistribution(Map<String, Long> merchantDistribution) {
        this.merchantDistribution = merchantDistribution;
    }

    public List<Map<String, Object>> getDailyTrend() {
        return dailyTrend;
    }

    public void setDailyTrend(List<Map<String, Object>> dailyTrend) {
        this.dailyTrend = dailyTrend;
    }

    public double getFraudRate() {
        return fraudRate;
    }

    public void setFraudRate(double fraudRate) {
        this.fraudRate = fraudRate;
    }

    public long getMlScoredCount() {
        return mlScoredCount;
    }

    public void setMlScoredCount(long mlScoredCount) {
        this.mlScoredCount = mlScoredCount;
    }

    public long getFallbackScoredCount() {
        return fallbackScoredCount;
    }

    public void setFallbackScoredCount(long fallbackScoredCount) {
        this.fallbackScoredCount = fallbackScoredCount;
    }

    public long getPredictedFraudCount() {
        return predictedFraudCount;
    }

    public void setPredictedFraudCount(long predictedFraudCount) {
        this.predictedFraudCount = predictedFraudCount;
    }

    public long getPredictedGenuineCount() {
        return predictedGenuineCount;
    }

    public void setPredictedGenuineCount(long predictedGenuineCount) {
        this.predictedGenuineCount = predictedGenuineCount;
    }

    public Map<String, Long> getCategoryDistribution() {
        return categoryDistribution;
    }

    public void setCategoryDistribution(Map<String, Long> categoryDistribution) {
        this.categoryDistribution = categoryDistribution;
    }

    public Map<String, Long> getLocationDistribution() {
        return locationDistribution;
    }

    public void setLocationDistribution(Map<String, Long> locationDistribution) {
        this.locationDistribution = locationDistribution;
    }

    public Map<String, Long> getScoringSourceDistribution() {
        return scoringSourceDistribution;
    }

    public void setScoringSourceDistribution(Map<String, Long> scoringSourceDistribution) {
        this.scoringSourceDistribution = scoringSourceDistribution;
    }
}
