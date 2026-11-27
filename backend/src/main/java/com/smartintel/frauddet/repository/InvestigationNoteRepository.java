package com.smartintel.frauddet.repository;

import com.smartintel.frauddet.entity.FraudCase;
import com.smartintel.frauddet.entity.InvestigationNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface InvestigationNoteRepository extends JpaRepository<InvestigationNote, Long> {

    List<InvestigationNote> findByFraudCaseOrderByCreatedAtDesc(FraudCase fraudCase);

    List<InvestigationNote> findByFraudCaseIdOrderByCreatedAtDesc(Long caseId);

    List<InvestigationNote> findAllByOrderByCreatedAtDesc();

    long countByAnalystId(Long analystId);
}
