const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = 'C:/Users/Vaio/.gemini/antigravity/brain/57d9b7f7-dce7-44ee-8066-826ec5c35fc8/.user_uploaded/media_1797388547954_9686a736.mp4';
const outDir = 'c:/Users/Vaio/Projetos/visual-studio/extractor/ig_Dg-HVUPK9MK';
fs.mkdirSync(outDir, { recursive: true });
const dest = path.join(outDir, 'source.mp4');
fs.copyFileSync(src, dest);

const probe = execFileSync(
  'ffprobe',
  ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', 'source.mp4'],
  { cwd: outDir, encoding: 'utf8' }
);
fs.writeFileSync(path.join(outDir, 'probe.json'), probe, 'utf8');
const info = JSON.parse(probe);
const vStream = (info.streams || []).find((s) => s.codec_type === 'video') || {};
const duration = Number(info.format?.duration || 0);
console.log('PROBE:', {
  duration,
  width: vStream.width,
  height: vStream.height,
  r_frame_rate: vStream.r_frame_rate,
  nb_frames: vStream.nb_frames,
});

// Generate 24fps-aware contact sheet at ~2 fps (1 frame every 0.5s) with real frame number burned BEFORE tile
const fpsSample = duration > 25 ? '1.5' : '2';
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-i',
    'source.mp4',
    '-vf',
    `fps=${fpsSample},drawtext=text='f%{frame_num} %{pts\\:hms}':x=12:y=12:fontsize=28:fontcolor=yellow:box=1:boxcolor=black@0.75,scale=360:-1,tile=6x6`,
    '-frames:v',
    '4',
    'sheet_%02d.jpg',
  ],
  { cwd: outDir, stdio: 'pipe' }
);

const sheets = fs.readdirSync(outDir).filter((f) => f.startsWith('sheet_') && f.endsWith('.jpg'));
console.log('SHEETS_CREATED:', sheets);
