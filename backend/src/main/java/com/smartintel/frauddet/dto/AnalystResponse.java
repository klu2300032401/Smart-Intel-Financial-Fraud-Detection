package com.smartintel.frauddet.dto;

import java.time.LocalDateTime;

public class AnalystResponse {

    private Long id;
    private String fullName;
    private String username;
    private String email;
    private boolean active;
    private LocalDateTime createdAt;

    // Performance metrics
    private long totalAssignedCases;
    private long pendingCases;
    private long underInvestigationCases;
    private long completedCases;
    private long confirmedFraudCases;

    public AnalystResponse() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public long getTotalAssignedCases() {
        return totalAssignedCases;
    }

    public void setTotalAssignedCases(long totalAssignedCases) {
        this.totalAssignedCases = totalAssignedCases;
    }

    public long getPendingCases() {
        return pendingCases;
    }

    public void setPendingCases(long pendingCases) {
        this.pendingCases = pendingCases;
    }

    public long getUnderInvestigationCases() {
        return underInvestigationCases;
    }

    public void setUnderInvestigationCases(long underInvestigationCases) {
        this.underInvestigationCases = underInvestigationCases;
    }

    public long getCompletedCases() {
        return completedCases;
    }

    public void setCompletedCases(long completedCases) {
        this.completedCases = completedCases;
    }

    public long getConfirmedFraudCases() {
        return confirmedFraudCases;
    }

    public void setConfirmedFraudCases(long confirmedFraudCases) {
        this.confirmedFraudCases = confirmedFraudCases;
    }
}
