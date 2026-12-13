# CutForge ID — AI Video Editor Pro, Auto-Subtitle SRT/ASS & Render MP4 Lokal (FFmpeg)

![CutForge ID Cover](assets/00-cover-cutforge-video.jpg)

**CutForge ID** adalah studio produksi video lokal (**Zero `npm` Dependency, Zero Watermark**) untuk menyusun **Beat Sheet Timeline JSON (9:16 Reels/Shorts & 16:9 YouTube)**, menghasilkan **Auto-Subtitle `.SRT` & `.ASS`**, voiceover lokal Rp0 / **ElevenLabs Multilingual v2 API**, dan **render video MP4 H.264/AAC asli langsung lewat FFmpeg** di PC kamu.

Repositori ini merupakan pendamping resmi kelas **AI Video Editor Pro: Timeline JSON, Auto-Subtitle & Render MP4 FFmpeg** di [Classai.id (`@bgsedana`)](https://classai.id).

---

## Bukti Studio & Hasil Render MP4 Asli (Diuji Live di PC)

![CutForge ID Live Studio & MP4 Player](assets/proof-01-cutforge-studio.jpg)

![Frame Asli Hasil Render MP4 dengan Burn-in Subtitle ASS](assets/proof-02-mp4-rendered-frames.jpg)

---

## Fitur Utama

1. **Visual Beat Sheet Timeline (9:16 & 16:9):** Susun scene Hook, Masalah, Solusi/Bukti, dan CTA dalam format JSON terstruktur — ubah headline, durasi, tema visual, dan naskah voiceover lalu render ulang 1 klik.
2. **Auto-Subtitle `.SRT` & `.ASS` Generator:** Otomatis memecah naskah menjadi potongan 3–5 kata berirama dengan *safe-zone margin* (`MarginV=150` di 9:16 agar tidak tertutup tombol UI TikTok/Reels). Siap impor ke CapCut/Premiere/YouTube atau langsung di-burn ke MP4.
3. **Render MP4 Asli via FFmpeg (`H.264 / yuv420p / AAC / +faststart`):** Langsung bisa diputar di browser (`<video controls>`), iOS, Android, dan siap upload ke Reels/TikTok/Shorts tanpa watermark.
4. **Pipeline Audio Ganda (Rp0 Offline + ElevenLabs API):** Otomatis memakai **Windows Local SAPI TTS** secara offline jika `ELEVENLABS_API_KEY` belum diisi, dan langsung beralih ke **ElevenLabs Multilingual v2** saat API key aktif.
5. **CLI Batch Renderer (`render-cli.mjs`) + 5 AI Video Director Mega-Prompt + Agent Skill (`SKILL.md`)**.

---

## Cara Menjalankan (Windows / macOS / Linux)

Prasyarat: **Node.js 18+** dan **FFmpeg** (`winget install Gyan.FFmpeg` di Windows / `brew install ffmpeg` di macOS).

```bash
git clone https://github.com/BagusSedana/cutforge-video-studio.git
cd cutforge-video-studio
node src/server.mjs
```

Buka browser di **`http://127.0.0.1:4860`** lalu klik **Render MP4 Asli (FFmpeg)**.

### Perintah CLI Tambahan

```bash
# Cek engine subtitle, timing cue & deteksi FFmpeg
node src/cli/smoke-test.mjs

# Render video MP4 langsung dari terminal (tanpa buka browser)
node src/cli/render-cli.mjs
```

### Opsional: Aktifkan ElevenLabs API (PowerShell)

```powershell
$env:ELEVENLABS_API_KEY="sk_isi_api_key_kamu"
$env:ELEVENLABS_VOICE_ID="21m00Tcm4TlvDq8ikWAM"
node src/server.mjs
```

---

Dibuat oleh **Bagus Sedana (`@bgsedana`)** · Lisensi **MIT** · [Classai.id](https://classai.id)
