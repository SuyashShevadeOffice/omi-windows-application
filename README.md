# Omi for Windows

This application provides Windows support for Omi, as the official Omi project currently focuses on Mac and iOS support. We created this Windows support application so we can run Omi on our own Windows machines.

## Download

You can download the pre-built Windows installer directly from the **Releases** page of this repository. 
1. Go to [Releases](../../releases)
2. Download `Omi for Windows-Setup-2.0.0.exe` (Latest Release)
3. Run the installer to start using Omi.

## What's New in Version 2.0.0

Version 2.0.0 adds several quality-of-life features and stability improvements for the Windows client:

* **Background Operation & System Tray Support**:
  * Closing the main window now minimizes the application to the system tray (notifying the user that it continues to run in the background).
  * System tray icon context menu supports showing/hiding the main window, toggling run-on-startup, pausing/resuming screen capture, and quitting the application.
  * Double-clicking the tray icon restores the window.
* **Run on Startup Settings**:
  * Easily toggle the application to launch automatically when Windows boots. Accessible in the **General** settings tab or directly from the system tray menu.
* **Single Instance Lock**:
  * Prevents multiple instances of Omi from running simultaneously, avoiding port collisions, database locking issues, and GPU cache conflicts. Subsequent launches automatically bring the active instance to the foreground.
* **Browser-Based Google Sign-in**:
  * Seamless Google authentication by routing OAuth requests securely through your default system browser instead of restricted embedded webviews. Callback processing is managed via a secure local loopback server.

## Recommended IDE Setup

- [VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

## Run from source

```bash
# 1. Install dependencies
npm install

# 2. Create your local env file (required — the app won't start without it)
cp .env.example .env

# 3. Start the app
npm run dev
```

`.env` is gitignored. `.env.example` ships with Omi's **public** Firebase + PostHog
config, so after `cp .env.example .env` the app runs and sign-in works with no extra
keys to obtain.

## Authentication

- **App sign-in:** each user signs in with **their own** Google/Omi account through
  the built-in popup. The Firebase project is shared (Omi's `based-hardware`); accounts
  are individual. Nothing to configure — it works out of the box from `.env.example`.
- **Google integration** (optional Gmail/Google connect — separate from sign-in): bring
  your own credentials. Create an OAuth **Desktop app** client in the
  [Google Cloud Console](https://console.cloud.google.com/apis/credentials), then in your
  local `.env` set `MAIN_VITE_GOOGLE_CLIENT_ID`, `MAIN_VITE_GOOGLE_CLIENT_SECRET`, and
  `VITE_ENABLE_GOOGLE_INTEGRATION=1`. Keep these in your local `.env` only — never commit them.

## Optional keys

Everything below is blank in `.env.example` and safe to leave unset:

- `VITE_OMI_API_KEY` — cloud-sync recorded conversations (generate in Omi → Settings →
  Developer). Blank = recordings save locally only.
- `MAIN_VITE_GOOGLE_CLIENT_ID` / `MAIN_VITE_GOOGLE_CLIENT_SECRET` /
  `VITE_ENABLE_GOOGLE_INTEGRATION` — the Google integration above.

## Build

```bash
# Windows
npm run build:win

# macOS
npm run build:mac

# Linux
npm run build:linux
```

Vite inlines the `.env` values at build time, so a packaged installer needs no `.env` —
the config is compiled into the binary.

The compiled installer executable will be generated in the `dist/` folder (e.g., `dist/Omi for Windows-Setup-2.0.0.exe`).
