function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0');
}

function pad3(n) {
  return String(Math.floor(n)).padStart(3, '0');
}

export function formatSrtTime(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)},${pad3(Math.min(999, ms))}`;
}

export function formatAssTime(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.round((safe - Math.floor(safe)) * 100);
  return `${hrs}:${pad2(mins)}:${pad2(secs)}.${pad2(Math.min(99, cs))}`;
}

export function chunkCaptionWords(text, maxWords = 4) {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return [];
  const chunks = [];
  for (let i = 0; i < words.length; i += maxWords) {
    chunks.push(words.slice(i, i + maxWords).join(' '));
  }
  return chunks;
}

export function buildTimedCues(project) {
  const cues = [];
  let cursor = 0;
  let seq = 1;
  for (const scene of project.scenes || []) {
    const dur = Math.max(1, Number(scene.duration || 3));
    const chunks = chunkCaptionWords(scene.narration || scene.headline, 4);
    if (chunks.length === 0) {
      cursor += dur;
      continue;
    }
    const step = dur / chunks.length;
    chunks.forEach((chunk, idx) => {
      const start = cursor + idx * step;
      const end = Math.max(start + 0.35, cursor + (idx + 1) * step - 0.05);
      cues.push({
        index: seq++,
        sceneId: scene.id,
        sceneLabel: scene.label,
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
        text: chunk
      });
    });
    cursor += dur;
  }
  return { cues, totalDuration: Number(cursor.toFixed(2)) };
}

export function generateSrt(project) {
  const { cues } = buildTimedCues(project);
  return cues
    .map(
      (c) =>
        `${c.index}\r\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\r\n${c.text}\r\n`
    )
    .join('\r\n');
}

export function generateAss(project) {
  const isVertical = project.aspect === '9:16';
  const playResX = isVertical ? 720 : 1280;
  const playResY = isVertical ? 1280 : 720;
  const fontSize = isVertical ? 44 : 42;
  const marginV = isVertical ? 150 : 62;
  const { cues } = buildTimedCues(project);

  const header = `[Script Info]
Title: ${project.title}
ScriptType: v4.00+
PlayResX: ${playResX}
PlayResY: ${playResY}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: CutForgeCaption,Segoe UI,${fontSize},&H00FFFFFF,&H00F16663,&H00141211,&H96111214,-1,0,0,0,100,100,0,0,3,10,0,2,48,48,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

  const events = cues.map((c) => {
    const clean = c.text.replace(/[{}]/g, '').replace(/\r?\n/g, '\\N');
    return `Dialogue: 0,${formatAssTime(c.start)},${formatAssTime(c.end)},CutForgeCaption,,0,0,0,,${clean}`;
  });

  return `${header}\n${events.join('\n')}\n`;
}
