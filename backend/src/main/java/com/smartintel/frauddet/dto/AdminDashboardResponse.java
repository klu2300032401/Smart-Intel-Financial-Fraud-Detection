package com.smartintel.frauddet.dto;

import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.Transaction;

import java.util.List;
import java.util.Map;

public class AdminDashboardResponse {

    private long totalTransactions;
    private long legitimateTransactions;
    private long suspiciousTransactions;
    private long confirmedFraudTransactions;
    private long underInvestigationTransactions;
    private long highRiskTransactions;

    private List<Transaction> recentTransactions;
    private List<FraudCase> recentFraudAlerts;
    private List<ActivityLogResponse> recentFraudActivity;

    private Map<String, Long> statusDistribution;
    private Map<String, Long> riskDistribution;
    private List<Map<String, Object>> trendsOverTime;

    public AdminDashboardResponse() {
    }

    public long getTotalTransactions() {
        return totalTransactions;
    }

    public void setTotalTransactions(long totalTransactions) {
        this.totalTransactions = totalTransactions;
    }

    public long getLegitimateTransactions() {
        return legitimateTransactions;
    }

    public void setLegitimateTransactions(long legitimateTransactions) {
        this.legitimateTransactions = legitimateTransactions;
    }

    public long getSuspiciousTransactions() {
        return suspiciousTransactions;
    }

    public void setSuspiciousTransactions(long suspiciousTransactions) {
        this.suspiciousTransactions = suspiciousTransactions;
    }

    public long getConfirmedFraudTransactions() {
        return confirmedFraudTransactions;
    }

    public void setConfirmedFraudTransactions(long confirmedFraudTransactions) {
        this.confirmedFraudTransactions = confirmedFraudTransactions;
    }

    public long getUnderInvestigationTransactions() {
        return underInvestigationTransactions;
    }

    public void setUnderInvestigationTransactions(long underInvestigationTransactions) {
        this.underInvestigationTransactions = underInvestigationTransactions;
    }

    public long getHighRiskTransactions() {
        return highRiskTransactions;
    }

    public void setHighRiskTransactions(long highRiskTransactions) {
        this.highRiskTransactions = highRiskTransactions;
    }

    public List<Transaction> getRecentTransactions() {
        return recentTransactions;
    }

    public void setRecentTransactions(List<Transaction> recentTransactions) {
        this.recentTransactions = recentTransactions;
    }

    public List<FraudCase> getRecentFraudAlerts() {
        return recentFraudAlerts;
    }

    public void setRecentFraudAlerts(List<FraudCase> recentFraudAlerts) {
        this.recentFraudAlerts = recentFraudAlerts;
    }

    public List<ActivityLogResponse> getRecentFraudActivity() {
        return recentFraudActivity;
    }

    public void setRecentFraudActivity(List<ActivityLogResponse> recentFraudActivity) {
        this.recentFraudActivity = recentFraudActivity;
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

    public List<Map<String, Object>> getTrendsOverTime() {
        return trendsOverTime;
    }

    public void setTrendsOverTime(List<Map<String, Object>> trendsOverTime) {
        this.trendsOverTime = trendsOverTime;
    }
}
