package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.dto.ApiResponse;
import com.smartintel.frauddet.dto.DashboardSummary;
import com.smartintel.frauddet.service.TransactionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final TransactionService transactionService;

    public DashboardController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<DashboardSummary>> getDashboardSummary() {
        DashboardSummary summary = transactionService.getDashboardSummary();
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Dashboard summary stats loaded successfully", summary)
        );
    }
}
