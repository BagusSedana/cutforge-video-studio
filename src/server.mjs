import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  EXPORTS_DIR,
  ensureProjectDb,
  writeProjectDb,
  buildVideoPrompts
} from './lib/project-store.mjs';
import { buildTimedCues, generateSrt, generateAss } from './lib/subtitle-engine.mjs';
import { getEngineCapabilities, renderProjectMp4 } from './lib/video-renderer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_JS_PATH = path.join(__dirname, 'public', 'app.js');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 4860);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function getFullState(db) {
  const activeProject =
    db.projects.find((p) => p.id === db.activeProjectId) || db.projects[0];
  const timed = buildTimedCues(activeProject);
  const mp4Exists =
    activeProject.lastRenderedFile &&
    fs.existsSync(path.join(EXPORTS_DIR, path.basename(activeProject.lastRenderedFile)));
  return {
    activeProjectId: activeProject.id,
    activeProject,
    projects: db.projects,
    cues: timed.cues,
    totalDuration: timed.totalDuration,
    srtPreview: generateSrt(activeProject),
    assPreview: generateAss(activeProject),
    mp4Url: mp4Exists ? `/api/media/${encodeURIComponent(path.basename(activeProject.lastRenderedFile))}` : null,
    capabilities: getEngineCapabilities(),
    prompts: buildVideoPrompts(activeProject)
  };
}

