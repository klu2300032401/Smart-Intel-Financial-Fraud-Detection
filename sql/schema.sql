-- ====================================================================
-- Smart Intel Financial Fraud Detection System
-- Database Schema Script (MySQL 8.0+)
-- ====================================================================

CREATE DATABASE IF NOT EXISTS fraud_detection_db;
USE fraud_detection_db;

-- 1. Drop existing tables if re-initializing
DROP TABLE IF EXISTS investigation_notes;
DROP TABLE IF EXISTS fraud_cases;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS users;

-- 2. Users Table
CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'ROLE_ANALYST',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Activity Logs Table
CREATE TABLE activity_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    activity VARCHAR(255) NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Transactions Table
CREATE TABLE transactions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    transaction_id VARCHAR(50) NOT NULL UNIQUE,
    customer_id VARCHAR(50) NOT NULL,
    customer_name VARCHAR(100) NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    merchant_name VARCHAR(100) NOT NULL,
    merchant_category VARCHAR(100) NOT NULL,
    transaction_type VARCHAR(50) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    device_type VARCHAR(50) NOT NULL,
    location VARCHAR(100) NOT NULL,
    transaction_time TIMESTAMP NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Fraud Cases Table
CREATE TABLE fraud_cases (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    transaction_id BIGINT NOT NULL UNIQUE,
    risk_score DOUBLE NOT NULL,
    risk_level VARCHAR(50) NOT NULL, -- LOW, MEDIUM, HIGH, CRITICAL
    status VARCHAR(50) NOT NULL DEFAULT 'SUSPICIOUS', -- SUSPICIOUS, UNDER_INVESTIGATION, CONFIRMED_FRAUD, LEGITIMATE
    fraud_indicators VARCHAR(500),
    reasons TEXT,
    predicted_fraud_class INT,
    fraud_probability DOUBLE,
    model_confidence DOUBLE,
    scoring_source VARCHAR(50),
    model_name VARCHAR(100),
    risk_score_type VARCHAR(50),
    anomaly_score DOUBLE,
    is_anomaly BOOLEAN,
    behaviour_summary TEXT,
    explanation_details TEXT,
    assigned_analyst_id BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_case_transaction FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    CONSTRAINT fk_case_analyst FOREIGN KEY (assigned_analyst_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Investigation Notes Table
CREATE TABLE investigation_notes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    case_id BIGINT NOT NULL,
    analyst_id BIGINT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_note_case FOREIGN KEY (case_id) REFERENCES fraud_cases(id) ON DELETE CASCADE,
    CONSTRAINT fk_note_analyst FOREIGN KEY (analyst_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Initial Seed Data
-- Default Administrator: admin / admin (Strictly 1 Admin allowed; Analysts must register publicly)
INSERT INTO users (username, full_name, email, password, role, active, created_at) VALUES 
('admin', 'System Administrator', 'admin@smartintel.com', '$2a$10$wK1Gq0y46Bq8eXyBq6YI4u9BvUvD5Yx.nQ0lG7k4oN9m0b1a2c3de', 'ROLE_ADMIN', TRUE, NOW());

INSERT INTO activity_logs (user_id, activity, timestamp) VALUES 
(1, 'System initialized with single admin credentials (admin / admin)', NOW());

-- Seed Transactions
INSERT INTO transactions (id, transaction_id, customer_id, customer_name, amount, merchant_name, merchant_category, transaction_type, payment_method, device_type, location, transaction_time, status) VALUES 
(1, 'TXN-827F38', 'CUST-1001', 'Alice Vance', 1250.50, 'Apex Electronics', 'Retail', 'Purchase', 'Credit Card', 'Mobile', 'New York, US', NOW() - INTERVAL 1 HOUR, 'PENDING'),
(2, 'TXN-93F91A', 'CUST-1002', 'Bob Smith', 45.00, 'Fresh Bites Cafe', 'Dining', 'Purchase', 'Debit Card', 'Desktop', 'Austin, US', NOW() - INTERVAL 2 HOUR, 'PENDING'),
(3, 'TXN-49C30E', 'CUST-1003', 'Charlie Brown', 3200.00, 'Crypto Exchange Co', 'Finance', 'Transfer', 'Bank Wire', 'Mobile', 'London, UK', NOW() - INTERVAL 5 HOUR, 'PENDING'),
(4, 'TXN-10B74D', 'CUST-1004', 'Diana Prince', 89.99, 'Amaze Shopping', 'E-Commerce', 'Purchase', 'Paypal', 'Tablet', 'Los Angeles, US', NOW() - INTERVAL 12 HOUR, 'PENDING'),
(5, 'TXN-55D11B', 'CUST-1005', 'Ethan Hunt', 500.00, 'SecureATM-9', 'Withdrawal', 'ATM', 'Debit Card', 'ATM Machine', 'Berlin, DE', NOW() - INTERVAL 1 DAY, 'PENDING');

-- Seed Fraud Cases
INSERT INTO fraud_cases (id, transaction_id, risk_score, risk_level, status, fraud_indicators, reasons, assigned_analyst_id, created_at, updated_at) VALUES
(1, 1, 68.5, 'MEDIUM', 'SUSPICIOUS', 'Unusual high purchase amount for Retail category', 'Transaction amount exceeds 300% of typical category average.', NULL, NOW() - INTERVAL 1 HOUR, NOW() - INTERVAL 1 HOUR),
(2, 2, 12.0, 'LOW', 'LEGITIMATE', 'Standard small amount dining transaction', 'No anomaly detected.', NULL, NOW() - INTERVAL 2 HOUR, NOW() - INTERVAL 1 HOUR),
(3, 3, 87.2, 'HIGH', 'UNDER_INVESTIGATION', 'High risk wire transfer to remote region', 'Large transfer to international account at irregular hours.', NULL, NOW() - INTERVAL 5 HOUR, NOW() - INTERVAL 3 HOUR),
(4, 4, 25.5, 'LOW', 'SUSPICIOUS', 'Standard E-Commerce transaction', 'Standard purchase behavior.', NULL, NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR),
(5, 5, 94.4, 'CRITICAL', 'SUSPICIOUS', 'ATM Withdrawal at unusual location', 'Maximum cashout attempted in an overseas location.', NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY);

-- Investigation Notes: created on-demand as analysts investigate cases
