package com.smartintel.frauddet.repository;

import com.smartintel.frauddet.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction> {

    Optional<Transaction> findByTransactionId(String transactionId);

    boolean existsByTransactionId(String transactionId);

    List<Transaction> findTop100ByCustomerIdAndTransactionTimeLessThanEqualOrderByTransactionTimeDesc(
            String customerId,
            LocalDateTime transactionTime
    );

    List<Transaction> findByCustomerIdOrderByTransactionTimeDesc(String customerId);

    List<Transaction> findTop25ByOrderByTransactionTimeDesc();
}
