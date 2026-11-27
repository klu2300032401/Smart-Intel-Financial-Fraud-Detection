import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // Initialize Auth state from localStorage
  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');

      if (storedToken && storedUser) {
        try {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
          setIsAuthenticated(true);
          
          // Verify token validity by calling /me profile API
          const response = await api.get('/users/me');
          if (response.data?.success) {
            const freshUser = response.data.data;
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
          }
        } catch (error) {
          console.error("Session verification failed. Logging out...", error);
          logoutUser();
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  const login = async (identifier, password, role) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/login', {
        username: identifier,
        email: identifier,
        password,
        role
      });
      if (response.data?.success) {
        const { token, id, username, fullName, email: userEmail, role: userRole } = response.data.data;
        const loggedUser = { id, username, fullName, email: userEmail, role: userRole };
        
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(loggedUser));
        
        setToken(token);
        setUser(loggedUser);
        setIsAuthenticated(true);
        setLoading(false);
        return { success: true };
      }
      setLoading(false);
      return { success: false, message: response.data?.message || 'Login failed.' };
    } catch (error) {
      setLoading(false);
      let msg = 'Invalid credentials or server unavailable.';
      if (error.response?.data) {
        if (error.response.data.message) {
          msg = error.response.data.message;
        } else if (error.response.data.errors && typeof error.response.data.errors === 'object') {
          msg = Object.values(error.response.data.errors).join(', ');
        }
      } else if (!error.response) {
        msg = 'Backend server is offline on port 8081. Please ensure the backend is running.';
      }
      return { success: false, message: msg };
    }
  };

  const register = async (fullName, username, email, password, role) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/register', {
        fullName,
        username,
        email,
        password,
        role,
      });
      setLoading(false);
      if (response.data?.success) {
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data?.message || 'Registration failed.' };
    } catch (error) {
      setLoading(false);
      let msg = 'Registration failed. Backend server may be offline.';
      if (error.response?.data) {
        if (error.response.data.errors && typeof error.response.data.errors === 'object') {
          msg = Object.values(error.response.data.errors).join(', ');
        } else if (error.response.data.message) {
          msg = error.response.data.message;
        }
      } else if (error.message) {
        msg = `${error.message}. Is backend server running on port 8081?`;
      }
      return { success: false, message: msg };
    }
  };

  const updateProfile = async (fullName, email, currentPassword, newPassword) => {
    try {
      const payload = { fullName, email };
      if (currentPassword && newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const response = await api.put('/users/profile', payload);
      if (response.data?.success) {
        const updatedUser = response.data.data;
        // Merge state
        const mergedUser = { ...user, fullName: updatedUser.fullName, email: updatedUser.email, role: updatedUser.role };
        setUser(mergedUser);
        localStorage.setItem('user', JSON.stringify(mergedUser));
        return { success: true, message: 'Profile updated successfully!' };
      }
      return { success: false, message: response.data?.message || 'Update failed.' };
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to update profile information.';
      return { success: false, message: msg };
    }
  };

  const logoutUser = () => {
    // Notify backend asynchronously (fire & forget)
    api.post('/auth/logout').catch(() => {});
    
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
  };

  const logout = () => {
    logoutUser();
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
