package com.smartintel.frauddet.config;

import com.smartintel.frauddet.entity.Role;
import com.smartintel.frauddet.entity.User;
import com.smartintel.frauddet.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger logger = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        logger.info("Verifying system authentication profiles and single-admin enforcement...");

        // 1. Maintain Single Admin Account Invariant
        List<User> adminList = userRepository.findByRole(Role.ROLE_ADMIN);

        User primaryAdmin;
        if (adminList.isEmpty()) {
            // Check if admin user exists under username or email
            primaryAdmin = userRepository.findByUsername("admin")
                    .or(() -> userRepository.findByEmail("admin@smartintel.com"))
                    .orElse(null);

            if (primaryAdmin == null) {
                primaryAdmin = new User();
                primaryAdmin.setUsername("admin");
                primaryAdmin.setFullName("System Administrator");
                primaryAdmin.setEmail("admin@smartintel.com");
                primaryAdmin.setPassword(passwordEncoder.encode("admin"));
                primaryAdmin.setRole(Role.ROLE_ADMIN);
                primaryAdmin.setActive(true);
                primaryAdmin = userRepository.save(primaryAdmin);
                logger.info("Initialized default Administrator (Username: 'admin', Role: ROLE_ADMIN)");
            } else {
                primaryAdmin.setUsername("admin");
                primaryAdmin.setPassword(passwordEncoder.encode("admin"));
                primaryAdmin.setRole(Role.ROLE_ADMIN);
                primaryAdmin.setActive(true);
                primaryAdmin = userRepository.save(primaryAdmin);
                logger.info("Updated existing profile to default Administrator credentials (Username: 'admin')");
            }
        } else {
            // Retain the first admin as the sole primary admin and reset credentials to admin/admin
            primaryAdmin = adminList.get(0);
            primaryAdmin.setUsername("admin");
            primaryAdmin.setPassword(passwordEncoder.encode("admin"));
            primaryAdmin.setActive(true);
            userRepository.save(primaryAdmin);
            logger.info("Verified primary Administrator account ID: {} with username 'admin'", primaryAdmin.getId());

            // Enforce single admin invariant: Demote any secondary admins to ROLE_ANALYST
            if (adminList.size() > 1) {
                for (int i = 1; i < adminList.size(); i++) {
                    User extraAdmin = adminList.get(i);
                    logger.warn("Enforcing single-admin rule: Converting secondary admin ID {} ('{}') to ROLE_ANALYST",
                            extraAdmin.getId(), extraAdmin.getFullName());
                    extraAdmin.setRole(Role.ROLE_ANALYST);
                    if ("admin".equalsIgnoreCase(extraAdmin.getUsername())) {
                        extraAdmin.setUsername("analyst_" + extraAdmin.getId());
                    }
                    userRepository.save(extraAdmin);
                }
            }
        }

        // 2. Ensure existing users have a non-null username
        List<User> allUsers = userRepository.findAll();
        for (User u : allUsers) {
            if (u.getUsername() == null || u.getUsername().trim().isEmpty()) {
                String generatedUsername;
                if (u.getRole() == Role.ROLE_ADMIN) {
                    generatedUsername = "admin";
                } else {
                    String prefix = u.getEmail().split("@")[0].replaceAll("[^a-zA-Z0-9]", "");
                    generatedUsername = prefix.isEmpty() ? "user_" + u.getId() : prefix;
                }
                // Avoid collision
                if (!u.getId().equals(primaryAdmin.getId()) && "admin".equalsIgnoreCase(generatedUsername)) {
                    generatedUsername = "analyst_" + u.getId();
                }
                u.setUsername(generatedUsername);
                userRepository.save(u);
            }
        }

        long adminCount = userRepository.countByRole(Role.ROLE_ADMIN);
        long analystCount = userRepository.countByRole(Role.ROLE_ANALYST);
        logger.info("Authentication system ready. Active Administrators: {} (Enforced max: 1), Active Analysts: {}",
                adminCount, analystCount);
    }
}
