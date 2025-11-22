import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ref, onValue, update, remove } from 'firebase/database';
import { database } from '../firebase';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const { currentUser, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [creditsToAdd, setCreditsToAdd] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState(null); // 'driver' or 'user'
  const [editData, setEditData] = useState({});

  useEffect(() => {
    const usersRef = ref(database, 'helpline/users');
    const driversRef = ref(database, 'helpline/drivers');
    const requestsRef = ref(database, 'helpline/rescue-requests');

    const unsubscribeUsers = onValue(usersRef, (snapshot) => {
      if (snapshot.exists()) {
        setUsers(Object.values(snapshot.val()));
      }
    });

    const unsubscribeDrivers = onValue(driversRef, (snapshot) => {
      if (snapshot.exists()) {
        setDrivers(Object.values(snapshot.val()));
      }
    });

    const unsubscribeRequests = onValue(requestsRef, (snapshot) => {
      if (snapshot.exists()) {
        setRequests(Object.values(snapshot.val()));
      }
      setLoading(false);
    });

    return () => {
      unsubscribeUsers();
      unsubscribeDrivers();
      unsubscribeRequests();
    };
  }, []);

  const stats = {
    totalUsers: users.length,
    totalDrivers: drivers.length,
    totalRequests: requests.length,
    pendingRequests: requests.filter(r => r.status === 'pending').length,
    activeRequests: requests.filter(r => r.status === 'accepted').length,
    completedRequests: requests.filter(r => r.status === 'completed').length
  };

  const openCreditsModal = (driver) => {
    setSelectedDriver(driver);
    setCreditsToAdd('');
    setShowCreditsModal(true);
  };

  const closeCreditsModal = () => {
    setShowCreditsModal(false);
    setSelectedDriver(null);
    setCreditsToAdd('');
  };

  const addCredits = async () => {
    if (!selectedDriver || !creditsToAdd || isNaN(creditsToAdd)) {
      alert('Please enter a valid number of credits');
      return;
    }

    try {
      const encodedEmail = selectedDriver.email.replace(/\./g, ',');
      const currentCredits = selectedDriver.credits || 0;
      const newCredits = currentCredits + parseInt(creditsToAdd);

      await update(ref(database, `helpline/drivers/${encodedEmail}`), {
        credits: newCredits
      });

      alert(`Successfully added ${creditsToAdd} credits to ${selectedDriver.name}!`);
      closeCreditsModal();
    } catch (err) {
      console.error('Error adding credits:', err);
      alert('Failed to add credits. Please try again.');
    }
  };

  const deleteDriver = async (driver) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete driver "${driver.name}"?\n\nThis will:\n- Remove driver from database\n- Remove all tracking data\n- This action cannot be undone!`
    );

    if (!confirmDelete) return;

    try {
      const encodedEmail = driver.email.replace(/\./g, ',');
      
      // Delete driver from drivers collection
      await remove(ref(database, `helpline/drivers/${encodedEmail}`));
      
      // Delete driver tracking data
      await remove(ref(database, `helpline/driver-tracking/${encodedEmail}`));
      
      alert(`Driver "${driver.name}" has been successfully deleted!`);
    } catch (err) {
      console.error('Error deleting driver:', err);
      alert('Failed to delete driver. Please try again.');
    }
  };

  const deleteUser = async (user) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete user "${user.name}"?\n\nThis will:\n- Remove user from database\n- Remove user profile data\n- This action cannot be undone!`
    );

    if (!confirmDelete) return;

    try {
      const encodedEmail = user.email.replace(/\./g, ',');
      
      // Delete user from users collection
      await remove(ref(database, `helpline/users/${encodedEmail}`));
      
      // Delete user profile data
      await remove(ref(database, `helpline/user-profiles/${encodedEmail}`));
      
      alert(`User "${user.name}" has been successfully deleted!`);
    } catch (err) {
      console.error('Error deleting user:', err);
      alert('Failed to delete user. Please try again.');
    }
  };

  const openEditModal = (item, type) => {
    setEditTarget(type);
    setEditData({
      name: item.name,
      email: item.email,
      phone: item.phone,
      ...(type === 'driver' && {
        vehicleType: item.vehicleType,
        vehicleNumber: item.vehicleNumber,
        licenseNumber: item.licenseNumber,
        available: item.available,
        credits: item.credits || 0
      })
    });
    setShowEditModal(true);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setEditTarget(null);
    setEditData({});
  };

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditData({
      ...editData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const saveEdit = async () => {
    if (!editData.name || !editData.phone) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      const encodedEmail = editData.email.replace(/\./g, ',');
      const path = editTarget === 'driver' 
        ? `helpline/drivers/${encodedEmail}`
        : `helpline/users/${encodedEmail}`;

      await update(ref(database, path), editData);

      alert(`${editTarget === 'driver' ? 'Driver' : 'User'} updated successfully!`);
      closeEditModal();
    } catch (err) {
      console.error('Error updating:', err);
      alert('Failed to update. Please try again.');
    }
  };

  return (
    <div className="dashboard">
      {/* Credits Modal */}
      {showCreditsModal && selectedDriver && (
        <div className="credits-modal-overlay">
          <div className="credits-modal">
            <div className="credits-modal-header">
              <h3>💳 Add Credits to Driver</h3>
              <button className="close-modal" onClick={closeCreditsModal}>✕</button>
            </div>
            
            <div className="credits-modal-body">
              <div className="driver-info-display">
                <p><strong>Driver Name:</strong> {selectedDriver.name}</p>
                <p><strong>Current Credits:</strong> ⭐ {selectedDriver.credits || 0}</p>
                <p><strong>Email:</strong> {selectedDriver.email}</p>
              </div>

              <div className="credits-input-group">
                <label htmlFor="creditsInput">Credits to Add:</label>
                <input
                  id="creditsInput"
                  type="number"
                  min="1"
                  value={creditsToAdd}
                  onChange={(e) => setCreditsToAdd(e.target.value)}
                  placeholder="Enter credits amount"
                  className="credits-input"
                />
              </div>

              {creditsToAdd && !isNaN(creditsToAdd) && (
                <div className="new-credits-preview">
                  <p>New Total: ⭐ {(selectedDriver.credits || 0) + parseInt(creditsToAdd)}</p>
                </div>
              )}
            </div>

            <div className="credits-modal-footer">
              <button 
                className="cancel-credits-btn" 
                onClick={closeCreditsModal}
              >
                Cancel
              </button>
              <button 
                className="confirm-credits-btn" 
                onClick={addCredits}
                disabled={!creditsToAdd || isNaN(creditsToAdd)}
              >
                Add Credits
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && editData && (
        <div className="credits-modal-overlay">
          <div className="edit-modal">
            <div className="credits-modal-header">
              <h3>✏️ Edit {editTarget === 'driver' ? 'Driver' : 'User'}</h3>
              <button className="close-modal" onClick={closeEditModal}>✕</button>
            </div>
            
            <div className="credits-modal-body">
              <div className="edit-form">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={editData.name || ''}
                    onChange={handleEditChange}
                    placeholder="Full name"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email (Read-only)</label>
                  <input
                    type="email"
                    name="email"
                    value={editData.email || ''}
                    disabled
                    className="disabled-input"
                  />
                </div>

                <div className="form-group">
                  <label>Phone *</label>
                  <input
                    type="tel"
                    name="phone"
                    value={editData.phone || ''}
                    onChange={handleEditChange}
                    placeholder="Phone number"
                    required
                  />
                </div>

                {editTarget === 'driver' && (
                  <>
                    <div className="form-group">
                      <label>Vehicle Type</label>
                      <select
                        name="vehicleType"
                        value={editData.vehicleType || ''}
                        onChange={handleEditChange}
                      >
                        <option value="Car">Car</option>
                        <option value="Bike">Bike</option>
                        <option value="Auto">Auto</option>
                        <option value="Van">Van</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Vehicle Number</label>
                      <input
                        type="text"
                        name="vehicleNumber"
                        value={editData.vehicleNumber || ''}
                        onChange={handleEditChange}
                        placeholder="e.g., ABC-1234"
                      />
                    </div>

                    <div className="form-group">
                      <label>License Number</label>
                      <input
                        type="text"
                        name="licenseNumber"
                        value={editData.licenseNumber || ''}
                        onChange={handleEditChange}
                        placeholder="License number"
                      />
                    </div>

                    <div className="form-group">
                      <label>Credits</label>
                      <input
                        type="number"
                        name="credits"
                        value={editData.credits || 0}
                        onChange={handleEditChange}
                        placeholder="Credits"
                        min="0"
                      />
                    </div>

                    <div className="form-group checkbox-group">
                      <label>
                        <input
                          type="checkbox"
                          name="available"
                          checked={editData.available || false}
                          onChange={handleEditChange}
                        />
                        <span>Available for requests</span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="credits-modal-footer">
              <button 
                className="cancel-credits-btn" 
                onClick={closeEditModal}
              >
                Cancel
              </button>
              <button 
                className="confirm-credits-btn" 
                onClick={saveEdit}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="dashboard-header">
        <div className="header-content">
          <h1>Admin Dashboard</h1>
          <div className="user-info">
            <div className="user-details">
              <p><strong>{currentUser.name}</strong></p>
              <p className="user-email">{currentUser.email}</p>
              <p className="role-badge">🛡️ {currentUser.role}</p>
            </div>
            <button onClick={logout} className="logout-btn">Logout</button>
          </div>
        </div>
      </div>

      <div className="dashboard-content">
        {loading ? (
          <div className="loading">Loading dashboard...</div>
        ) : (
          <>
            {/* Stats Cards */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#667eea' }}>👥</div>
                <div className="stat-info">
                  <h3>{stats.totalUsers}</h3>
                  <p>Total Users</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#764ba2' }}>🚗</div>
                <div className="stat-info">
                  <h3>{stats.totalDrivers}</h3>
                  <p>Total Drivers</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#ffc107' }}>⏳</div>
                <div className="stat-info">
                  <h3>{stats.pendingRequests}</h3>
                  <p>Pending Requests</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#17a2b8' }}>🔄</div>
                <div className="stat-info">
                  <h3>{stats.activeRequests}</h3>
                  <p>Active Requests</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#28a745' }}>✓</div>
                <div className="stat-info">
                  <h3>{stats.completedRequests}</h3>
                  <p>Completed</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#dc3545' }}>📊</div>
                <div className="stat-info">
                  <h3>{stats.totalRequests}</h3>
                  <p>Total Requests</p>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="tabs">
              <button 
                className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                Overview
              </button>
              <button 
                className={`tab ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                Users ({users.length})
              </button>
              <button 
                className={`tab ${activeTab === 'drivers' ? 'active' : ''}`}
                onClick={() => setActiveTab('drivers')}
              >
                Drivers ({drivers.length})
              </button>
              <button 
                className={`tab ${activeTab === 'requests' ? 'active' : ''}`}
                onClick={() => setActiveTab('requests')}
              >
                Requests ({requests.length})
              </button>
            </div>

            {/* Tab Content */}
            <div className="tab-content">
              {activeTab === 'overview' && (
                <div className="overview">
                  <h2>System Overview</h2>
                  <p>Welcome to the Helpline Admin Dashboard. Monitor and manage all system activities from here.</p>
                </div>
              )}

              {activeTab === 'users' && (
                <div className="data-table-container">
                  <h2>Registered Users</h2>
                  {users.length === 0 ? (
                    <p className="no-data">No users registered yet.</p>
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Registered</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map((user, idx) => (
                            <tr key={idx}>
                              <td>{user.name}</td>
                              <td>{user.email}</td>
                              <td>{user.phone}</td>
                              <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                              <td>
                                <div className="action-buttons">
                                  <button 
                                    className="edit-btn"
                                    onClick={() => openEditModal(user, 'user')}
                                    title="Edit User"
                                  >
                                    ✏️ Edit
                                  </button>
                                  <button 
                                    className="delete-btn"
                                    onClick={() => deleteUser(user)}
                                    title="Delete User"
                                  >
                                    🗑️ Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'drivers' && (
                <div className="data-table-container">
                  <h2>Registered Drivers</h2>
                  {drivers.length === 0 ? (
                    <p className="no-data">No drivers registered yet.</p>
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Vehicle</th>
                            <th>License</th>
                            <th>Credits</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {drivers.map((driver, idx) => (
                            <tr key={idx}>
                              <td>{driver.name}</td>
                              <td>{driver.email}</td>
                              <td>{driver.phone}</td>
                              <td>{driver.vehicleType} - {driver.vehicleNumber}</td>
                              <td>{driver.licenseNumber}</td>
                              <td>
                                <div className="credits-cell">
                                  <span className="credits-badge">⭐ {driver.credits || 0}</span>
                                </div>
                              </td>
                              <td>
                                <span className={`availability-badge ${driver.available ? 'available' : 'unavailable'}`}>
                                  {driver.available ? 'Available' : 'Unavailable'}
                                </span>
                              </td>
                              <td>
                                <div className="action-buttons">
                                  <button 
                                    className="edit-btn"
                                    onClick={() => openEditModal(driver, 'driver')}
                                    title="Edit Driver"
                                  >
                                    ✏️ Edit
                                  </button>
                                  <button 
                                    className="add-credits-btn"
                                    onClick={() => openCreditsModal(driver)}
                                    title="Add Credits"
                                  >
                                    💳 Add Credits
                                  </button>
                                  <button 
                                    className="delete-btn"
                                    onClick={() => deleteDriver(driver)}
                                    title="Delete Driver"
                                  >
                                    🗑️ Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'requests' && (
                <div className="data-table-container">
                  <h2>All Rescue Requests</h2>
                  {requests.length === 0 ? (
                    <p className="no-data">No rescue requests yet.</p>
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Request ID</th>
                            <th>User</th>
                            <th>Issue</th>
                            <th>Location</th>
                            <th>Severity</th>
                            <th>Status</th>
                            <th>Assigned Driver</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {requests.map((request, idx) => (
                            <tr key={idx}>
                              <td>{request.requestId}</td>
                              <td>{request.userName}</td>
                              <td>{request.rescueIssue}</td>
                              <td>{request.location}</td>
                              <td>
                                <span className={`severity-badge-small ${request.severity}`}>
                                  {request.severity}
                                </span>
                              </td>
                              <td>
                                <span className={`status-badge-small ${request.status}`}>
                                  {request.status}
                                </span>
                              </td>
                              <td>{request.driverName || 'Not assigned'}</td>
                              <td>{new Date(request.timestamp).toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
