package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.config.CustomUserDetails;
import com.smartintel.frauddet.dto.ActivityLogResponse;
import com.smartintel.frauddet.dto.ApiResponse;
import com.smartintel.frauddet.entity.Role;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.ActivityLogService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/activity-logs")
public class ActivityLogController {

    private final ActivityLogService activityLogService;
    private final UserRepository userRepository;

    public ActivityLogController(ActivityLogService activityLogService, UserRepository userRepository) {
        this.activityLogService = activityLogService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ActivityLogResponse>>> getLogs(@AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found in context"));

        List<ActivityLogResponse> logs;
        if (user.getRole() == Role.ROLE_ADMIN) {
            // Admin sees all system activity logs (capped top 20)
            logs = activityLogService.getAllLogs();
        } else {
            // Analyst/User sees only their own activity logs
            logs = activityLogService.getUserLogs(user);
        }

        return ResponseEntity.ok(
                new ApiResponse<>(true, "Activity logs retrieved successfully", logs)
        );
    }
} 
