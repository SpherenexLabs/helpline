import { useState } from 'react';
import { ref, get, child } from 'firebase/database';
import { database } from '../firebase';
import { useAuth } from '../context/AuthContext';
import Register from './Register';
import './Login.css';

// Hardcoded admin credentials
const ADMIN_CREDENTIALS = {
  email: 'admin@helpline.com',
  password: 'admin123'
};

const Login = () => {
  const [loginType, setLoginType] = useState('user'); // 'user', 'driver', 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Handle admin login with hardcoded credentials
      if (loginType === 'admin') {
        if (email === ADMIN_CREDENTIALS.email && password === ADMIN_CREDENTIALS.password) {
          login({
            email: ADMIN_CREDENTIALS.email,
            type: 'admin',
            name: 'Administrator',
            role: 'Super Admin'
          });
        } else {
          setError('Invalid admin credentials');
        }
        setLoading(false);
        return;
      }

      // Handle user and driver login from database
      const dbRef = ref(database);
      const snapshot = await get(child(dbRef, `helpline/${loginType}s/${encodeEmail(email)}`));

      if (snapshot.exists()) {
        const userData = snapshot.val();
        
        // Verify password
        if (userData.password === password) {
          // Successful login
          login({
            email: email,
            type: loginType,
            ...userData
          });
        } else {
          setError('Invalid email or password');
        }
      } else {
        setError('Account not found. Please register first.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('An error occurred during login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Helper function to encode email for Firebase keys
  const encodeEmail = (email) => {
    return email.replace(/\./g, ',');
  };

  // Show registration form
  if (showRegister) {
    return (
      <Register 
        onBackToLogin={() => setShowRegister(false)} 
        userType={loginType}
      />
    );
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <h1 className="login-title">Helpline Login</h1>
        
        {/* Login Type Selector */}
        <div className="login-type-selector">
          <button
            className={`type-btn ${loginType === 'user' ? 'active' : ''}`}
            onClick={() => setLoginType('user')}
          >
            User
          </button>
          <button
            className={`type-btn ${loginType === 'driver' ? 'active' : ''}`}
            onClick={() => setLoginType('driver')}
          >
            Driver
          </button>
          <button
            className={`type-btn ${loginType === 'admin' ? 'active' : ''}`}
            onClick={() => setLoginType('admin')}
          >
            Admin
          </button>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              disabled={loading}
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button 
            type="submit" 
            className="login-btn"
            disabled={loading}
          >
            {loading ? 'Logging in...' : `Login as ${loginType.charAt(0).toUpperCase() + loginType.slice(1)}`}
          </button>
        </form>

        <div className="login-footer">
          {loginType === 'admin' ? (
            <p className="admin-note">Admin access only • Contact system administrator</p>
          ) : (
            <p>
              Don't have an account?{' '}
              <button onClick={() => setShowRegister(true)} className="register-link">
                Register here
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
