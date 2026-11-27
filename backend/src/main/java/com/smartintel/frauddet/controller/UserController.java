package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.config.CustomUserDetails;
import com.smartintel.frauddet.dto.ApiResponse;
import com.smartintel.frauddet.dto.UpdateProfileRequest;
import com.smartintel.frauddet.dto.UserProfileResponse;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.ResourceNotFoundException;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final UserRepository userRepository;

    public UserController(UserService userService, UserRepository userRepository) {
        this.userService = userService;
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getCurrentUser(@AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found in context"));
        UserProfileResponse profileResponse = userService.getUserProfile(user);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Profile details retrieved successfully", profileResponse)
        );
    }

    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody UpdateProfileRequest updateProfileRequest) {
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found in context"));
        UserProfileResponse updatedProfile = userService.updateProfile(user, updateProfileRequest);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Profile details updated successfully", updatedProfile)
        );
    }
}
