# Quickstart: Offline ISLR Recognition Verification

## 1. Run Static Typecheck & Unit Tests

```powershell
npx tsc --noEmit
node scripts/test-live-bridge.cjs
python -m unittest scripts/test_avatar_motion.py
```

## 2. Audit Reference ASL Videos Against TFLite Model

```powershell
.\.venv\Scripts\python.exe scripts\verify_reference_videos.py --input assets\extracted_videos --check-seed-words
```

## 3. Build & Run Native Android Dev Client (JDK 17 Required)

```powershell
$env:JAVA_HOME = 'C:\Users\ASUS\.jdks\corretto-17.0.13'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
Set-Location android
.\gradlew.bat assembleDebug
Set-Location ..
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --lan --port 8081
```

## 4. Device Verification Checklist (Samsung Galaxy S23)

1. Enable **Airplane Mode** and open **Practice -> Units**.
2. Observe `Auto-Detect Active` + `20–26+ FPS` HUD badge without tapping Start.
3. Perform `Hello`, `Water`, or `Go` and confirm green skeleton alignment and `+10 XP` recognition.
4. Test `Pause` / `Start` toggle and verify camera stops recording while paused.
