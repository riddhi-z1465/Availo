# 🚗 Availo — Vehicle Sharing Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![GitHub stars](https://img.shields.io/github/stars/riddhi-z1465/Availo?style=social)](https://github.com/riddhi-z1465/Availo/stargazers)

A premium vehicle sharing platform featuring a sleek dark theme with black/gold palette. Availo connects vehicle owners with users looking for convenient transportation options including cars, bikes, and scooters.

## ✨ Features

- 🚗 **Multi-Vehicle Support**: Rent various vehicle types from a single platform
- 🗺️ **Interactive Map**: Real-time vehicle locations with Leaflet.js
- 🔄 **Realtime Updates**: Live vehicle availability and status
- 🎨 **Premium UI**: Dark theme with responsive design
- 👥 **Role-based Access**: Separate interfaces for users and vehicle owners
- 📱 **PWA Support**: Installable on devices with offline capabilities
- 🔔 **Push Notifications**: Stay updated on bookings and vehicle status
- 💳 **Secure Payments**: Integrated payment processing
- 📊 **Owner Dashboard**: Manage vehicles and track earnings

## 🚀 Quick Start

1. Clone the repository:
   ```bash
   git clone https://github.com/riddhi-z1465/Availo.git
   cd Availo
   ```

2. Serve the application:
   - Using Python's built-in server:
     ```bash
     python -m http.server 8000
     ```
   - Or with VS Code Live Server extension
   - Or any other static file server

3. Open `http://localhost:8000` in your browser

4. The app runs with mock data by default. For full functionality, set up Firebase (see below).

## 📁 Project Structure

```
availo/
├── assets/               # Static assets
│   └── logo.svg          # Application logo
├── js/
│   ├── app.js           # Main application logic
│   ├── auth.js          # Authentication handlers
│   ├── booking.js       # Booking functionality
│   ├── dsa.js           # Data structures and algorithms
│   └── firebase.js      # Firebase configuration and services
├── index.html           # Main entry point
├── styles.css           # Global styles and theme
├── manifest.json        # PWA configuration
└── sw.js               # Service Worker for PWA
```

### Key Files

- `index.html` - Main application layout and structure
- `styles.css` - Global styles and theming
- `js/app.js` - Core application logic and UI interactions
- `js/dsa.js` - Data structures and algorithms (Haversine, PriorityQueue, etc.)
- `js/firebase.js` - Firebase services and configuration
- `sw.js` - Service Worker for offline capabilities and push notifications

## 🔥 Firebase Setup

1. **Create a Firebase Project**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Click "Add project" and follow the setup wizard

2. **Enable Authentication**
   - In the left sidebar, go to Authentication
   - Set up sign-in methods (Email/Password recommended)

3. **Set Up Firestore Database**
   - In the sidebar, go to Firestore Database
   - Click "Create database" in production mode
   - Set your security rules (start with test mode for development)

4. **Required Collections**
   - `Users`: Store user data (uid, role, wallet, etc.)
   - `Vehicles`: Vehicle information and availability
   - `Bookings`: All booking records

5. **Configure Firebase in Your App**
   - In Project Settings, register a new web app
   - Copy the configuration object
   - Update `js/firebase.js` with your config:
   
   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_AUTH_DOMAIN",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_STORAGE_BUCKET",
     messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```

6. **(Optional) Enable Cloud Messaging**
   - In the sidebar, go to Cloud Messaging
   - Follow the setup wizard for web push notifications

### Example Firestore Documents

Vehicles:
```json
{
  "type": "car",
  "price": 150,
  "available": true,
  "nextAvailableMins": 0,
  "location": {"lat": 19.075983, "lng": 72.877655},
  "title": "City Hatch"
}
```

Bookings:
```json
{
  "userId": "<uid>",
  "vehicleId": "v1",
  "when": "2025-09-30T07:00:00.000Z",
  "price": 150,
  "status": "confirmed"
}
```

## 🗺️ Map Integration

- **Default**: OpenStreetMap with Leaflet.js (no API key required)
- **Alternative Providers**: 
  - Google Maps
  - Mapbox
  - Other Leaflet-compatible tile providers

To switch providers, update the tile layer in `js/app.js`:

```javascript
// Example for Google Maps
L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
  maxZoom: 19,
  attribution: '© Google Maps'
}).addTo(map);
```

## 👥 User Roles

### Regular User
- Browse available vehicles
- Book rides
- View booking history
- Manage profile and payments

### Vehicle Owner
- All user features
- Add/remove vehicles
- View and manage bookings
- Track earnings
- Manage vehicle availability

## 🎨 Theming

### Color Palette
- **Background**: Dark theme with black/grey gradients
- **Primary Accent**: Gold (#FFD700)
- **Text**: White/Grey for readability
- **Status Colors**:
  - Success: Green
  - Warning: Amber
  - Error: Red
  - Info: Blue

### Typography
- **Primary Font**: System UI, sans-serif
- **Headings**: Bold, with gold accents
- **Body Text**: Light grey for better readability

## 🔔 Notifications

### Push Notifications
- Real-time booking updates
- Ride reminders
- Promotional offers (opt-in)
- System announcements

### Service Worker
- Offline-first approach
- Asset caching for better performance
- Background sync for offline actions
- Push notification handling

To enable push notifications:
1. Set up Firebase Cloud Messaging
2. Request notification permissions
3. Handle incoming messages in `sw.js`

## 🚀 Deployment

### Static Hosting Options
- **Firebase Hosting** (Recommended)
- Netlify
- Vercel
- GitHub Pages
- Any static file server

### Deployment Steps
1. Build your project (if using a build tool)
2. Configure your hosting provider
3. Set up custom domain (optional)
4. Enable HTTPS
5. Test all functionality

### PWA Requirements
- Serve `sw.js` and `manifest.json` from the root
- Configure proper caching headers
- Test offline functionality

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙌 Contributing

Contributions are welcome! Please read our [Contributing Guidelines](CONTRIBUTING.md) to get started.

## 📬 Support

For support, please [open an issue](https://github.com/riddhi-z1465/Availo/issues) or contact us at support@availo.app

---

Built with ❤️ by the Availo Team
