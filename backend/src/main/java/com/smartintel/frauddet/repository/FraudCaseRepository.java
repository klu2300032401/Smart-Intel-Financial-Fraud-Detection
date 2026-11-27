package com.smartintel.frauddet.repository;

import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FraudCaseRepository extends JpaRepository<FraudCase, Long>, JpaSpecificationExecutor<FraudCase> {

    Optional<FraudCase> findByTransaction(Transaction transaction);

    Optional<FraudCase> findByTransactionTransactionId(String transactionId);

    boolean existsByTransaction(Transaction transaction);

    List<FraudCase> findByStatus(String status);
}
