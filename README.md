# 📡 Finder — Bluetooth Device Locator

Find nearby Bluetooth devices in real time. Navigate to them with a signal compass. Works as a web app and native iOS/Android app.

---

## Features

| Feature | Web | iOS | Android |
|---------|-----|-----|---------|
| BLE device scanning | ✅ (Chrome/Edge) | ✅ | ✅ |
| RSSI distance estimation | ✅ | ✅ | ✅ |
| Signal compass navigation | ✅ | ✅ | ✅ |
| Device type identification | ✅ | ✅ | ✅ |
| Specific model detection (GATT) | ✅ | ✅ | ✅ |
| Favorites + custom names | ✅ | ✅ | ✅ |
| "Found It" feedback loop | ✅ | ✅ | ✅ |
| Self-improving calibration | ✅ | ✅ | ✅ |
| Google SSO | ✅ | ✅ | ✅ |
| Audio ranging | ✅ | ✅ | ✅ |
| Wi-Fi RSSI fusion | — | — | ✅ |

---

## Architecture

```
Finder/
├── apps/
│   ├── web/         Next.js 14 — browser app + shared backend API
│   └── mobile/      Expo 51 (React Native) — iOS + Android
├── packages/
│   └── core/        Shared logic (device ID, RSSI math, calibration)
└── turbo.json       Turborepo monorepo config
```

---

## Quick Start (Web)

### 1. Prerequisites
- Node.js ≥ 20
- Chrome or Edge (Web Bluetooth required)

### 2. Install
```bash
npm install
```

### 3. Configure environment
```bash
cp .env.example apps/web/.env.local
```

Fill in `apps/web/.env.local`:
```env
DATABASE_URL="file:./dev.db"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<openssl rand -base64 32>"
GOOGLE_CLIENT_ID="<from Google Console>"
GOOGLE_CLIENT_SECRET="<from Google Console>"
```

**Google OAuth setup:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create → OAuth 2.0 Client ID → Web application
3. Add Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
4. Copy Client ID and Secret to `.env.local`

### 4. Initialize database
```bash
npm run db:push
```

### 5. Run
```bash
npm run dev
# Web app: http://localhost:3000
```

---

## Quick Start (Mobile)

### Prerequisites
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- [EAS CLI](https://docs.expo.dev/eas/) for App Store builds
- Android Studio or Xcode

### Setup
```bash
cd apps/mobile
cp ../../.env.example .env
# Fill in EXPO_PUBLIC_API_URL, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, etc.
```

### Run in Expo Go
```bash
npx expo start
# Scan QR code with Expo Go app on your phone
```

> **Note:** `react-native-ble-plx` requires a development build (not Expo Go) for Bluetooth.
> Use `npx expo run:ios` or `npx expo run:android` for full BLE support.

### Build for App Store / Play Store
```bash
# Install EAS CLI
npm install -g eas-cli

# Configure your EAS project
eas init

# Build for iOS
eas build --platform ios --profile production

# Build for Android
eas build --platform android --profile production

# Submit to stores
eas submit --platform ios
eas submit --platform android
```

---

## Device Identification

Finder identifies device types through multiple layers:

1. **GATT Device Information Service** (requires BLE connection) — reads `Model Number String` (e.g., `iPhone14,4` → "iPhone 13 mini") and `Manufacturer Name String`
2. **Manufacturer-specific advertising data** — Apple company ID `0x004C` with subtype bytes; Google `0x00E0`; Tile `0x0310`; Fitbit/Garmin
3. **Service UUIDs** — Google Fast Pair, Apple Exposure Notification
4. **Device name heuristics** — regex patterns on broadcast names

---

## Navigation (Signal Compass)

True directional finding (like AirTag UWB) requires hardware not available in browsers or React Native. Finder uses a **signal compass** approach:

- Device orientation (compass heading) is read via `DeviceOrientationEvent` (web) or `Magnetometer` (mobile)
- As the user rotates, RSSI is recorded per 10° heading bucket
- The arrow points toward the heading with the highest historical average RSSI
- Color and ring size indicate proximity: 🟢 immediate (<1m) · 🟡 near (1–5m) · 🟠 far (5–10m)

---

## Learning System ("Found It")

When you press **Found It**, Finder:
1. Records the final RSSI, estimated distance, GPS location, and all signal sources
2. POSTs to `/api/feedback`
3. Updates the `CalibrationModel` for that device type using incremental weighted learning
4. Future distance estimates for that device type improve automatically

Global calibration data is shared across all users (aggregated), improving accuracy over time.

---

## Security

- All API routes require authenticated session (NextAuth)
- Zod validation on all request bodies
- In-memory rate limiting (60 req/min per user)
- Secure headers: CSP, X-Frame-Options, X-Content-Type-Options
- Mobile: session tokens stored in Keychain/Keystore via `expo-secure-store`
- Prisma parameterized queries (no SQL injection)
- HTTPS required in production (enforced by Vercel/web host)
- Account deletion endpoint (`DELETE /api/account`) — cascades all user data

---

## Deployment (Web)

Recommended: **Vercel** (zero-config)

1. Push to GitHub
2. Import repo in [Vercel](https://vercel.com)
3. Set environment variables (same as `.env.local` but with production values)
4. Switch `DATABASE_URL` to a PostgreSQL URL (Vercel Postgres, Neon, Supabase, etc.)
5. Update `schema.prisma` provider to `"postgresql"`
6. Run `npx prisma migrate deploy` in your build command
7. Add production URL to Google OAuth authorized redirect URIs

---

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | Prisma DB URL (`file:./dev.db` or PostgreSQL) |
| `NEXTAUTH_URL` | ✅ | Full URL of the web app |
| `NEXTAUTH_SECRET` | ✅ | Random secret (`openssl rand -base64 32`) |
| `GOOGLE_CLIENT_ID` | ✅ | Google OAuth Web client ID |
| `GOOGLE_CLIENT_SECRET` | ✅ | Google OAuth Web client secret |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Mobile | Google OAuth iOS client ID |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Mobile | Google OAuth Android client ID |
| `EXPO_PUBLIC_API_URL` | Mobile | Web API base URL |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Monorepo | Turborepo |
| Web Framework | Next.js 14 (App Router) |
| Mobile Framework | Expo 51 (React Native) |
| Authentication | NextAuth.js v4 + Google |
| Database ORM | Prisma |
| Database (dev) | SQLite |
| Database (prod) | PostgreSQL |
| Styling (web) | Tailwind CSS |
| Styling (mobile) | NativeWind |
| Bluetooth (web) | Web Bluetooth API |
| Bluetooth (mobile) | react-native-ble-plx |
| Sensors | expo-sensors (Magnetometer) |
| Input validation | Zod |
| Shared logic | @finder/core (TypeScript) |

---

## License

MIT
