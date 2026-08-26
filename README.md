<div align="center">

# ⚡ Kyrexi Media Downloader

<p align="center">
  <img src="image/image.png" alt="Kyrexi Media Downloader Banner" width="100%" />
</p>

### *A High-Performance, Privacy-First Local Media Archival Utility*

[![Made by CINEFy](https://img.shields.io/badge/Made%20by-CINEFy-7C3AED?style=for-the-badge&logo=codefactor&logoColor=white)](https://github.com/)
[![Open Source](https://img.shields.io/badge/Open%20Source-With%20Love-EC4899?style=for-the-badge&logo=github&logoColor=white)](https://github.com/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)
[![yt-dlp Engine](https://img.shields.io/badge/Engine-yt--dlp-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://github.com/yt-dlp/yt-dlp)

---

**Made by CINEFy** — *Opensource for developers with love.* ❤️

</div>

---

## 🌟 Overview

**Kyrexi Media Downloader** is a sleek, modern, developer-centric web application designed for downloading and archiving online video and audio content locally. Powered by a robust Node.js backend integration with `yt-dlp` and `ffmpeg`, Kyrexi provides real-time speed monitoring, multi-platform media resolution probing, automatic format multiplexing, and zero-telemetry local storage.

Whether you need 4K 60fps video downloads, high-bitrate MP3 conversions, or a clean local UI without intrusive ads, Kyrexi delivers a premium desktop-class experience.

---
<p align="center">
  <img src="image/image2.png" alt="Kyrexi Media Downloader Banner" width="100%" />
</p>
---

## ✨ Features That Make It Cool

### 🚀 Multi-Platform Scraping Engine
- **Universal URL Parsing**: Supports YouTube, TikTok, Instagram, Twitter/X, SoundCloud, Twitch, Vimeo, Facebook, and generic direct video streams.
- **Dynamic Platform Theming**: Instantly detects and applies custom brand colors and icons when pasting URLs.

### 🔍 Real-Time Metadata & Quality Probing
- **Instant Media Cards**: Scrapes title, channel/uploader name, duration, and high-resolution thumbnail previews as soon as a link is pasted.
- **Dynamic Quality Mapping**: Detects all native resolutions (4K 2160p, 1440p, 1080p, 720p, 480p, 360p) specific to the target media rather than offering static options.

### ⚡ Live Download Telemetry & Progress
- **Real-Time Speed Meter**: Real-time extraction of download rates (`MB/s` / `KB/s`).
- **Dynamic ETA & Progress Tracking**: Animated progress track coupled with estimated completion timers.

### 💻 Collapsible Developer Logs Console
- **Interactive Terminal Output**: Stream raw `stdout` and `stderr` logs directly in an in-app developer console drawer.
- **Auto-Fallback Engine**: Automatically switches executable candidate pathways (`yt-dlp` -> `yt-dlp.exe` -> `py -m yt_dlp` -> `python -m yt_dlp`) for maximum cross-platform compatibility.

### 🎨 Cyber-Minimalist Glassmorphism UI
- **Dual-Theme Engine**: Built-in Dark & Light themes with seamless local persistence.
- **Modern Typography**: Styled with Google Fonts (`Outfit`, `Inter`, and `JetBrains Mono`).
- **Skeleton Loaders & Fluid Micro-Interactions**: Provides instant feedback with zero lag.

### 📜 Persistent Local Vault & Automated Maintenance
- **Local Download History**: Keeps track of recent downloads in `localStorage` for quick re-access, with quick clearing capabilities.
- **Auto-Pruning Security**: Built-in 45-minute TTL garbage collector that automatically deletes temporary files to save disk space.
- **Zero Third-Party Tracking**: Fully self-hosted, private, and offline-ready.

---

## 🌐 Supported Platforms

| Platform | Video (MP4) | Audio (MP3) | Metadata & Thumbnails |
| :--- | :---: | :---: | :---: |
| **YouTube** | ✅ (Up to 4K 60fps) | ✅ (320kbps) | ✅ |
| **TikTok** | ✅ (No Watermark) | ✅ | ✅ |
| **Instagram** | ✅ (Reels & Posts) | ✅ | ✅ |
| **Twitter / X** | ✅ | ✅ | ✅ |
| **SoundCloud** | ❌ (Audio only) | ✅ (High Quality) | ✅ |
| **Twitch** | ✅ (Clips & VODs) | ✅ | ✅ |
| **Vimeo** | ✅ | ✅ | ✅ |
| **Facebook** | ✅ | ✅ | ✅ |
| **Direct Media Links** | ✅ | ✅ | ✅ |

---

## 🛠️ Prerequisites

Before launching Kyrexi, ensure you have the following installed on your host system:

1. **[Node.js](https://nodejs.org/)** (v20.0 or higher)
2. **[yt-dlp](https://github.com/yt-dlp/yt-dlp)** (or installed via Python: `pip install yt-dlp`)
3. **[ffmpeg](https://ffmpeg.org/)** (Required for multiplexing HD video/audio streams and converting to MP3)

> 💡 **Tip:** Make sure `yt-dlp` and `ffmpeg` are added to your system's `PATH` environment variable.

---

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/kyrexi-media-downloader.git
cd kyrexi-media-downloader
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Launch the Server
```bash
npm start
```

### 4. Open in Browser
Visit [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 📁 Repository Structure

```text
kyrexi-media-downloader/
├── image/
│   └── image.png          # Repository Banner Image
├── public/
│   ├── app.js             # Client-side UI & Dynamic State Engine
│   ├── index.html         # Cyber-Minimalist HTML5 Layout
│   └── styles.css         # Modern CSS Variables & Theme Styles
├── downloads/             # Temp download storage (auto-pruned after 45m)
├── package.json           # Node environment definition
├── server.js              # Native HTTP API & yt-dlp execution pipeline
└── README.md              # Project Documentation
```

---

## 🔌 API Endpoints

Kyrexi includes a lightweight REST API built with zero external framework dependencies:

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `POST /api/info` | `POST` | Fetches title, duration, thumbnail, and format options for a target URL |
| `POST /api/downloads` | `POST` | Initiates a background download job (`format`, `quality`, `hasPermission`) |
| `GET /api/downloads/:id` | `GET` | Polls live progress, speed, ETA, and job status |
| `GET /api/files/:id` | `GET` | Streams the completed media file as an attachment download |

---

## 🔒 Security & Usage Disclaimer

- **Authorized Use Only**: Kyrexi requires explicit confirmation of authorization before starting a download.
- **No DRM Bypass**: This tool respects content protection standards and does not bypass DRM systems.
- **Local Privacy**: No user data, URLs, or download histories are transmitted to external servers.


---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.

---

<div align="center">

**Made with ❤️ by CINEFy**

*Opensource for developers with love.*

</div>
