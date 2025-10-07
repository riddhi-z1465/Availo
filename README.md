<div align="center">
  <h1>🚗 Availo</h1>
  <h3>Your Premium Vehicle Sharing Platform</h3>
  
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
  [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](http://makeapullrequest.com)
  [![GitHub stars](https://img.shields.io/github/stars/yourusername/availo?style=social)](https://github.com/yourusername/availo/stargazers)

  <p align="center">
    A modern, user-friendly vehicle sharing platform with a sleek dark theme featuring elegant black and gold accents. Availo provides a seamless experience for users to find, book, and manage vehicle rentals in real-time.
  </p>
  
  ![Availo Screenshot](./assets/LandingPage.jpg)
</div>

## ✨ Key Features

- **🔐 Secure Authentication**
  - Email/password sign up and login
  - Social login integration (Google, Facebook)
  - Password recovery and email verification

- **🚗 Vehicle Management**
  - Browse available vehicles with detailed specifications
  - Filter by vehicle type, price, and availability
  - High-quality images and 360° view

- **🗺️ Interactive Map**
  - Real-time vehicle location tracking
  - Find nearby available vehicles
  - Turn-by-turn navigation to your booked vehicle

- **📅 Smart Booking System**
  - Real-time availability calendar
  - Flexible booking durations (hourly/daily/weekly)
  - Instant booking confirmation

- **📱 Responsive Design**
  - Mobile-first approach
  - Cross-browser compatibility
  - Offline functionality with service workers

- **🎨 Premium UI/UX**
  - Dark theme with gold accents
  - Smooth animations and transitions
  - Intuitive user interface

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm (v6 or higher) or Yarn
- Firebase account (for authentication and database)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/availo.git
   cd availo
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up Firebase**
   - Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password, Google, Facebook)
   - Set up Firestore Database
   - Get your Firebase configuration

4. **Configure environment variables**
   Create a `.env` file in the root directory:
   ```env
   VITE_FIREBASE_API_KEY=your-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
   VITE_FIREBASE_APP_ID=your-app-id
   ```

5. **Start the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

6. **Build for production**
   ```bash
   npm run build
   # or
   yarn build
   ```

## 📁 Project Structure

```
availo/
├── assets/             # Images, icons, and other static assets
│   ├── icons/          # App icons and UI elements
│   └── ...
├── js/                 # JavaScript files
│   ├── app.js          # Main application logic
│   ├── auth.js         # Authentication handling
│   ├── booking.js      # Booking functionality
│   ├── dsa.js          # Data structures and algorithms
│   └── ...
├── index.html          # Main entry point
├── find.html           # Vehicle search page
├── booking.html        # Booking management
├── account.html        # User account page
├── styles.css          # Global styles
└── README.md           # This file
```

## 🔌 Firebase Configuration

### Required Firebase Services

1. **Authentication**
   - Enable Email/Password authentication
   - Set up Google and Facebook authentication providers
   - Configure password reset templates

2. **Firestore Database**
   - Set up the following collections with appropriate security rules:
     ```javascript
     /users/{userId}
       - name: string
       - email: string
       - phone: string
       - profileImage: string
       - createdAt: timestamp
       - updatedAt: timestamp

     /vehicles/{vehicleId}
       - make: string
       - model: string
       - year: number
       - type: string
       - pricePerHour: number
       - pricePerDay: number
       - location: geopoint
       - available: boolean
       - features: array
       - images: array

     /bookings/{bookingId}
       - userId: string
       - vehicleId: string
       - startDate: timestamp
       - endDate: timestamp
       - totalPrice: number
       - status: string (pending/confirmed/completed/cancelled)
       - createdAt: timestamp

     /reviews/{reviewId}
       - userId: string
       - vehicleId: string
       - rating: number (1-5)
       - comment: string
       - createdAt: timestamp
     ```

3. **Storage**
   - Set up storage rules for user uploads
   - Create folders for vehicle images and user avatars

### Security Rules

```javascript
// Firestore Security Rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, update, delete: if request.auth != null && request.auth.uid == userId;
      allow create: if request.auth != null;
    }
    
    match /vehicles/{vehicleId} {
      allow read: if true;
      allow create, update, delete: if request.auth != null && isAdmin();
    }
    
    match /bookings/{bookingId} {
      allow read: if request.auth != null && (request.auth.uid == resource.data.userId || isAdmin());
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
      allow update: if request.auth != null && (
        request.auth.uid == resource.data.userId || 
        isAdmin()
      );
    }
    
    match /reviews/{reviewId} {
      allow read: if true;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
      allow update, delete: if request.auth != null && (
        request.auth.uid == resource.data.userId || 
        isAdmin()
      );
    }
    
    function isAdmin() {
      return request.auth.token.admin == true;
    }
  }
}
```

## 🛠 Development

### Tech Stack

#### Frontend
- **Framework**: [Vite](https://vitejs.dev/) (Fast build tool)
- **UI Components**: Custom components with CSS Grid and Flexbox
- **State Management**: Context API + useReducer
- **Routing**: [React Router](https://reactrouter.com/)
- **Maps**: [Leaflet.js](https://leafletjs.com/) with [OpenStreetMap](https://www.openstreetmap.org/)
- **Form Handling**: [React Hook Form](https://react-hook-form.com/)
- **Date Handling**: [date-fns](https://date-fns.org/)

#### Backend
- **Authentication**: [Firebase Authentication](https://firebase.google.com/docs/auth)
- **Database**: [Firestore](https://firebase.google.com/docs/firestore)
- **Storage**: [Firebase Storage](https://firebase.google.com/docs/storage)
- **Hosting**: [Firebase Hosting](https://firebase.google.com/docs/hosting)
- **Functions**: [Cloud Functions for Firebase](https://firebase.google.com/docs/functions)

#### Testing
- **Unit Testing**: [Jest](https://jestjs.io/)
- **E2E Testing**: [Cypress](https://www.cypress.io/)
- **Integration Testing**: [React Testing Library](https://testing-library.com/)

### Browser Support

| Browser           | Version |
|-------------------|---------|
| Chrome            | 88+     |
| Firefox           | 78+     |
| Safari            | 14+     |
| Edge              | 88+     |
| iOS Safari        | 14+     |
| Chrome for Android| 88+     |

## 📱 Progressive Web App (PWA)

Availo is a fully functional PWA with the following features:

- **Installable**
  - Add to home screen on mobile devices
  - Install as a desktop app on supported browsers
  - Custom splash screens and app icons

- **Offline Capabilities**
  - Service worker for offline access to previously visited pages
  - Caching of static assets and API responses
  - Background sync for offline actions

- **App-like Experience**
  - Full-screen mode
  - Smooth transitions and animations
  - Native app-like navigation

## 📦 Project Structure

```
availo/
├── public/              # Static files
│   ├── assets/          # Images, fonts, and other static assets
│   ├── favicon.ico      # Favicon
│   └── index.html       # Main HTML template
│
├── src/
│   ├── assets/          # Static assets (images, icons, etc.)
│   ├── components/      # Reusable UI components
│   │   ├── common/      # Common components (buttons, inputs, etc.)
│   │   ├── layout/      # Layout components (header, footer, etc.)
│   │   └── vehicles/    # Vehicle-related components
│   │
│   ├── config/          # Configuration files
│   ├── context/         # React context providers
│   ├── firebase/        # Firebase configuration and services
│   ├── hooks/           # Custom React hooks
│   ├── pages/           # Page components
│   ├── services/        # API and service layers
│   ├── styles/          # Global styles and themes
│   ├── types/           # TypeScript type definitions
│   ├── utils/           # Utility functions and helpers
│   ├── App.jsx          # Main App component
│   └── main.jsx         # Application entry point
│
├── .env                 # Environment variables
├── .eslintrc.js         # ESLint configuration
├── .gitignore           # Git ignore file
├── package.json         # Project dependencies and scripts
├── vite.config.js       # Vite configuration
└── README.md            # Project documentation
```

## 📝 Code Style

This project follows the [Airbnb JavaScript Style Guide](https://github.com/airbnb/javascript) with some modifications. The following tools are used to maintain code quality:

- **ESLint** - For identifying and reporting on patterns in JavaScript
- **Prettier** - For code formatting
- **Husky** - For Git hooks
- **Lint-staged** - For running linters on Git staged files

To ensure consistent code style, run:

```bash
# Lint and fix files
npm run lint

# Format code
npm run format
```

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Please make sure to update tests as appropriate.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Firebase](https://firebase.google.com/) for the amazing backend services
- [Leaflet](https://leafletjs.com/) for the interactive maps
- [React Icons](https://react-icons.github.io/react-icons/) for the beautiful icons
- All the open-source libraries that made this project possible
- Works offline with service workers
- Fast loading with asset caching
- Native app-like experience

## 🚀 Deployment

Deploy to your preferred static hosting service:

1. **Netlify**: Drag and drop the `availo` folder to Netlify
2. **Vercel**: Install Vercel CLI and run `vercel`
3. **GitHub Pages**: Push to a GitHub repository and enable GitHub Pages

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Leaflet.js for the mapping functionality
- Firebase for backend services
- All open-source libraries and tools used in this project
