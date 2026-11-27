package com.smartintel.frauddet.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
public class MlClientService {

    private static final Logger logger = LoggerFactory.getLogger(MlClientService.class);

    private final RestTemplate restTemplate;
    private final String mlServiceUrl;
    private final String mlApiKey;

    public MlClientService(
            @Value("${ml.service.url:http://127.0.0.1:5001}") String mlServiceUrl,
            @Value("${ml.service.api-key:}") String mlApiKey,
            @Value("${ml.service.timeout-ms:4000}") int timeoutMs) {
        this.mlServiceUrl = mlServiceUrl.endsWith("/")
                ? mlServiceUrl.substring(0, mlServiceUrl.length() - 1)
                : mlServiceUrl;
        this.mlApiKey = mlApiKey != null ? mlApiKey.trim() : "";

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
    }

    private HttpHeaders buildHeaders() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (!mlApiKey.isEmpty()) {
            headers.set("X-API-Key", mlApiKey);
        }
        return headers;
    }

    @SuppressWarnings("unchecked")
    public Optional<Map<String, Object>> predict(Map<String, Object> transactionPayload, List<Map<String, Object>> customerHistory) {
        try {
            Map<String, Object> requestBody = new LinkedHashMap<>();
            requestBody.put("transaction", transactionPayload);
            requestBody.put("customer_history", customerHistory != null ? customerHistory : Collections.emptyList());

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, buildHeaders());
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    mlServiceUrl + "/predict",
                    HttpMethod.POST,
                    entity,
                    new ParameterizedTypeReference<>() {}
            );

            Map<String, Object> body = response.getBody();
            if (response.getStatusCode().is2xxSuccessful() && body != null && Boolean.TRUE.equals(body.get("success"))) {
                Object data = body.get("data");
                if (data instanceof Map) {
                    return Optional.of((Map<String, Object>) data);
                }
            }
            logger.warn("ML service returned unexpected payload for /predict: status={}", response.getStatusCode());
            return Optional.empty();
        } catch (Exception ex) {
            logger.warn("ML service unavailable during /predict ({}). Falling back safely to Java heuristic scorer.", ex.getMessage());
            return Optional.empty();
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getModelMetrics() {
        try {
            HttpEntity<Void> entity = new HttpEntity<>(buildHeaders());
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    mlServiceUrl + "/models/metrics",
                    HttpMethod.GET,
                    entity,
                    new ParameterizedTypeReference<>() {}
            );
            Map<String, Object> body = response.getBody();
            if (response.getStatusCode().is2xxSuccessful() && body != null && Boolean.TRUE.equals(body.get("success"))) {
                Map<String, Object> result = new LinkedHashMap<>();
                result.put("available", true);
                result.put("metrics", body.get("data"));
                return result;
            }
        } catch (Exception ex) {
            logger.warn("Unable to retrieve ML model metrics from {}: {}", mlServiceUrl, ex.getMessage());
        }
        Map<String, Object> unavailable = new LinkedHashMap<>();
        unavailable.put("available", false);
        unavailable.put("message", "Python ML service is currently unreachable at " + mlServiceUrl + ". Metrics cannot be displayed.");
        return unavailable;
    }

    public Map<String, Object> getHealthStatus() {
        try {
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    mlServiceUrl + "/health",
                    HttpMethod.GET,
                    new HttpEntity<>(buildHeaders()),
                    new ParameterizedTypeReference<>() {}
            );
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Map<String, Object> status = new LinkedHashMap<>(response.getBody());
                status.put("reachable", true);
                return status;
            }
        } catch (Exception ex) {
            logger.debug("ML health check failed: {}", ex.getMessage());
        }
        Map<String, Object> down = new LinkedHashMap<>();
        down.put("status", "DOWN");
        down.put("reachable", false);
        down.put("service", "Smart Intel ML Fraud Prediction Service");
        return down;
    }
}
