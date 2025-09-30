# Availo — Vehicle Sharing Platform (Web)

Premium dark theme with black/gold palette. Features loading screen, role-based navbar, interactive map, recommendations, booking summary, and Firebase scaffolding.

## Quick Start

1. Serve the folder with any static server (VS Code Live Server, `python -m http.server`, etc.).
2. Open `http://localhost:8000` (or your server's URL).
3. Default runs in Local Dev mode (mock data). To enable Firebase, add your keys.

## Folder Structure

- `index.html` – layout, sections, and components
- `styles.css` – premium theme and responsive styles
- `js/dsa.js` – Haversine, PriorityQueue, nearest selection, greedy slot suggestion
- `js/app.js` – UI logic, Leaflet map, recommendations, booking flow
- `js/firebase.js` – Firebase integration with local fallback
- `sw.js` – PWA cache and push notifications handler
- `manifest.json` – PWA metadata
- `assets/logo.svg` – logo

## Firebase Setup

1. Create a Firebase project.
2. Enable Authentication (Anonymous or Email/Password).
3. Enable Firestore (rules as needed). Collections:
   - `Users` (uid, role, wallet, etc.)
   - `Vehicles` (type, price, available, nextAvailableMins, location {lat,lng}, title)
   - `Bookings` (userId, vehicleId, when, price, status)
4. (Optional) Enable Cloud Messaging for push notifications.
5. In `js/firebase.js`, replace `firebaseConfig` with your project's config:

```js
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "..."
};
```

6. For realtime updates, your app will automatically subscribe to `Vehicles` via `onSnapshot`.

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

## Map Provider

Leaflet + OpenStreetMap is used (no key required). If you prefer Google Maps or Mapbox, swap the tiles and marker creation in `js/app.js`.

## Role-based Navbar

Use the User/Owner buttons in the navbar to toggle. Owner adds: `My Vehicles`, `Add Vehicle`.

## Theming

- Black/Grey backgrounds
- Gold accents for CTAs and hover underlines
- White/Grey text

## Notifications

- Service worker `sw.js` caches assets and handles push events.
- To use Firebase Cloud Messaging, initialize `messaging` in `js/firebase.js` and send pushes from the server.

## Deployment

Any static host works (Netlify, Vercel, GitHub Pages). Ensure `sw.js` and `manifest.json` are served from the site root.
