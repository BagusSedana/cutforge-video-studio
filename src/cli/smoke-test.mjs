import assert from 'node:assert/strict';
import { ensureProjectDb, buildVideoPrompts } from '../lib/project-store.mjs';
import { buildTimedCues, generateSrt, generateAss, formatSrtTime } from '../lib/subtitle-engine.mjs';
import { getEngineCapabilities } from '../lib/video-renderer.mjs';

const db = ensureProjectDb();
const proj = db.projects[0];

assert.equal(formatSrtTime(65.5), '00:01:05,500');
const { cues, totalDuration } = buildTimedCues(proj);
assert.ok(cues.length >= 6, 'Must split narration into multiple timed cues');
assert.ok(totalDuration > 10, 'Total duration must be > 10s');

const srt = generateSrt(proj);
const ass = generateAss(proj);
assert.ok(srt.includes('-->'), 'SRT must contain timestamp arrows');
assert.ok(ass.includes('CutForgeCaption'), 'ASS must contain styled caption template');
assert.equal(buildVideoPrompts(proj).length, 5, 'Must generate 5 video director prompts');

const caps = getEngineCapabilities();
console.log(`[PASS] CutForge ID smoke test passed (${cues.length} cues, ${totalDuration}s, FFmpeg=${caps.ffmpegAvailable ? caps.ffmpegVersion : 'missing'}).`);
