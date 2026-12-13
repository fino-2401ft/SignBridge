# Quickstart: Running & Verifying Core SignBridge App

## 1. Environment Configuration

Copy `.env.example` to `.env` (never commit `.env` or `google-services.json`):

```powershell
Copy-Item .env.example .env
```

Fill in your `EXPO_PUBLIC_FIREBASE_*` keys and Google AI Studio `EXPO_PUBLIC_GEMINI_API_KEY`.

## 2. Install & Static Typecheck

```powershell
npm install
npx tsc --noEmit
```

## 3. Launch Expo Dev Client (Android / Samsung S23)

```powershell
adb devices
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --lan --port 8081
```
