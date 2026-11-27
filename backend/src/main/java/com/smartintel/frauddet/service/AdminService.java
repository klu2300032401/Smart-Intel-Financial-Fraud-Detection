package com.smartintel.frauddet.service;

import com.smartintel.frauddet.dto.*;
import com.smartintel.frauddet.entity.*;
import com.smartintel.frauddet.exception.*;
import com.smartintel.frauddet.repository.*;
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
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AdminService {

    private final TransactionRepository transactionRepository;
    private final FraudCaseRepository fraudCaseRepository;
    private final InvestigationNoteRepository investigationNoteRepository;
    private final ActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ActivityLogService activityLogService;

    public AdminService(TransactionRepository transactionRepository,
                        FraudCaseRepository fraudCaseRepository,
                        InvestigationNoteRepository investigationNoteRepository,
                        ActivityLogRepository activityLogRepository,
                        UserRepository userRepository,
                        PasswordEncoder passwordEncoder,
                        ActivityLogService activityLogService) {
        this.transactionRepository = transactionRepository;
        this.fraudCaseRepository = fraudCaseRepository;
        this.investigationNoteRepository = investigationNoteRepository;
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.activityLogService = activityLogService;
    }

    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboardData() {
        AdminDashboardResponse response = new AdminDashboardResponse();

        // 1. Summaries
        response.setTotalTransactions(transactionRepository.count());
        response.setLegitimateTransactions(fraudCaseRepository.findByStatus("LEGITIMATE").size());
        response.setSuspiciousTransactions(fraudCaseRepository.findByStatus("SUSPICIOUS").size());
        response.setConfirmedFraudTransactions(fraudCaseRepository.findByStatus("CONFIRMED_FRAUD").size());
        response.setUnderInvestigationTransactions(fraudCaseRepository.findByStatus("UNDER_INVESTIGATION").size());
        
        Specification<FraudCase> highRiskSpec = (root, query, cb) -> root.get("riskLevel").in("HIGH", "CRITICAL");
        response.setHighRiskTransactions(fraudCaseRepository.count(highRiskSpec));

        // 2. Recent lists
        PageRequest newestLimit = PageRequest.of(0, 5, Sort.by("transactionTime").descending());
        response.setRecentTransactions(transactionRepository.findAll(newestLimit).getContent());

        PageRequest alertsLimit = PageRequest.of(0, 5, Sort.by("createdAt").descending());
        Specification<FraudCase> alertSpec = (root, query, cb) -> cb.equal(root.get("status"), "SUSPICIOUS");
        response.setRecentFraudAlerts(fraudCaseRepository.findAll(alertSpec, alertsLimit).getContent());

        PageRequest activityLimit = PageRequest.of(0, 5, Sort.by("timestamp").descending());
        List<ActivityLogResponse> activity = activityLogRepository.findAll(activityLimit).getContent()
                .stream()
                .map(log -> new ActivityLogResponse(
                        log.getId(),
                        log.getUser().getId(),
                        log.getUser().getFullName(),
                        log.getActivity(),
                        log.getTimestamp()
                )).collect(Collectors.toList());
        response.setRecentFraudActivity(activity);

        // 3. Distributions
        List<FraudCase> allCases = fraudCaseRepository.findAll();
        
        Map<String, Long> statusDist = allCases.stream()
                .collect(Collectors.groupingBy(FraudCase::getStatus, Collectors.counting()));
        response.setStatusDistribution(statusDist);

        Map<String, Long> riskDist = allCases.stream()
                .collect(Collectors.groupingBy(FraudCase::getRiskLevel, Collectors.counting()));
        response.setRiskDistribution(riskDist);

        // 4. Trends (7 days)
        Map<String, Map<String, Object>> trendsMap = new LinkedHashMap<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        
        for (int i = 6; i >= 0; i--) {
            String dateStr = LocalDate.now().minusDays(i).format(formatter);
            Map<String, Object> counts = new HashMap<>();
            counts.put("total", 0L);
            counts.put("fraud", 0L);
            trendsMap.put(dateStr, counts);
        }

        List<Transaction> allTxns = transactionRepository.findAll();
        allTxns.forEach(t -> {
            String dateStr = t.getTransactionTime().format(formatter);
            if (trendsMap.containsKey(dateStr)) {
                Map<String, Object> counts = trendsMap.get(dateStr);
                counts.put("total", (Long) counts.get("total") + 1L);
            }
        });

        allCases.forEach(c -> {
            if ("CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())) {
                String dateStr = c.getCreatedAt().format(formatter);
                if (trendsMap.containsKey(dateStr)) {
                    Map<String, Object> counts = trendsMap.get(dateStr);
                    counts.put("fraud", (Long) counts.get("fraud") + 1L);
                }
            }
        });

        List<Map<String, Object>> trendsList = new ArrayList<>();
        trendsMap.forEach((k, v) -> {
            Map<String, Object> item = new HashMap<>();
            item.put("date", k);
            item.put("total", v.get("total"));
            item.put("fraud", v.get("fraud"));
            trendsList.add(item);
        });
        response.setTrendsOverTime(trendsList);

        return response;
    }

    @Transactional(readOnly = true)
    public AdminAnalyticsResponse getAnalyticsData(String range, LocalDate startDate, LocalDate endDate) {
        LocalDateTime startDateTime;
        LocalDateTime endDateTime = LocalDateTime.now().with(LocalTime.MAX);

        String upperRange = range != null ? range.toUpperCase() : "7DAYS";
        switch (upperRange) {
            case "TODAY":
                startDateTime = LocalDateTime.now().with(LocalTime.MIN);
                break;
            case "30DAYS":
                startDateTime = LocalDateTime.now().minusDays(30).with(LocalTime.MIN);
                break;
            case "3MONTHS":
                startDateTime = LocalDateTime.now().minusMonths(3).with(LocalTime.MIN);
                break;
            case "ALL":
                startDateTime = LocalDateTime.of(2000, 1, 1, 0, 0);
                endDateTime = LocalDateTime.now().plusYears(1);
                break;
            case "CUSTOM":
                startDateTime = startDate != null ? startDate.atStartOfDay() : LocalDateTime.now().minusDays(7).with(LocalTime.MIN);
                endDateTime = endDate != null ? endDate.atTime(LocalTime.MAX) : LocalDateTime.now().with(LocalTime.MAX);
                break;
            case "7DAYS":
            default:
                startDateTime = LocalDateTime.now().minusDays(7).with(LocalTime.MIN);
                break;
        }

        final LocalDateTime start = startDateTime;
        final LocalDateTime end = endDateTime;

        // Query transactions in range
        Specification<Transaction> txnSpec = (root, query, cb) -> cb.between(root.get("transactionTime"), start, end);
        List<Transaction> filteredTxns = transactionRepository.findAll(txnSpec);

        // Query fraud cases in range
        Specification<FraudCase> caseSpec = (root, query, cb) -> {
            Join<FraudCase, Transaction> txnJoin = root.join("transaction");
            return cb.between(txnJoin.get("transactionTime"), start, end);
        };
        List<FraudCase> filteredCases = fraudCaseRepository.findAll(caseSpec);

        AdminAnalyticsResponse response = new AdminAnalyticsResponse();
        response.setTotalTransactions(filteredTxns.size());

        BigDecimal totalAmt = filteredTxns.stream()
                .map(Transaction::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        response.setTotalAmount(totalAmt);

        long confirmedFraud = filteredCases.stream().filter(c -> "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())).count();
        long suspicious = filteredCases.stream().filter(c -> "SUSPICIOUS".equalsIgnoreCase(c.getStatus()) || "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())).count();
        long legitimate = filteredCases.stream().filter(c -> "LEGITIMATE".equalsIgnoreCase(c.getStatus())).count();
        response.setFraudTransactions(confirmedFraud);
        response.setSuspiciousTransactions(suspicious);
        response.setLegitimateTransactions(legitimate);

        long totalTxnsCount = filteredTxns.size();
        double fraudRate = totalTxnsCount > 0 ? Math.round(((double) (confirmedFraud + suspicious) / totalTxnsCount) * 10000.0) / 100.0 : 0.0;
        response.setFraudRate(fraudRate);

        long mlCount = filteredCases.stream().filter(c -> "ML_ENGINE".equalsIgnoreCase(c.getScoringSource())).count();
        long fallbackCount = filteredCases.stream().filter(c -> "RULE_BASED_FALLBACK".equalsIgnoreCase(c.getScoringSource())).count();
        response.setMlScoredCount(mlCount);
        response.setFallbackScoredCount(fallbackCount);

        response.setPredictedFraudCount(filteredCases.stream().filter(c -> Integer.valueOf(1).equals(c.getPredictedFraudClass())).count());
        response.setPredictedGenuineCount(filteredCases.stream().filter(c -> Integer.valueOf(0).equals(c.getPredictedFraudClass())).count());

        // Distributions
        Map<String, Long> statusDist = filteredCases.stream()
                .collect(Collectors.groupingBy(FraudCase::getStatus, Collectors.counting()));
        response.setStatusDistribution(statusDist);

        Map<String, Long> riskDist = filteredCases.stream()
                .collect(Collectors.groupingBy(FraudCase::getRiskLevel, Collectors.counting()));
        response.setRiskDistribution(riskDist);

        Map<String, Long> methodDist = filteredTxns.stream()
                .collect(Collectors.groupingBy(Transaction::getPaymentMethod, Collectors.counting()));
        response.setPaymentMethodDistribution(methodDist);

        Map<String, Long> merchantDist = filteredTxns.stream()
                .collect(Collectors.groupingBy(Transaction::getMerchantName, Collectors.counting()));
        response.setMerchantDistribution(merchantDist);

        Map<String, Long> categoryDist = filteredTxns.stream()
                .collect(Collectors.groupingBy(Transaction::getMerchantCategory, Collectors.counting()));
        response.setCategoryDistribution(categoryDist);

        Map<String, Long> locationDist = filteredTxns.stream()
                .collect(Collectors.groupingBy(Transaction::getLocation, Collectors.counting()));
        response.setLocationDistribution(locationDist);

        Map<String, Long> scoringDist = filteredCases.stream()
                .collect(Collectors.groupingBy(c -> c.getScoringSource() != null ? c.getScoringSource() : "LEGACY", Collectors.counting()));
        response.setScoringSourceDistribution(scoringDist);

        // Daily trend list based on range
        Map<String, Map<String, Object>> dailyTrendMap = new LinkedHashMap<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");

        LocalDate trendStart = start.toLocalDate();
        LocalDate trendEnd = end.toLocalDate();
        if ("ALL".equals(upperRange)) {
            if (!filteredTxns.isEmpty()) {
                trendStart = filteredTxns.stream().map(t -> t.getTransactionTime().toLocalDate()).min(LocalDate::compareTo).orElse(LocalDate.now().minusDays(7));
                trendEnd = filteredTxns.stream().map(t -> t.getTransactionTime().toLocalDate()).max(LocalDate::compareTo).orElse(LocalDate.now());
            } else {
                trendStart = LocalDate.now().minusDays(7);
                trendEnd = LocalDate.now();
            }
        }

        long daysBetween = ChronoUnit.DAYS.between(trendStart, trendEnd);
        if (daysBetween < 0) daysBetween = 0;
        if (daysBetween > 180) {
            trendStart = trendEnd.minusDays(180);
            daysBetween = 180;
        }

        for (int i = 0; i <= daysBetween; i++) {
            String dateStr = trendStart.plusDays(i).format(formatter);
            Map<String, Object> counts = new HashMap<>();
            counts.put("total", 0L);
            counts.put("fraud", 0L);
            counts.put("suspicious", 0L);
            dailyTrendMap.put(dateStr, counts);
        }

        filteredTxns.forEach(t -> {
            String dateStr = t.getTransactionTime().format(formatter);
            if (dailyTrendMap.containsKey(dateStr)) {
                Map<String, Object> counts = dailyTrendMap.get(dateStr);
                counts.put("total", (Long) counts.get("total") + 1L);
            }
        });

        filteredCases.forEach(c -> {
            String dateStr = c.getTransaction().getTransactionTime().format(formatter);
            if (dailyTrendMap.containsKey(dateStr)) {
                Map<String, Object> counts = dailyTrendMap.get(dateStr);
                if ("CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())) {
                    counts.put("fraud", (Long) counts.get("fraud") + 1L);
                } else if ("SUSPICIOUS".equalsIgnoreCase(c.getStatus()) || "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())) {
                    counts.put("suspicious", (Long) counts.get("suspicious") + 1L);
                }
            }
        });

        List<Map<String, Object>> trendList = new ArrayList<>();
        dailyTrendMap.forEach((k, v) -> {
            Map<String, Object> item = new HashMap<>();
            item.put("date", k);
            item.put("total", v.get("total"));
            item.put("fraud", v.get("fraud"));
            item.put("suspicious", v.get("suspicious"));
            trendList.add(item);
        });
        response.setDailyTrend(trendList);

        return response;
    }

    @Transactional(readOnly = true)
    public AdminReportsResponse getReportsData(String reportType, LocalDate startDate, LocalDate endDate, String riskLevel, String status, String paymentMethod) {
        String normalizedType = reportType != null ? reportType.toUpperCase() : "FRAUD_CASES";
        AdminReportsResponse response = new AdminReportsResponse();
        response.setReportType(normalizedType);

        if ("TRANSACTIONS".equals(normalizedType)) {
            Specification<Transaction> txnSpec = (root, query, cb) -> {
                List<Predicate> predicates = new ArrayList<>();
                if (startDate != null) {
                    predicates.add(cb.greaterThanOrEqualTo(root.get("transactionTime"), startDate.atStartOfDay()));
                }
                if (endDate != null) {
                    predicates.add(cb.lessThanOrEqualTo(root.get("transactionTime"), endDate.atTime(LocalTime.MAX)));
                }
                if (status != null && !status.trim().isEmpty() && !status.equalsIgnoreCase("ALL")) {
                    predicates.add(cb.equal(cb.upper(root.get("status")), status.toUpperCase()));
                }
                if (paymentMethod != null && !paymentMethod.trim().isEmpty() && !paymentMethod.equalsIgnoreCase("ALL")) {
                    predicates.add(cb.equal(cb.lower(root.get("paymentMethod")), paymentMethod.toLowerCase()));
                }
                return cb.and(predicates.toArray(new Predicate[0]));
            };

            List<Transaction> txns = transactionRepository.findAll(txnSpec, Sort.by("transactionTime").descending());
            response.setTransactionRecords(txns);
            response.setRecords(Collections.emptyList());
            response.setTotalRecords(txns.size());
            response.setTotalAmount(txns.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add));
            response.setTotalFraud(txns.stream().filter(t -> "FRAUD_CONFIRMED".equalsIgnoreCase(t.getStatus())).count());
            response.setTotalSuspicious(txns.stream().filter(t -> "PENDING".equalsIgnoreCase(t.getStatus())).count());
            response.setTotalLegitimate(txns.stream().filter(t -> "GENUINE".equalsIgnoreCase(t.getStatus())).count());
            return response;
        }

        if ("ANALYST_INVESTIGATIONS".equals(normalizedType)) {
            List<User> analysts = userRepository.findAll().stream()
                    .filter(u -> u.getRole() == Role.ROLE_ANALYST)
                    .collect(Collectors.toList());

            List<FraudCase> allCases = fraudCaseRepository.findAll();
            List<FraudCase> filteredCases = allCases.stream().filter(c -> {
                if (c.getAssignedAnalyst() == null) return false;
                LocalDateTime t = c.getTransaction().getTransactionTime();
                if (startDate != null && t.isBefore(startDate.atStartOfDay())) return false;
                if (endDate != null && t.isAfter(endDate.atTime(LocalTime.MAX))) return false;
                if (status != null && !status.equalsIgnoreCase("ALL") && !status.equalsIgnoreCase(c.getStatus())) return false;
                if (riskLevel != null && !riskLevel.equalsIgnoreCase("ALL") && !riskLevel.equalsIgnoreCase(c.getRiskLevel())) return false;
                return true;
            }).sorted(Comparator.comparing(FraudCase::getUpdatedAt).reversed()).collect(Collectors.toList());

            List<Map<String, Object>> analystSummaries = new ArrayList<>();
            for (User a : analysts) {
                List<FraudCase> aCases = filteredCases.stream()
                        .filter(c -> c.getAssignedAnalyst() != null && c.getAssignedAnalyst().getId().equals(a.getId()))
                        .collect(Collectors.toList());
                long total = aCases.size();
                long pending = aCases.stream().filter(c -> "SUSPICIOUS".equalsIgnoreCase(c.getStatus())).count();
                long investigating = aCases.stream().filter(c -> "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())).count();
                long confirmed = aCases.stream().filter(c -> "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())).count();
                long legit = aCases.stream().filter(c -> "LEGITIMATE".equalsIgnoreCase(c.getStatus())).count();
                long resolved = confirmed + legit;
                double resolutionRate = total > 0 ? Math.round(((double) resolved / total) * 1000.0) / 10.0 : 0.0;
                long notesCount = investigationNoteRepository.countByAnalystId(a.getId());

                Map<String, Object> row = new LinkedHashMap<>();
                row.put("analystId", a.getId());
                row.put("fullName", a.getFullName());
                row.put("username", a.getUsername());
                row.put("email", a.getEmail());
                row.put("active", a.isActive());
                row.put("totalAssigned", total);
                row.put("pending", pending);
                row.put("underInvestigation", investigating);
                row.put("confirmedFraud", confirmed);
                row.put("legitimate", legit);
                row.put("notesCount", notesCount);
                row.put("resolutionRatePct", resolutionRate);
                analystSummaries.add(row);
            }

            response.setAnalystReports(analystSummaries);
            response.setRecords(filteredCases);
            response.setTotalRecords(filteredCases.size());
            response.setTotalAmount(filteredCases.stream().map(c -> c.getTransaction().getAmount()).reduce(BigDecimal.ZERO, BigDecimal::add));
            response.setTotalFraud(filteredCases.stream().filter(c -> "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())).count());
            response.setTotalSuspicious(filteredCases.stream().filter(c -> "SUSPICIOUS".equalsIgnoreCase(c.getStatus()) || "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())).count());
            response.setTotalLegitimate(filteredCases.stream().filter(c -> "LEGITIMATE".equalsIgnoreCase(c.getStatus())).count());
            return response;
        }

        // Default: FRAUD_CASES
        Specification<FraudCase> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            Join<FraudCase, Transaction> txnJoin = root.join("transaction");

            // Filter date range
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(txnJoin.get("transactionTime"), startDate.atStartOfDay()));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(txnJoin.get("transactionTime"), endDate.atTime(LocalTime.MAX)));
            }

            // Filter risk level
            if (riskLevel != null && !riskLevel.trim().isEmpty() && !riskLevel.equalsIgnoreCase("ALL")) {
                predicates.add(cb.equal(cb.upper(root.get("riskLevel")), riskLevel.toUpperCase()));
            }

            // Filter status
            if (status != null && !status.trim().isEmpty() && !status.equalsIgnoreCase("ALL")) {
                predicates.add(cb.equal(cb.upper(root.get("status")), status.toUpperCase()));
            }

            // Filter payment method
            if (paymentMethod != null && !paymentMethod.trim().isEmpty() && !paymentMethod.equalsIgnoreCase("ALL")) {
                predicates.add(cb.equal(cb.lower(txnJoin.get("paymentMethod")), paymentMethod.toLowerCase()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        List<FraudCase> matched = fraudCaseRepository.findAll(spec, Sort.by("transaction.transactionTime").descending());

        response.setRecords(matched);
        response.setTotalRecords(matched.size());

        BigDecimal totalAmt = matched.stream()
                .map(c -> c.getTransaction().getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        response.setTotalAmount(totalAmt);

        long fraud = matched.stream().filter(c -> "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())).count();
        long suspicious = matched.stream().filter(c -> "SUSPICIOUS".equalsIgnoreCase(c.getStatus()) || "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())).count();
        long legit = matched.stream().filter(c -> "LEGITIMATE".equalsIgnoreCase(c.getStatus())).count();
        response.setTotalFraud(fraud);
        response.setTotalSuspicious(suspicious);
        response.setTotalLegitimate(legit);

        return response;
    }

    @Transactional(readOnly = true)
    public List<AnalystResponse> getAllAnalysts() {
        return userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.ROLE_ANALYST)
                .map(this::mapToAnalystResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public AnalystResponse getAnalystById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + id));
        if (user.getRole() != Role.ROLE_ANALYST) {
            throw new BadRequestException("Requested user is not an analyst");
        }
        return mapToAnalystResponse(user);
    }

    @Transactional
    public AnalystResponse createAnalyst(AnalystRequest request) {
        if (userRepository.findByEmail(request.getEmail()).isPresent()) {
            throw new BadRequestException("Email is already taken: " + request.getEmail());
        }

        User user = new User();
        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        String prefix = request.getEmail().split("@")[0].replaceAll("[^a-zA-Z0-9]", "");
        String uname = prefix.isEmpty() ? "analyst_" + System.currentTimeMillis() : prefix;
        if (userRepository.existsByUsername(uname) || "admin".equalsIgnoreCase(uname)) {
            uname = uname + "_" + (userRepository.count() + 1);
        }
        user.setUsername(uname);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.ROLE_ANALYST);
        user.setActive(request.getActive() != null ? request.getActive() : true);

        User saved = userRepository.save(user);
        return mapToAnalystResponse(saved);
    }

    @Transactional
    public AnalystResponse updateAnalyst(Long id, AnalystRequest request) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + id));
        if (user.getRole() != Role.ROLE_ANALYST) {
            throw new BadRequestException("User is not an analyst");
        }

        Optional<User> existingEmailUser = userRepository.findByEmail(request.getEmail());
        if (existingEmailUser.isPresent() && !existingEmailUser.get().getId().equals(id)) {
            throw new BadRequestException("Email is already taken: " + request.getEmail());
        }

        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        if (request.getActive() != null) {
            user.setActive(request.getActive());
        }
        if (request.getPassword() != null && !request.getPassword().trim().isEmpty()) {
            user.setPassword(passwordEncoder.encode(request.getPassword()));
        }

        User saved = userRepository.save(user);
        return mapToAnalystResponse(saved);
    }

    @Transactional
    public AnalystResponse toggleAnalystStatus(Long id, boolean active) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + id));
        if (user.getRole() != Role.ROLE_ANALYST) {
            throw new BadRequestException("User is not an analyst");
        }

        user.setActive(active);
        User saved = userRepository.save(user);
        return mapToAnalystResponse(saved);
    }

    @Transactional
    public FraudCase assignCase(Long caseId, Long analystId, User admin) {
        FraudCase fraudCase = fraudCaseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Fraud case not found with ID: " + caseId));
        
        User analyst = userRepository.findById(analystId)
                .orElseThrow(() -> new ResourceNotFoundException("Analyst not found with ID: " + analystId));
        
        if (analyst.getRole() != Role.ROLE_ANALYST) {
            throw new BadRequestException("Target user is not a Fraud Analyst");
        }
        if (!analyst.isActive()) {
            throw new BadRequestException("Cannot assign case to an inactive Analyst");
        }

        fraudCase.setAssignedAnalyst(analyst);
        fraudCase.setStatus("UNDER_INVESTIGATION");
        
        FraudCase saved = fraudCaseRepository.save(fraudCase);
        activityLogService.logActivity(admin, "Assigned Case ID " + caseId + " to Analyst " + analyst.getFullName());
        
        return saved;
    }

    @Transactional
    public FraudCase reassignCase(Long caseId, Long analystId, User admin) {
        FraudCase fraudCase = fraudCaseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Fraud case not found with ID: " + caseId));
        
        User analyst = userRepository.findById(analystId)
                .orElseThrow(() -> new ResourceNotFoundException("Analyst not found with ID: " + analystId));
        
        if (analyst.getRole() != Role.ROLE_ANALYST) {
            throw new BadRequestException("Target user is not a Fraud Analyst");
        }
        if (!analyst.isActive()) {
            throw new BadRequestException("Cannot reassign case to an inactive Analyst");
        }

        fraudCase.setAssignedAnalyst(analyst);
        
        FraudCase saved = fraudCaseRepository.save(fraudCase);
        activityLogService.logActivity(admin, "Reassigned Case ID " + caseId + " to Analyst " + analyst.getFullName());
        
        return saved;
    }

    private AnalystResponse mapToAnalystResponse(User user) {
        AnalystResponse res = new AnalystResponse();
        res.setId(user.getId());
        res.setFullName(user.getFullName());
        res.setUsername(user.getUsername());
        res.setEmail(user.getEmail());
        res.setActive(user.isActive());
        res.setCreatedAt(user.getCreatedAt());

        List<FraudCase> cases = fraudCaseRepository.findAll();
        
        long total = cases.stream().filter(c -> c.getAssignedAnalyst() != null && c.getAssignedAnalyst().getId().equals(user.getId())).count();
        long pending = cases.stream().filter(c -> c.getAssignedAnalyst() != null && c.getAssignedAnalyst().getId().equals(user.getId()) && "SUSPICIOUS".equalsIgnoreCase(c.getStatus())).count();
        long underInvestigation = cases.stream().filter(c -> c.getAssignedAnalyst() != null && c.getAssignedAnalyst().getId().equals(user.getId()) && "UNDER_INVESTIGATION".equalsIgnoreCase(c.getStatus())).count();
        long completed = cases.stream().filter(c -> c.getAssignedAnalyst() != null && c.getAssignedAnalyst().getId().equals(user.getId()) && ("LEGITIMATE".equalsIgnoreCase(c.getStatus()) || "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus()))).count();
        long confirmed = cases.stream().filter(c -> c.getAssignedAnalyst() != null && c.getAssignedAnalyst().getId().equals(user.getId()) && "CONFIRMED_FRAUD".equalsIgnoreCase(c.getStatus())).count();

        res.setTotalAssignedCases(total);
        res.setPendingCases(pending);
        res.setUnderInvestigationCases(underInvestigation);
        res.setCompletedCases(completed);
        res.setConfirmedFraudCases(confirmed);

        return res;
    }
}
