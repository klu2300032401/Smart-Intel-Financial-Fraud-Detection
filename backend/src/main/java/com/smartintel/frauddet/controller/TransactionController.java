package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.config.CustomUserDetails;
import com.smartintel.frauddet.dto.ApiResponse;
import com.smartintel.frauddet.dto.CsvUploadSummary;
import com.smartintel.frauddet.dto.TransactionRequest;
import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.Transaction;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.FraudScoringService;
import com.smartintel.frauddet.service.TransactionService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionService transactionService;
    private final UserRepository userRepository;
    private final FraudScoringService fraudScoringService;

    public TransactionController(TransactionService transactionService,
                                 UserRepository userRepository,
                                 FraudScoringService fraudScoringService) {
        this.transactionService = transactionService;
        this.userRepository = userRepository;
        this.fraudScoringService = fraudScoringService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Transaction>> createTransaction(
            @Valid @RequestBody TransactionRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Logged-in user record missing"));
        Transaction created = transactionService.createTransaction(request, user);
        return new ResponseEntity<>(
                new ApiResponse<>(true, "Transaction added successfully", created),
                HttpStatus.CREATED
        );
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Page<Transaction>>> searchTransactions(
            @RequestParam(required = false) String transactionId,
            @RequestParam(required = false) String customerName,
            @RequestParam(required = false) String merchantName,
            @RequestParam(required = false) BigDecimal minAmount,
            @RequestParam(required = false) BigDecimal maxAmount,
            @RequestParam(required = false) String paymentMethod,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String date,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Page<Transaction> result = transactionService.searchTransactions(
                transactionId, customerName, merchantName, minAmount, maxAmount,
                paymentMethod, location, date, page, size
        );

        return ResponseEntity.ok(
                new ApiResponse<>(true, "Transactions retrieved successfully", result)
        );
    }

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<com.smartintel.frauddet.dto.DashboardSummary>> getTransactionSummary() {
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Transaction summary retrieved successfully", transactionService.getDashboardSummary())
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<Transaction>> getTransactionById(@PathVariable Long id) {
        Transaction transaction = transactionService.getTransactionById(id);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Transaction metadata retrieved successfully", transaction)
        );
    }

    @GetMapping("/{id}/analysis")
    public ResponseEntity<ApiResponse<FraudCase>> getTransactionAnalysis(@PathVariable Long id) {
        Transaction transaction = transactionService.getTransactionById(id);
        FraudCase fraudCase = fraudScoringService.evaluateAndSaveCase(transaction, true);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Transaction ML & behavioural analysis retrieved", fraudCase)
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Transaction>> updateTransaction(
            @PathVariable Long id,
            @Valid @RequestBody TransactionRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Logged-in user record missing"));
        Transaction updated = transactionService.updateTransaction(id, request, user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Transaction updated successfully", updated)
        );
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<String>> deleteTransaction(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Logged-in user record missing"));
        transactionService.deleteTransaction(id, user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Transaction deleted successfully")
        );
    }

    @PostMapping("/upload-csv")
    public ResponseEntity<ApiResponse<CsvUploadSummary>> uploadCsv(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Logged-in user record missing"));
        CsvUploadSummary summary = transactionService.uploadCsv(file, user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "CSV processing completed", summary)
        );
    }
}
