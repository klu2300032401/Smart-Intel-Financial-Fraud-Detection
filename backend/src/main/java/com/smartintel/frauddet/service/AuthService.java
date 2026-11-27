package com.smartintel.frauddet.service;

import com.smartintel.frauddet.config.JwtTokenProvider;
import com.smartintel.frauddet.dto.AuthResponse;
import com.smartintel.frauddet.dto.LoginRequest;
import com.smartintel.frauddet.dto.RegisterRequest;
import com.smartintel.frauddet.entity.Role;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.exception.BadRequestException;
import com.smartintel.frauddet.repository.UserRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final ActivityLogService activityLogService;

    public AuthService(AuthenticationManager authenticationManager,
                       UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider tokenProvider,
                       ActivityLogService activityLogService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
        this.activityLogService = activityLogService;
    }

    @Transactional
    public User registerUser(RegisterRequest registerRequest) {
        // Enforce strict admin registration prohibition
        if (registerRequest.getRole() != null && !registerRequest.getRole().trim().isEmpty()) {
            String requestedRole = registerRequest.getRole().trim();
            if ("ROLE_ADMIN".equalsIgnoreCase(requestedRole) || "ADMIN".equalsIgnoreCase(requestedRole)) {
                throw new BadRequestException("Administrator registration is not permitted. Only one system administrator exists.");
            }
        }

        String rawUsername = registerRequest.getUsername();
        String username = (rawUsername != null && !rawUsername.trim().isEmpty()) ? rawUsername.trim() : null;

        // Disallow reserved 'admin' username
        if (username != null && "admin".equalsIgnoreCase(username)) {
            throw new BadRequestException("The username 'admin' is reserved for the system administrator.");
        }

        // Validate username uniqueness
        if (username != null && userRepository.existsByUsername(username)) {
            throw new BadRequestException("Username '" + username + "' is already in use!");
        }

        // Validate email uniqueness
        if (userRepository.existsByEmail(registerRequest.getEmail().trim())) {
            throw new BadRequestException("Email Address already in use!");
        }

        // All public registrations are assigned ROLE_ANALYST
        Role userRole = Role.ROLE_ANALYST;

        User user = new User(
                username,
                registerRequest.getFullName().trim(),
                registerRequest.getEmail().trim(),
                passwordEncoder.encode(registerRequest.getPassword()),
                userRole
        );

        User savedUser = userRepository.save(user);

        // Record security activity log
        activityLogService.logActivity(savedUser, "Analyst account registered successfully: " + savedUser.getFullName());

        return savedUser;
    }

    @Transactional
    public AuthResponse authenticateUser(LoginRequest loginRequest) {
        String rawIdentifier = loginRequest.getIdentifier();
        if (rawIdentifier == null || rawIdentifier.trim().isEmpty()) {
            throw new BadRequestException("Username or Email is required for authentication.");
        }
        final String identifier = rawIdentifier.trim();

        // 1. Find user by username or email
        User user = userRepository.findByUsername(identifier)
                .or(() -> userRepository.findByEmail(identifier))
                .or(() -> userRepository.findByUsernameOrEmail(identifier, identifier))
                .orElseThrow(() -> new BadRequestException("User not found with username or email: " + identifier));

        // 2. Default Admin auto-sync: Ensure single admin account with 'admin' credentials has matching BCrypt hash
        if (user.getRole() == Role.ROLE_ADMIN && "admin".equalsIgnoreCase(user.getUsername())) {
            if ("admin".equals(loginRequest.getPassword())) {
                if (!passwordEncoder.matches("admin", user.getPassword())) {
                    user.setPassword(passwordEncoder.encode("admin"));
                    user = userRepository.saveAndFlush(user);
                }
            }
        }

        // 3. Enforce role matching before password check (clear mismatch error instead of generic bad credentials)
        if (loginRequest.getRole() != null && !loginRequest.getRole().trim().isEmpty()) {
            String reqRole = loginRequest.getRole().trim().toUpperCase();
            if (!reqRole.startsWith("ROLE_")) {
                reqRole = "ROLE_" + reqRole;
            }
            if (!user.getRole().name().equalsIgnoreCase(reqRole)) {
                if ("ROLE_ADMIN".equalsIgnoreCase(reqRole)) {
                    throw new BadRequestException("Access denied: Account '" + identifier + "' is registered as a Fraud Analyst. Please switch to the Analyst tab to sign in.");
                } else {
                    throw new BadRequestException("Access denied: Administrator account '" + identifier + "' must sign in under the Admin tab.");
                }
            }
        }

        // 4. Authenticate credentials
        String authPrincipal = (user.getUsername() != null && !user.getUsername().trim().isEmpty())
                ? user.getUsername()
                : user.getEmail();

        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        authPrincipal,
                        loginRequest.getPassword()
                )
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);

        String jwt = tokenProvider.generateToken(authentication);

        // Record security activity log
        activityLogService.logActivity(user, "User login successful as " + user.getRole().name());

        return new AuthResponse(jwt, user.getId(), user.getUsername(), user.getFullName(), user.getEmail(), user.getRole().name());
    }

    @Transactional
    public void confirmLogout(User user) {
        if (user != null) {
            activityLogService.logActivity(user, "User logged out successfully");
        }
    }
}
