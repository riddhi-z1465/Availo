# 🚀 Deploy Availo to GitHub Pages - Firebase Setup Guide

## Firebase Configuration for GitHub Pages Deployment

### 1. Firebase Project Setup

1. **Create/Update Firebase Project:**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Create a new project or use existing one
   - Enable **Authentication** and **Firestore Database**

2. **Authentication Setup:**
   - Go to **Authentication** > **Sign-in method**
   - Enable **Google** (recommended for GitHub Pages)
   - Optionally enable **Email/Password** (may have restrictions)

3. **Authorized Domains:**
   - Go to **Authentication** > **Settings** > **Authorized Domains**
   - Add your GitHub Pages domain:
     - Format: `yourusername.github.io` (if using username.github.io)
     - Or: `yourcustomdomain.com` (if using custom domain)

4. **Firestore Security Rules:**
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       // Allow read/write for authenticated users
       match /{document=**} {
         allow read, write: if request.auth != null;
       }
     }
   }
   ```

### 2. Update Firebase Configuration

**In `/js/firebase.js`, update the `firebaseConfig` object:**

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

**Replace the placeholder values with your actual Firebase project config.**

### 3. GitHub Pages Deployment

1. **Enable GitHub Pages:**
   - Go to your repository Settings > Pages
   - Select "GitHub Actions" as source

2. **Update Repository Settings:**
   - Ensure your repository is public
   - Add your Firebase config (see security note below)

### 4. Security Considerations

⚠️ **IMPORTANT:** Never commit API keys to public repositories!

**Option A: Environment Variables (Recommended)**
```javascript
// In firebase.js, replace hardcoded config with:
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  // ... other config values
};
```

**Option B: Build-time Configuration**
```javascript
// Use a build script to inject config before deployment
```

### 5. Common Issues & Solutions

#### **Auth Domain Mismatch**
- **Error:** `auth/domain-not-allowed`
- **Solution:** Add your GitHub Pages domain to Firebase authorized domains

#### **CORS Issues**
- **Error:** `cors-error` or network failures
- **Solution:** Ensure proper authorized domains configuration

#### **Popup Blocked**
- **Error:** `auth/popup-blocked`
- **Solution:** Allow popups for your site or use redirect method

#### **Anonymous Auth Disabled**
- **Error:** `auth/operation-not-allowed`
- **Solution:** Enable anonymous sign-in in Firebase Auth settings

### 6. Testing Deployment

1. **Local Testing:**
   ```bash
   python3 -m http.server 8000
   # Visit http://localhost:8000
   ```

2. **Deploy to GitHub Pages:**
   ```bash
   git add .
   git commit -m "Deploy to GitHub Pages"
   git push origin main
   ```

3. **Verify Deployment:**
   - Check GitHub Actions for successful build
   - Visit your GitHub Pages URL
   - Test authentication flows

### 7. Troubleshooting

**Check Browser Console:**
- Open DevTools (F12) > Console tab
- Look for Firebase initialization errors
- Check network requests for failures

**Common Console Messages:**
- `[Availo] Firebase initialized for environment: production` ✅
- `[Availo] Running in offline mode` ❌ (check config)

**Firebase Project Checklist:**
- [ ] Authentication enabled
- [ ] Google sign-in provider enabled
- [ ] Authorized domains include your GitHub Pages URL
- [ ] Firestore security rules configured
- [ ] API key restrictions set (if needed)

### 8. Alternative: Disable Firebase for Demo

If Firebase setup is complex, you can temporarily disable it:

```javascript
// In firebase.js, set:
export let firebaseEnabled = false;
```

This will run the app in demo mode with mock data.

---

**Need help?** Check the [Firebase Documentation](https://firebase.google.com/docs) or create an issue in your repository.
