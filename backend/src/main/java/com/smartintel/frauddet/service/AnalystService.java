package com.smartintel.frauddet.service;

import com.smartintel.frauddet.dto.ActivityLogResponse;
import com.smartintel.frauddet.dto.AnalystDashboardResponse;
import com.smartintel.frauddet.dto.TransactionRequest;
import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.InvestigationNote;
import com.smartintel.frauddet.entity.Transaction;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.BadRequestException;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.ActivityLogRepository;
import com.smartintel.frauddet.repository.FraudCaseRepository;
import com.smartintel.frauddet.repository.InvestigationNoteRepository;
import com.smartintel.frauddet.repository.TransactionRepository;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.entity.Role;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AnalystService {

    private final FraudCaseRepository fraudCaseRepository;
    private final InvestigationNoteRepository noteRepository;
    private final TransactionRepository transactionRepository;
    private final ActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;
    private final ActivityLogService activityLogService;
    private final PasswordEncoder passwordEncoder;
    private final FraudScoringService fraudScoringService;
    private final CustomerBehaviourService customerBehaviourService;
    private final MlClientService mlClientService;
    private final TransactionService transactionService;

    public AnalystService(FraudCaseRepository fraudCaseRepository,
                          InvestigationNoteRepository noteRepository,
                          TransactionRepository transactionRepository,
                          ActivityLogRepository activityLogRepository,
                          UserRepository userRepository,
                          ActivityLogService activityLogService,
                          PasswordEncoder passwordEncoder,
                          FraudScoringService fraudScoringService,
                          CustomerBehaviourService customerBehaviourService,
                          MlClientService mlClientService,
                          TransactionService transactionService) {
        this.fraudCaseRepository = fraudCaseRepository;
        this.noteRepository = noteRepository;
        this.transactionRepository = transactionRepository;
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
        this.activityLogService = activityLogService;
        this.passwordEncoder = passwordEncoder;
        this.fraudScoringService = fraudScoringService;
        this.customerBehaviourService = customerBehaviourService;
        this.mlClientService = mlClientService;
        this.transactionService = transactionService;
    }

    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    @Transactional
    public void initCasesOnStartup() {
        // User initialization is strictly managed by DataInitializer (Single Admin 'admin'/'admin', Analysts register publicly)

        // 1. Seed transactions if empty
        if (transactionRepository.count() == 0) {
            System.out.println("No transactions found. Seeding default ledger records...");
            
            Transaction t1 = new Transaction();
            t1.setTransactionId("TXN-827F38");
            t1.setCustomerId("CUST-1001");
            t1.setCustomerName("Alice Vance");
            t1.setAmount(new BigDecimal("1250.50"));
            t1.setMerchantName("Apex Electronics");
            t1.setMerchantCategory("Retail");
            t1.setTransactionType("Purchase");
            t1.setPaymentMethod("Credit Card");
            t1.setDeviceType("Mobile");
            t1.setLocation("New York, US");
            t1.setTransactionTime(LocalDateTime.now().minusHours(1));
            t1.setStatus("PENDING");

            Transaction t2 = new Transaction();
            t2.setTransactionId("TXN-93F91A");
            t2.setCustomerId("CUST-1002");
            t2.setCustomerName("Bob Smith");
            t2.setAmount(new BigDecimal("45.00"));
            t2.setMerchantName("Fresh Bites Cafe");
            t2.setMerchantCategory("Dining");
            t2.setTransactionType("Purchase");
            t2.setPaymentMethod("Debit Card");
            t2.setDeviceType("Desktop");
            t2.setLocation("Austin, US");
            t2.setTransactionTime(LocalDateTime.now().minusHours(2));
            t2.setStatus("PENDING");

            Transaction t3 = new Transaction();
            t3.setTransactionId("TXN-49C30E");
            t3.setCustomerId("CUST-1003");
            t3.setCustomerName("Charlie Brown");
            t3.setAmount(new BigDecimal("3200.00"));
            t3.setMerchantName("Crypto Exchange Co");
            t3.setMerchantCategory("Finance");
            t3.setTransactionType("Transfer");
            t3.setPaymentMethod("Bank Wire");
            t3.setDeviceType("Mobile");
            t3.setLocation("London, UK");
            t3.setTransactionTime(LocalDateTime.now().minusHours(5));
            t3.setStatus("PENDING");

            Transaction t4 = new Transaction();
            t4.setTransactionId("TXN-10B74D");
            t4.setCustomerId("CUST-1004");
            t4.setCustomerName("Diana Prince");
            t4.setAmount(new BigDecimal("89.99"));
            t4.setMerchantName("Amaze Shopping");
            t4.setMerchantCategory("E-Commerce");
            t4.setTransactionType("Purchase");
            t4.setPaymentMethod("Paypal");
            t4.setDeviceType("Tablet");
            t4.setLocation("Los Angeles, US");
            t4.setTransactionTime(LocalDateTime.now().minusHours(12));
            t4.setStatus("PENDING");

            Transaction t5 = new Transaction();
            t5.setTransactionId("TXN-55D11B");
            t5.setCustomerId("CUST-1005");
            t5.setCustomerName("Ethan Hunt");
            t5.setAmount(new BigDecimal("500.00"));
            t5.setMerchantName("SecureATM-9");
            t5.setMerchantCategory("Withdrawal");
            t5.setTransactionType("ATM");
            t5.setPaymentMethod("Debit Card");
            t5.setDeviceType("ATM Machine");
            t5.setLocation("Berlin, DE");
            t5.setTransactionTime(LocalDateTime.now().minusDays(1));
            t5.setStatus("PENDING");

            transactionRepository.saveAll(Arrays.asList(t1, t2, t3, t4, t5));
        }

        // 2. Seed fraud cases for any transactions missing them
        List<Transaction> transactions = transactionRepository.findAll();
        User analyst = null;

        for (Transaction txn : transactions) {
            if (!fraudCaseRepository.existsByTransaction(txn)) {
                FraudCase newCase = fraudScoringService.evaluateAndSaveCase(txn, false);

                // Seed custom statuses to make the dashboard charts look populated
                if (txn.getTransactionId().equals("TXN-93F91A")) {
                    newCase.setStatus("LEGITIMATE");
                    newCase.setAssignedAnalyst(analyst);
                    txn.setStatus("GENUINE");
                    transactionRepository.save(txn);
                } else if (txn.getTransactionId().equals("TXN-49C30E")) {
                    newCase.setStatus("UNDER_INVESTIGATION");
                    newCase.setAssignedAnalyst(analyst);
                } else if (txn.getTransactionId().equals("TXN-55D11B")) {
                    newCase.setStatus("CONFIRMED_FRAUD");
                    newCase.setAssignedAnalyst(analyst);
                    txn.setStatus("FRAUD_CONFIRMED");
                    transactionRepository.save(txn);
                }

                FraudCase savedCase = fraudCaseRepository.save(newCase);

                // 4. Seed initial notes matching seed cases
                if (txn.getTransactionId().equals("TXN-93F91A") && analyst != null) {
                    InvestigationNote note = new InvestigationNote();
                    note.setFraudCase(savedCase);
                    note.setAnalyst(analyst);
                    note.setContent("Reviewed transaction details. Verified small amount and typical cafe location. Customer regular pattern matches. Genuine transaction.");
                    noteRepository.save(note);
                } else if (txn.getTransactionId().equals("TXN-49C30E") && analyst != null) {
                    InvestigationNote note = new InvestigationNote();
                    note.setFraudCase(savedCase);
                    note.setAnalyst(analyst);
                    note.setContent("Large wire transfer flagged due to region change. Contacted card provider to verify customer authorization code.");
                    noteRepository.save(note);
                }
            }
        }
        System.out.println("Auto-initialized fraud cases on startup. Current total cases count: " + fraudCaseRepository.count());
    }

    @Transactional(readOnly = true)
    public AnalystDashboardResponse getDashboardData(User analyst) {
        AnalystDashboardResponse response = new AnalystDashboardResponse();

        // 1. Fetch all cases assigned to this analyst once to guarantee card & chart consistency
        Specification<FraudCase> baseSpec = (root, query, cb) -> cb.equal(root.get("assignedAnalyst").get("id"), analyst.getId());
        List<FraudCase> allCases = fraudCaseRepository.findAll(baseSpec);

        long total = allCases.size();
        long pending = allCases.stream().filter(c -> "SUSPICIOUS".equalsIgnoreCase(c.getStatus())).count();
        long underInvestigation = allCases.stream().filter(c -> "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())).count();
        long confirmed = allCases.stream().filter(c -> "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())).count();
        long legitimate = allCases.stream().filter(c -> "LEGITIMATE".equalsIgnoreCase(c.getStatus())).count();

        response.setTotalSuspicious(total);
        response.setPendingInvestigations(pending);
        response.setCasesUnderInvestigation(underInvestigation);
        response.setConfirmedFraud(confirmed);
        response.setLegitimateReviewed(legitimate);

        // 2. Recent alerts (Suspicious, newest first)
        List<FraudCase> recentAlerts = allCases.stream()
                .filter(c -> "SUSPICIOUS".equalsIgnoreCase(c.getStatus()))
                .sorted(Comparator.comparing(FraudCase::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(5)
                .collect(Collectors.toList());
        response.setRecentAlerts(recentAlerts);

        // 3. Latest Critical & High-Risk alerts (newest detection first, then highest risk score)
        List<FraudCase> highRiskAlerts = allCases.stream()
                .filter(c -> "HIGH".equalsIgnoreCase(c.getRiskLevel()) || "CRITICAL".equalsIgnoreCase(c.getRiskLevel()))
                .sorted(Comparator
                        .comparing(FraudCase::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(FraudCase::getRiskScore, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(5)
                .collect(Collectors.toList());
        response.setHighRiskTransactions(highRiskAlerts);

        // 4. Recent Activities directly for this analyst from audit log table
        List<ActivityLogResponse> activity = activityLogRepository.findTop15ByUserOrderByTimestampDesc(analyst)
                .stream()
                .map(log -> new ActivityLogResponse(
                        log.getId(),
                        log.getUser().getId(),
                        log.getUser().getFullName(),
                        log.getActivity(),
                        log.getTimestamp()
                )).collect(Collectors.toList());
        response.setRecentActivity(activity);

        // 5. Distributions (explicitly initialize all keys so charts & cards match exactly)
        Map<String, Long> statusDist = new LinkedHashMap<>();
        statusDist.put("SUSPICIOUS", pending);
        statusDist.put("UNDER_INVESTIGATION", underInvestigation);
        statusDist.put("CONFIRMED_FRAUD", confirmed);
        statusDist.put("LEGITIMATE", legitimate);
        response.setStatusDistribution(statusDist);

        Map<String, Long> riskDist = new LinkedHashMap<>();
        riskDist.put("LOW", allCases.stream().filter(c -> "LOW".equalsIgnoreCase(c.getRiskLevel())).count());
        riskDist.put("MEDIUM", allCases.stream().filter(c -> "MEDIUM".equalsIgnoreCase(c.getRiskLevel())).count());
        riskDist.put("HIGH", allCases.stream().filter(c -> "HIGH".equalsIgnoreCase(c.getRiskLevel())).count());
        riskDist.put("CRITICAL", allCases.stream().filter(c -> "CRITICAL".equalsIgnoreCase(c.getRiskLevel())).count());
        response.setRiskDistribution(riskDist);

        // 6. Daily trend (Past 7 days using real detection timestamps)
        Map<String, Long> trendMap = new LinkedHashMap<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");

        for (int i = 6; i >= 0; i--) {
            String dateStr = LocalDate.now().minusDays(i).format(formatter);
            trendMap.put(dateStr, 0L);
        }

        allCases.forEach(c -> {
            if (c.getCreatedAt() != null) {
                String dateStr = c.getCreatedAt().format(formatter);
                if (trendMap.containsKey(dateStr)) {
                    trendMap.put(dateStr, trendMap.get(dateStr) + 1L);
                }
            }
        });

        List<Map<String, Object>> trendList = new ArrayList<>();
        trendMap.forEach((k, v) -> {
            Map<String, Object> day = new HashMap<>();
            day.put("date", k);
            day.put("alerts", v);
            trendList.add(day);
        });
        response.setDailyTrend(trendList);

        return response;
    }

    @Transactional(readOnly = true)
    public Page<FraudCase> getAlerts(User caller, String search, String riskLevel, String status, String sortBy, String direction, int page, int size) {
        Specification<FraudCase> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (caller != null && caller.getRole() == Role.ROLE_ANALYST) {
                predicates.add(cb.equal(root.get("assignedAnalyst").get("id"), caller.getId()));
            }

            // Filter by search (Transaction ID, customer name, merchant)
            if (search != null && !search.trim().isEmpty()) {
                Join<FraudCase, Transaction> transactionJoin = root.join("transaction");
                Predicate searchTxnId = cb.like(cb.lower(transactionJoin.get("transactionId")), "%" + search.toLowerCase() + "%");
                Predicate searchCustName = cb.like(cb.lower(transactionJoin.get("customerName")), "%" + search.toLowerCase() + "%");
                Predicate searchMerchant = cb.like(cb.lower(transactionJoin.get("merchantName")), "%" + search.toLowerCase() + "%");
                predicates.add(cb.or(searchTxnId, searchCustName, searchMerchant));
            }

            // Filter by riskLevel
            if (riskLevel != null && !riskLevel.trim().isEmpty() && !riskLevel.equalsIgnoreCase("ALL")) {
                predicates.add(cb.equal(cb.upper(root.get("riskLevel")), riskLevel.toUpperCase()));
            }

            // Filter by status
            if (status != null && !status.trim().isEmpty() && !status.equalsIgnoreCase("ALL")) {
                predicates.add(cb.equal(cb.upper(root.get("status")), status.toUpperCase()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        // Custom Sorting
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");
        if (sortBy != null && !sortBy.trim().isEmpty()) {
            Sort.Direction dir = "ASC".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
            if (sortBy.equalsIgnoreCase("riskScore")) {
                sort = Sort.by(dir, "riskScore");
            } else if (sortBy.equalsIgnoreCase("date")) {
                sort = Sort.by(dir, "createdAt");
            } else if (sortBy.equalsIgnoreCase("amount")) {
                sort = Sort.by(dir, "transaction.amount");
            }
        }

        PageRequest pageRequest = PageRequest.of(page, size, sort);
        return fraudCaseRepository.findAll(spec, pageRequest);
    }

    @Transactional
    public FraudCase getOrCreateInvestigation(String transactionId) {
        return getOrCreateInvestigation(transactionId, null);
    }

    @Transactional
    public FraudCase getOrCreateInvestigation(String transactionId, User actor) {
        // Look up in repository
        Optional<FraudCase> existing = fraudCaseRepository.findByTransactionTransactionId(transactionId);
        if (existing.isPresent()) {
            FraudCase fc = existing.get();
            // Upgrade legacy seed cases missing ML / behaviour details if ML service is available
            if (fc.getScoringSource() == null || fc.getBehaviourSummary() == null) {
                return fraudScoringService.evaluateAndSaveCase(fc.getTransaction(), true);
            }
            return fc;
        }

        // Fetch transaction
        Transaction txn = transactionRepository.findByTransactionId(transactionId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found with ID: " + transactionId));

        FraudCase created = fraudScoringService.evaluateAndSaveCase(txn, false);
        if (actor != null) {
            activityLogService.logActivity(actor, "Created fraud case for transaction " + transactionId + " (Risk: " + created.getRiskLevel() + ")");
        }
        return created;
    }

    @Transactional
    public FraudCase rescoreInvestigation(String transactionId) {
        Transaction txn = transactionRepository.findByTransactionId(transactionId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found with ID: " + transactionId));
        return fraudScoringService.evaluateAndSaveCase(txn, true);
    }

    @Transactional
    public FraudCase rescoreInvestigation(String transactionId, User actor) {
        FraudCase updated = rescoreInvestigation(transactionId);
        if (actor != null) {
            activityLogService.logActivity(actor, "Analyzed transaction " + transactionId + " (Risk: " + updated.getRiskLevel() + ")");
        }
        return updated;
    }

    @Transactional
    public FraudCase updateCaseStatus(Long caseId, String status, User analyst) {
        FraudCase fraudCase = fraudCaseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Investigation case not found with ID: " + caseId));

        String upperStatus = status.toUpperCase();
        if (!Arrays.asList("SUSPICIOUS", "UNDER_INVESTIGATION", "CONFIRMED_FRAUD", "LEGITIMATE").contains(upperStatus)) {
            throw new BadRequestException("Invalid status value: " + status);
        }

        fraudCase.setStatus(upperStatus);
        fraudCase.setAssignedAnalyst(analyst);
        
        // Update Transaction status to sync
        Transaction transaction = fraudCase.getTransaction();
        if (upperStatus.equals("CONFIRMED_FRAUD")) {
            transaction.setStatus("FRAUD_CONFIRMED");
        } else if (upperStatus.equals("LEGITIMATE")) {
            transaction.setStatus("GENUINE");
        } else {
            transaction.setStatus("PENDING");
        }
        transactionRepository.save(transaction);

        FraudCase updated = fraudCaseRepository.save(fraudCase);
        
        activityLogService.logActivity(analyst, "Updated Case ID " + caseId + " status to " + upperStatus);
        return updated;
    }

    @Transactional(readOnly = true)
    public List<InvestigationNote> getNotes(Long caseId) {
        // Verify case exists
        if (!fraudCaseRepository.existsById(caseId)) {
            throw new ResourceNotFoundException("Investigation case not found with ID: " + caseId);
        }
        return noteRepository.findByFraudCaseIdOrderByCreatedAtDesc(caseId);
    }

    @Transactional
    public InvestigationNote addNote(Long caseId, String content, User analyst) {
        FraudCase fraudCase = fraudCaseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Investigation case not found with ID: " + caseId));

        if (content == null || content.trim().isEmpty()) {
            throw new BadRequestException("Note content cannot be empty");
        }

        InvestigationNote note = new InvestigationNote();
        note.setFraudCase(fraudCase);
        note.setAnalyst(analyst);
        note.setContent(content.trim());

        InvestigationNote saved = noteRepository.save(note);
        
        activityLogService.logActivity(analyst, "Added note to Case ID " + caseId);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getCustomerBehaviors(String search) {
        List<Transaction> allTxns = transactionRepository.findAll(Sort.by(Sort.Direction.DESC, "transactionTime"));
        List<FraudCase> allCases = fraudCaseRepository.findAll();
        Map<Long, FraudCase> caseByTxnDbId = allCases.stream()
                .filter(c -> c.getTransaction() != null)
                .collect(Collectors.toMap(c -> c.getTransaction().getId(), c -> c, (a, b) -> a));

        Map<String, List<Transaction>> grouped = allTxns.stream()
                .collect(Collectors.groupingBy(Transaction::getCustomerId, LinkedHashMap::new, Collectors.toList()));

        String q = search != null ? search.trim().toLowerCase() : "";
        List<Map<String, Object>> summaries = new ArrayList<>();

        for (Map.Entry<String, List<Transaction>> entry : grouped.entrySet()) {
            String custId = entry.getKey();
            List<Transaction> txns = entry.getValue();
            Transaction latest = txns.get(0);
            String custName = latest.getCustomerName() != null ? latest.getCustomerName() : "Unknown";

            if (!q.isEmpty() && !custId.toLowerCase().contains(q) && !custName.toLowerCase().contains(q)) {
                continue;
            }

            DoubleSummaryStatistics stats = txns.stream()
                    .filter(t -> t.getAmount() != null)
                    .mapToDouble(t -> t.getAmount().doubleValue())
                    .summaryStatistics();

            long flaggedCount = txns.stream()
                    .map(t -> caseByTxnDbId.get(t.getId()))
                    .filter(Objects::nonNull)
                    .filter(c -> "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())
                            || "SUSPICIOUS".equalsIgnoreCase(c.getStatus())
                            || "HIGH".equalsIgnoreCase(c.getRiskLevel())
                            || "CRITICAL".equalsIgnoreCase(c.getRiskLevel()))
                    .count();

            int count = txns.size();
            String historyStatus = count >= 3 ? "SUFFICIENT_HISTORY" : (count > 0 ? "LIMITED_HISTORY" : "INSUFFICIENT_HISTORY");

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("customerId", custId);
            item.put("customerName", custName);
            item.put("transactionCount", count);
            item.put("historyStatus", historyStatus);
            item.put("hasSufficientHistory", count >= 3);
            item.put("totalAmount", Math.round(stats.getSum() * 100.0) / 100.0);
            item.put("averageAmount", stats.getCount() > 0 ? Math.round(stats.getAverage() * 100.0) / 100.0 : 0.0);
            item.put("maxAmount", stats.getCount() > 0 ? Math.round(stats.getMax() * 100.0) / 100.0 : 0.0);
            item.put("distinctLocations", txns.stream().map(Transaction::getLocation).filter(Objects::nonNull).distinct().sorted().collect(Collectors.toList()));
            item.put("distinctDevices", txns.stream().map(Transaction::getDeviceType).filter(Objects::nonNull).distinct().sorted().collect(Collectors.toList()));
            item.put("distinctCategories", txns.stream().map(Transaction::getMerchantCategory).filter(Objects::nonNull).distinct().sorted().collect(Collectors.toList()));
            item.put("distinctPaymentMethods", txns.stream().map(Transaction::getPaymentMethod).filter(Objects::nonNull).distinct().sorted().collect(Collectors.toList()));
            item.put("lastTransactionTime", latest.getTransactionTime());
            item.put("flaggedCount", flaggedCount);
            summaries.add(item);
        }

        return summaries;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCustomerBehaviorDetail(String customerId) {
        List<Transaction> txnsDesc = transactionRepository.findByCustomerIdOrderByTransactionTimeDesc(customerId);
        if (txnsDesc.isEmpty()) {
            throw new ResourceNotFoundException("No transactions found for customer ID: " + customerId);
        }

        Transaction latest = txnsDesc.get(0);
        List<Transaction> prior = txnsDesc.size() > 1
                ? txnsDesc.subList(1, txnsDesc.size()).stream()
                    .sorted(Comparator.comparing(Transaction::getTransactionTime))
                    .collect(Collectors.toList())
                : Collections.emptyList();

        Map<String, Object> latestContext = customerBehaviourService.analyzeBehaviourProfile(latest, prior);

        DoubleSummaryStatistics stats = txnsDesc.stream()
                .filter(t -> t.getAmount() != null)
                .mapToDouble(t -> t.getAmount().doubleValue())
                .summaryStatistics();

        Map<String, Long> categoryCounts = txnsDesc.stream()
                .filter(t -> t.getMerchantCategory() != null)
                .collect(Collectors.groupingBy(Transaction::getMerchantCategory, Collectors.counting()));

        Map<String, Long> paymentMethodCounts = txnsDesc.stream()
                .filter(t -> t.getPaymentMethod() != null)
                .collect(Collectors.groupingBy(Transaction::getPaymentMethod, Collectors.counting()));

        Map<String, Long> locationCounts = txnsDesc.stream()
                .filter(t -> t.getLocation() != null)
                .collect(Collectors.groupingBy(Transaction::getLocation, Collectors.counting()));

        Map<String, Long> deviceCounts = txnsDesc.stream()
                .filter(t -> t.getDeviceType() != null)
                .collect(Collectors.groupingBy(Transaction::getDeviceType, Collectors.counting()));

        List<Map<String, Object>> timeline = new ArrayList<>();
        for (Transaction t : txnsDesc) {
            Optional<FraudCase> fcOpt = fraudCaseRepository.findByTransaction(t);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("transaction", t);
            row.put("fraudCase", fcOpt.orElse(null));
            timeline.add(row);
        }

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("customerId", customerId);
        detail.put("customerName", latest.getCustomerName());
        detail.put("transactionCount", txnsDesc.size());
        detail.put("historyStatus", txnsDesc.size() >= 3 ? "SUFFICIENT_HISTORY" : "LIMITED_HISTORY");
        detail.put("hasSufficientHistory", txnsDesc.size() >= 3);
        detail.put("totalAmount", Math.round(stats.getSum() * 100.0) / 100.0);
        detail.put("averageAmount", Math.round(stats.getAverage() * 100.0) / 100.0);
        detail.put("minAmount", Math.round(stats.getMin() * 100.0) / 100.0);
        detail.put("maxAmount", Math.round(stats.getMax() * 100.0) / 100.0);
        detail.put("categoryDistribution", categoryCounts);
        detail.put("paymentMethodDistribution", paymentMethodCounts);
        detail.put("locationDistribution", locationCounts);
        detail.put("deviceDistribution", deviceCounts);
        detail.put("latestBehaviourContext", latestContext);
        detail.put("transactions", timeline);
        return detail;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLiveMonitoringSnapshot() {
        List<Transaction> latestTxns = transactionRepository.findTop25ByOrderByTransactionTimeDesc();
        List<Map<String, Object>> feed = new ArrayList<>();

        long mlScored = 0;
        long fallbackScored = 0;
        long anomalies = 0;
        long highCritical = 0;
        LocalDateTime cutoff24h = LocalDateTime.now().minusHours(24);
        long last24h = 0;

        for (Transaction txn : latestTxns) {
            if (txn.getTransactionTime() != null && !txn.getTransactionTime().isBefore(cutoff24h)) {
                last24h++;
            }
            FraudCase fc = fraudCaseRepository.findByTransaction(txn).orElse(null);
            if (fc != null) {
                if ("ML_ENGINE".equalsIgnoreCase(fc.getScoringSource())) mlScored++;
                else fallbackScored++;
                if (Boolean.TRUE.equals(fc.getIsAnomaly())) anomalies++;
                if ("HIGH".equalsIgnoreCase(fc.getRiskLevel()) || "CRITICAL".equalsIgnoreCase(fc.getRiskLevel())) {
                    highCritical++;
                }
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("transaction", txn);
            item.put("fraudCase", fc);
            feed.add(item);
        }

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("mlHealth", mlClientService.getHealthStatus());
        snapshot.put("totalMonitored", latestTxns.size());
        snapshot.put("last24hCount", last24h);
        snapshot.put("mlScoredCount", mlScored);
        snapshot.put("fallbackScoredCount", fallbackScored);
        snapshot.put("anomaliesDetected", anomalies);
        snapshot.put("highCriticalCount", highCritical);
        snapshot.put("feed", feed);
        return snapshot;
    }

    @Transactional
    public FraudCase evaluateLiveTransaction(TransactionRequest request, boolean persist, User actor) {
        if (persist) {
            Transaction saved = transactionService.createTransaction(request, actor);
            return fraudCaseRepository.findByTransaction(saved)
                    .orElseGet(() -> fraudScoringService.evaluateAndSaveCase(saved, false));
        }

        Transaction transientTxn = new Transaction();
        transientTxn.setTransactionId(
                request.getTransactionId() != null && !request.getTransactionId().trim().isEmpty()
                        ? request.getTransactionId().trim()
                        : "PREVIEW-" + System.currentTimeMillis()
        );
        transientTxn.setCustomerId(request.getCustomerId());
        transientTxn.setCustomerName(request.getCustomerName());
        transientTxn.setAmount(request.getAmount());
        transientTxn.setMerchantName(request.getMerchantName());
        transientTxn.setMerchantCategory(request.getMerchantCategory());
        transientTxn.setTransactionType(request.getTransactionType());
        transientTxn.setPaymentMethod(request.getPaymentMethod());
        transientTxn.setDeviceType(request.getDeviceType());
        transientTxn.setLocation(request.getLocation());
        transientTxn.setTransactionTime(request.getTransactionTime());
        transientTxn.setStatus("PENDING");

        FraudCase preview = fraudScoringService.previewScore(transientTxn);
        if (actor != null) {
            activityLogService.logActivity(actor, "Analyzed live transaction preview for " + request.getCustomerId() + " (" + preview.getRiskLevel() + ")");
        }
        return preview;
    }

    @Transactional(readOnly = true)
    public List<InvestigationNote> getAllInvestigationNotes(User caller, String search, String caseStatus) {
        List<InvestigationNote> allNotes = noteRepository.findAllByOrderByCreatedAtDesc();
        String q = search != null ? search.trim().toLowerCase() : "";
        String statusFilter = caseStatus != null ? caseStatus.trim().toUpperCase() : "ALL";

        return allNotes.stream()
                .filter(n -> {
                    if (caller != null && caller.getRole() == Role.ROLE_ANALYST) {
                        boolean authoredByMe = n.getAnalyst() != null && Objects.equals(n.getAnalyst().getId(), caller.getId());
                        boolean assignedToMe = n.getFraudCase() != null
                                && n.getFraudCase().getAssignedAnalyst() != null
                                && Objects.equals(n.getFraudCase().getAssignedAnalyst().getId(), caller.getId());
                        if (!authoredByMe && !assignedToMe) return false;
                    }
                    if (!"ALL".equals(statusFilter) && !statusFilter.isEmpty()) {
                        if (n.getFraudCase() == null || !statusFilter.equalsIgnoreCase(n.getFraudCase().getStatus())) {
                            return false;
                        }
                    }
                    if (!q.isEmpty()) {
                        String content = n.getContent() != null ? n.getContent().toLowerCase() : "";
                        String txnId = n.getFraudCase() != null && n.getFraudCase().getTransaction() != null
                                ? n.getFraudCase().getTransaction().getTransactionId().toLowerCase() : "";
                        String custName = n.getFraudCase() != null && n.getFraudCase().getTransaction() != null
                                ? n.getFraudCase().getTransaction().getCustomerName().toLowerCase() : "";
                        return content.contains(q) || txnId.contains(q) || custName.contains(q);
                    }
                    return true;
                })
                .collect(Collectors.toList());
    }

    private double calculateDynamicRiskScore(Transaction txn) {
        double score = 10.0; // Base score
        BigDecimal amount = txn.getAmount();

        // Amount thresholds
        if (amount.compareTo(new BigDecimal("1000")) > 0) {
            score += 25.0;
        }
        if (amount.compareTo(new BigDecimal("3000")) > 0) {
            score += 20.0;
        }

        // Category risk
        if ("Finance".equalsIgnoreCase(txn.getMerchantCategory())) {
            score += 15.0;
        }

        // Method risk
        if ("Bank Wire".equalsIgnoreCase(txn.getPaymentMethod())) {
            score += 15.0;
        }

        // Location risk
        String loc = txn.getLocation();
        if (loc.contains("London") || loc.contains("Tokyo") || loc.contains("Berlin")) {
            score += 15.0;
        }

        // Time anomaly (Midnight - 4 AM)
        int hour = txn.getTransactionTime().getHour();
        if (hour >= 23 || hour <= 4) {
            score += 20.0;
        }

        return Math.min(score, 99.9);
    }

    private String evaluateRiskLevel(double score) {
        if (score < 30.0) return "LOW";
        if (score < 60.0) return "MEDIUM";
        if (score < 85.0) return "HIGH";
        return "CRITICAL";
    }

    private String generateRiskIndicators(Transaction txn, double score) {
        List<String> list = new ArrayList<>();
        if (txn.getAmount().compareTo(new BigDecimal("1000")) > 0) {
            list.add("High Transaction Amount");
        }
        int hour = txn.getTransactionTime().getHour();
        if (hour >= 23 || hour <= 4) {
            list.add("Off-Hours Activity");
        }
        if ("Bank Wire".equalsIgnoreCase(txn.getPaymentMethod())) {
            list.add("Irreversible Wire Method");
        }
        if ("Finance".equalsIgnoreCase(txn.getMerchantCategory())) {
            list.add("High Risk Merchant Type");
        }
        if (list.isEmpty()) {
            list.add("Standard Pattern");
        }
        return String.join(", ", list);
    }

    private String generateRiskReasons(Transaction txn, double score) {
        StringBuilder sb = new StringBuilder();
        sb.append("Transaction evaluated to risk score of ").append(String.format("%.1f", score)).append("%: ");
        List<String> details = new ArrayList<>();
        if (txn.getAmount().compareTo(new BigDecimal("1000")) > 0) {
            details.add("Transaction amount $" + txn.getAmount() + " is significantly higher than category averages");
        }
        int hour = txn.getTransactionTime().getHour();
        if (hour >= 23 || hour <= 4) {
            details.add("Event timestamp occurred off-hours (" + String.format("%02d:00", hour) + ")");
        }
        if (details.isEmpty()) {
            details.add("Evaluated standard transaction profile parameters.");
        }
        sb.append(String.join("; ", details)).append(".");
        return sb.toString();
    }
}
