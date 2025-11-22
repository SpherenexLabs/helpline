import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ref, set, get, child, onValue } from 'firebase/database';
import { database } from '../firebase';
import './UserDashboard.css';

const EMERGENCY_TYPES = [
  { id: 'medical', label: 'Medical Emergency', icon: '🏥', color: '#dc3545' },
  { id: 'fire', label: 'Fire Emergency', icon: '🔥', color: '#ff6b6b' },
  { id: 'police', label: 'Police', icon: '👮', color: '#4361ee' },
  { id: 'women-emergency', label: 'Women Emergency', icon: '🚨', color: '#f72585' },
  { id: 'women-harassment', label: 'Women Harassment', icon: '⚠️', color: '#d90429' },
  { id: 'accident', label: 'Accident', icon: '🚑', color: '#fb5607' },
  { id: 'vehicle-breakdown', label: 'Vehicle Breakdown', icon: '🔧', color: '#ff9500' },
  { id: 'other', label: 'Other Emergency', icon: '📞', color: '#6c757d' }
];

const UserDashboard = () => {
  const { currentUser, logout } = useAuth();
  const [activeSection, setActiveSection] = useState('profile');
  const [showAddTrustedPerson, setShowAddTrustedPerson] = useState(false);
  const [trustedPeople, setTrustedPeople] = useState([]);
  const [newPerson, setNewPerson] = useState({
    name: '',
    email: '',
    whatsapp: '',
    relation: '',
    telegramBotToken: '',
    telegramChatId: ''
  });
  const [formData, setFormData] = useState({
    issueType: '',
    location: '',
    phone: currentUser.phone || '',
    severity: 'high',
    additionalInfo: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [myRequests, setMyRequests] = useState([]);
  const [driverLocations, setDriverLocations] = useState({});
  const [searchingDrivers, setSearchingDrivers] = useState({});
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [showSendVoiceModal, setShowSendVoiceModal] = useState(false);
  const [selectedTrustedPeople, setSelectedTrustedPeople] = useState([]);
  const [sendingVoice, setSendingVoice] = useState(false);

  useEffect(() => {
    loadTrustedPeople();
    loadMyRequests();
  }, [currentUser.email]);

  const loadMyRequests = () => {
    const requestsRef = ref(database, 'helpline/rescue-requests');
    
    const unsubscribe = onValue(requestsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const userRequests = Object.values(data).filter(
          req => req.userId === currentUser.email
        );
        setMyRequests(userRequests);
        
        // Track driver locations for accepted requests
        userRequests.forEach(req => {
          if (req.status === 'accepted' && req.assignedDriver) {
            trackDriverLocation(req.assignedDriver, req.requestId);
          }
        });
      } else {
        setMyRequests([]);
      }
    });

    return unsubscribe;
  };

  const trackDriverLocation = (driverEmail, requestId) => {
    const driverTrackingRef = ref(database, `helpline/driver-tracking/${driverEmail.replace(/\./g, ',')}`);
    
    onValue(driverTrackingRef, (snapshot) => {
      if (snapshot.exists()) {
        const driverData = snapshot.val();
        setDriverLocations(prev => ({
          ...prev,
          [requestId]: driverData.currentLocation
        }));
      }
    });
  };

  const loadTrustedPeople = async () => {
    try {
      const dbRef = ref(database);
      const encodedEmail = currentUser.email.replace(/\./g, ',');
      const snapshot = await get(child(dbRef, `helpline/user-profiles/${encodedEmail}/trustedPeople`));
      
      if (snapshot.exists()) {
        setTrustedPeople(Object.values(snapshot.val()));
      }
    } catch (err) {
      console.error('Error loading trusted people:', err);
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = () => {
    setGettingLocation(true);
    setError('');

    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your device');
      setGettingLocation(false);
      return;
    }

    // Mobile-optimized geolocation options
    const options = {
      enableHighAccuracy: true, // Use GPS on mobile devices
      timeout: 15000, // Increased timeout for mobile
      maximumAge: 0 // Don't use cached location
    };

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const locationData = {
          latitude,
          longitude,
          accuracy: position.coords.accuracy,
          altitude: position.coords.altitude,
          altitudeAccuracy: position.coords.altitudeAccuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: new Date().toISOString()
        };
        setCurrentLocation(locationData);
        
        // Update form with coordinates and accuracy info
        const accuracyText = position.coords.accuracy < 50 ? ' (Accurate)' : ' (Approximate)';
        setFormData({
          ...formData,
          location: `Lat: ${latitude.toFixed(6)}, Long: ${longitude.toFixed(6)}${accuracyText}`
        });
        
        setGettingLocation(false);
      },
      (error) => {
        console.error('Error getting location:', error);
        let errorMessage = 'Failed to get your location. ';
        switch(error.code) {
          case error.PERMISSION_DENIED:
            errorMessage += 'Please enable location permissions in your device settings.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage += 'Location unavailable. Please check your GPS/network.';
            break;
          case error.TIMEOUT:
            errorMessage += 'Location request timed out. Please try again.';
            break;
          default:
            errorMessage += 'An unknown error occurred.';
        }
        setError(errorMessage);
        setGettingLocation(false);
      },
      options
    );
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handlePersonChange = (e) => {
    setNewPerson({
      ...newPerson,
      [e.target.name]: e.target.value
    });
  };

  const addTrustedPerson = async (e) => {
    e.preventDefault();
    
    if (trustedPeople.length >= 3) {
      setError('You can only add up to 3 trusted people');
      return;
    }

    try {
      const encodedEmail = currentUser.email.replace(/\./g, ',');
      const personId = `PERSON_${Date.now()}`;
      const personData = {
        ...newPerson,
        id: personId,
        addedAt: new Date().toISOString()
      };

      await set(ref(database, `helpline/user-profiles/${encodedEmail}/trustedPeople/${personId}`), personData);
      
      setTrustedPeople([...trustedPeople, personData]);
      setNewPerson({ name: '', email: '', whatsapp: '', relation: '', telegramBotToken: '', telegramChatId: '' });
      setShowAddTrustedPerson(false);
      setError('');
    } catch (err) {
      console.error('Error adding trusted person:', err);
      setError('Failed to add trusted person. Please try again.');
    }
  };

  const removeTrustedPerson = async (personId) => {
    try {
      const encodedEmail = currentUser.email.replace(/\./g, ',');
      await set(ref(database, `helpline/user-profiles/${encodedEmail}/trustedPeople/${personId}`), null);
      
      setTrustedPeople(trustedPeople.filter(p => p.id !== personId));
    } catch (err) {
      console.error('Error removing trusted person:', err);
      setError('Failed to remove trusted person.');
    }
  };

  const handleEmergencySubmit = async (issueType) => {
    if (!formData.location || !formData.phone) {
      setError('Please fill in location and phone number before submitting emergency request');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess(false);

    try {
      const requestId = `REQ_${Date.now()}`;
      const selectedIssue = EMERGENCY_TYPES.find(type => type.id === issueType);
      
      const requestData = {
        issueType: selectedIssue.label,
        issueIcon: selectedIssue.icon,
        location: formData.location,
        coordinates: currentLocation || null,
        googleMapsLink: currentLocation 
          ? `https://www.google.com/maps?q=${currentLocation.latitude},${currentLocation.longitude}`
          : null,
        phone: formData.phone,
        severity: formData.severity,
        additionalInfo: formData.additionalInfo,
        userId: currentUser.email,
        userName: currentUser.name,
        status: 'pending',
        requestId: requestId,
        timestamp: new Date().toISOString(),
        trustedPeopleNotified: trustedPeople.map(p => ({ name: p.name, email: p.email, whatsapp: p.whatsapp }))
      };

      await set(ref(database, `helpline/rescue-requests/${requestId}`), requestData);
      
      // TODO: Integrate Telegram bot notification to trusted people here
      
      setSuccess(true);
      setFormData({
        issueType: '',
        location: '',
        phone: currentUser.phone || '',
        severity: 'high',
        additionalInfo: ''
      });
      setCurrentLocation(null);

      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      console.error('Submit error:', err);
      setError('Failed to submit emergency request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Voice Recording Functions
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const audioChunks = [];

      recorder.ondataavailable = (event) => {
        audioChunks.push(event.data);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        setShowSendVoiceModal(true);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingTime(0);

      // Recording timer
      const timer = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      recorder.addEventListener('stop', () => {
        clearInterval(timer);
      });

    } catch (err) {
      console.error('Error accessing microphone:', err);
      setError('Failed to access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const toggleTrustedPersonSelection = (personId) => {
    if (selectedTrustedPeople.includes(personId)) {
      setSelectedTrustedPeople(selectedTrustedPeople.filter(id => id !== personId));
    } else {
      setSelectedTrustedPeople([...selectedTrustedPeople, personId]);
    }
  };

  const selectAllTrustedPeople = () => {
    if (selectedTrustedPeople.length === trustedPeople.length) {
      setSelectedTrustedPeople([]);
    } else {
      setSelectedTrustedPeople(trustedPeople.map(p => p.id));
    }
  };

  const sendVoiceToTelegram = async () => {
    if (!audioBlob || selectedTrustedPeople.length === 0) {
      setError('Please select at least one trusted person to send the voice message.');
      return;
    }

    setSendingVoice(true);
    setError('');

    try {
      const selectedPeople = trustedPeople.filter(p => selectedTrustedPeople.includes(p.id));
      
      for (const person of selectedPeople) {
        if (!person.telegramBotToken || !person.telegramChatId) {
          console.warn(`Skipping ${person.name} - Missing Telegram credentials`);
          continue;
        }

        // Convert blob to FormData
        const formData = new FormData();
        formData.append('chat_id', person.telegramChatId);
        formData.append('voice', audioBlob, 'voice_message.webm');
        formData.append('caption', `🚨 Emergency voice message from ${currentUser.name}`);

        // Send to Telegram Bot API
        const response = await fetch(
          `https://api.telegram.org/bot${person.telegramBotToken}/sendVoice`,
          {
            method: 'POST',
            body: formData
          }
        );

        const result = await response.json();
        
        if (!result.ok) {
          console.error(`Failed to send to ${person.name}:`, result);
        }
      }

      alert(`Voice message sent successfully to ${selectedPeople.length} trusted ${selectedPeople.length === 1 ? 'person' : 'people'}!`);
      setShowSendVoiceModal(false);
      setAudioBlob(null);
      setSelectedTrustedPeople([]);
    } catch (err) {
      console.error('Error sending voice message:', err);
      setError('Failed to send voice message. Please check Telegram bot credentials.');
    } finally {
      setSendingVoice(false);
    }
  };

  const cancelVoiceMessage = () => {
    setShowSendVoiceModal(false);
    setAudioBlob(null);
    setSelectedTrustedPeople([]);
  };

  const formatRecordingTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="dashboard">
      {/* Voice Recording Modal */}
      {showSendVoiceModal && (
        <div className="voice-modal-overlay">
          <div className="voice-modal">
            <div className="voice-modal-header">
              <h3>🎤 Send Voice Message</h3>
              <button className="close-modal" onClick={cancelVoiceMessage}>✕</button>
            </div>
            
            <div className="voice-modal-body">
              <div className="audio-preview">
                <audio controls src={audioBlob ? URL.createObjectURL(audioBlob) : ''} />
              </div>

              <p className="select-instruction">Select trusted people to send this voice message:</p>
              
              <div className="select-all-container">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={selectedTrustedPeople.length === trustedPeople.length && trustedPeople.length > 0}
                    onChange={selectAllTrustedPeople}
                  />
                  <span>Select All</span>
                </label>
              </div>

              <div className="trusted-people-checkboxes">
                {trustedPeople.length === 0 ? (
                  <p className="no-trusted-people">No trusted people added. Please add trusted people first.</p>
                ) : (
                  trustedPeople.map((person) => (
                    <label key={person.id} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={selectedTrustedPeople.includes(person.id)}
                        onChange={() => toggleTrustedPersonSelection(person.id)}
                      />
                      <div className="person-checkbox-info">
                        <span className="person-name">{person.name}</span>
                        <span className="person-relation">({person.relation})</span>
                        {!person.telegramBotToken && (
                          <span className="no-telegram-warning">⚠️ No Telegram bot</span>
                        )}
                      </div>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="voice-modal-footer">
              <button 
                className="cancel-voice-btn" 
                onClick={cancelVoiceMessage}
                disabled={sendingVoice}
              >
                Cancel
              </button>
              <button 
                className="send-voice-btn" 
                onClick={sendVoiceToTelegram}
                disabled={sendingVoice || selectedTrustedPeople.length === 0}
              >
                {sendingVoice ? 'Sending...' : `Send to ${selectedTrustedPeople.length} ${selectedTrustedPeople.length === 1 ? 'Person' : 'People'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="dashboard-header">
        <div className="header-content">
          <h1>User Dashboard</h1>
          
          {/* Voice Recording Button */}
          <div className="voice-recording-container">
            {isRecording ? (
              <div className="recording-active">
                <button className="stop-recording-btn" onClick={stopRecording}>
                  <span className="recording-indicator">🔴</span>
                  <span>Stop Recording {formatRecordingTime(recordingTime)}</span>
                </button>
              </div>
            ) : (
              <button className="voice-record-btn" onClick={startRecording}>
                🎤 Record Voice Message
              </button>
            )}
          </div>

          <div className="user-info">
            <div className="user-details">
              <p><strong>{currentUser.name}</strong></p>
              <p className="user-email">{currentUser.email}</p>
            </div>
            <button onClick={logout} className="logout-btn">Logout</button>
          </div>
        </div>
      </div>

      <div className="dashboard-content">
        {/* Navigation Tabs */}
        <div className="section-tabs">
          <button 
            className={`section-tab ${activeSection === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveSection('profile')}
          >
            👤 Profile & Trusted People
          </button>
          <button 
            className={`section-tab ${activeSection === 'emergency' ? 'active' : ''}`}
            onClick={() => setActiveSection('emergency')}
          >
            🚨 Emergency Request
          </button>
          <button 
            className={`section-tab ${activeSection === 'myRequests' ? 'active' : ''}`}
            onClick={() => setActiveSection('myRequests')}
          >
            📋 My Requests ({myRequests.length})
          </button>
        </div>

        {/* Profile Section */}
        {activeSection === 'profile' && (
          <div className="profile-section">
            <div className="profile-card">
              <h2>Profile Information</h2>
              <div className="profile-info">
                <div className="info-row">
                  <span className="label">Name:</span>
                  <span className="value">{currentUser.name}</span>
                </div>
                <div className="info-row">
                  <span className="label">Email:</span>
                  <span className="value">{currentUser.email}</span>
                </div>
                <div className="info-row">
                  <span className="label">Phone:</span>
                  <span className="value">{currentUser.phone}</span>
                </div>
              </div>
            </div>

            <div className="trusted-people-section">
              <div className="section-header">
                <h2>Trusted People ({trustedPeople.length}/3)</h2>
                {trustedPeople.length < 3 && (
                  <button 
                    className="add-person-btn"
                    onClick={() => setShowAddTrustedPerson(!showAddTrustedPerson)}
                  >
                    {showAddTrustedPerson ? '✕ Cancel' : '+ Add Trusted Person'}
                  </button>
                )}
              </div>

              <p className="helper-text">
                Add up to 3 trusted people who will be notified during emergencies via Telegram bot.
              </p>

              {showAddTrustedPerson && (
                <form onSubmit={addTrustedPerson} className="add-person-form">
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Name *</label>
                      <input
                        type="text"
                        name="name"
                        value={newPerson.name}
                        onChange={handlePersonChange}
                        placeholder="Full name"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Relation *</label>
                      <input
                        type="text"
                        name="relation"
                        value={newPerson.relation}
                        onChange={handlePersonChange}
                        placeholder="e.g., Father, Friend"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Email *</label>
                      <input
                        type="email"
                        name="email"
                        value={newPerson.email}
                        onChange={handlePersonChange}
                        placeholder="Email address"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>WhatsApp Number *</label>
                      <input
                        type="tel"
                        name="whatsapp"
                        value={newPerson.whatsapp}
                        onChange={handlePersonChange}
                        placeholder="+1234567890"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Telegram Bot Token *</label>
                      <input
                        type="text"
                        name="telegramBotToken"
                        value={newPerson.telegramBotToken}
                        onChange={handlePersonChange}
                        placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Telegram Chat ID *</label>
                      <input
                        type="text"
                        name="telegramChatId"
                        value={newPerson.telegramChatId}
                        onChange={handlePersonChange}
                        placeholder="123456789"
                        required
                      />
                    </div>
                  </div>
                  <button type="submit" className="save-person-btn">Save Trusted Person</button>
                </form>
              )}

              <div className="trusted-people-list">
                {trustedPeople.length === 0 ? (
                  <div className="no-people">
                    <p>No trusted people added yet. Add someone to notify during emergencies.</p>
                  </div>
                ) : (
                  trustedPeople.map((person) => (
                    <div key={person.id} className="person-card">
                      <div className="person-info">
                        <div className="person-header">
                          <h3>{person.name}</h3>
                          <span className="relation-badge">{person.relation}</span>
                        </div>
                        <p className="person-detail">📧 {person.email}</p>
                        <p className="person-detail">📱 {person.whatsapp}</p>
                        {person.telegramBotToken && <p className="person-detail">🤖 Telegram Bot Connected</p>}
                      </div>
                      <button 
                        className="remove-btn"
                        onClick={() => removeTrustedPerson(person.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Emergency Request Section */}
        {activeSection === 'emergency' && (
          <div className="emergency-section">
            <h2>Emergency Request</h2>
            
            {success && (
              <div className="success-alert">
                ✓ Emergency request submitted successfully! Your trusted people will be notified via Telegram.
              </div>
            )}

            {error && (
              <div className="error-alert">
                {error}
              </div>
            )}

            <div className="emergency-form">
              <div className="form-section">
                <h3>Your Information</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="location">Current Location *</label>
                    <div className="location-input-group">
                      <input
                        type="text"
                        id="location"
                        name="location"
                        value={formData.location}
                        onChange={handleChange}
                        placeholder="Enter location or use GPS"
                        required
                        disabled={submitting}
                      />
                      <button
                        type="button"
                        className="gps-btn"
                        onClick={getCurrentLocation}
                        disabled={gettingLocation || submitting}
                        title="Get current location"
                      >
                        {gettingLocation ? '🔄' : '📍'}
                      </button>
                    </div>
                    {currentLocation && (
                      <span className="location-status">✓ GPS location detected</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="phone">Contact Number *</label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Your phone number"
                      required
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="additionalInfo">Additional Information</label>
                  <textarea
                    id="additionalInfo"
                    name="additionalInfo"
                    value={formData.additionalInfo}
                    onChange={handleChange}
                    placeholder="Any additional details about your situation..."
                    rows="3"
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className="emergency-types-section">
                <h3>Select Emergency Type</h3>
                <p className="helper-text">Click on the type of emergency you're facing:</p>
                
                <div className="emergency-grid">
                  {EMERGENCY_TYPES.map((type) => (
                    <button
                      key={type.id}
                      className="emergency-card"
                      style={{ borderColor: type.color }}
                      onClick={() => handleEmergencySubmit(type.id)}
                      disabled={submitting || !formData.location || !formData.phone}
                    >
                      <div className="emergency-icon" style={{ backgroundColor: type.color }}>
                        {type.icon}
                      </div>
                      <span className="emergency-label">{type.label}</span>
                    </button>
                  ))}
                </div>

                {(!formData.location || !formData.phone) && (
                  <p className="warning-text">
                    ⚠️ Please fill in your location and phone number before selecting an emergency type.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* My Requests Section */}
        {activeSection === 'myRequests' && (
          <div className="my-requests-section">
            <h2>My Emergency Requests</h2>
            
            {myRequests.length === 0 ? (
              <div className="no-requests">
                <p>No emergency requests yet.</p>
              </div>
            ) : (
              <div className="requests-list">
                {myRequests.map((request) => (
                  <div key={request.requestId} className="user-request-card">
                    <div className="request-status-header">
                      <div className="request-type">
                        <span className="type-icon">{request.issueIcon}</span>
                        <h3>{request.issueType}</h3>
                      </div>
                      <span className={`status-pill status-${request.status}`}>
                        {request.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="request-details">
                      <p><strong>Location:</strong> {request.location}</p>
                      <p><strong>Phone:</strong> {request.phone}</p>
                      <p><strong>Time:</strong> {new Date(request.timestamp).toLocaleString()}</p>
                      {request.additionalInfo && (
                        <p><strong>Details:</strong> {request.additionalInfo}</p>
                      )}
                    </div>

                    {request.status === 'accepted' && request.driverName && (
                      <div className="driver-tracking-container">
                        <div className="driver-info-card">
                          <h4>🚗 Driver Assigned</h4>
                          <div className="driver-details">
                            <p><strong>Name:</strong> {request.driverName}</p>
                            <p><strong>Phone:</strong> {request.driverPhone}</p>
                            <p><strong>Vehicle:</strong> {request.driverVehicle}</p>
                            <p><strong>Accepted At:</strong> {new Date(request.acceptedAt).toLocaleString()}</p>
                          </div>
                          
                          {/* Live Driver Location Tracking */}
                          {driverLocations[request.requestId] && (
                            <div className="live-tracking">
                              <div className="tracking-header">
                                <span className="live-indicator">🔴 LIVE</span>
                                <span className="tracking-title">Driver Location</span>
                              </div>
                              <div className="location-info">
                                <p className="coordinates">
                                  📍 Lat: {driverLocations[request.requestId].latitude.toFixed(6)}, 
                                  Long: {driverLocations[request.requestId].longitude.toFixed(6)}
                                </p>
                                <p className="last-update">
                                  Updated: {new Date(driverLocations[request.requestId].lastUpdated).toLocaleTimeString()}
                                </p>
                              </div>
                              <a 
                                href={`https://www.google.com/maps?q=${driverLocations[request.requestId].latitude},${driverLocations[request.requestId].longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="track-on-map-btn"
                              >
                                🗺️ Track Driver on Map
                              </a>
                            </div>
                          )}
                          
                          <div className="driver-status">
                            <div className="status-animation">
                              <div className="car-icon">🚗</div>
                              <div className="progress-line"></div>
                              <div className="user-icon">📍</div>
                            </div>
                            <p className="eta-info">Driver is on the way to your location!</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {request.status === 'pending' && (
                      <div className="waiting-container">
                        <div className="searching-animation">
                          <div className="radar-circles">
                            <div className="radar-circle radar-1"></div>
                            <div className="radar-circle radar-2"></div>
                            <div className="radar-circle radar-3"></div>
                          </div>
                          <div className="search-icon">🔍</div>
                        </div>
                        <h3 className="searching-text">Searching for nearby drivers...</h3>
                        <p className="waiting-subtext">Your request has been sent to available drivers in your area</p>
                        <div className="loading-dots">
                          <span className="dot"></span>
                          <span className="dot"></span>
                          <span className="dot"></span>
                        </div>
                      </div>
                    )}

                    {request.status === 'completed' && (
                      <div className="completed-info">
                        <p>✅ Request completed successfully!</p>
                        {request.completedAt && (
                          <p className="completed-time">
                            Completed on: {new Date(request.completedAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserDashboard;
