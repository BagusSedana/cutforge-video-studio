import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT_DIR, EXPORTS_DIR } from './project-store.mjs';
import { generateSrt, generateAss, buildTimedCues } from './subtitle-engine.mjs';

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function findChromePath() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function searchBinaryRecursive(dir, targetName, maxDepth = 4) {
  if (!dir || maxDepth < 0 || !fs.existsSync(dir)) return null;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isFile() && ent.name.toLowerCase() === targetName.toLowerCase()) {
      return full;
    }
    if (ent.isDirectory()) {
      const hit = searchBinaryRecursive(full, targetName, maxDepth - 1);
      if (hit) return hit;
    }
  }
  return null;
}

export function findFfmpegBins() {
  // 1. Check PATH directly
  try {
    const out = execFileSync('where.exe', ['ffmpeg'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split(/\r?\n/)
      .map((x) => x.trim())
      .find(Boolean);
    if (out && fs.existsSync(out)) {
      const probe = path.join(path.dirname(out), 'ffprobe.exe');
      return { ffmpeg: out, ffprobe: fs.existsSync(probe) ? probe : null };
    }
  } catch {
    // fallback to known WinGet install dirs
  }

  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const wingetLinks = path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');
  if (fs.existsSync(wingetLinks)) {
    const probe = path.join(path.dirname(wingetLinks), 'ffprobe.exe');
    return { ffmpeg: wingetLinks, ffprobe: fs.existsSync(probe) ? probe : null };
  }
  const packagesRoot = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(packagesRoot)) {
    const ffDirs = fs
      .readdirSync(packagesRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /ffmpeg/i.test(d.name))
      .map((d) => path.join(packagesRoot, d.name));
    for (const d of ffDirs) {
      const hit = searchBinaryRecursive(d, 'ffmpeg.exe', 3);
      if (hit) {
        const probe = path.join(path.dirname(hit), 'ffprobe.exe');
        return { ffmpeg: hit, ffprobe: fs.existsSync(probe) ? probe : null };
      }
    }
  }
  return { ffmpeg: null, ffprobe: null };
}

let _cachedCapabilities = null;

export function getEngineCapabilities(forceRefresh = false) {
  if (_cachedCapabilities && !forceRefresh) return _cachedCapabilities;
  const bins = findFfmpegBins();
  const chrome = findChromePath();
  let ffmpegVersion = null;
  if (bins.ffmpeg) {
    try {
      const first = execFileSync(bins.ffmpeg, ['-version'], { encoding: 'utf8', timeout: 5000 }).split(/\r?\n/)[0];
      ffmpegVersion = first.replace(/^ffmpeg version\s+/i, '').split(' ')[0];
    } catch {
      ffmpegVersion = 'installed';
    }
  }
  _cachedCapabilities = {
    ffmpegAvailable: Boolean(bins.ffmpeg),
    ffmpegPath: bins.ffmpeg,
    ffprobePath: bins.ffprobe,
    ffmpegVersion,
    chromeAvailable: Boolean(chrome),
    elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY),
    localTtsAvailable: process.platform === 'win32'
  };
  return _cachedCapabilities;
}

