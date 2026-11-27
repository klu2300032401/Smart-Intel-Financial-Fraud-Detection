package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.config.CustomUserDetails;
import com.smartintel.frauddet.dto.AnalystDashboardResponse;
import com.smartintel.frauddet.dto.ApiResponse;
import com.smartintel.frauddet.dto.CaseStatusRequest;
import com.smartintel.frauddet.dto.NoteRequest;
import com.smartintel.frauddet.dto.TransactionRequest;
import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.InvestigationNote;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.AnalystService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/analyst")
@PreAuthorize("hasAnyRole('ANALYST', 'ADMIN')")
public class AnalystController {

    private final AnalystService analystService;
    private final UserRepository userRepository;

    public AnalystController(AnalystService analystService, UserRepository userRepository) {
        this.analystService = analystService;
        this.userRepository = userRepository;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<AnalystDashboardResponse>> getDashboard(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Analyst account record missing"));
        
        AnalystDashboardResponse data = analystService.getDashboardData(user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Analyst Dashboard data retrieved", data)
        );
    }

    @GetMapping("/alerts")
    public ResponseEntity<ApiResponse<Page<FraudCase>>> getAlerts(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String riskLevel,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "date") String sortBy,
            @RequestParam(defaultValue = "DESC") String direction,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User account record missing"));
        
        Page<FraudCase> alerts = analystService.getAlerts(user, search, riskLevel, status, sortBy, direction, page, size);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Fraud alerts retrieved successfully", alerts)
        );
    }

    @GetMapping("/investigations/{transactionId}")
    public ResponseEntity<ApiResponse<FraudCase>> getInvestigationByTransaction(
            @PathVariable String transactionId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userDetails != null ? userRepository.findById(userDetails.getId()).orElse(null) : null;
        FraudCase fraudCase = analystService.getOrCreateInvestigation(transactionId, user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Investigation case retrieved", fraudCase)
        );
    }

    @PostMapping("/investigations/{transactionId}/rescore")
    public ResponseEntity<ApiResponse<FraudCase>> rescoreInvestigation(
            @PathVariable String transactionId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userDetails != null ? userRepository.findById(userDetails.getId()).orElse(null) : null;
        FraudCase fraudCase = analystService.rescoreInvestigation(transactionId, user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Investigation case re-evaluated by scoring engine", fraudCase)
        );
    }

    @PutMapping("/cases/{caseId}/status")
    public ResponseEntity<ApiResponse<FraudCase>> updateCaseStatus(
            @PathVariable Long caseId,
            @Valid @RequestBody CaseStatusRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Analyst account record missing"));
        
        FraudCase updatedCase = analystService.updateCaseStatus(caseId, request.getStatus(), user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Case status updated successfully", updatedCase)
        );
    }

    @GetMapping("/cases/{caseId}/notes")
    public ResponseEntity<ApiResponse<List<InvestigationNote>>> getNotes(@PathVariable Long caseId) {
        List<InvestigationNote> notes = analystService.getNotes(caseId);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Investigation notes retrieved", notes)
        );
    }

    @PostMapping("/cases/{caseId}/notes")
    public ResponseEntity<ApiResponse<InvestigationNote>> addNote(
            @PathVariable Long caseId,
            @Valid @RequestBody NoteRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Analyst account record missing"));
        
        InvestigationNote note = analystService.addNote(caseId, request.getContent(), user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Investigation note added successfully", note)
        );
    }

    @GetMapping("/customer-behavior")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getCustomerBehaviors(
            @RequestParam(required = false) String search) {
        List<Map<String, Object>> profiles = analystService.getCustomerBehaviors(search);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Customer behaviour profiles retrieved", profiles)
        );
    }

    @GetMapping("/customer-behavior/{customerId}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getCustomerBehaviorDetail(
            @PathVariable String customerId) {
        Map<String, Object> detail = analystService.getCustomerBehaviorDetail(customerId);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Customer behaviour detail retrieved", detail)
        );
    }

    @GetMapping("/monitoring/live")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getLiveMonitoringSnapshot() {
        Map<String, Object> snapshot = analystService.getLiveMonitoringSnapshot();
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Live monitoring snapshot retrieved", snapshot)
        );
    }

    @PostMapping("/monitoring/evaluate")
    public ResponseEntity<ApiResponse<FraudCase>> evaluateLiveTransaction(
            @Valid @RequestBody TransactionRequest request,
            @RequestParam(defaultValue = "false") boolean persist,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Analyst account record missing"));
        FraudCase evaluated = analystService.evaluateLiveTransaction(request, persist, user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, persist ? "Transaction saved and evaluated" : "Live risk preview evaluated", evaluated)
        );
    }

    @GetMapping("/notes")
    public ResponseEntity<ApiResponse<List<InvestigationNote>>> getAllInvestigationNotes(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String caseStatus,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User account record missing"));
        List<InvestigationNote> notes = analystService.getAllInvestigationNotes(user, search, caseStatus);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Investigation notes retrieved", notes)
        );
    }
}
