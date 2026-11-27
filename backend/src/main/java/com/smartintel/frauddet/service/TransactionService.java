package com.smartintel.frauddet.service;

import com.smartintel.frauddet.dto.CsvUploadSummary;
import com.smartintel.frauddet.dto.DashboardSummary;
import com.smartintel.frauddet.dto.TransactionRequest;
import com.smartintel.frauddet.entity.Transaction;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.BadRequestException;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.TransactionRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class TransactionService {

    private final TransactionRepository transactionRepository;
    private final ActivityLogService activityLogService;
    private final FraudScoringService fraudScoringService;

    public TransactionService(TransactionRepository transactionRepository,
                              ActivityLogService activityLogService,
                              FraudScoringService fraudScoringService) {
        this.transactionRepository = transactionRepository;
        this.activityLogService = activityLogService;
        this.fraudScoringService = fraudScoringService;
    }

    @Transactional
    public Transaction createTransaction(TransactionRequest request, User user) {
        if (request.getTransactionId() != null && !request.getTransactionId().trim().isEmpty()) {
            if (transactionRepository.existsByTransactionId(request.getTransactionId())) {
                throw new BadRequestException("Transaction ID already exists: " + request.getTransactionId());
            }
        }

        Transaction transaction = new Transaction();
        transaction.setTransactionId(request.getTransactionId());
        transaction.setCustomerId(request.getCustomerId());
        transaction.setCustomerName(request.getCustomerName());
        transaction.setAmount(request.getAmount());
        transaction.setMerchantName(request.getMerchantName());
        transaction.setMerchantCategory(request.getMerchantCategory());
        transaction.setTransactionType(request.getTransactionType());
        transaction.setPaymentMethod(request.getPaymentMethod());
        transaction.setDeviceType(request.getDeviceType());
        transaction.setLocation(request.getLocation());
        transaction.setTransactionTime(request.getTransactionTime());
        transaction.setStatus(request.getStatus() != null ? request.getStatus() : "PENDING");

        Transaction saved = transactionRepository.save(transaction);
        fraudScoringService.evaluateAndSaveCase(saved, false);
        activityLogService.logActivity(user, "Created & scored transaction ID: " + saved.getTransactionId());
        return saved;
    }

    @Transactional(readOnly = true)
    public Transaction getTransactionById(Long id) {
        return transactionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found with ID: " + id));
    }

    @Transactional(readOnly = true)
    public Transaction getTransactionByTxnId(String txnId) {
        return transactionRepository.findByTransactionId(txnId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found with Code: " + txnId));
    }

    @Transactional
    public Transaction updateTransaction(Long id, TransactionRequest request, User user) {
        Transaction transaction = getTransactionById(id);

        transaction.setCustomerId(request.getCustomerId());
        transaction.setCustomerName(request.getCustomerName());
        transaction.setAmount(request.getAmount());
        transaction.setMerchantName(request.getMerchantName());
        transaction.setMerchantCategory(request.getMerchantCategory());
        transaction.setTransactionType(request.getTransactionType());
        transaction.setPaymentMethod(request.getPaymentMethod());
        transaction.setDeviceType(request.getDeviceType());
        transaction.setLocation(request.getLocation());
        transaction.setTransactionTime(request.getTransactionTime());
        if (request.getStatus() != null) {
            transaction.setStatus(request.getStatus());
        }

        Transaction updated = transactionRepository.save(transaction);
        fraudScoringService.evaluateAndSaveCase(updated, true);
        activityLogService.logActivity(user, "Updated & re-evaluated transaction ID: " + updated.getTransactionId());
        return updated;
    }

    @Transactional
    public void deleteTransaction(Long id, User user) {
        Transaction transaction = getTransactionById(id);
        transactionRepository.delete(transaction);
        activityLogService.logActivity(user, "Deleted transaction ID: " + transaction.getTransactionId());
    }

    @Transactional(readOnly = true)
    public Page<Transaction> searchTransactions(
            String transactionId,
            String customerName,
            String merchantName,
            BigDecimal minAmount,
            BigDecimal maxAmount,
            String paymentMethod,
            String location,
            String dateStr,
            int page,
            int size) {

        Specification<Transaction> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (transactionId != null && !transactionId.trim().isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("transactionId")), "%" + transactionId.toLowerCase() + "%"));
            }
            if (customerName != null && !customerName.trim().isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("customerName")), "%" + customerName.toLowerCase() + "%"));
            }
            if (merchantName != null && !merchantName.trim().isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("merchantName")), "%" + merchantName.toLowerCase() + "%"));
            }
            if (minAmount != null) {
                predicates.add(cb.ge(root.get("amount"), minAmount));
            }
            if (maxAmount != null) {
                predicates.add(cb.le(root.get("amount"), maxAmount));
            }
            if (paymentMethod != null && !paymentMethod.trim().isEmpty()) {
                predicates.add(cb.equal(cb.lower(root.get("paymentMethod")), paymentMethod.toLowerCase()));
            }
            if (location != null && !location.trim().isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("location")), "%" + location.toLowerCase() + "%"));
            }
            if (dateStr != null && !dateStr.trim().isEmpty()) {
                try {
                    LocalDate date = LocalDate.parse(dateStr);
                    LocalDateTime startOfDay = date.atStartOfDay();
                    LocalDateTime endOfDay = date.atTime(LocalTime.MAX);
                    predicates.add(cb.between(root.get("transactionTime"), startOfDay, endOfDay));
                } catch (DateTimeParseException e) {
                    // Ignore date if parse error
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        PageRequest pageRequest = PageRequest.of(page, size, Sort.by("transactionTime").descending());
        return transactionRepository.findAll(spec, pageRequest);
    }

    @Transactional(readOnly = true)
    public DashboardSummary getDashboardSummary() {
        List<Transaction> allTxns = transactionRepository.findAll();
        long totalCount = allTxns.size();

        LocalDate today = LocalDate.now();
        long todayCount = allTxns.stream()
                .filter(t -> t.getTransactionTime().toLocalDate().isEqual(today))
                .count();

        BigDecimal totalAmount = allTxns.stream()
                .map(Transaction::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Fetch top 10 recent transactions
        PageRequest pageRequest = PageRequest.of(0, 10, Sort.by("transactionTime").descending());
        List<Transaction> recentTxns = transactionRepository.findAll(pageRequest).getContent();

        return new DashboardSummary(totalCount, todayCount, totalAmount, recentTxns);
    }

    @Transactional
    public CsvUploadSummary uploadCsv(MultipartFile file, User user) {
        CsvUploadSummary summary = new CsvUploadSummary();

        if (file.isEmpty()) {
            summary.addFailure("Uploaded file is empty");
            return summary;
        }

        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {

            String line;
            int rowIndex = 0;
            boolean isHeader = true;

            // Date Format Parsers to match common formats
            DateTimeFormatter[] formatters = {
                    DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"),
                    DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss"),
                    DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"),
                    DateTimeFormatter.ofPattern("yyyy-MM-dd")
            };

            while ((line = reader.readLine()) != null) {
                rowIndex++;
                if (line.trim().isEmpty()) {
                    continue;
                }

                // Check for CSV Header
                if (isHeader) {
                    isHeader = false;
                    // Skip if header matches standard keywords
                    if (line.toLowerCase().contains("customer") || line.toLowerCase().contains("merchant") || line.toLowerCase().contains("amount")) {
                        continue;
                    }
                }

                // Standard split ignoring commas inside quotes
                String[] tokens = line.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)");
                if (tokens.length < 10) {
                    summary.addFailure("Row " + rowIndex + ": Insufficient columns (Expected at least 10, found " + tokens.length + ")");
                    continue;
                }

                // Cleanup tokens
                for (int i = 0; i < tokens.length; i++) {
                    tokens[i] = tokens[i].trim().replaceAll("^\"|\"$", "");
                }

                try {
                    String csvTxnId = tokens.length > 10 && !tokens[10].isEmpty() ? tokens[10] : null;
                    String customerId = tokens[0];
                    String customerName = tokens[1];
                    String amountStr = tokens[2];
                    String merchantName = tokens[3];
                    String merchantCategory = tokens[4];
                    String transactionType = tokens[5];
                    String paymentMethod = tokens[6];
                    String deviceType = tokens[7];
                    String location = tokens[8];
                    String timeStr = tokens[9];

                    // Validations
                    if (customerId.isEmpty() || customerName.isEmpty() || amountStr.isEmpty() ||
                            merchantName.isEmpty() || merchantCategory.isEmpty() || transactionType.isEmpty() ||
                            paymentMethod.isEmpty() || deviceType.isEmpty() || location.isEmpty() || timeStr.isEmpty()) {
                        summary.addFailure("Row " + rowIndex + ": Missing required transaction parameters");
                        continue;
                    }

                    BigDecimal amount;
                    try {
                        amount = new BigDecimal(amountStr);
                        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
                            summary.addFailure("Row " + rowIndex + ": Amount must be a positive decimal");
                            continue;
                        }
                    } catch (NumberFormatException e) {
                        summary.addFailure("Row " + rowIndex + ": Invalid decimal amount format '" + amountStr + "'");
                        continue;
                    }

                    LocalDateTime transTime = null;
                    for (DateTimeFormatter formatter : formatters) {
                        try {
                            if (formatter.toString().contains("HH")) {
                                transTime = LocalDateTime.parse(timeStr, formatter);
                            } else {
                                transTime = LocalDate.parse(timeStr, formatter).atStartOfDay();
                            }
                            break;
                        } catch (DateTimeParseException ignored) {
                        }
                    }

                    if (transTime == null) {
                        summary.addFailure("Row " + rowIndex + ": Invalid datetime format '" + timeStr + "'. Use 'yyyy-MM-dd HH:mm:ss'");
                        continue;
                    }

                    if (csvTxnId != null && transactionRepository.existsByTransactionId(csvTxnId)) {
                        summary.addFailure("Row " + rowIndex + ": Duplicate Transaction ID '" + csvTxnId + "'");
                        continue;
                    }

                    Transaction txn = new Transaction();
                    txn.setTransactionId(csvTxnId);
                    txn.setCustomerId(customerId);
                    txn.setCustomerName(customerName);
                    txn.setAmount(amount);
                    txn.setMerchantName(merchantName);
                    txn.setMerchantCategory(merchantCategory);
                    txn.setTransactionType(transactionType);
                    txn.setPaymentMethod(paymentMethod);
                    txn.setDeviceType(deviceType);
                    txn.setLocation(location);
                    txn.setTransactionTime(transTime);
                    txn.setStatus("PENDING");

                    Transaction savedTxn = transactionRepository.save(txn);
                    fraudScoringService.evaluateAndSaveCase(savedTxn, false);
                    summary.addSuccess();

                } catch (Exception e) {
                    summary.addFailure("Row " + rowIndex + ": Error saving transaction record (" + e.getMessage() + ")");
                }
            }

            activityLogService.logActivity(user, "CSV Bulk Import processed. Total: " + summary.getTotalProcessed() + ", Success: " + summary.getSuccessCount());

        } catch (Exception e) {
            summary.addFailure("Fatal error parsing CSV file: " + e.getMessage());
        }

        return summary;
    }
}
