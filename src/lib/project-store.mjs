import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const EXPORTS_DIR = path.join(ROOT_DIR, 'exports');
export const DB_PATH = path.join(DATA_DIR, 'cutforge-db.json');

export function createSeedProjects() {
  return {
    meta: { version: '1.0.0', updatedAt: new Date().toISOString() },
    activeProjectId: 'VID-001',
    projects: [
      {
        id: 'VID-001',
        slug: 'reels-ai-video-pipeline',
        title: 'Reels 9:16 — Edit Video AI Tanpa Timeline Ribet',
        aspect: '9:16',
        fps: 30,
        accent: '#6366F1',
        voiceEngine: 'auto',
        creator: 'Bagus Sedana (@bgsedana)',
        lastRenderedFile: null,
        lastRenderedAt: null,
        lastRenderStats: null,
        scenes: [
          {
            id: 'SC-1',
            label: '01 · HOOK',
            duration: 3,
            badge: 'STOP EDIT MANUAL',
            headline: 'Edit 1 Reels Masih 3 Jam?',
            subline: 'Saatnya pakai pipeline timeline JSON + FFmpeg lokal.',
            narration: 'Edit satu Reels masih butuh tiga jam? Coba alur otomatis ini.',
            theme: 'obsidian'
          },
          {
            id: 'SC-2',
            label: '02 · MASALAH',
            duration: 3.5,
            badge: 'KENAPA LAMA?',
            headline: '80% Waktu Habis di Subtitle & Potong Klip',
            subline: 'Bukan ide yang kurang — alur edit manual bikin konsistensi macet.',
            narration: 'Delapan puluh persen waktu kreator habis cuma buat potong klip dan ketik subtitle.',
            theme: 'indigo'
          },
          {
            id: 'SC-3',
            label: '03 · SOLUSI',
            duration: 4,
            badge: 'CUTFORGE PIPELINE',
            headline: 'Tulis Beat Sheet → Auto SRT → Render MP4 Asli',
            subline: 'Jalan lokal di PC Windows/Mac tanpa watermark & nol biaya langganan.',
            narration: 'Tulis beat sheet sekali, subtitle SRT langsung jadi, dan FFmpeg render MP4 asli.',
            theme: 'emerald'
          },
          {
            id: 'SC-4',
            label: '04 · CTA',
            duration: 3,
            badge: 'SIAP PRAKTIK',
            headline: 'Kloning Repo Gratis & Render Video Pertamamu',
            subline: 'github.com/BagusSedana/cutforge-video-studio · Lisensi MIT',
            narration: 'Unduh template open-source ini sekarang dan render video pertamamu dalam satu menit.',
            theme: 'obsidian'
          }
        ]
      },
      {
        id: 'VID-002',
        slug: 'youtube-intro-umkm-ai',
        title: 'YouTube 16:9 — Promo Jasa AI Web Agency UMKM',
        aspect: '16:9',
        fps: 30,
        accent: '#4F46E5',
        voiceEngine: 'auto',
        creator: 'Bagus Sedana (@bgsedana)',
        lastRenderedFile: null,
        lastRenderedAt: null,
        lastRenderStats: null,
        scenes: [
          {
            id: 'SC-A',
            label: '01 · HOOK',
            duration: 3.5,
            badge: 'STUDI KASUS UMKM',
            headline: 'Website UMKM Sepi? Cek 3 Lubang Ini!',
            subline: 'Audit cepat 10 poin + perbaikan tombol WhatsApp dalam 24 jam.',
            narration: 'Website bisnis sepi padahal sudah bayar mahal? Cek tiga lubang konversi ini.',
            theme: 'obsidian'
          },
          {
            id: 'SC-B',
            label: '02 · BUKTI',
            duration: 4,
            badge: 'DATA NYATA',
            headline: 'Skor SEO 62 → 95 + Muncul di Google Maps',
            subline: 'Pasang Schema LocalBusiness, optimasi HP 360px & CTA WhatsApp jelas.',
            narration: 'Dengan audit live dan LocalBusiness Schema, bisnis lebih mudah ditemukan di Google Maps.',
            theme: 'indigo'
          },
          {
            id: 'SC-C',
            label: '03 · CTA',
            duration: 3.5,
            badge: 'MULAI SEKARANG',
            headline: 'Minta Audit Gratis Website Bisnismu Hari Ini',
            subline: 'Tersedia laporan PDF 10 poin siap tindak lanjut.',
            narration: 'Kirim tautan website kamu sekarang untuk dapatkan laporan audit PDF lengkap.',
            theme: 'emerald'
          }
        ]
      }
    ]
  };
}

export function ensureProjectDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(EXPORTS_DIR)) fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedProjects();
    writeProjectDb(seed);
    return seed;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {
    const seed = createSeedProjects();
    writeProjectDb(seed);
    return seed;
  }
}

export function writeProjectDb(db) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  db.meta = { version: '1.0.0', updatedAt: new Date().toISOString() };
  const tmp = `${DB_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_PATH);
}

export function buildVideoPrompts(project) {
  const totalSec = (project.scenes || []).reduce((s, x) => s + Number(x.duration || 0), 0);
  return [
    {
      id: 'openfilm-timeline',
      badge: 'Prompt #1 · OpenFilm JSON Beat Sheet',
      title: 'Ubah Ide Kasar Menjadi Timeline JSON 4–6 Scene Siap Render',
      desc: 'Menghasilkan struktur scene terukur (Hook 3 detik, Masalah, Bukti, CTA) langsung kompatibel dengan CutForge ID.',
      prompt: `Bertindaklah sebagai Short-Form Video Director & Scriptwriter (${project.aspect}, target durasi ${totalSec}–30 detik).
