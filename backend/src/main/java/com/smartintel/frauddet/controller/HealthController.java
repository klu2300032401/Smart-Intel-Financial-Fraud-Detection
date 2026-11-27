package com.smartintel.frauddet.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@RestController
public class HealthController {

    @GetMapping({"/", "/api", "/api/health"})
    public ResponseEntity<Map<String, Object>> healthCheck() {
        Map<String, Object> response = new HashMap<>();
        response.put("status", "UP");
        response.put("service", "Smart Intel Financial Fraud Detection Backend API");
        response.put("port", 8081);
        response.put("timestamp", LocalDateTime.now());
        response.put("activeAdmin", "admin");
        response.put("message", "Backend is healthy and operational.");
        return ResponseEntity.ok(response);
    }
}
