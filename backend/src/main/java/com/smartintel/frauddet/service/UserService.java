package com.smartintel.frauddet.service;

import com.smartintel.frauddet.dto.UpdateProfileRequest;
import com.smartintel.frauddet.dto.UserProfileResponse;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.BadRequestException;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ActivityLogService activityLogService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, ActivityLogService activityLogService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.activityLogService = activityLogService;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getUserProfile(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getEmail(),
                user.getRole().name(),
                user.getCreatedAt()
        );
    }

    @Transactional
    public UserProfileResponse updateProfile(User user, UpdateProfileRequest updateRequest) {
        // If email is changing, verify unique constraint
        if (!user.getEmail().equalsIgnoreCase(updateRequest.getEmail())) {
            if (userRepository.existsByEmail(updateRequest.getEmail())) {
                throw new BadRequestException("Email address already in use by another user.");
            }
            user.setEmail(updateRequest.getEmail());
        }

        user.setFullName(updateRequest.getFullName());

        // Check if password update is requested
        if (StringUtils.hasText(updateRequest.getCurrentPassword()) && StringUtils.hasText(updateRequest.getNewPassword())) {
            if (!passwordEncoder.matches(updateRequest.getCurrentPassword(), user.getPassword())) {
                throw new BadRequestException("Current password matches incorrectly.");
            }
            if (updateRequest.getNewPassword().length() < 6) {
                throw new BadRequestException("New password must be at least 6 characters long.");
            }
            user.setPassword(passwordEncoder.encode(updateRequest.getNewPassword()));
            activityLogService.logActivity(user, "User changed/updated security password");
        } else {
            activityLogService.logActivity(user, "User updated profile contact details (Name/Email)");
        }

        User updatedUser = userRepository.save(user);

        return new UserProfileResponse(
                updatedUser.getId(),
                updatedUser.getUsername(),
                updatedUser.getFullName(),
                updatedUser.getEmail(),
                updatedUser.getRole().name(),
                updatedUser.getCreatedAt()
        );
    }
}
