let STATE = null;
let IS_RENDERING = false;

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function switchView(view) {
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === view);
  });
  document.querySelectorAll('.view-panel').forEach((p) => {
    p.classList.toggle('active', p.id === 'view-' + view);
  });
  renderAll();
}

async function fetchState() {
  const res = await fetch('/api/state', { cache: 'no-store' });
  STATE = await res.json();
  renderAll();
}

function renderAll() {
  if (!STATE) return;
  const p = STATE.activeProject;
  const cap = STATE.capabilities;

  document.getElementById('nav-dur-badge').textContent = STATE.totalDuration + 's';
  document.getElementById('nav-scene-badge').textContent = p.scenes.length;
  document.getElementById('nav-cue-badge').textContent = STATE.cues.length;

  const chip = document.getElementById('ffmpeg-chip');
  chip.innerHTML = cap.ffmpegAvailable
    ? '<span class="dot" style="background:#10B981"></span>FFmpeg Aktif (' + esc(cap.ffmpegVersion || 'Ready') + ')'
    : '<span class="dot" style="background:#F59E0B"></span>FFmpeg Belum Terpasang';

  document.getElementById('ov-title').textContent = p.title;
  document.getElementById('ov-sub').textContent =
    'Format ' + p.aspect + ' · ' + p.fps + 'fps · ' + p.scenes.length + ' scene beat sheet · Creator: ' + p.creator;

  const st = p.lastRenderStats;
  if (st && STATE.mp4Url) {
    document.getElementById('kpi-render-status').textContent = st.sizeKB + ' KB MP4';
    document.getElementById('kpi-render-meta').textContent =
      st.width + '×' + st.height + ' · ' + st.vcodec.toUpperCase() + '/' + st.acodec.toUpperCase() + ' (' + (st.renderMs / 1000).toFixed(1) + 's)';
    document.getElementById('kpi-render-audio').textContent = st.audioEngine;
  } else {
    document.getElementById('kpi-render-status').textContent = 'Siap Render';
    document.getElementById('kpi-render-meta').textContent = 'FFmpeg + Burn-in ASS';
    document.getElementById('kpi-render-audio').textContent = cap.elevenLabsConfigured ? 'ElevenLabs API' : 'Windows Local TTS';
  }

  document.getElementById('kpi-duration').textContent = STATE.totalDuration + ' detik';
  document.getElementById('kpi-aspect').textContent = (p.aspect === '9:16' ? '9:16 Reels/Shorts' : '16:9 YouTube') + ' (' + p.fps + 'fps)';
  document.getElementById('kpi-scenes').textContent = p.scenes.length + ' scene aktif';
  document.getElementById('kpi-cues').textContent = STATE.cues.length + ' Cue';
  document.getElementById('kpi-voice-mode').textContent = cap.elevenLabsConfigured ? 'ElevenLabs API Aktif' : 'Windows Local TTS (Rp0)';

  renderSwitcher();
  renderVideoPlayer();
  renderTimelineList('ov-timeline-list');
  renderTimelineList('editor-timeline-list');
  renderSubtitles();
  renderVoiceStatus();
  renderPrompts();
}

function renderSwitcher() {
  const wrap = document.getElementById('proj-switcher');
  wrap.innerHTML = '';
  STATE.projects.forEach((pr) => {
    const btn = document.createElement('button');
    btn.className = 'sw-chip' + (pr.id === STATE.activeProjectId ? ' active' : '');
    btn.textContent = pr.aspect + ' · ' + pr.title.split('—')[0].trim();
    btn.addEventListener('click', () => selectProject(pr.id));
    wrap.appendChild(btn);
  });
}

async function selectProject(projectId) {
  const res = await fetch('/api/projects/select', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId })
  });
  const data = await res.json();
  if (res.ok) {
    STATE = data.state;
    renderAll();
    showToast('Proyek aktif diganti ke ' + STATE.activeProject.title);
  }
}

