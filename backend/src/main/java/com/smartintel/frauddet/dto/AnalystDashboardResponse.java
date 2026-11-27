package com.smartintel.frauddet.dto;

import com.smartintel.frauddet.entity.FraudCase;
import java.util.List;
import java.util.Map;

public class AnalystDashboardResponse {

    private long totalSuspicious;
    private long pendingInvestigations;
    private long casesUnderInvestigation;
    private long confirmedFraud;
    private long legitimateReviewed;
    
    private List<FraudCase> recentAlerts;
    private List<FraudCase> highRiskTransactions;
    private List<ActivityLogResponse> recentActivity;
    
    // Charts data
    private Map<String, Long> statusDistribution;
    private Map<String, Long> riskDistribution;
    private List<Map<String, Object>> dailyTrend;

    public AnalystDashboardResponse() {
    }

    public long getTotalSuspicious() {
        return totalSuspicious;
    }

    public void setTotalSuspicious(long totalSuspicious) {
        this.totalSuspicious = totalSuspicious;
    }

    public long getPendingInvestigations() {
        return pendingInvestigations;
    }

    public void setPendingInvestigations(long pendingInvestigations) {
        this.pendingInvestigations = pendingInvestigations;
    }

    public long getCasesUnderInvestigation() {
        return casesUnderInvestigation;
    }

    public void setCasesUnderInvestigation(long casesUnderInvestigation) {
        this.casesUnderInvestigation = casesUnderInvestigation;
    }

    public long getConfirmedFraud() {
        return confirmedFraud;
    }

    public void setConfirmedFraud(long confirmedFraud) {
        this.confirmedFraud = confirmedFraud;
    }

    public long getLegitimateReviewed() {
        return legitimateReviewed;
    }

    public void setLegitimateReviewed(long legitimateReviewed) {
        this.legitimateReviewed = legitimateReviewed;
    }

    public List<FraudCase> getRecentAlerts() {
        return recentAlerts;
    }

    public void setRecentAlerts(List<FraudCase> recentAlerts) {
        this.recentAlerts = recentAlerts;
    }

    public List<FraudCase> getHighRiskTransactions() {
        return highRiskTransactions;
    }

    public void setHighRiskTransactions(List<FraudCase> highRiskTransactions) {
        this.highRiskTransactions = highRiskTransactions;
    }

    public List<ActivityLogResponse> getRecentActivity() {
        return recentActivity;
    }

    public void setRecentActivity(List<ActivityLogResponse> recentActivity) {
        this.recentActivity = recentActivity;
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

    public List<Map<String, Object>> getDailyTrend() {
        return dailyTrend;
    }

    public void setDailyTrend(List<Map<String, Object>> dailyTrend) {
        this.dailyTrend = dailyTrend;
    }
}
