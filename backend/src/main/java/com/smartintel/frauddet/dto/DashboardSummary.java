package com.smartintel.frauddet.dto;

import com.smartintel.frauddet.entity.Transaction;
import java.math.BigDecimal;
import java.util.List;

public class DashboardSummary {

    private long totalTransactions;
    private long todayTransactions;
    private BigDecimal totalAmount;
    private List<Transaction> recentTransactions;

    public DashboardSummary() {
    }

    public DashboardSummary(long totalTransactions, long todayTransactions, BigDecimal totalAmount, List<Transaction> recentTransactions) {
        this.totalTransactions = totalTransactions;
        this.todayTransactions = todayTransactions;
        this.totalAmount = totalAmount;
        this.recentTransactions = recentTransactions;
    }

    public long getTotalTransactions() {
        return totalTransactions;
    }

    public void setTotalTransactions(long totalTransactions) {
        this.totalTransactions = totalTransactions;
    }

    public long getTodayTransactions() {
        return todayTransactions;
    }

    public void setTodayTransactions(long todayTransactions) {
        this.todayTransactions = todayTransactions;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    public List<Transaction> getRecentTransactions() {
        return recentTransactions;
    }

    public void setRecentTransactions(List<Transaction> recentTransactions) {
        this.recentTransactions = recentTransactions;
    }
}