function renderSceneCardHtml(project, scene, idx, total) {
  const isVert = project.aspect === '9:16';
  const w = isVert ? 720 : 1280;
  const h = isVert ? 1280 : 720;
  const themes = {
    obsidian: { bg: '#090B12', glow: '#6366F1', pill: '#818CF8', sub: '#CBD5E1' },
    indigo: { bg: '#0C1026', glow: '#4F46E5', pill: '#A5B4FC', sub: '#E0E7FF' },
    emerald: { bg: '#071514', glow: '#10B981', pill: '#34D399', sub: '#D1FAE5' }
  };
  const t = themes[scene.theme] || themes.obsidian;
  const progressPct = Math.round(((idx + 1) / Math.max(1, total)) * 100);

  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${w}px; height: ${h}px; overflow: hidden;
    background: ${t.bg}; color: #FFFFFF;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  }
  .canvas {
    position: relative; width: ${w}px; height: ${h}px;
    padding: ${isVert ? '110px 56px 260px' : '64px 92px 136px'};
    display: flex; flex-direction: column; justify-content: space-between;
    overflow: hidden;
  }
  .grid {
    position: absolute; inset: 0;
    background-image: linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px),
                      linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px);
    background-size: 48px 48px;
  }
  .glow1 {
    position: absolute; top: -140px; right: -120px; width: ${isVert ? 580 : 760}px; height: ${isVert ? 580 : 540}px;
    background: radial-gradient(circle, ${t.glow}55 0%, transparent 68%);
  }
  .glow2 {
    position: absolute; bottom: -160px; left: -120px; width: 480px; height: 480px;
    background: radial-gradient(circle, ${t.glow}26 0%, transparent 70%);
  }
  .top {
    position: relative; z-index: 2;
    display: flex; justify-content: space-between; align-items: center;
  }
  .brand {
    font-size: ${isVert ? 19 : 18}px; font-weight: 800; letter-spacing: 0.08em;
    color: rgba(255,255,255,0.75); text-transform: uppercase;
  }
  .step-pill {
    font-family: ui-monospace, Consolas, monospace;
    font-size: ${isVert ? 17 : 16}px; font-weight: 700;
    padding: 8px 16px; border-radius: 999px;
    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16);
    color: ${t.pill};
  }
  .center {
    position: relative; z-index: 2;
    display: flex; flex-direction: column; gap: ${isVert ? 26 : 20}px;
  }
  .badge {
    align-self: flex-start;
    font-family: ui-monospace, Consolas, monospace;
    font-size: ${isVert ? 20 : 18}px; font-weight: 800; letter-spacing: 0.14em;
    color: ${t.pill};
    padding: 10px 20px; border-radius: 999px;
    background: ${t.glow}29; border: 1.5px solid ${t.glow}88;
  }
  h1 {
    font-size: ${isVert ? 68 : 66}px; font-weight: 900;
    line-height: 1.06; letter-spacing: -0.03em;
    color: #FFFFFF;
  }
  p {
    font-size: ${isVert ? 30 : 28}px; font-weight: 500;
    line-height: 1.42; color: ${t.sub};
    max-width: ${isVert ? 590 : 960}px;
  }
  .bar-wrap {
    position: relative; z-index: 2;
    display: flex; flex-direction: column; gap: 10px;
  }
  .bar-meta {
    display: flex; justify-content: space-between;
    font-family: ui-monospace, Consolas, monospace;
    font-size: 15px; color: rgba(255,255,255,0.55);
  }
  .bar-bg { height: 7px; border-radius: 999px; background: rgba(255,255,255,0.12); overflow: hidden; }
  .bar-fill { height: 100%; width: ${progressPct}%; background: ${t.pill}; border-radius: 999px; }
</style></head>
<body>
  <div class="canvas">
    <div class="grid"></div>
    <div class="glow1"></div>
    <div class="glow2"></div>
    <div class="top">
      <div class="brand">CUTFORGE ID · ${escHtml(project.creator)}</div>
      <div class="step-pill">${escHtml(scene.label)}</div>
    </div>
    <div class="center">
      <div class="badge">${escHtml(scene.badge || 'SCENE')}</div>
      <h1>${escHtml(scene.headline)}</h1>
      <p>${escHtml(scene.subline || '')}</p>
    </div>
    <div class="bar-wrap">
      <div class="bar-meta"><span>SCENE 0${idx + 1} / 0${total}</span><span>${escHtml(project.aspect)} · ${escHtml(scene.duration)}s</span></div>
      <div class="bar-bg"><div class="bar-fill"></div></div>
    </div>
  </div>