function renderAppHtml() {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>CutForge ID — AI Video Editor Pro, Auto-Subtitle SRT/ASS &amp; Render MP4 FFmpeg</title>
<style>
  :root {
    --bg: #F7F8FA;
    --surface: #FFFFFF;
    --ink: #111214;
    --ink-2: #374151;
    --muted: #6B7280;
    --border: #E5E7EB;
    --border-soft: #F1F3F5;
    --accent: #4F46E5;
    --accent-soft: #E0E7FF;
    --accent-bg: #EEF2FF;
    --ok: #047857;
    --ok-bg: #ECFDF5;
    --warn: #D97706;
    --warn-bg: #FFFBEB;
    --radius: 16px;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    overflow-x: clip;
    -webkit-font-smoothing: antialiased;
  }
  .layout { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100vh; }
  .sidebar {
    background: var(--surface);
    border-right: 1px solid var(--border);
    padding: 22px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 20px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 4px 8px 18px;
    border-bottom: 1px solid var(--border-soft);
  }
  .brand-mark {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: var(--ink);
    color: #FFFFFF;
    display: grid;
    place-items: center;
    font-weight: 900;
    font-size: 14px;
    flex-shrink: 0;
  }
  .brand-mark span { color: #818CF8; }
  .brand-name { font-size: 16px; font-weight: 800; letter-spacing: -0.02em; }
  .brand-sub { font-size: 11px; color: var(--muted); }
  .nav-group { display: flex; flex-direction: column; gap: 4px; margin-top: 14px; }
  .nav-label {
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #9CA3AF;
    padding: 6px 12px 4px;
  }
  .nav-btn {
    width: 100%;
    border: 0;
    background: transparent;
    color: var(--ink-2);
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 600;
    padding: 10px 12px;
    border-radius: 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    cursor: pointer;
    text-align: left;
  }
  .nav-btn:hover { background: #F3F4F6; color: var(--ink); }
  .nav-btn.active { background: var(--ink); color: #FFFFFF; }
  .nav-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    background: #F3F4F6;
    color: var(--ink-2);
  }
  .nav-btn.active .nav-badge { background: rgba(129, 140, 248, 0.24); color: #C7D2FE; }
  .cta-card {
    background: var(--ink);
    color: #FFFFFF;
    border-radius: 16px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .cta-pill {
    width: 38px;
    height: 30px;
    border-radius: 9px;
    background: rgba(129, 140, 248, 0.2);
    color: #A5B4FC;
    display: grid;
    place-items: center;
    font-weight: 800;
    font-size: 11px;
  }
  .cta-title { font-size: 14px; font-weight: 700; line-height: 1.3; }
  .cta-desc { font-size: 11.5px; color: #9CA3AF; line-height: 1.45; }
  .cta-actions { display: flex; flex-direction: column; gap: 6px; }
  .cta-btn {
    display: block;
    text-align: center;
    text-decoration: none;
    background: #FFFFFF;
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
    padding: 8px 10px;
    border-radius: 9px;
    border: 0;
    cursor: pointer;
  }
  .cta-btn.ghost { background: rgba(255,255,255,0.1); color: #E5E7EB; }
  .main { display: flex; flex-direction: column; min-width: 0; }
  .topbar {
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    padding: 14px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .proj-switcher { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .sw-chip {
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--ink-2);
    padding: 7px 12px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }
  .sw-chip.active { background: var(--ink); color: #FFFFFF; border-color: var(--ink); }
  .topbar-right { display: flex; align-items: center; gap: 12px; }
  .status-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 11px;
    border-radius: 999px;
    background: var(--accent-bg);
    color: #3730A3;
    border: 1px solid var(--accent-soft);
    font-size: 12px;
    font-weight: 700;
  }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
  .user-chip {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-left: 12px;
    border-left: 1px solid var(--border);
  }
  .avatar {
    width: 34px;
    height: 34px;
    border-radius: 999px;
    background: var(--ink);
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 800;
    display: grid;
    place-items: center;
  }
  .user-name { font-size: 13px; font-weight: 700; }
  .user-sub { font-size: 11px; color: var(--muted); }
  .content {
    padding: 24px 28px 44px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    max-width: 1360px;
    width: 100%;
  }
  .header-row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .page-title { font-size: 24px; font-weight: 800; letter-spacing: -0.025em; margin: 0; }
  .page-sub { font-size: 13px; color: var(--muted); margin: 4px 0 0; }
  .btn-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn {
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--ink);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    padding: 9px 14px;
    border-radius: 10px;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
  .btn:hover { background: #F9FAFB; }
  .btn:disabled { opacity: 0.55; cursor: wait; }
  .btn-primary { background: var(--ink); color: #FFFFFF; border-color: var(--ink); }
  .btn-accent { background: var(--accent); color: #FFFFFF; border-color: var(--accent); }
  .btn-accent:hover { background: #4338CA; }
  .btn-sm { padding: 6px 10px; font-size: 12px; border-radius: 8px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .kpi-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .kpi-card.obsidian { background: var(--ink); color: #FFFFFF; border-color: var(--ink); }
  .kpi-top { display: flex; justify-content: space-between; align-items: center; }
  .kpi-label { font-size: 13px; font-weight: 600; color: var(--muted); }
  .kpi-card.obsidian .kpi-label { color: #9CA3AF; }
  .kpi-icon {
    width: 36px;
    height: 34px;
    border-radius: 10px;
    background: #F3F4F6;
    color: var(--ink);
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 800;
  }
  .kpi-card.obsidian .kpi-icon { background: rgba(255,255,255,0.12); color: #A5B4FC; }
  .kpi-val { font-size: 26px; font-weight: 800; letter-spacing: -0.03em; }
  .kpi-foot { font-size: 12px; color: var(--muted); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .kpi-card.obsidian .kpi-foot { color: #9CA3AF; }
  .delta-up { color: #10B981; font-weight: 700; }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 20px;
    min-width: 0;
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
    flex-wrap: wrap;
  }
  .card-title { font-size: 15.5px; font-weight: 800; letter-spacing: -0.015em; margin: 0; }
  .card-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .grid-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); gap: 16px; }
  .video-stage {
    background: #0B0D14;
    border-radius: 14px;
    min-height: 340px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 16px;
    color: #E5E7EB;
    text-align: center;
    gap: 12px;
  }
  .video-stage video {
    max-width: 100%;
    max-height: 410px;
    border-radius: 10px;
    background: #000;
    box-shadow: 0 12px 30px rgba(0,0,0,0.45);
  }
  .timeline-list { display: flex; flex-direction: column; gap: 10px; }
  .beat-row {
    border: 1px solid var(--border);
    border-radius: 13px;
    padding: 13px 15px;
    background: #FCFCFD;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .beat-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .pill { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px; white-space: nowrap; }
  .pill-indigo { background: var(--accent-bg); color: #3730A3; }
  .pill-ok { background: var(--ok-bg); color: var(--ok); }
  .pill-warn { background: var(--warn-bg); color: var(--warn); }
  .view-panel { display: none; flex-direction: column; gap: 18px; }
  .view-panel.active { display: flex; }
  .field { display: flex; flex-direction: column; gap: 5px; }
  .field label { font-size: 11.5px; font-weight: 700; color: var(--muted); }
  .field input, .field select, .field textarea {
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 8px 11px;
    font-size: 13px;
    font-family: inherit;
    background: #FFFFFF;
    color: var(--ink);
  }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
  .code-pre {
    margin: 0;
    background: #F8FAFC;
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px;
    font-family: ui-monospace, Consolas, monospace;
    font-size: 12px;
    line-height: 1.55;
    white-space: pre-wrap;
    color: #1F2937;
    max-height: 360px;
    overflow: auto;
  }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th {
    text-align: left;
    font-size: 11px;
    font-weight: 700;
    color: var(--muted);
    text-transform: uppercase;
    padding: 9px 10px;
    border-bottom: 1px solid var(--border);
    background: #FAFAFB;
  }
  td { padding: 10px; border-bottom: 1px solid var(--border-soft); }
  .mono { font-family: ui-monospace, Consolas, monospace; font-size: 12px; }
  .toast {
    position: fixed;
    right: 22px;
    bottom: 22px;
    background: var(--ink);
    color: #FFFFFF;
    padding: 12px 16px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 12px 30px rgba(17,18,20,0.22);
    opacity: 0;
    pointer-events: none;
    transform: translateY(10px);
    transition: opacity 0.2s, transform 0.2s;
    z-index: 99;
  }
  .toast.show { opacity: 1; transform: translateY(0); }

  @media (max-width: 1040px) {
    .layout { grid-template-columns: 1fr; }
    .sidebar { border-right: 0; border-bottom: 1px solid var(--border); }
    .kpi-grid, .grid-2 { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<div class="layout">
  <aside class="sidebar">
    <div>
      <div class="brand-row">
        <div class="brand-mark">C<span>F</span></div>
        <div>
          <div class="brand-name">CutForge ID</div>
          <div class="brand-sub">AI Video &amp; FFmpeg Studio</div>
        </div>
      </div>
      <nav class="nav-group">
        <div class="nav-label">Video Studio</div>
        <button class="nav-btn active" data-view="overview" onclick="switchView('overview')">
          <span>Overview &amp; Player</span>
          <span class="nav-badge" id="nav-dur-badge">0s</span>
        </button>
        <button class="nav-btn" data-view="timeline" onclick="switchView('timeline')">
          <span>Timeline &amp; Scene</span>
          <span class="nav-badge" id="nav-scene-badge">0</span>
        </button>
        <button class="nav-btn" data-view="subtitles" onclick="switchView('subtitles')">
          <span>Subtitle SRT/ASS</span>
          <span class="nav-badge" id="nav-cue-badge">0</span>
        </button>
        <button class="nav-btn" data-view="voice" onclick="switchView('voice')">
          <span>Voice &amp; ElevenLabs</span>
          <span class="nav-badge">TTS</span>
        </button>
        <div class="nav-label">AI Director</div>
        <button class="nav-btn" data-view="prompts" onclick="switchView('prompts')">
          <span>Prompt Video Kit</span>
          <span class="nav-badge">5 Kit</span>
        </button>
      </nav>
    </div>

    <div class="cta-card">
      <div class="cta-pill">MP4</div>
      <div class="cta-title">Render MP4 Lokal (FFmpeg)</div>
      <div class="cta-desc">Encode H.264 + AAC + Burn-in Subtitle ASS tanpa watermark dan nol biaya cloud.</div>
      <div class="cta-actions">
        <button class="cta-btn" id="side-render-btn" onclick="triggerRender()">Render MP4 Sekarang</button>
        <a class="cta-btn ghost" href="/api/export/subtitles.srt">Download Subtitle .SRT</a>
      </div>
    </div>
  </aside>

  <main class="main">
    <header class="topbar">
      <div class="proj-switcher" id="proj-switcher"></div>
      <div class="topbar-right">
        <span class="status-chip" id="ffmpeg-chip"><span class="dot"></span>Cek FFmpeg...</span>
        <div class="user-chip">
          <div class="avatar">BS</div>
          <div>
            <div class="user-name">Bagus Sedana</div>
            <div class="user-sub">@bgsedana · Local Render</div>
          </div>
        </div>
      </div>
    </header>

    <div class="content">
      <!-- OVERVIEW -->
      <section class="view-panel active" id="view-overview">
        <div class="header-row">
          <div>
            <h1 class="page-title" id="ov-title">Reels 9:16 — Edit Video AI Tanpa Timeline Ribet</h1>
            <p class="page-sub" id="ov-sub">Beat sheet JSON, auto-subtitle SRT/ASS, voiceover lokal/ElevenLabs, dan render MP4 asli via FFmpeg.</p>
          </div>
          <div class="btn-row">
            <a class="btn" href="/api/export/subtitles.srt">Download .SRT</a>
            <button class="btn btn-accent" id="main-render-btn" onclick="triggerRender()">Render MP4 Asli (FFmpeg) &rarr;</button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card obsidian">
            <div class="kpi-top">
              <span class="kpi-label">Status Render MP4 Asli</span>
              <span class="kpi-icon">H264</span>
            </div>
            <div class="kpi-val" id="kpi-render-status">Siap Render</div>
            <div class="kpi-foot">
              <span class="delta-up" id="kpi-render-meta">FFmpeg + Burn-in ASS</span>
              <span id="kpi-render-audio">Voiceover Aktif</span>
            </div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Durasi &amp; Format Video</span>
              <span class="kpi-icon">FPS</span>
            </div>
            <div class="kpi-val" id="kpi-duration">13.5 detik</div>
            <div class="kpi-foot">
              <span class="delta-up" id="kpi-aspect">9:16 Vertikal (30fps)</span>
              <span id="kpi-scenes">4 scene aktif</span>
            </div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Auto-Subtitle &amp; Voice Engine</span>
              <span class="kpi-icon">SRT</span>
            </div>
            <div class="kpi-val" id="kpi-cues">0 Cue</div>
            <div class="kpi-foot">
              <span class="delta-up">Ekspor .SRT &amp; .ASS</span>
              <span id="kpi-voice-mode">Local TTS / ElevenLabs</span>
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Pemutar Hasil Render MP4 Asli</h2>
                <div class="card-sub">Video H.264/AAC langsung dari FFmpeg di PC lokal kamu</div>
              </div>
              <a class="btn btn-sm" id="download-mp4-btn" href="#" style="display:none">Download .MP4</a>
            </div>
            <div class="video-stage" id="video-stage">
              <div style="font-size:14px;font-weight:700">Belum ada MP4 terender untuk proyek ini</div>
              <div style="font-size:12px;color:#9CA3AF;max-width:280px">Klik tombol "Render MP4 Asli (FFmpeg)" untuk menghasilkan video MP4 dengan suara dan subtitle tertanam.</div>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Visual Beat Sheet Timeline</h2>
                <div class="card-sub">Setiap beat otomatis jadi frame HD + potongan subtitle timed</div>
              </div>
              <button class="btn btn-sm" onclick="switchView('timeline')">Edit Scene</button>
            </div>
            <div class="timeline-list" id="ov-timeline-list"></div>
          </div>
        </div>
      </section>

      <!-- TIMELINE EDITOR -->
      <section class="view-panel" id="view-timeline">
        <div class="header-row">
          <div>
            <h1 class="page-title">Timeline &amp; Beat Sheet Editor</h1>
            <p class="page-sub">Tambah atau ubah scene, ganti rasio 9:16 / 16:9, lalu render ulang ke MP4.</p>
          </div>
          <button class="btn btn-accent" onclick="triggerRender()">Render Ulang MP4</button>
        </div>

        <div class="card">
          <div class="card-head"><h2 class="card-title">Tambah Scene Baru ke Timeline</h2></div>
          <form class="form-grid" onsubmit="handleAddScene(event)">
            <div class="field"><label>Label Beat</label><input id="ns-label" required placeholder="05 · BONUS" /></div>
            <div class="field"><label>Durasi (detik)</label><input id="ns-dur" type="number" min="1" max="15" step="0.5" value="3.5" required /></div>
            <div class="field"><label>Badge Atas</label><input id="ns-badge" required placeholder="TIPS CEPAT" /></div>
            <div class="field"><label>Headline Besar</label><input id="ns-head" required placeholder="Simpan Preset Sekali, Render Berkali-kali" /></div>
            <div class="field"><label>Subjudul</label><input id="ns-sub" required placeholder="Hemat 80% waktu editing rutin mingguan." /></div>
            <div class="field"><label>Naskah Voiceover</label><input id="ns-narr" required placeholder="Simpan preset sekali, lalu render video rutin tanpa mengulang dari nol." /></div>
            <div class="field">
              <label>Tema Visual</label>
              <select id="ns-theme">
                <option value="obsidian">Obsidian Dark</option>
                <option value="indigo">Electric Indigo</option>
                <option value="emerald">Emerald Accent</option>
              </select>
            </div>
            <div class="field" style="justify-content:flex-end">
              <button class="btn btn-primary" type="submit" style="height:38px;justify-content:center">+ Tambah Scene</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-head"><h2 class="card-title">Daftar Scene Aktif</h2></div>
          <div class="timeline-list" id="editor-timeline-list"></div>
        </div>
      </section>

      <!-- SUBTITLES -->
      <section class="view-panel" id="view-subtitles">
        <div class="header-row">
          <div>
            <h1 class="page-title">Auto-Subtitle Engine (.SRT &amp; .ASS)</h1>
            <p class="page-sub">Potongan otomatis 4 kata per beat agar nyaman dibaca di Reels/TikTok — siap impor ke CapCut/Premiere atau burn-in FFmpeg.</p>
          </div>
          <div class="btn-row">
            <a class="btn" href="/api/export/subtitles.srt">Download .SRT</a>
            <a class="btn btn-primary" href="/api/export/subtitles.ass">Download .ASS (Styled)</a>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head"><h2 class="card-title">Tabel Timing Subtitle</h2></div>
            <table>
              <thead><tr><th>#</th><th>Waktu</th><th>Scene</th><th>Teks Caption</th></tr></thead>
              <tbody id="cue-tbody"></tbody>
            </table>
          </div>
          <div class="card">
            <div class="card-head">
              <h2 class="card-title">Pratinjau File .SRT</h2>
              <button class="btn btn-sm btn-primary" onclick="copySrt()">Copy .SRT</button>
            </div>
            <pre class="code-pre" id="srt-pre"></pre>
          </div>
        </div>
      </section>

      <!-- VOICE & ELEVENLABS -->
      <section class="view-panel" id="view-voice">
        <div class="header-row">
          <div>
            <h1 class="page-title">Pipeline Voiceover: Lokal Rp0 vs ElevenLabs Multilingual v2</h1>
            <p class="page-sub">Jalan gratis offline memakai Windows SpeechSynthesizer, atau upgrade ke suara ultra-natural ElevenLabs cukup isi 1 baris API key.</p>
          </div>
        </div>
        <div class="grid-2">
          <div class="card">
            <div class="card-head"><h2 class="card-title">Status Engine Audio PC Ini</h2></div>
            <div id="voice-status-box" style="display:flex;flex-direction:column;gap:10px;font-size:13px"></div>
          </div>
          <div class="card">
            <div class="card-head"><h2 class="card-title">Cara Aktifkan ElevenLabs API (Opsional)</h2></div>
            <pre class="code-pre"># Jalankan di PowerShell sebelum start server:
$env:ELEVENLABS_API_KEY="sk_isi_api_key_kamu"
$env:ELEVENLABS_VOICE_ID="21m00Tcm4TlvDq8ikWAM"
node src/server.mjs

# Jika ELEVENLABS_API_KEY kosong:
# CutForge otomatis memakai Windows Local TTS (Rp0 Offline)
# sehingga render MP4 TETAP menghasilkan audio nyata!</pre>
          </div>
        </div>
      </section>

      <!-- PROMPTS -->
      <section class="view-panel" id="view-prompts">
        <div class="header-row">
          <div>
            <h1 class="page-title">5 Mega-Prompt AI Video Director (OpenFilm + ElevenLabs + FFmpeg)</h1>
            <p class="page-sub">Otomatis terisi proyek aktifmu — salin ke Claude/Gemini untuk naskah, audio, dan batch edit CLI.</p>
          </div>
        </div>
        <div id="prompts-list" style="display:flex;flex-direction:column;gap:14px"></div>
      </section>
    </div>
  </main>
</div>
<div class="toast" id="toast">Tersimpan</div>
<script src="/app.js"></script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    const pathname = urlObj.pathname;

    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderAppHtml());
      return;
    }

    if (req.method === 'GET' && pathname === '/app.js') {
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(fs.readFileSync(APP_JS_PATH, 'utf8'));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      const db = ensureProjectDb();
      sendJson(res, 200, getFullState(db));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/export/subtitles.srt') {
      const db = ensureProjectDb();
      const proj = db.projects.find((p) => p.id === db.activeProjectId) || db.projects[0];
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="${proj.slug}.srt"`
      });
      res.end(generateSrt(proj));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/export/subtitles.ass') {
      const db = ensureProjectDb();
      const proj = db.projects.find((p) => p.id === db.activeProjectId) || db.projects[0];
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="${proj.slug}.ass"`
      });
      res.end(generateAss(proj));
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/media/')) {
      const safeName = path.basename(decodeURIComponent(pathname.slice('/api/media/'.length)));
      const fullPath = path.join(EXPORTS_DIR, safeName);
      if (!safeName.endsWith('.mp4') || !fs.existsSync(fullPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Video belum dirender');
        return;
      }
      const stat = fs.statSync(fullPath);
      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': 'video/mp4'
        });
        fs.createReadStream(fullPath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Accept-Ranges': 'bytes',
          'Content-Type': 'video/mp4'
        });
        fs.createReadStream(fullPath).pipe(res);
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/projects/select') {
      const body = await readJsonBody(req);
      const db = ensureProjectDb();
      const target = db.projects.find((p) => p.id === body.projectId);
      if (!target) {
        sendJson(res, 404, { error: 'Proyek tidak ditemukan' });
        return;
      }
      db.activeProjectId = target.id;
      writeProjectDb(db);
      sendJson(res, 200, { ok: true, state: getFullState(db) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/scenes/add') {
      const body = await readJsonBody(req);
      const db = ensureProjectDb();
      const proj = db.projects.find((p) => p.id === db.activeProjectId) || db.projects[0];
      const headline = String(body.headline || '').trim().slice(0, 90);
      if (!headline) {
        sendJson(res, 400, { error: 'Headline scene wajib diisi' });
        return;
      }
      proj.scenes.push({
        id: 'SC-' + crypto.randomBytes(2).toString('hex').toUpperCase(),
        label: String(body.label || `0${proj.scenes.length + 1} · SCENE`).slice(0, 24),
        duration: Math.max(1, Math.min(15, Number(body.duration || 3.5))),
        badge: String(body.badge || 'POINT').slice(0, 32),
        headline,
        subline: String(body.subline || '').slice(0, 120),
        narration: String(body.narration || headline).slice(0, 240),
        theme: ['obsidian', 'indigo', 'emerald'].includes(body.theme) ? body.theme : 'indigo'
      });
      writeProjectDb(db);
      sendJson(res, 200, { ok: true, state: getFullState(db) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/render') {
      const db = ensureProjectDb();
      const proj = db.projects.find((p) => p.id === db.activeProjectId) || db.projects[0];
      const result = await renderProjectMp4(proj);
      proj.lastRenderedFile = result.fileName;
      proj.lastRenderedAt = new Date().toISOString();
      proj.lastRenderStats = {
        sizeKB: result.sizeKB,
        duration: result.duration,
        width: result.width,
        height: result.height,
        vcodec: result.vcodec,
        acodec: result.acodec,
        renderMs: result.renderMs,
        audioEngine: result.audioEngine
      };
      writeProjectDb(db);
      sendJson(res, 200, { ok: true, result, state: getFullState(db) });
      return;
    }

    sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`CutForge ID aktif di http://${HOST}:${PORT}`);
});
