---
name: cutforge-video-director
description: Susun beat sheet video JSON, generate subtitle SRT/ASS timed, dan render video MP4 H.264/AAC asli lokal via FFmpeg dengan voiceover lokal Rp0 atau ElevenLabs Multilingual v2.
---

# CutForge Video Director Skill

Gunakan skill ini setiap kali pengguna ingin memproduksi Reels 9:16, TikTok, YouTube Shorts, atau video promo 16:9 secara otomatis menggunakan pipeline lokal JSON + FFmpeg.

## Aturan Produksi Video Anti-Flop
1. **Hook 3 Detik Pertama:** Scene 1 wajib 2.5–3.5 detik dengan headline maksimal 7 kata yang langsung memicu rasa penasaran (dilarang pembukaan basa-basi).
2. **Safe Zone Subtitle 9:16:** Untuk video vertikal, pastikan margin bawah subtitle minimal `150px` (`MarginV=150` di `.ass`) agar tidak tertutup tombol caption/like Reels & TikTok.
3. **Chunking 3–5 Kata:** Pecah naskah menjadi potongan 3–5 kata per cue subtitle agar mata penonton tetap terkunci.
4. **Codec Standar Sosial Media:** Selalu encode dengan `-c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart` agar langsung mulus diputar di iOS, Android, dan web browser.

## Verifikasi Sebelum Serah Terima
Jalankan `node --check src/server.mjs`, `node --check src/public/app.js`, `node src/cli/smoke-test.mjs`, lalu uji render MP4 nyata via `node src/cli/render-cli.mjs`.