function renderVideoPlayer() {
  const stage = document.getElementById('video-stage');
  const dlBtn = document.getElementById('download-mp4-btn');
  if (STATE.mp4Url) {
    const cacheBust = STATE.mp4Url + '?t=' + encodeURIComponent(STATE.activeProject.lastRenderedAt || '1');
    dlBtn.style.display = 'inline-flex';
    dlBtn.href = STATE.mp4Url;
    dlBtn.setAttribute('download', STATE.activeProject.lastRenderedFile || 'video.mp4');
    stage.innerHTML =
      '<video controls preload="metadata" src="' + esc(cacheBust) + '"></video>' +
      '<div style="font-size:12px;color:#A5B4FC;font-family:ui-monospace,Consolas,monospace">' +
      esc(STATE.activeProject.lastRenderedFile) + ' · ' +
      esc(STATE.activeProject.lastRenderStats ? STATE.activeProject.lastRenderStats.sizeKB + ' KB · ' + STATE.activeProject.lastRenderStats.duration + 's · ' + STATE.activeProject.lastRenderStats.audioEngine : 'MP4 Ready') +
      '</div>';
  } else {
    dlBtn.style.display = 'none';
    stage.innerHTML =
      '<div style="font-size:14px;font-weight:700">Belum ada MP4 terender untuk proyek ini</div>' +
      '<div style="font-size:12px;color:#9CA3AF;max-width:290px">Klik tombol "Render MP4 Asli (FFmpeg)" untuk menghasilkan video MP4 H.264/AAC dengan suara dan subtitle tertanam.</div>';
  }
}

function renderTimelineList(containerId) {
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = STATE.activeProject.scenes.map((sc) =>
    '<div class="beat-row">' +
    '<div class="beat-top">' +
    '<div><span class="pill pill-indigo">' + esc(sc.label) + '</span> <span style="font-size:11.5px;color:#6B7280;margin-left:6px;font-weight:700">' + esc(sc.badge) + '</span></div>' +
    '<span class="pill pill-ok">' + esc(sc.duration) + ' detik · ' + esc(sc.theme) + '</span>' +
    '</div>' +
    '<div style="font-size:14px;font-weight:800;margin-top:2px">' + esc(sc.headline) + '</div>' +
    '<div style="font-size:12px;color:#4B5563">' + esc(sc.subline) + '</div>' +
    '<div style="font-size:11.5px;color:#6B7280;background:#F3F4F6;padding:6px 9px;border-radius:8px;margin-top:2px"><strong>VO:</strong> "' + esc(sc.narration) + '"</div>' +
    '</div>'
  ).join('');
}

function renderSubtitles() {
  const tbody = document.getElementById('cue-tbody');
  tbody.innerHTML = STATE.cues.map((c) =>
    '<tr>' +
    '<td class="mono">' + c.index + '</td>' +
    '<td class="mono">' + c.start.toFixed(2) + 's – ' + c.end.toFixed(2) + 's</td>' +
    '<td><span class="pill pill-indigo">' + esc(c.sceneLabel) + '</span></td>' +
    '<td><strong>' + esc(c.text) + '</strong></td>' +
    '</tr>'
  ).join('');
  document.getElementById('srt-pre').textContent = STATE.srtPreview;
}

function renderVoiceStatus() {
  const cap = STATE.capabilities;
  document.getElementById('voice-status-box').innerHTML =
    '<div class="beat-row"><div class="beat-top"><strong>FFmpeg Video Encoder</strong><span class="pill ' + (cap.ffmpegAvailable ? 'pill-ok' : 'pill-warn') + '">' + (cap.ffmpegAvailable ? 'TERPASANG (' + esc(cap.ffmpegVersion) + ')' : 'BELUM ADA') + '</span></div><div class="mono" style="color:#6B7280">' + esc(cap.ffmpegPath || 'Jalankan winget install Gyan.FFmpeg') + '</div></div>' +
    '<div class="beat-row"><div class="beat-top"><strong>Windows Local SAPI Voiceover (Rp0)</strong><span class="pill ' + (cap.localTtsAvailable ? 'pill-ok' : 'pill-warn') + '">' + (cap.localTtsAvailable ? 'SIAP OFFLINE' : 'TIDAK TERSEDIA') + '</span></div><div style="font-size:12px;color:#4B5563">Menghasilkan track audio WAV nyata secara lokal tanpa kuota API.</div></div>' +
    '<div class="beat-row"><div class="beat-top"><strong>ElevenLabs Multilingual v2 API</strong><span class="pill ' + (cap.elevenLabsConfigured ? 'pill-ok' : 'pill-indigo') + '">' + (cap.elevenLabsConfigured ? 'API KEY AKTIF' : 'OPSIONAL (.env)') + '</span></div><div style="font-size:12px;color:#4B5563">Isi ELEVENLABS_API_KEY untuk narasi suara studio Bahasa Indonesia ultra-natural.</div></div>';
}

