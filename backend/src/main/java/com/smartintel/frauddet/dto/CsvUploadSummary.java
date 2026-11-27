package com.smartintel.frauddet.dto;

import java.util.ArrayList;
import java.util.List;

public class CsvUploadSummary {

    private int totalProcessed = 0;
    private int successCount = 0;
    private int failureCount = 0;
    private List<String> errors = new ArrayList<>();

    public CsvUploadSummary() {
    }

    public CsvUploadSummary(int totalProcessed, int successCount, int failureCount, List<String> errors) {
        this.totalProcessed = totalProcessed;
        this.successCount = successCount;
        this.failureCount = failureCount;
        this.errors = errors;
    }

    public void addSuccess() {
        this.totalProcessed++;
        this.successCount++;
    }

    public void addFailure(String errorMessage) {
        this.totalProcessed++;
        this.failureCount++;
        this.errors.add(errorMessage);
    }

    public int getTotalProcessed() {
        return totalProcessed;
    }

    public void setTotalProcessed(int totalProcessed) {
        this.totalProcessed = totalProcessed;
    }

    public int getSuccessCount() {
        return successCount;
    }

    public void setSuccessCount(int successCount) {
        this.successCount = successCount;
    }

    public int getFailureCount() {
        return failureCount;
    }

    public void setFailureCount(int failureCount) {
        this.failureCount = failureCount;
    }

    public List<String> getErrors() {
        return errors;
    }

    public void setErrors(List<String> errors) {
        this.errors = errors;
    }
}
