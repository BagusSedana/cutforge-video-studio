import { ensureProjectDb, writeProjectDb } from '../lib/project-store.mjs';
import { renderProjectMp4 } from '../lib/video-renderer.mjs';

const db = ensureProjectDb();
const targetId = process.argv[2] || db.activeProjectId;
const proj = db.projects.find((p) => p.id === targetId || p.slug === targetId) || db.projects[0];

console.log(`Rendering project: ${proj.title} (${proj.aspect})...`);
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

console.log('====================================================');
console.log(` CUTFORGE ID — RENDER MP4 BERHASIL (${proj.slug})`);
console.log('====================================================');
console.log(` Output MP4    : ${result.filePath}`);
console.log(` Resolusi      : ${result.width}x${result.height} (${result.vcodec.toUpperCase()} / ${result.acodec.toUpperCase()})`);
console.log(` Durasi & Size : ${result.duration}s · ${result.sizeKB} KB`);
console.log(` Audio Engine  : ${result.audioEngine}`);
console.log(` Subtitle Cues : ${result.cueCount} cues -> ${result.srtPath}`);
console.log(` Waktu Render  : ${(result.renderMs / 1000).toFixed(1)} detik`);
console.log('====================================================');
