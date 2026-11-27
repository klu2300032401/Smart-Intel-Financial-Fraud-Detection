package com.smartintel.frauddet;

import com.smartintel.frauddet.dto.TransactionRequest;
import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.Role;
import com.smartintel.frauddet.entity.Transaction;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.repository.FraudCaseRepository;
import com.smartintel.frauddet.repository.TransactionRepository;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.ActivityLogService;
import com.smartintel.frauddet.service.AdminService;
import com.smartintel.frauddet.service.AnalystService;
import com.smartintel.frauddet.service.CustomerBehaviourService;
import com.smartintel.frauddet.service.FraudScoringService;
import com.smartintel.frauddet.service.MlClientService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class FraudIntegrationTests {

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private FraudCaseRepository fraudCaseRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FraudScoringService fraudScoringService;

    @Autowired
    private CustomerBehaviourService customerBehaviourService;

    @Autowired
    private AdminService adminService;

    @Autowired
    private AnalystService analystService;

    @Autowired
    private MlClientService mlClientService;

    @Autowired
    private ActivityLogService activityLogService;

    @Test
    void contextLoadsAndAdminSeeded() {
        User admin = userRepository.findByUsername("admin").orElse(null);
        assertNotNull(admin, "Default admin account should be seeded");
    }

    @Test
    void customerBehaviourDetectsInsufficientHistoryWithoutFabricating() {
        Transaction txn = new Transaction();
        txn.setTransactionId("TXN-TEST-NOHIST-" + System.nanoTime());
        txn.setCustomerId("CUST-NOHIST-" + System.nanoTime());
        txn.setCustomerName("No History User");
        txn.setAmount(new BigDecimal("120.00"));
        txn.setMerchantName("Target Stores");
        txn.setMerchantCategory("Retail");
        txn.setTransactionType("Purchase");
        txn.setPaymentMethod("Credit Card");
        txn.setDeviceType("Mobile");
        txn.setLocation("New York, US");
        txn.setTransactionTime(LocalDateTime.now().minusMinutes(5));

        List<Transaction> prior = customerBehaviourService.getPriorTransactions(txn);
        assertTrue(prior.isEmpty());

        Map<String, Object> profile = customerBehaviourService.analyzeBehaviourProfile(txn, prior);
        assertEquals("INSUFFICIENT_HISTORY", profile.get("history_status"));
        assertFalse((Boolean) profile.get("has_sufficient_history"));
        assertNull(profile.get("average_amount"), "Should not invent historical average when unavailable");
    }

    @Test
    void fallbackScoringNeverMislabelsHeuristicScoreAsProbability() {
        Transaction txn = new Transaction();
        txn.setTransactionId("TXN-FALLBACK-" + System.nanoTime());
        txn.setCustomerId("CUST-FB-100");
        txn.setCustomerName("Fallback Tester");
        txn.setAmount(new BigDecimal("4200.00"));
        txn.setMerchantName("Crypto Exchange Co");
        txn.setMerchantCategory("Finance");
        txn.setTransactionType("Transfer");
        txn.setPaymentMethod("Bank Wire");
        txn.setDeviceType("Desktop");
        txn.setLocation("London, UK");
        txn.setTransactionTime(LocalDateTime.of(2026, 7, 23, 2, 0, 0));
        txn = transactionRepository.save(txn);

        FraudCase fc = fraudScoringService.evaluateAndSaveCase(txn, false);
        assertNotNull(fc.getId());
        assertNotNull(fc.getRiskScore());
        assertNotNull(fc.getRiskLevel());
        assertNotNull(fc.getBehaviourSummary());
        assertNotNull(fc.getExplanationDetails());

        if ("RULE_BASED_FALLBACK".equals(fc.getScoringSource())) {
            assertEquals("HEURISTIC_RULE_SCORE", fc.getRiskScoreType());
            assertNull(fc.getFraudProbability(), "Heuristic score must not be stored as a probability");
            assertNull(fc.getPredictedFraudClass());
        } else {
            assertEquals("ML_ENGINE", fc.getScoringSource());
            assertEquals("COMPOSITE_RISK_INDEX", fc.getRiskScoreType());
            assertNotNull(fc.getFraudProbability());
        }
    }

    @Test
    void analyticsAndReportsReturnConsistentData() {
        var analytics = adminService.getAnalyticsData("ALL", null, null);
        assertTrue(analytics.getTotalTransactions() >= 5);
        assertNotNull(analytics.getRiskDistribution());
        assertNotNull(analytics.getStatusDistribution());

        var fraudReport = adminService.getReportsData("FRAUD_CASES", null, null, null, null, null);
        assertNotNull(fraudReport.getRecords());
        assertEquals("FRAUD_CASES", fraudReport.getReportType());

        var txnReport = adminService.getReportsData("TRANSACTIONS", null, null, null, null, null);
        assertNotNull(txnReport.getTransactionRecords());
        assertEquals("TRANSACTIONS", txnReport.getReportType());

        var analystReport = adminService.getReportsData("ANALYST_INVESTIGATIONS", null, null, null, null, null);
        assertNotNull(analystReport.getAnalystReports());
        assertEquals("ANALYST_INVESTIGATIONS", analystReport.getReportType());
    }

    @Test
    void analystDashboardConsistencyAndAuditTrailScopedToAnalyst() {
        User admin = userRepository.findByUsername("admin").orElseThrow();
        User analyst = new User("dash_analyst_" + System.nanoTime(), "Dash Analyst", "dash_" + System.nanoTime() + "@smartintel.com", "pw", Role.ROLE_ANALYST);
        analyst = userRepository.save(analyst);

        // Log analyst activity, then 6 newer admin activities to verify analyst logs are not shadowed
        activityLogService.logActivity(analyst, "User login successful as ROLE_ANALYST");
        for (int i = 0; i < 6; i++) {
            activityLogService.logActivity(admin, "Admin background action " + i);
        }

        // Empty dataset check
        var emptyDash = analystService.getDashboardData(analyst);
        assertEquals(0L, emptyDash.getTotalSuspicious());
        assertEquals(0L, emptyDash.getStatusDistribution().get("SUSPICIOUS"));
        assertEquals(0L, emptyDash.getStatusDistribution().get("UNDER_INVESTIGATION"));
        assertEquals(0L, emptyDash.getStatusDistribution().get("CONFIRMED_FRAUD"));
        assertEquals(0L, emptyDash.getStatusDistribution().get("LEGITIMATE"));
        assertEquals(7, emptyDash.getDailyTrend().size());
        assertFalse(emptyDash.getRecentActivity().isEmpty(), "Analyst's own audit logs must not be shadowed by newer admin logs");

        // Assign a CRITICAL case and verify counts + status update consistency
        Transaction txn = new Transaction();
        txn.setTransactionId("TXN-DASH-" + System.nanoTime());
        txn.setCustomerId("CUST-DASH-1");
        txn.setCustomerName("Dash Customer");
        txn.setAmount(new BigDecimal("4900.00"));
        txn.setMerchantName("Crypto Exchange Co");
        txn.setMerchantCategory("Finance");
        txn.setTransactionType("Transfer");
        txn.setPaymentMethod("Bank Wire");
        txn.setDeviceType("Desktop");
        txn.setLocation("London, UK");
        txn.setTransactionTime(LocalDateTime.now());
        txn = transactionRepository.save(txn);

        FraudCase fc = new FraudCase();
        fc.setTransaction(txn);
        fc.setRiskScore(91.5);
        fc.setRiskLevel("CRITICAL");
        fc.setStatus("SUSPICIOUS");
        fc.setAssignedAnalyst(analyst);
        fc = fraudCaseRepository.save(fc);

        var activeDash = analystService.getDashboardData(analyst);
        assertEquals(1L, activeDash.getTotalSuspicious());
        assertEquals(1L, activeDash.getPendingInvestigations());
        long statusSum = activeDash.getStatusDistribution().values().stream().mapToLong(Long::longValue).sum();
        long riskSum = activeDash.getRiskDistribution().values().stream().mapToLong(Long::longValue).sum();
        assertEquals(activeDash.getTotalSuspicious(), statusSum);
        assertEquals(activeDash.getTotalSuspicious(), riskSum);
        assertEquals(1, activeDash.getHighRiskTransactions().size());

        analystService.updateCaseStatus(fc.getId(), "CONFIRMED_FRAUD", analyst);
        var updatedDash = analystService.getDashboardData(analyst);
        assertEquals(0L, updatedDash.getPendingInvestigations());
        assertEquals(1L, updatedDash.getConfirmedFraud());

        // Verify new Customer Behavior, Live Monitoring, and Investigation Notes service endpoints
        var customers = analystService.getCustomerBehaviors(null);
        assertFalse(customers.isEmpty());
        var custDetail = analystService.getCustomerBehaviorDetail("CUST-DASH-1");
        assertEquals("CUST-DASH-1", custDetail.get("customerId"));

        var liveSnapshot = analystService.getLiveMonitoringSnapshot();
        assertTrue(((Number) liveSnapshot.get("totalMonitored")).intValue() >= 1);

        TransactionRequest previewReq = new TransactionRequest();
        previewReq.setCustomerId("CUST-DASH-1");
        previewReq.setCustomerName("Dash Customer");
        previewReq.setAmount(new BigDecimal("250.00"));
        previewReq.setMerchantName("Target Stores");
        previewReq.setMerchantCategory("Retail");
        previewReq.setTransactionType("Purchase");
        previewReq.setPaymentMethod("Credit Card");
        previewReq.setDeviceType("Mobile");
        previewReq.setLocation("New York, US");
        previewReq.setTransactionTime(LocalDateTime.now());
        FraudCase preview = analystService.evaluateLiveTransaction(previewReq, false, analyst);
        assertNull(preview.getId(), "Preview scoring must not persist a FraudCase row");
        assertNotNull(preview.getRiskScore());
        assertNotNull(preview.getRiskLevel());

        analystService.addNote(fc.getId(), "Verified case details and behaviour.", analyst);
        var notes = analystService.getAllInvestigationNotes(analyst, "Verified", "CONFIRMED_FRAUD");
        assertEquals(1, notes.size());
    }
}
