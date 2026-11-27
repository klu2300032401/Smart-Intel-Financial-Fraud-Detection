package com.smartintel.frauddet.repository;

import com.smartintel.frauddet.entity.ActivityLog;
import com.smartintel.frauddet.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {

    List<ActivityLog> findByUserOrderByTimestampDesc(User user);

    List<ActivityLog> findTop15ByUserOrderByTimestampDesc(User user);

    List<ActivityLog> findTop20ByOrderByTimestampDesc();
}
