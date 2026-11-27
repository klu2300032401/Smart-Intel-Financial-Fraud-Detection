package com.smartintel.frauddet.controller;

import com.smartintel.frauddet.config.CustomUserDetails;
import com.smartintel.frauddet.dto.ApiResponse;
import com.smartintel.frauddet.dto.AuthResponse;
import com.smartintel.frauddet.dto.LoginRequest;
import com.smartintel.frauddet.dto.RegisterRequest;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.repository.UserRepository;
import com.smartintel.frauddet.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;

    public AuthController(AuthService authService, UserRepository userRepository) {
        this.authService = authService;
        this.userRepository = userRepository;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<User>> registerUser(@Valid @RequestBody RegisterRequest registerRequest) {
        User registeredUser = authService.registerUser(registerRequest);
        return new ResponseEntity<>(
                new ApiResponse<>(true, "User registered successfully!", registeredUser),
                HttpStatus.CREATED
        );
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> authenticateUser(@Valid @RequestBody LoginRequest loginRequest) {
        AuthResponse authResponse = authService.authenticateUser(loginRequest);
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Authentication successful!", authResponse)
        );
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<String>> logout(@AuthenticationPrincipal CustomUserDetails userDetails) {
        if (userDetails != null) {
            User user = userRepository.findById(userDetails.getId()).orElse(null);
            authService.confirmLogout(user);
        }
        return ResponseEntity.ok(
                new ApiResponse<>(true, "Logout acknowledged successfully!")
        );
    }
}
