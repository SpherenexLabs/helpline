import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ref, onValue, update, set } from 'firebase/database';
import { database } from '../firebase';
import './DriverDashboard.css';

const DriverDashboard = () => {
  const { currentUser, logout } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [driverLocation, setDriverLocation] = useState(null);
  const [showNotification, setShowNotification] = useState(false);
  const [latestRequest, setLatestRequest] = useState(null);
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [locationUpdateInterval, setLocationUpdateInterval] = useState(null);

  // Start live location tracking when driver accepts a request
  useEffect(() => {
    const activeRequest = requests.find(req => req.status === 'accepted' && req.assignedDriver === currentUser.email);
    
    if (activeRequest && activeRequest.requestId !== activeRequestId) {
      setActiveRequestId(activeRequest.requestId);
      startLiveTracking();
    } else if (!activeRequest && locationUpdateInterval) {
      stopLiveTracking();
    }

    return () => {
      if (locationUpdateInterval) {
        clearInterval(locationUpdateInterval);
      }
    };
  }, [requests, currentUser.email]);

  const startLiveTracking = () => {
    // Get initial location
    updateDriverLocation();
    
    // Update location every 10 seconds
    const interval = setInterval(() => {
      updateDriverLocation();
    }, 10000);
    
    setLocationUpdateInterval(interval);
  };

  const stopLiveTracking = () => {
    if (locationUpdateInterval) {
      clearInterval(locationUpdateInterval);
      setLocationUpdateInterval(null);
    }
    setActiveRequestId(null);
  };

  const updateDriverLocation = () => {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const locationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          lastUpdated: new Date().toISOString()
        };
        
        setDriverLocation(locationData);
        
        // Update in Firebase
        try {
          const driverTrackingRef = ref(database, `helpline/driver-tracking/${currentUser.email.replace(/\./g, ',')}`);
          await set(driverTrackingRef, {
            requestId: activeRequestId,
            currentLocation: locationData
          });
        } catch (err) {
          console.error('Error updating location:', err);
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  useEffect(() => {
    const requestsRef = ref(database, 'helpline/rescue-requests');
    
    const unsubscribe = onValue(requestsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const requestsList = Object.values(data).filter(
          req => req.status === 'pending' || req.assignedDriver === currentUser.email
        );
        
        // Check for new pending requests to show notification
        const newPendingRequests = requestsList.filter(req => req.status === 'pending');
        if (newPendingRequests.length > 0 && requests.length < requestsList.length) {
          const newest = newPendingRequests[newPendingRequests.length - 1];
          setLatestRequest(newest);
          setShowNotification(true);
          
          // Play notification sound (optional)
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('New Emergency Request!', {
              body: `${newest.issueType} - ${newest.location}`,
              icon: '/vite.svg'
            });
          }
          
          // Auto-hide notification after 10 seconds
          setTimeout(() => setShowNotification(false), 10000);
        }
        
        setRequests(requestsList);
      } else {
        setRequests([]);
      }
      setLoading(false);
    });

    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    return () => unsubscribe();
  }, [currentUser.email, requests.length]);

  const acceptRequest = async (requestId) => {
    try {
      await update(ref(database, `helpline/rescue-requests/${requestId}`), {
        status: 'accepted',
        assignedDriver: currentUser.email,
        driverName: currentUser.name,
        driverPhone: currentUser.phone,
        driverVehicle: `${currentUser.vehicleType} - ${currentUser.vehicleNumber}`,
        acceptedAt: new Date().toISOString()
      });

      setActiveRequestId(requestId);
      setShowNotification(false);
      alert('Request accepted! Your live location will be shared with the user.');
    } catch (err) {
      console.error('Error accepting request:', err);
      alert('Failed to accept request. Please try again.');
    }
  };

  const completeRequest = async (requestId) => {
    try {
      await update(ref(database, `helpline/rescue-requests/${requestId}`), {
        status: 'completed',
        completedAt: new Date().toISOString()
      });
      
      // Stop live tracking
      stopLiveTracking();
    } catch (err) {
      console.error('Error completing request:', err);
      alert('Failed to complete request. Please try again.');
    }
  };

  const getSeverityColor = (severity) => {
    switch(severity) {
      case 'high': return '#dc3545';
      case 'medium': return '#ffc107';
      case 'low': return '#28a745';
      default: return '#6c757d';
    }
  };

  return (
    <div className="dashboard">
      {/* Emergency Notification Popup */}
      {showNotification && latestRequest && (
        <div className="emergency-notification">
          <div className="notification-content">
            <div className="notification-header">
              <span className="emergency-pulse">🚨</span>
              <h3>NEW EMERGENCY REQUEST!</h3>
              <button 
                className="close-notification"
                onClick={() => setShowNotification(false)}
              >
                ✕
              </button>
            </div>
            <div className="notification-body">
              <p className="emergency-type">
                <strong>{latestRequest.issueIcon} {latestRequest.issueType}</strong>
              </p>
              <p className="emergency-location">📍 {latestRequest.location}</p>
              <p className="emergency-user">👤 {latestRequest.userName}</p>
            </div>
            <button 
              className="quick-accept-btn"
              onClick={() => {
                acceptRequest(latestRequest.requestId);
              }}
            >
              Accept Request
            </button>
          </div>
        </div>
      )}

      <div className="dashboard-header">
        <div className="header-content">
          <h1>Driver Dashboard</h1>
          
          {/* Live Tracking Indicator */}
          {activeRequestId && (
            <div className="live-tracking-banner">
              <span className="live-dot"></span>
              <span>LIVE TRACKING ACTIVE - Your location is being shared</span>
            </div>
          )}
          
          <div className="user-info">
            <div className="user-details">
              <p><strong>{currentUser.name}</strong></p>
              <p className="user-email">{currentUser.email}</p>
              <p className="vehicle-info">🚗 {currentUser.vehicleType} - {currentUser.vehicleNumber}</p>
            </div>
            <button onClick={logout} className="logout-btn">Logout</button>
          </div>
        </div>
      </div>

      <div className="dashboard-content">
        <h2>Rescue Requests</h2>

        {loading ? (
          <div className="loading">Loading requests...</div>
        ) : requests.length === 0 ? (
          <div className="no-requests">
            <p>No rescue requests available at the moment.</p>
          </div>
        ) : (
          <div className="requests-grid">
            {requests.map((request) => (
              <div key={request.requestId} className="request-card">
                <div className="request-header">
                  <span 
                    className="severity-badge" 
                    style={{ backgroundColor: getSeverityColor(request.severity) }}
                  >
                    {request.severity.toUpperCase()}
                  </span>
                  <span className={`status-badge status-${request.status}`}>
                    {request.status}
                  </span>
                </div>

                <div className="request-body">
                  <h3>{request.rescueIssue}</h3>
                  
                  <div className="request-info">
                    <div className="info-item">
                      <span className="icon">📍</span>
                      <div>
                        <strong>Location:</strong>
                        <p>{request.location}</p>
                      </div>
                    </div>

                    <div className="info-item">
                      <span className="icon">👤</span>
                      <div>
                        <strong>User:</strong>
                        <p>{request.userName}</p>
                      </div>
                    </div>

                    <div className="info-item">
                      <span className="icon">📞</span>
                      <div>
                        <strong>Contact:</strong>
                        <p>{request.phone}</p>
                      </div>
                    </div>

                    <div className="info-item">
                      <span className="icon">🚗</span>
                      <div>
                        <strong>Vehicle:</strong>
                        <p>{request.vehicleModel} ({request.vehicleNumber})</p>
                      </div>
                    </div>

                    {request.additionalInfo && (
                      <div className="info-item">
                        <span className="icon">📝</span>
                        <div>
                          <strong>Additional Info:</strong>
                          <p>{request.additionalInfo}</p>
                        </div>
                      </div>
                    )}

                    <div className="info-item">
                      <span className="icon">🕒</span>
                      <div>
                        <strong>Requested:</strong>
                        <p>{new Date(request.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>

                  {/* Show User's Location to Accepted Driver */}
                  {request.status === 'accepted' && request.assignedDriver === currentUser.email && request.coordinates && (
                    <div className="user-location-section">
                      <h4>📍 User's Location</h4>
                      <p className="coordinates">
                        Lat: {request.coordinates.latitude.toFixed(6)}, 
                        Long: {request.coordinates.longitude.toFixed(6)}
                      </p>
                      {request.googleMapsLink && (
                        <a 
                          href={request.googleMapsLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="navigate-btn"
                        >
                          🗺️ Navigate to User's Location
                        </a>
                      )}
                      <p className="accuracy-info">
                        Accuracy: ±{request.coordinates.accuracy?.toFixed(0) || 'N/A'} meters
                      </p>
                    </div>
                  )}
                </div>

                <div className="request-actions">
                  {request.status === 'pending' && (
                    <button 
                      onClick={() => acceptRequest(request.requestId)}
                      className="accept-btn"
                    >
                      Accept Request
                    </button>
                  )}
                  {request.status === 'accepted' && request.assignedDriver === currentUser.email && (
                    <button 
                      onClick={() => completeRequest(request.requestId)}
                      className="complete-btn"
                    >
                      Mark as Completed
                    </button>
                  )}
                  {request.status === 'completed' && (
                    <div className="completed-badge">✓ Completed</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DriverDashboard;
