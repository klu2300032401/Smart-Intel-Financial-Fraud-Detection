package com.smartintel.frauddet.repository;

import com.smartintel.frauddet.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByUsername(String username);

    Optional<User> findByUsernameOrEmail(String username, String email);

    Boolean existsByEmail(String email);

    Boolean existsByUsername(String username);

    Boolean existsByRole(com.smartintel.frauddet.entity.Role role);

    long countByRole(com.smartintel.frauddet.entity.Role role);

    java.util.List<User> findByRole(com.smartintel.frauddet.entity.Role role);
}
