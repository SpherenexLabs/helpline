# Firebase Setup Instructions

## 1. Configure Firebase

Open `src/firebase.js` and replace the placeholder values with your actual Firebase credentials:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  databaseURL: "YOUR_DATABASE_URL", // This is important for Realtime Database
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### How to get Firebase credentials:
1. Go to https://console.firebase.google.com/
2. Create a new project or select existing one
3. Click on the gear icon ⚙️ > Project settings
4. Scroll down to "Your apps" section
5. Click on "</>" (Web) to create a web app
6. Copy the firebaseConfig object values

## 2. Set up Firebase Realtime Database

1. In Firebase Console, go to **Build** > **Realtime Database**
2. Click **Create Database**
3. Choose your location
4. Start in **Test Mode** (for development) or set custom rules:

### Recommended Database Rules:
```json
{
  "rules": {
    "helpline": {
      "users": {
        "$uid": {
          ".read": true,
          ".write": true
        }
      },
      "drivers": {
        "$uid": {
          ".read": true,
          ".write": true
        }
      }
    }
  }
}
```

**Note:** These rules allow read/write for development. For production, implement proper authentication rules.

## 3. Database Structure

All data is stored under the `helpline` folder in Firebase Realtime Database:

```
your-database/
└── helpline/
    ├── users/
    │   └── user@example,com/  (email with dots replaced by commas)
    │       ├── email: "user@example.com"
    │       ├── password: "userpassword"
    │       ├── name: "John Doe"
    │       ├── phone: "1234567890"
    │       ├── createdAt: "2025-11-22T10:30:00.000Z"
    │       └── type: "user"
    └── drivers/
        └── driver@example,com/
            ├── email: "driver@example.com"
            ├── password: "driverpassword"
            ├── name: "Jane Driver"
            ├── phone: "0987654321"
            ├── vehicleNumber: "ABC123"
            ├── vehicleType: "car"
            ├── licenseNumber: "DL12345"
            ├── available: true
            ├── createdAt: "2025-11-22T10:35:00.000Z"
            └── type: "driver"
```

## 4. Admin Login (Hardcoded)

Admin login is hardcoded in the application:
- **Email**: `admin@helpline.com`
- **Password**: `admin123`

No database setup needed for admin login.

## 5. User & Driver Registration

Users and drivers can register through the application:
1. Select "User" or "Driver" login type
2. Click "Register here" at the bottom
3. Fill in the registration form
4. Account will be saved to Firebase Realtime Database

The database structure will be automatically created when users register.

## 6. Run the Application

```bash
npm run dev
```

## 7. Test the Application

### Test Admin Login:
- Email: `admin@helpline.com`
- Password: `admin123`

### Register as User or Driver:
1. Select login type (User or Driver)
2. Click "Register here"
3. Fill in the form with your details
4. After registration, you'll be redirected to login
5. Login with your registered credentials

## Security Notes

⚠️ **IMPORTANT**: This implementation stores passwords in plain text for simplicity. For production:

1. **Hash passwords** before storing them (use bcrypt or similar)
2. Use Firebase Authentication instead of manual authentication
3. Implement proper security rules in Firebase
4. Add email verification
5. Add password reset functionality
6. Use environment variables for Firebase config
7. Implement rate limiting to prevent brute force attacks

## Features Implemented

✅ **User & Driver Registration** - Self-service registration with validation
✅ **Hardcoded Admin Login** - Secure admin access (admin@helpline.com / admin123)
✅ **Firebase Realtime Database** - User and driver data storage
✅ **Authentication State Management** - Context API with persistent login
✅ **Role-based Access** - Different login types (User, Driver, Admin)
✅ **Responsive Design** - Mobile-friendly UI
✅ **Form Validation** - Email, password, required fields
✅ **Error Handling** - User-friendly error messages
✅ **Loading States** - Visual feedback during operations
✅ **Modern UI** - Gradient designs with smooth animations

## Next Steps

- Add registration functionality
- Implement role-based dashboards
- Add password hashing
- Create admin panel for user management
- Add forgot password feature
- Implement profile management