</body></html>`;
}

async function synthesizeAudioTrack(project, totalDuration, tmpDir, ffmpegBin) {
  const fullScript = (project.scenes || [])
    .map((s) => String(s.narration || s.headline || '').trim())
    .filter(Boolean)
    .join('. ');

  // 1. Optional ElevenLabs API if user placed ELEVENLABS_API_KEY in env
  if (process.env.ELEVENLABS_API_KEY) {
    try {
      const voiceId = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
      const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg'
        },
        body: JSON.stringify({
          text: fullScript,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.45, similarity_boost: 0.78 }
        })
      });
      if (resp.ok) {
        const buf = Buffer.from(await resp.arrayBuffer());
        const mp3Path = path.join(tmpDir, 'voice-elevenlabs.mp3');
        fs.writeFileSync(mp3Path, buf);
        return { audioPath: mp3Path, audioEngine: 'ElevenLabs API (Multilingual v2)' };
      }
    } catch {
      // fall through cleanly to local TTS
    }
  }

  // 2. Local Windows SpeechSynthesizer WAV (Zero-cost offline voiceover!)
  if (process.platform === 'win32' && fullScript) {
    try {
      const wavPath = path.join(tmpDir, 'voice-local.wav');
      const txtPath = path.join(tmpDir, 'voice-script.txt');
      fs.writeFileSync(txtPath, fullScript, 'utf8');
      const psScript = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 1
$synth.Volume = 95
$text = Get-Content -Raw -Encoding UTF8 '${txtPath.replace(/'/g, "''")}'
$synth.SetOutputToWaveFile('${wavPath.replace(/'/g, "''")}')
$synth.Speak($text)
$synth.Dispose()
`;
      execFileSync('powershell', ['-NoProfile', '-Command', psScript], { stdio: 'ignore', timeout: 25000 });
      if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 2048) {
        return { audioPath: wavPath, audioEngine: 'Windows Local SAPI TTS (Rp0 Offline)' };
      }
    } catch {
      // fall through to FFmpeg ambient tone
    }
  }

  // 3. Clean FFmpeg synthesized ambient chord track fallback
  const synthPath = path.join(tmpDir, 'ambient-bed.wav');
  execFileSync(
    ffmpegBin,
    [
      '-y',
      '-f', 'lavfi',
      '-i', `sine=frequency=220:duration=${totalDuration}`,
      '-af', 'volume=0.08,afade=t=in:st=0:d=0.6,afade=t=out:st=' + Math.max(0.5, totalDuration - 0.8) + ':d=0.8',
      synthPath
    ],
    { stdio: 'ignore' }
  );
  return { audioPath: synthPath, audioEngine: 'FFmpeg Ambient Synth Bed' };
}

