import { AuthProvider, useAuth } from './context/AuthContext'
import Login from './components/Login'
import UserDashboard from './components/UserDashboard'
import DriverDashboard from './components/DriverDashboard'
import AdminDashboard from './components/AdminDashboard'
import './App.css'

function Dashboard() {
  const { currentUser } = useAuth();

  // Render the appropriate dashboard based on user type
  switch(currentUser.type) {
    case 'user':
      return <UserDashboard />;
    case 'driver':
      return <DriverDashboard />;
    case 'admin':
      return <AdminDashboard />;
    default:
      return <UserDashboard />;
  }
}

function AppContent() {
  const { currentUser } = useAuth();

  return currentUser ? <Dashboard /> : <Login />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}

export default App
