package com.smartintel.frauddet.service;

import com.smartintel.frauddet.entity.Transaction;
import com.smartintel.frauddet.repository.TransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CustomerBehaviourService {

    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private final TransactionRepository transactionRepository;

    public CustomerBehaviourService(TransactionRepository transactionRepository) {
        this.transactionRepository = transactionRepository;
    }

    @Transactional(readOnly = true)
    public List<Transaction> getPriorTransactions(Transaction currentTxn) {
        if (currentTxn.getCustomerId() == null || currentTxn.getTransactionTime() == null) {
            return Collections.emptyList();
        }
        List<Transaction> recent = transactionRepository
                .findTop100ByCustomerIdAndTransactionTimeLessThanEqualOrderByTransactionTimeDesc(
                        currentTxn.getCustomerId(),
                        currentTxn.getTransactionTime()
                );

        return recent.stream()
                .filter(t -> !Objects.equals(t.getTransactionId(), currentTxn.getTransactionId()))
                .filter(t -> currentTxn.getId() == null || !Objects.equals(t.getId(), currentTxn.getId()))
                .sorted(Comparator.comparing(Transaction::getTransactionTime))
                .collect(Collectors.toList());
    }

    public Map<String, Object> toMlTransactionPayload(Transaction txn) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("transaction_id", txn.getTransactionId() != null ? txn.getTransactionId() : "TXN-PENDING");
        map.put("customer_id", txn.getCustomerId());
        map.put("customer_name", txn.getCustomerName());
        map.put("amount", txn.getAmount() != null ? txn.getAmount().doubleValue() : 0.0);
        map.put("merchant_name", txn.getMerchantName());
        map.put("merchant_category", txn.getMerchantCategory());
        map.put("transaction_type", txn.getTransactionType());
        map.put("payment_method", txn.getPaymentMethod());
        map.put("device_type", txn.getDeviceType());
        map.put("location", txn.getLocation());
        map.put("transaction_time", txn.getTransactionTime().format(ISO_FMT));
        return map;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> analyzeBehaviourProfile(Transaction currentTxn, List<Transaction> priorTxns) {
        Map<String, Object> profile = new LinkedHashMap<>();
        int priorCount = priorTxns.size();
        boolean hasSufficientHistory = priorCount >= 3;

        profile.put("customer_id", currentTxn.getCustomerId());
        profile.put("prior_transaction_count", priorCount);
        profile.put("has_sufficient_history", hasSufficientHistory);
        profile.put("history_status",
                priorCount >= 3 ? "SUFFICIENT_HISTORY" : (priorCount > 0 ? "LIMITED_HISTORY" : "INSUFFICIENT_HISTORY"));

        if (priorCount == 0) {
            profile.put("average_amount", null);
            profile.put("min_amount", null);
            profile.put("max_amount", null);
            profile.put("amount_to_avg_ratio", null);
            profile.put("transactions_last_24h", 0);
            profile.put("hours_since_last_transaction", null);
            profile.put("known_locations", Collections.emptyList());
            profile.put("known_devices", Collections.emptyList());
            profile.put("known_categories", Collections.emptyList());
            profile.put("known_payment_methods", Collections.emptyList());
            profile.put("is_new_location", false);
            profile.put("is_new_device", false);
            profile.put("is_new_merchant_category", false);
            profile.put("is_new_payment_method", false);
            profile.put("summary_note", "No prior transactions recorded for this customer. Assessment does not fabricate historical baseline.");
            return profile;
        }

        DoubleSummaryStatistics amtStats = priorTxns.stream()
                .filter(t -> t.getAmount() != null)
                .mapToDouble(t -> t.getAmount().doubleValue())
                .summaryStatistics();

        double avgAmt = amtStats.getCount() > 0 ? amtStats.getAverage() : 0.0;
        double curAmt = currentTxn.getAmount() != null ? currentTxn.getAmount().doubleValue() : 0.0;
        Double ratio = avgAmt > 0 ? Math.round((curAmt / avgAmt) * 100.0) / 100.0 : null;

        LocalDateTime curTime = currentTxn.getTransactionTime();
        LocalDateTime cutoff24h = curTime.minusHours(24);
        long freq24h = priorTxns.stream()
                .filter(t -> t.getTransactionTime() != null && !t.getTransactionTime().isBefore(cutoff24h))
                .count();

        Transaction lastTxn = priorTxns.get(priorTxns.size() - 1);
        double hoursSinceLast = Duration.between(lastTxn.getTransactionTime(), curTime).toMinutes() / 60.0;

        Set<String> locations = priorTxns.stream().map(Transaction::getLocation).filter(Objects::nonNull).collect(Collectors.toCollection(TreeSet::new));
        Set<String> devices = priorTxns.stream().map(Transaction::getDeviceType).filter(Objects::nonNull).collect(Collectors.toCollection(TreeSet::new));
        Set<String> categories = priorTxns.stream().map(Transaction::getMerchantCategory).filter(Objects::nonNull).collect(Collectors.toCollection(TreeSet::new));
        Set<String> methods = priorTxns.stream().map(Transaction::getPaymentMethod).filter(Objects::nonNull).collect(Collectors.toCollection(TreeSet::new));

        boolean isNewLoc = currentTxn.getLocation() != null && !locations.contains(currentTxn.getLocation());
        boolean isNewDev = currentTxn.getDeviceType() != null && !devices.contains(currentTxn.getDeviceType());
        boolean isNewCat = currentTxn.getMerchantCategory() != null && !categories.contains(currentTxn.getMerchantCategory());
        boolean isNewPm = currentTxn.getPaymentMethod() != null && !methods.contains(currentTxn.getPaymentMethod());

        profile.put("average_amount", Math.round(avgAmt * 100.0) / 100.0);
        profile.put("min_amount", amtStats.getCount() > 0 ? Math.round(amtStats.getMin() * 100.0) / 100.0 : null);
        profile.put("max_amount", amtStats.getCount() > 0 ? Math.round(amtStats.getMax() * 100.0) / 100.0 : null);
        profile.put("amount_to_avg_ratio", ratio);
        profile.put("transactions_last_24h", freq24h);
        profile.put("hours_since_last_transaction", Math.round(Math.max(0.0, hoursSinceLast) * 100.0) / 100.0);
        profile.put("known_locations", new ArrayList<>(locations));
        profile.put("known_devices", new ArrayList<>(devices));
        profile.put("known_categories", new ArrayList<>(categories));
        profile.put("known_payment_methods", new ArrayList<>(methods));
        profile.put("is_new_location", isNewLoc);
        profile.put("is_new_device", isNewDev);
        profile.put("is_new_merchant_category", isNewCat);
        profile.put("is_new_payment_method", isNewPm);

        List<String> notes = new ArrayList<>();
        if (!hasSufficientHistory) {
            notes.add("Limited prior history (" + priorCount + " transaction(s)); deviations weighted conservatively.");
        }
        if (ratio != null && ratio >= 3.0) {
            notes.add(String.format("Amount is %.1fx above customer's historical average ($%.2f).", ratio, avgAmt));
        }
        if (isNewLoc && !isNewDev && (ratio == null || ratio <= 2.5)) {
            notes.add("New location detected on familiar device with typical spending; could reflect normal travel.");
        } else if (isNewLoc || isNewDev) {
            List<String> shifts = new ArrayList<>();
            if (isNewLoc) shifts.add("new location");
            if (isNewDev) shifts.add("new device");
            if (isNewCat) shifts.add("new category");
            if (isNewPm) shifts.add("new payment method");
            notes.add("Behavioural shifts observed: " + String.join(", ", shifts) + ".");
        }
        if (notes.isEmpty()) {
            notes.add("Transaction aligns with established customer spending, device, and location history.");
        }
        profile.put("summary_note", String.join(" ", notes));

        return profile;
    }
}
