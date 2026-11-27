# Task Checklist - Analyst & Admin Module Completion

## Phase 1: Analyst Module Completion
- [x] Add database schemas for fraud_cases and investigation_notes to schema.sql <!-- id: 0 -->
- [x] Create JPA Entities (FraudCase, InvestigationNote) and repositories <!-- id: 1 -->
- [x] Implement backend Services, DTOs, and REST APIs for the Analyst module <!-- id: 2 -->
- [x] Update frontend routing (App.jsx) and Sidebar to separate Admin and Analyst options <!-- id: 3 -->
- [x] Implement AnalystDashboard view with summaries and charts <!-- id: 4 -->
- [x] Implement FraudAlerts search and filters page <!-- id: 5 -->
- [x] Implement InvestigationDetails page with Case Management and Notes thread <!-- id: 6 -->
- [x] Run verification tests and confirm database persistence <!-- id: 7 -->

## Phase 2: Admin Module Completion
- [x] Design and create Admin DTOs (AdminDashboardResponse, AdminAnalyticsResponse, AdminReportsResponse) <!-- id: 8 -->
- [x] Implement AdminService for aggregates, analytics filters, and report queries <!-- id: 9 -->
- [x] Create AdminController mapping dashboard, analytics, trends, reports, and fraud alerts REST APIs <!-- id: 10 -->
- [x] Build AdminDashboard view with cards,SVG status charts, risk levels, trend lines, and activity trail <!-- id: 11 -->
- [x] Integrate role check inside InvestigationDetails.jsx to enforce read-only monitoring access for admins <!-- id: 12 -->
- [x] Implement complete Analytics view with dynamic date filters and 7 premium SVG charts <!-- id: 13 -->
- [x] Implement Reports page with advanced filters, aggregates card, records grid, and CSV downloads <!-- id: 14 -->
- [x] Activate Analytics and Reports sidebar links and verify production compilation builds <!-- id: 15 -->
