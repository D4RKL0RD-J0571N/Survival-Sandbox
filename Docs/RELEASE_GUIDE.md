# Multi-Platform Release & GitHub Deployment Guide

This guide covers publishing **Stratawild** to GitHub and producing installable releases for **Web (PWA)**, **Desktop (Windows, macOS, Linux)**, and **Android (APK & Play Store AAB)**.

---

## 1. Automated Multi-Platform Release Pipeline

Pushing a version tag (`v0.1.0`, `v0.2.0`, etc.) runs `.github/workflows/release.yml` to verify, build, and publish all platforms in parallel:

```mermaid
flowchart LR
  Tag["git tag vX.Y.Z<br/>git push --tags"]

  subgraph WebJob["Job 1: Web PWA"]
    W1["npm run check<br/>(tsc + 25 unit tests + vite build)"]
    W2["npm run release:verify<br/>(manifest, icons, lean dist/)"]
    W3["stratawild-web-vX.Y.Z.zip<br/>+ GitHub Pages Artifact"]
    W1 --> W2 --> W3
  end

  subgraph DesktopJob["Job 2: Desktop Matrix (Electron)"]
    DWin["Windows<br/>NSIS Installer + Portable .exe"]
    DMac["macOS<br/>arm64 + x64 .dmg"]
    DLin["Linux<br/>AppImage + .deb"]
  end

  subgraph AndroidJob["Job 3: Android (Capacitor + Gradle)"]
    A1["npx cap sync android"]
    A2["./gradlew assembleDebug bundleRelease"]
    A3["Android .apk + Play Store .aab"]
    A1 --> A2 --> A3
  end

  GH["Job 4: Publish GitHub Release<br/>Attach all Web, Desktop & Android binaries"]

  Tag --> W1
  W3 --> DWin
  W3 --> DMac
  W3 --> DLin
  W3 --> A1
  W3 --> GH
  DWin --> GH
  DMac --> GH
  DLin --> GH
  A3 --> GH
```

---

## 2. Preparing & Uploading to GitHub

1. **Initialize Git & verify clean status** (raw unoptimized `Assets/Raw/` and `public/assets/aistudio/` are excluded via `.gitignore` so the repository stays lean ~20 MB):
   ```bash
   git init -b main
   git add .
   git status
   ```
2. **Run the full pre-push quality gate**:
   ```bash
   npm run check
   npm run release:verify
   ```
3. **Create the initial commit and push to GitHub**:
   ```bash
   git commit -m "chore: initial Stratawild v0.1.0 release"
   git remote add origin https://github.com/<your-org-or-user>/stratawild.git
   git push -u origin main
   ```
4. **Cut your first multi-platform release**:
   ```bash
   git tag -a v0.1.0 -m "Stratawild v0.1.0"
   git push origin v0.1.0
   ```

---

## 3. Web & PWA Release

Stratawild builds to a self-contained static PWA in `dist/` powered by `vite-plugin-pwa` (Workbox offline precaching, Web App Manifest, maskable icons, iOS home-screen icon, and in-app install button).

### Build Locally

```bash
npm run build:web
npm run release:verify
npm run preview
```

### Hosting Options

- **GitHub Pages**: Enable *Settings → Pages → Source: GitHub Actions* or deploy the `dist/` folder directly. If deploying under a subpath (e.g. `/stratawild/`), build with `VITE_BASE_PATH=/stratawild/ npm run build:web`.
- **Cloudflare Pages / Netlify / Vercel**: Set build command to `npm run build:web` and publish directory to `dist`.
- **Offline Support**: All bundled code, CSS, icons, and active game textures cache via Workbox; player worlds persist locally in IndexedDB.

---

## 4. Desktop Release (Windows, macOS, Linux)

Desktop builds wrap the exact same `dist/` web bundle inside a hardened Electron shell (`electron/main.cjs`, `electron/preload.cjs`) using a privileged `app://stratawild/` protocol so WebGL2, IndexedDB saves, and asset URLs behave identically to Web—with `contextIsolation: true`, `nodeIntegration: false`, sandbox mode, single-instance lock, and `F11` fullscreen.

### Build Locally

```bash
# Install Electron packaging toolchain (not required for pure web dev)
npm install --no-save electron electron-builder

# Preview Desktop build locally
npm run build:web
npm run desktop:start

# Package installers for your current OS into release/desktop/
npm run desktop:build
```

### Code Signing (Optional for Public Distribution)

- **Windows**: Provide `CSC_LINK` (base64 `.pfx`) and `CSC_KEY_PASSWORD` as GitHub Secrets.
- **macOS**: Provide `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID` for Apple notarization.

---

## 5. Android Release (APK & Google Play AAB)

Android builds package `dist/` into a native WebView shell via Capacitor (`capacitor.config.ts`) with hardware-accelerated WebGL2, HTTPS origin (`androidScheme: 'https'`), full-bleed dark slate splash screen, and local IndexedDB persistence.

### Prerequisites

- **JDK 21** (Temurin)
- **Android Studio / Android SDK** (API 34+)

### Build Locally

```bash
# 1. Install Capacitor CLI & Android runtime
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android

# 2. Build the production web bundle
npm run build:web

# 3. Create the native Android project (first time only)
npx cap add android

# 4. Sync dist/ and plugins into android/
npm run android:sync

# 5. Open in Android Studio or build via Gradle
npm run android:open
# OR CLI build:
cd android && ./gradlew assembleDebug bundleRelease
```

### Release Signing for Google Play Store

1. Generate an upload keystore (never commit `.jks`/`.keystore` files—they are blocked by `.gitignore`):
   ```bash
   keytool -genkey -v -keystore stratawild-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias stratawild
   ```
2. Configure `signingConfigs.release` in `android/app/build.gradle` reading from environment variables (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`), or sign the generated `.aab` in CI before uploading to Google Play Console.

---

## 6. Pre-Release Checklist

- [ ] Bump `"version"` in `package.json` and document changes in `CHANGELOG.md`.
- [ ] Run `npm run check` (0 TypeScript errors, all unit tests passing, clean Vite build).
- [ ] Run `npm run release:verify` and confirm bundle size (~20 MB, zero raw upload files).
- [ ] Smoke-test Web PWA, Desktop window, and Android APK on target hardware.
- [ ] Tag `vX.Y.Z` and verify `.github/workflows/release.yml` publishes all platform artifacts cleanly.
