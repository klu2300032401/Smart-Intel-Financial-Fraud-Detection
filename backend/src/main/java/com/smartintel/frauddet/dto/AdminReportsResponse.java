package com.smartintel.frauddet.dto;

import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.Transaction;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class AdminReportsResponse {

    private String reportType = "FRAUD_CASES";
    private long totalRecords;
    private BigDecimal totalAmount;
    private long totalFraud;
    private long totalSuspicious;
    private long totalLegitimate;
    private List<FraudCase> records;
    private List<Transaction> transactionRecords;
    private List<Map<String, Object>> analystReports;

    public AdminReportsResponse() {
    }

    public long getTotalRecords() {
        return totalRecords;
    }

    public void setTotalRecords(long totalRecords) {
        this.totalRecords = totalRecords;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    public long getTotalFraud() {
        return totalFraud;
    }

    public void setTotalFraud(long totalFraud) {
        this.totalFraud = totalFraud;
    }

    public long getTotalSuspicious() {
        return totalSuspicious;
    }

    public void setTotalSuspicious(long totalSuspicious) {
        this.totalSuspicious = totalSuspicious;
    }

    public List<FraudCase> getRecords() {
        return records;
    }

    public void setRecords(List<FraudCase> records) {
        this.records = records;
    }

    public String getReportType() {
        return reportType;
    }

    public void setReportType(String reportType) {
        this.reportType = reportType;
    }

    public long getTotalLegitimate() {
        return totalLegitimate;
    }

    public void setTotalLegitimate(long totalLegitimate) {
        this.totalLegitimate = totalLegitimate;
    }

    public List<Transaction> getTransactionRecords() {
        return transactionRecords;
    }

    public void setTransactionRecords(List<Transaction> transactionRecords) {
        this.transactionRecords = transactionRecords;
    }

    public List<Map<String, Object>> getAnalystReports() {
        return analystReports;
    }

    public void setAnalystReports(List<Map<String, Object>> analystReports) {
        this.analystReports = analystReports;
    }
}