function renderPrompts() {
  const wrap = document.getElementById('prompts-list');
  wrap.innerHTML = '';
  STATE.prompts.forEach((pr, idx) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.gap = '10px';
    const head = document.createElement('div');
    head.className = 'card-head';
    head.style.marginBottom = '0';
    head.innerHTML =
      '<div><span class="pill pill-indigo">' + esc(pr.badge) + '</span><h3 class="card-title" style="margin-top:8px">' + esc(pr.title) + '</h3><div class="card-sub">' + esc(pr.desc) + '</div></div>';
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary btn-sm';
    btn.textContent = 'Copy Prompt';
    btn.addEventListener('click', () => copyPrompt(idx));
    head.appendChild(btn);
    const pre = document.createElement('pre');
    pre.className = 'code-pre';
    pre.textContent = pr.prompt;
    card.append(head, pre);
    wrap.appendChild(card);
  });
}

async function handleAddScene(ev) {
  ev.preventDefault();
  const payload = {
    label: document.getElementById('ns-label').value.trim(),
    duration: Number(document.getElementById('ns-dur').value),
    badge: document.getElementById('ns-badge').value.trim(),
    headline: document.getElementById('ns-head').value.trim(),
    subline: document.getElementById('ns-sub').value.trim(),
    narration: document.getElementById('ns-narr').value.trim(),
    theme: document.getElementById('ns-theme').value
  };
  const res = await fetch('/api/scenes/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (res.ok) {
    STATE = data.state;
    ev.target.reset();
    renderAll();
    showToast('Scene baru ditambahkan ke timeline!');
  } else {
    showToast(data.error || 'Gagal tambah scene');
  }
}

async function triggerRender() {
  if (IS_RENDERING) return;
  IS_RENDERING = true;
  const b1 = document.getElementById('main-render-btn');
  const b2 = document.getElementById('side-render-btn');
  b1.disabled = true;
  b2.disabled = true;
  b1.textContent = 'Merender MP4 (FFmpeg)...';
  showToast('Menyusun frame HD, audio & subtitle ASS ke MP4...');
  try {
    const res = await fetch('/api/render', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Render gagal');
    } else {
      STATE = data.state;
      renderAll();
      showToast('Render selesai! ' + data.result.fileName + ' (' + data.result.sizeKB + ' KB)');
    }
  } catch {
    showToast('Gagal menghubungi server render');
  } finally {
    IS_RENDERING = false;
    b1.disabled = false;
    b2.disabled = false;
    b1.textContent = 'Render MP4 Asli (FFmpeg) →';
  }
}

async function copySrt() {
  try {
    await navigator.clipboard.writeText(STATE.srtPreview || '');
    showToast('File subtitle .SRT disalin!');
  } catch {
    showToast('Gunakan tombol Download .SRT');
  }
}

async function copyPrompt(idx) {
  const txt = STATE.prompts[idx] ? STATE.prompts[idx].prompt : '';
  try {
    await navigator.clipboard.writeText(txt);
    showToast('Prompt AI Video Director disalin!');
  } catch {
    showToast('Blok teks & tekan Ctrl+C');
  }
}

window.switchView = switchView;
window.triggerRender = triggerRender;
window.handleAddScene = handleAddScene;
window.copySrt = copySrt;

fetchState();
