package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.dto.*;
import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.config.CustomUserDetails;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.AdminService;
import com.smartintel.frauddet.service.AnalystService;
import com.smartintel.frauddet.service.FraudScoringService;
import com.smartintel.frauddet.service.MlClientService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final AnalystService analystService;
    private final UserRepository userRepository;
    private final MlClientService mlClientService;
    private final FraudScoringService fraudScoringService;

    public AdminController(AdminService adminService,
                           AnalystService analystService,
                           UserRepository userRepository,
                           MlClientService mlClientService,
                           FraudScoringService fraudScoringService) {
        this.adminService = adminService;
        this.analystService = analystService;
        this.userRepository = userRepository;
        this.mlClientService = mlClientService;
        this.fraudScoringService = fraudScoringService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<AdminDashboardResponse>> getDashboard() {
        AdminDashboardResponse data = adminService.getDashboardData();
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Admin Dashboard data loaded successfully", data)
        );
    }

    @GetMapping("/analytics")
    public ResponseEntity<ApiResponse<AdminAnalyticsResponse>> getAnalytics(
            @RequestParam(defaultValue = "7DAYS") String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        
        AdminAnalyticsResponse data = adminService.getAnalyticsData(range, startDate, endDate);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analytics metrics loaded successfully", data)
        );
    }

    @GetMapping("/analytics/trends")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getAnalyticsTrends(
            @RequestParam(defaultValue = "7DAYS") String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        
        AdminAnalyticsResponse data = adminService.getAnalyticsData(range, startDate, endDate);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analytics trends loaded successfully", data.getDailyTrend())
        );
    }

    @GetMapping("/reports")
    public ResponseEntity<ApiResponse<AdminReportsResponse>> getReports(
            @RequestParam(defaultValue = "FRAUD_CASES") String reportType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String riskLevel,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String paymentMethod) {
        
        AdminReportsResponse data = adminService.getReportsData(reportType, startDate, endDate, riskLevel, status, paymentMethod);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Reports records generated successfully", data)
        );
    }

    @GetMapping("/ml/metrics")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getMlModelMetrics() {
        return ResponseEntity.ok(
                new ApiResponse<>(true, "ML model evaluation metrics retrieved", mlClientService.getModelMetrics())
        );
    }

    @GetMapping("/ml/health")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getMlServiceHealth() {
        return ResponseEntity.ok(
                new ApiResponse<>(true, "ML service health checked", mlClientService.getHealthStatus())
        );
    }

    @PostMapping("/ml/rescore")
    public ResponseEntity<ApiResponse<Map<String, Object>>> rescoreCases() {
        Map<String, Object> summary = fraudScoringService.rescoreUnscoredOrFallbackCases();
        return ResponseEntity.ok(
                new ApiResponse<>(true, "ML re-evaluation completed", summary)
        );
    }

    @GetMapping("/fraud-alerts")
    public ResponseEntity<ApiResponse<Page<FraudCase>>> getFraudAlerts(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String riskLevel,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "date") String sortBy,
            @RequestParam(defaultValue = "DESC") String direction,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        
        Page<FraudCase> alerts = analystService.getAlerts(null, search, riskLevel, status, sortBy, direction, page, size);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Admin fraud alerts queue loaded successfully", alerts)
        );
    }

    @GetMapping("/analysts")
    public ResponseEntity<ApiResponse<List<AnalystResponse>>> getAllAnalysts() {
        List<AnalystResponse> analysts = adminService.getAllAnalysts();
        return ResponseEntity.ok(
                new ApiResponse<>(true, "All Analysts retrieved successfully", analysts)
        );
    }

    @PostMapping("/analysts")
    public ResponseEntity<ApiResponse<AnalystResponse>> createAnalyst(@Valid @RequestBody AnalystRequest request) {
        AnalystResponse analyst = adminService.createAnalyst(request);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analyst created successfully", analyst)
        );
    }

    @GetMapping("/analysts/{id}")
    public ResponseEntity<ApiResponse<AnalystResponse>> getAnalystById(@PathVariable Long id) {
        AnalystResponse analyst = adminService.getAnalystById(id);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analyst details retrieved", analyst)
        );
    }

    @PutMapping("/analysts/{id}")
    public ResponseEntity<ApiResponse<AnalystResponse>> updateAnalyst(
            @PathVariable Long id,
            @Valid @RequestBody AnalystRequest request) {
        
        AnalystResponse analyst = adminService.updateAnalyst(id, request);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analyst details updated", analyst)
        );
    }

    @PutMapping("/analysts/{id}/status")
    public ResponseEntity<ApiResponse<AnalystResponse>> toggleAnalystStatus(
            @PathVariable Long id,
            @RequestParam boolean active) {
        
        AnalystResponse analyst = adminService.toggleAnalystStatus(id, active);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analyst active status toggled", analyst)
        );
    }

    @GetMapping("/analysts/{id}/performance")
    public ResponseEntity<ApiResponse<AnalystResponse>> getAnalystPerformance(@PathVariable Long id) {
        AnalystResponse analyst = adminService.getAnalystById(id);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analyst performance profile loaded", analyst)
        );
    }

    @PostMapping("/cases/{caseId}/assign")
    public ResponseEntity<ApiResponse<FraudCase>> assignCase(
            @PathVariable Long caseId,
            @Valid @RequestBody AssignRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        
        User admin = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Admin user account missing"));
        
        FraudCase updatedCase = adminService.assignCase(caseId, request.getAnalystId(), admin);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Case assigned successfully", updatedCase)
        );
    }

    @RequestMapping(value = "/cases/{caseId}/reassign", method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<ApiResponse<FraudCase>> reassignCase(
            @PathVariable Long caseId,
            @Valid @RequestBody AssignRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        
        User admin = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Admin user account missing"));
        
        FraudCase updatedCase = adminService.reassignCase(caseId, request.getAnalystId(), admin);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Case reassigned successfully", updatedCase)
        );
    }
}
