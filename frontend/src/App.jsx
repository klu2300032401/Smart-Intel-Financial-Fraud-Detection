import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/DashboardLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Analytics from './pages/Analytics';
import Reports from './pages/Reports';
import Transactions from './pages/Transactions';
import AddTransaction from './pages/AddTransaction';
import TransactionDetails from './pages/TransactionDetails';
import CsvUpload from './pages/CsvUpload';
import FraudAlerts from './pages/FraudAlerts';
import FraudCases from './pages/FraudCases';
import InvestigationNotes from './pages/InvestigationNotes';
import CustomerBehavior from './pages/CustomerBehavior';
import RealTimeMonitoring from './pages/RealTimeMonitoring';
import InvestigationDetails from './pages/InvestigationDetails';
import AnalystManagement from './pages/AnalystManagement';
import './styles/theme.css';

function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected Routes (JWT Required) */}
            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/transactions/add" element={<AddTransaction />} />
                <Route path="/transactions/edit/:id" element={<AddTransaction />} />
                <Route path="/transactions/details/:id" element={<TransactionDetails />} />
                <Route path="/transactions/upload" element={<CsvUpload />} />
                <Route path="/fraud-alerts" element={<FraudAlerts />} />
                <Route path="/fraud-cases" element={<FraudCases />} />
                <Route path="/investigation-notes" element={<InvestigationNotes />} />
                <Route path="/customer-behavior" element={<CustomerBehavior />} />
                <Route path="/real-time-monitoring" element={<RealTimeMonitoring />} />
                <Route path="/investigation/:transactionId" element={<InvestigationDetails />} />
                <Route path="/fraud-detection" element={<Analytics />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/analysts" element={<AnalystManagement />} />
                {/* Auto redirect dashboard fallback */}
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Route>
            </Route>

            {/* Default Login redirection */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
