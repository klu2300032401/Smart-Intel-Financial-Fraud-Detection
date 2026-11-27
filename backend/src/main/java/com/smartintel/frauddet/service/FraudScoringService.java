package com.smartintel.frauddet.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.Transaction;
import com.smartintel.frauddet.repository.FraudCaseRepository;
import com.smartintel.frauddet.repository.TransactionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class FraudScoringService {

    private static final Logger logger = LoggerFactory.getLogger(FraudScoringService.class);

    private final FraudCaseRepository fraudCaseRepository;
    private final TransactionRepository transactionRepository;
    private final CustomerBehaviourService customerBehaviourService;
    private final MlClientService mlClientService;
    private final ObjectMapper objectMapper;

    public FraudScoringService(
            FraudCaseRepository fraudCaseRepository,
            TransactionRepository transactionRepository,
            CustomerBehaviourService customerBehaviourService,
            MlClientService mlClientService,
            ObjectMapper objectMapper) {
        this.fraudCaseRepository = fraudCaseRepository;
        this.transactionRepository = transactionRepository;
        this.customerBehaviourService = customerBehaviourService;
        this.mlClientService = mlClientService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public FraudCase evaluateAndSaveCase(Transaction txn, boolean preserveExistingWorkflow) {
        Optional<FraudCase> existingOpt = fraudCaseRepository.findByTransaction(txn);
        FraudCase fraudCase = existingOpt.orElseGet(FraudCase::new);
        boolean isNewCase = existingOpt.isEmpty();

        fraudCase.setTransaction(txn);
        scoreIntoCase(fraudCase, txn, isNewCase, preserveExistingWorkflow, true);
        return fraudCaseRepository.save(fraudCase);
    }

    @Transactional(readOnly = true)
    public FraudCase previewScore(Transaction txn) {
        FraudCase preview = new FraudCase();
        preview.setTransaction(txn);
        preview.setStatus("PREVIEW");
        scoreIntoCase(preview, txn, true, false, false);
        return preview;
    }

    private void scoreIntoCase(
            FraudCase fraudCase,
            Transaction txn,
            boolean isNewCase,
            boolean preserveExistingWorkflow,
            boolean persistTxnStatus) {
        List<Transaction> priorTxns = customerBehaviourService.getPriorTransactions(txn);
        Map<String, Object> txnPayload = customerBehaviourService.toMlTransactionPayload(txn);
        List<Map<String, Object>> historyPayloads = priorTxns.stream()
                .map(customerBehaviourService::toMlTransactionPayload)
                .collect(Collectors.toList());

        Optional<Map<String, Object>> mlResultOpt = mlClientService.predict(txnPayload, historyPayloads);

        if (mlResultOpt.isPresent()) {
            applyMlPrediction(fraudCase, txn, mlResultOpt.get(), isNewCase, preserveExistingWorkflow, persistTxnStatus);
        } else {
            applyRuleBasedFallback(fraudCase, txn, priorTxns, isNewCase, preserveExistingWorkflow, persistTxnStatus);
        }
    }

    @SuppressWarnings("unchecked")
    private void applyMlPrediction(
            FraudCase fraudCase,
            Transaction txn,
            Map<String, Object> ml,
            boolean isNewCase,
            boolean preserveExistingWorkflow,
            boolean persistTxnStatus) {

        Integer predictedClass = toInt(ml.get("predicted_fraud_class"));
        Double fraudProb = toDouble(ml.get("fraud_probability"));
        Double confidence = toDouble(ml.get("model_confidence"));
        Double riskScore = toDouble(ml.get("risk_score"));
        String riskLevel = str(ml.get("risk_level"), "MEDIUM");
        String primaryModel = str(ml.get("primary_model"), "ML Ensemble");
        String riskScoreType = str(ml.get("risk_score_type"), "COMPOSITE_RISK_INDEX");

        Map<String, Object> anomalyMap = ml.get("anomaly_detection") instanceof Map
                ? (Map<String, Object>) ml.get("anomaly_detection")
                : Collections.emptyMap();
        Double anomalyIndex = toDouble(anomalyMap.get("anomaly_index"));
        Boolean isAnomaly = anomalyMap.get("is_anomaly") instanceof Boolean
                ? (Boolean) anomalyMap.get("is_anomaly")
                : Boolean.FALSE;

        List<String> indicatorsList = ml.get("indicators") instanceof List
                ? ((List<?>) ml.get("indicators")).stream().map(String::valueOf).collect(Collectors.toList())
                : Collections.singletonList("ML Evaluated");
        String indicatorsJoined = String.join(", ", indicatorsList);
        if (indicatorsJoined.length() > 495) {
            indicatorsJoined = indicatorsJoined.substring(0, 495);
        }

        Map<String, Object> explanationMap = ml.get("explanation") instanceof Map
                ? (Map<String, Object>) ml.get("explanation")
                : Collections.emptyMap();
        String summaryReason = str(explanationMap.get("summary"), "Evaluated by Python ML engine.");

        fraudCase.setPredictedFraudClass(predictedClass);
        fraudCase.setFraudProbability(fraudProb);
        fraudCase.setModelConfidence(confidence);
        fraudCase.setScoringSource("ML_ENGINE");
        fraudCase.setModelName(primaryModel);
        fraudCase.setRiskScore(riskScore != null ? riskScore : 50.0);
        fraudCase.setRiskScoreType(riskScoreType);
        fraudCase.setRiskLevel(riskLevel);
        fraudCase.setAnomalyScore(anomalyIndex);
        fraudCase.setIsAnomaly(isAnomaly);
        fraudCase.setFraudIndicators(indicatorsJoined);
        fraudCase.setReasons(summaryReason);
        fraudCase.setBehaviourSummary(toJson(ml.get("customer_behaviour")));

        Map<String, Object> fullExplanation = new LinkedHashMap<>(explanationMap);
        fullExplanation.put("model_breakdown", ml.get("model_breakdown"));
        fullExplanation.put("contextual_adjustment", ml.get("contextual_adjustment"));
        fullExplanation.put("anomaly_detection", anomalyMap);
        fraudCase.setExplanationDetails(toJson(fullExplanation));

        if (isNewCase || !preserveExistingWorkflow) {
            boolean isFlagged = (predictedClass != null && predictedClass == 1)
                    || (riskScore != null && riskScore >= 35.0);
            if ("FRAUD_CONFIRMED".equalsIgnoreCase(txn.getStatus())) {
                fraudCase.setStatus("CONFIRMED_FRAUD");
            } else if ("GENUINE".equalsIgnoreCase(txn.getStatus())) {
                fraudCase.setStatus("LEGITIMATE");
            } else {
                fraudCase.setStatus(isFlagged ? "SUSPICIOUS" : "LEGITIMATE");
                if (!isFlagged && persistTxnStatus) {
                    txn.setStatus("GENUINE");
                    transactionRepository.save(txn);
                }
            }
        }
    }

    private void applyRuleBasedFallback(
            FraudCase fraudCase,
            Transaction txn,
            List<Transaction> priorTxns,
            boolean isNewCase,
            boolean preserveExistingWorkflow,
            boolean persistTxnStatus) {

        Map<String, Object> behaviour = customerBehaviourService.analyzeBehaviourProfile(txn, priorTxns);
        double score = 10.0;
        List<String> indicators = new ArrayList<>();
        List<String> details = new ArrayList<>();
        List<Map<String, Object>> fallbackFactors = new ArrayList<>();

        BigDecimal amount = txn.getAmount() != null ? txn.getAmount() : BigDecimal.ZERO;
        int hour = txn.getTransactionTime() != null ? txn.getTransactionTime().getHour() : 12;
        boolean isNight = hour >= 23 || hour <= 4;

        if (amount.compareTo(new BigDecimal("3000")) > 0) {
            score += 35.0;
            indicators.add("High Transaction Amount");
            details.add("Amount $" + amount + " exceeds $3,000 threshold");
            fallbackFactors.add(factor("amount", "Transaction Amount", "$" + amount, 35.0, "INCREASES_RISK"));
        } else if (amount.compareTo(new BigDecimal("1000")) > 0) {
            score += 20.0;
            indicators.add("Elevated Transaction Amount");
            details.add("Amount $" + amount + " exceeds $1,000 threshold");
            fallbackFactors.add(factor("amount", "Transaction Amount", "$" + amount, 20.0, "INCREASES_RISK"));
        }

        if ("Finance".equalsIgnoreCase(txn.getMerchantCategory())) {
            score += 15.0;
            indicators.add("High Risk Merchant Type");
            details.add("Finance merchant category carries elevated transfer risk");
            fallbackFactors.add(factor("merchant_category", "Merchant Category", txn.getMerchantCategory(), 15.0, "INCREASES_RISK"));
        }

        if ("Bank Wire".equalsIgnoreCase(txn.getPaymentMethod())) {
            score += 15.0;
            indicators.add("Irreversible Wire Method");
            details.add("Irreversible Bank Wire payment method");
            fallbackFactors.add(factor("payment_method", "Payment Method", txn.getPaymentMethod(), 15.0, "INCREASES_RISK"));
        }

        if (isNight) {
            score += 18.0;
            indicators.add("Off-Hours Activity");
            details.add("Transaction occurred during late-night window (" + String.format("%02d:00", hour) + ")");
            fallbackFactors.add(factor("is_night", "Off-Hours Window", String.format("%02d:00", hour), 18.0, "INCREASES_RISK"));
        }

        boolean hasSufficientHistory = Boolean.TRUE.equals(behaviour.get("has_sufficient_history"));
        Double amtRatio = behaviour.get("amount_to_avg_ratio") instanceof Number
                ? ((Number) behaviour.get("amount_to_avg_ratio")).doubleValue()
                : null;
        boolean isNewLoc = Boolean.TRUE.equals(behaviour.get("is_new_location"));
        boolean isNewDev = Boolean.TRUE.equals(behaviour.get("is_new_device"));

        if (hasSufficientHistory) {
            if (amtRatio != null && amtRatio >= 4.0 && (isNight || isNewDev)) {
                score += 12.0;
                indicators.add(String.format("Spend %.1fx Above Avg", amtRatio));
                details.add(String.format("Spend is %.1fx customer's historical average alongside off-hours or new device", amtRatio));
                fallbackFactors.add(factor("amount_to_cust_avg_ratio", "Amount vs Customer Avg", amtRatio + "x", 12.0, "INCREASES_RISK"));
            } else if (isNewLoc && !isNewDev && !isNight && (amtRatio == null || amtRatio <= 2.5)) {
                score -= 5.0;
                details.add("New location with familiar device and normal daytime spending (possible travel)");
                fallbackFactors.add(factor("is_new_location", "Travel Context Mitigation", txn.getLocation(), -5.0, "DECREASES_RISK"));
            }
        } else {
            indicators.add(priorTxns.isEmpty() ? "No Customer History" : "Limited History");
            details.add(String.valueOf(behaviour.get("summary_note")));
        }

        if (indicators.isEmpty()) {
            indicators.add("Standard Pattern");
        }
        if (details.isEmpty()) {
            details.add("Standard transaction profile evaluated under fallback rules.");
        }

        double boundedScore = Math.max(1.0, Math.min(score, 99.9));
        String riskLevel = boundedScore < 30.0 ? "LOW"
                : boundedScore < 60.0 ? "MEDIUM"
                : boundedScore < 80.0 ? "HIGH" : "CRITICAL";

        // Heuristic fallback MUST NEVER present heuristic score as ML probability
        fraudCase.setPredictedFraudClass(null);
        fraudCase.setFraudProbability(null);
        fraudCase.setModelConfidence(null);
        fraudCase.setScoringSource("RULE_BASED_FALLBACK");
        fraudCase.setModelName("Java Heuristic Fallback (ML Offline)");
        fraudCase.setRiskScore(Math.round(boundedScore * 100.0) / 100.0);
        fraudCase.setRiskScoreType("HEURISTIC_RULE_SCORE");
        fraudCase.setRiskLevel(riskLevel);
        fraudCase.setAnomalyScore(null);
        fraudCase.setIsAnomaly(null);

        String indicatorsStr = String.join(", ", indicators);
        if (indicatorsStr.length() > 495) {
            indicatorsStr = indicatorsStr.substring(0, 495);
        }
        fraudCase.setFraudIndicators(indicatorsStr);

        String reasonSummary = String.format(
                "ML service unavailable — evaluated via Java heuristic fallback (Heuristic Rule Score: %.1f/100, NOT a probability): %s.",
                boundedScore, String.join("; ", details)
        );
        fraudCase.setReasons(reasonSummary);
        fraudCase.setBehaviourSummary(toJson(behaviour));

        Map<String, Object> exp = new LinkedHashMap<>();
        exp.put("method", "Java Rule-Based Heuristic Fallback (ML Service Unavailable)");
        exp.put("summary", reasonSummary);
        exp.put("top_factors", fallbackFactors);
        fraudCase.setExplanationDetails(toJson(exp));

        if (isNewCase || !preserveExistingWorkflow) {
            boolean flagged = boundedScore >= 40.0;
            if ("FRAUD_CONFIRMED".equalsIgnoreCase(txn.getStatus())) {
                fraudCase.setStatus("CONFIRMED_FRAUD");
            } else if ("GENUINE".equalsIgnoreCase(txn.getStatus())) {
                fraudCase.setStatus("LEGITIMATE");
            } else {
                fraudCase.setStatus(flagged ? "SUSPICIOUS" : "LEGITIMATE");
                if (!flagged && persistTxnStatus) {
                    txn.setStatus("GENUINE");
                    transactionRepository.save(txn);
                }
            }
        }
    }

    @Transactional
    public Map<String, Object> rescoreUnscoredOrFallbackCases() {
        List<Transaction> allTxns = transactionRepository.findAll();
        int evaluated = 0;
        int mlScored = 0;
        int fallbackScored = 0;

        for (Transaction txn : allTxns) {
            Optional<FraudCase> existingOpt = fraudCaseRepository.findByTransaction(txn);
            boolean needsEval = existingOpt.isEmpty()
                    || existingOpt.get().getScoringSource() == null
                    || !"ML_ENGINE".equals(existingOpt.get().getScoringSource());
            if (needsEval) {
                FraudCase saved = evaluateAndSaveCase(txn, true);
                evaluated++;
                if ("ML_ENGINE".equals(saved.getScoringSource())) {
                    mlScored++;
                } else {
                    fallbackScored++;
                }
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("evaluatedCases", evaluated);
        result.put("mlScored", mlScored);
        result.put("fallbackScored", fallbackScored);
        return result;
    }

    private Map<String, Object> factor(String feature, String displayName, String value, double contribution, String direction) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("feature", feature);
        m.put("display_name", displayName);
        m.put("value", value);
        m.put("contribution", contribution);
        m.put("direction", direction);
        return m;
    }

    private String toJson(Object obj) {
        if (obj == null) return null;
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JsonProcessingException e) {
            logger.warn("Failed to serialize JSON detail: {}", e.getMessage());
            return null;
        }
    }

    private Double toDouble(Object v) {
        if (v instanceof Number) return ((Number) v).doubleValue();
        return null;
    }

    private Integer toInt(Object v) {
        if (v instanceof Number) return ((Number) v).intValue();
        return null;
    }

    private String str(Object v, String fallback) {
        return v != null ? String.valueOf(v) : fallback;
    }
}
