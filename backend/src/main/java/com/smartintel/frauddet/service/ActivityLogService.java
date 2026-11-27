package com.smartintel.frauddet.service;

import com.smartintel.frauddet.dto.ActivityLogResponse;
import com.smartintel.frauddet.entity.ActivityLog;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.repository.ActivityLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ActivityLogService {

    private final ActivityLogRepository activityLogRepository;

    public ActivityLogService(ActivityLogRepository activityLogRepository) {
        this.activityLogRepository = activityLogRepository;
    }

    @Transactional
    public void logActivity(User user, String activity) {
        ActivityLog log = new ActivityLog(user, activity);
        activityLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<ActivityLogResponse> getUserLogs(User user) {
        return activityLogRepository.findByUserOrderByTimestampDesc(user).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ActivityLogResponse> getAllLogs() {
        return activityLogRepository.findTop20ByOrderByTimestampDesc().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    private ActivityLogResponse mapToResponse(ActivityLog log) {
        return new ActivityLogResponse(
                log.getId(),
                log.getUser().getId(),
                log.getUser().getFullName(),
                log.getActivity(),
                log.getTimestamp()
        );
    }
}