Ubah topik berikut menjadi JSON timeline CutForge ID yang siap dirender ke MP4:
TOPIK: [ISI TOPIK VIDEO KAMU]

ATURAN KETAT:
1. Scene 1 (Hook) WAJIB 2.5–3.5 detik, headline maksimal 7 kata yang langsung memicu rasa penasaran (tanpa basa-basi "Halo guys").
2. Total 4–6 scene dengan tempo cepat (maksimal 4.5 detik per scene).
3. Narasi voiceover menggunakan Bahasa Indonesia percakapan tajam, tanpa klise AI ("di era digital", "revolusioner").
4. Output dalam format JSON array \`scenes\` berisi field: \`label, duration, badge, headline, subline, narration, theme ("obsidian"|"indigo"|"emerald")\`.`
    },
    {
      id: 'elevenlabs-voice',
      badge: 'Prompt #2 · ElevenLabs Voiceover Directing',
      title: 'Optimalkan Skrip Voiceover & Parameter ElevenLabs Agar Natural (Bukan Robot)',
      desc: 'Mengatur jeda napas, tanda baca, stability, dan speed agar suara AI terdengar seperti kreator asli.',
      prompt: `Perhalus naskah voiceover dari proyek "${project.title}" ini agar terdengar natural di ElevenLabs Multilingual v2:
${(project.scenes || []).map((s) => `- [${s.label} · ${s.duration}s] ${s.narration}`).join('\n')}

TUGAS:
1. Tambahkan tanda jeda koma/titik alami agar intonasi naik di hook dan tegas di CTA.
2. Ubah angka & singkatan agar diucapkan benar dalam Bahasa Indonesia (misal "80%" -> "delapan puluh persen", "Rp0" -> "nol rupiah").
3. Rekomendasikan setelan optimal ElevenLabs: \`stability\`, \`similarity_boost\`, \`style\`, dan \`use_speaker_boost\` untuk gaya edukasi tegas.`
    },
    {
      id: 'ffmpeg-cli-batch',
      badge: 'Prompt #3 · Agent CLI Auto-Edit FFmpeg',
      title: 'Perintah FFmpeg Siap Pakai: Auto-Trim Diam, Burn Subtitle ASS & Normalisasi Audio',
      desc: 'Daftar perintah FFmpeg murni untuk memotong bagian hening (silence), menormalkan volume -14 LUFS, dan ekspor 1080p tajam.',
      prompt: `Saya menjalankan pipeline video lokal berbasis FFmpeg di Windows PowerShell untuk proyek "${project.title}" (${project.aspect}).
Buatkan 4 perintah FFmpeg satu-baris yang aman dipakai di PowerShell untuk:
1. Memotong bagian hening (silenceremove) dari rekaman kamera talking-head tanpa memotong ujung huruf.
2. Normalisasi audio standar Reels/YouTube (\`loudnorm=I=-14:TP=-1.5:LRA=11\`).
3. Burn-in subtitle \`.ass\` dengan kotak semi-transparan di bawah frame 9:16 tanpa menutupi tombol UI TikTok/Reels (safe zone margin bawah 150px).
4. Konversi video horizontal 16:9 menjadi vertikal 9:16 (crop center 1080x1920) siap upload.`
    },
    {
      id: 'yt-to-reels',
      badge: 'Prompt #4 · Repurpose 1 Video Panjang → 3 Reels',
      title: 'Pecah 1 Transkrip YouTube / Podcast Menjadi 3 Beat Sheet Reels Berbeda Sudut',
      desc: 'Mengubah 1 rekaman panjang menjadi 3 video pendek berdaya simpan tinggi (Save-Worthy).',
      prompt: `Di bawah ini adalah transkrip video/podcast panjang saya:
[TEMPEL TRANSKRIP DI SINI]

Pecah menjadi 3 proyek video pendek (${project.aspect}, durasi 15–25 detik masing-masing) dengan sudut berbeda:
- Reels #1: Sudut "Kesalahan Paling Sering Dilakukan" (Hook kontrarian)
- Reels #2: Sudut "Langkah Cepat 3 Step" (Tutorial padat)
- Reels #3: Sudut "Before vs After Angka Nyata" (Studi kasus)
Sertakan headline on-screen (maks 6 kata) dan skrip voiceover siap tempel ke CutForge ID.`
    },
    {
      id: 'client-retainer',
      badge: 'Prompt #5 · Jasa Produksi Konten Video AI',
      title: 'Susun Paket Retainer 12–20 Video Pendek/Bulan untuk Klien UMKM & Personal Brand',
      desc: 'Mengubah workflow lokal CutForge + FFmpeg + ElevenLabs menjadi penawaran jasa produksi video bulanan.',
      prompt: `Saya membangun studio produksi video semi-otomatis lokal memakai CutForge ID (Beat Sheet + Auto SRT/ASS + Render MP4 FFmpeg + Voiceover).
Buatkan 3 paket retainer produksi video pendek untuk bisnis/kreator di Indonesia:
1. Paket Starter (8 Reels/bulan + file SRT) — Rp2.000.000/bln
2. Paket Growth (16 Reels/bulan + Voiceover + Thumbnail) — Rp4.500.000/bln
3. Paket Agency Batch (30 Reels/bulan + Repurpose YouTube) — Rp8.000.000/bln
Sertakan SOP jadwal produksi 1 minggu (hari syuting/skrip, hari render batch, hari revisi 1x) agar 1 editor bisa menangani 4 klien sekaligus.`
    }
  ];
}