export async function renderProjectMp4(project) {
  const caps = getEngineCapabilities();
  if (!caps.ffmpegAvailable) {
    throw new Error('FFmpeg belum terpasang di PC. Jalankan: winget install Gyan.FFmpeg');
  }
  const chrome = findChromePath();
  if (!chrome) {
    throw new Error('Chrome/Edge tidak ditemukan untuk merender frame visual.');
  }

  const startMs = Date.now();
  const isVert = project.aspect === '9:16';
  const width = isVert ? 720 : 1280;
  const height = isVert ? 1280 : 720;
  const { totalDuration, cues } = buildTimedCues(project);

  const tmpDir = path.join(ROOT_DIR, '.tmp', `${project.slug}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.mkdirSync(EXPORTS_DIR, { recursive: true });

  try {
    // 1. Render each scene to HD PNG via headless Chrome
    const concatLines = [];
    let lastImgPath = '';
    for (let i = 0; i < project.scenes.length; i++) {
      const sc = project.scenes[i];
      const htmlPath = path.join(tmpDir, `scene-${i}.html`);
      const pngPath = path.join(tmpDir, `scene-${i}.png`);
      fs.writeFileSync(htmlPath, renderSceneCardHtml(project, sc, i, project.scenes.length), 'utf8');
      execFileSync(
        chrome,
        [
          '--headless=new',
          '--disable-gpu',
          '--no-sandbox',
          '--hide-scrollbars',
          `--window-size=${width},${height}`,
          '--force-device-scale-factor=1',
          `--screenshot=${pngPath}`,
          'file:///' + htmlPath.replace(/\\/g, '/')
        ],
        { stdio: 'ignore', timeout: 20000 }
      );
      const safePath = pngPath.replace(/\\/g, '/').replace(/'/g, "'\\''");
      concatLines.push(`file '${safePath}'`);
      concatLines.push(`duration ${Math.max(1, Number(sc.duration || 3))}`);
      lastImgPath = safePath;
    }
    if (lastImgPath) {
      concatLines.push(`file '${lastImgPath}'`);
    }

    const concatFile = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(concatFile, concatLines.join('\n') + '\n', 'utf8');

    // 2. Write SRT & ASS subtitle files
    const srtContent = generateSrt(project);
    const assContent = generateAss(project);
    const srtExportPath = path.join(EXPORTS_DIR, `${project.slug}.srt`);
    const assExportPath = path.join(EXPORTS_DIR, `${project.slug}.ass`);
    const assLocalTmp = path.join(tmpDir, 'captions.ass');
    fs.writeFileSync(srtExportPath, srtContent, 'utf8');
    fs.writeFileSync(assExportPath, assContent, 'utf8');
    fs.writeFileSync(assLocalTmp, assContent, 'utf8');

    // 3. Synthesize real audio track (ElevenLabs -> Windows SAPI TTS -> FFmpeg synth)
    const { audioPath, audioEngine } = await synthesizeAudioTrack(
      project,
      totalDuration,
      tmpDir,
      caps.ffmpegPath
    );

    // 4. Encode final MP4 (H.264 + AAC + Burned-in ASS subtitles + faststart)
    const outFileName = `${project.slug}.mp4`;
    const outMp4Path = path.join(EXPORTS_DIR, outFileName);
    const assFilterPath = assLocalTmp
      .replace(/\\/g, '/')
      .replace(/:/g, '\\:');

    execFileSync(
      caps.ffmpegPath,
      [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', concatFile,
        '-i', audioPath,
        '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,subtitles='${assFilterPath}',format=yuv420p`,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '22',
        '-r', String(project.fps || 30),
        '-c:a', 'aac',
        '-b:a', '128k',
        '-t', String(totalDuration),
        '-movflags', '+faststart',
        outMp4Path
      ],
      { stdio: 'ignore', timeout: 90000 }
    );

    const sizeBytes = fs.statSync(outMp4Path).size;
    let probeInfo = { duration: totalDuration, width, height, vcodec: 'h264', acodec: 'aac' };
    if (caps.ffprobePath) {
      try {
        const raw = execFileSync(
          caps.ffprobePath,
          ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', outMp4Path],
          { encoding: 'utf8' }
        );
        const parsed = JSON.parse(raw);
        const vs = (parsed.streams || []).find((s) => s.codec_type === 'video');
        const as = (parsed.streams || []).find((s) => s.codec_type === 'audio');
        probeInfo = {
          duration: Number(Number(parsed.format?.duration || totalDuration).toFixed(2)),
          width: vs?.width || width,
          height: vs?.height || height,
          vcodec: vs?.codec_name || 'h264',
          acodec: as?.codec_name || 'aac'
        };
      } catch {
        // keep defaults
      }
    }

    return {
      fileName: outFileName,
      filePath: outMp4Path,
      srtPath: srtExportPath,
      assPath: assExportPath,
      sizeKB: Math.round(sizeBytes / 1024),
      renderMs: Date.now() - startMs,
      cueCount: cues.length,
      audioEngine,
      ...probeInfo
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  }
}
