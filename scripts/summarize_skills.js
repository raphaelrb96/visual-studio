const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const SKILL_IDS = [
  'hyperframes',
  'hyperframes-cli',
  'motion-style-replicator',
  'video-script-architect',
  'impeccable-visual-qa',
  'humanizer-copy',
  'cinema-director-opus',
  'cartoon-world-director',
  'design-system-extractor',
  'studio-assets-craftsman',
  'roto-cutout-compositor',
  'archive-org-visual-db',
];

function extractOneParagraphSummary(raw) {
  let body = raw.replace(/\r\n/g, '\n');
  let description = '';

  // Extract frontmatter description if present
  const fmMatch = body.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (fmMatch) {
    const fm = fmMatch[1];
    body = fmMatch[2];
    const descMatch = fm.match(/description:\s*["']?([^\n"']+)["']?/i);
    if (descMatch) {
      description = descMatch[1].trim();
    }
  }

  // Strip markdown headings, code blocks, and extra whitespace to form a clean single paragraph
  const cleanedBody = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#+\s+.*$/gm, ' ')
    .replace(/[*_`>#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const combined = description
    ? `${description}${cleanedBody ? ' ' + cleanedBody : ''}`
    : cleanedBody;

  return combined.slice(0, 420).trim() + (combined.length > 420 ? '...' : '');
}

const summaries = {};

for (const id of SKILL_IDS) {
  const candidates = [
    path.join(process.cwd(), '.agents', 'skills', id, 'SKILL.md'),
    path.join(os.homedir(), '.agents', 'skills', id, 'SKILL.md'),
  ];

  let found = false;
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const raw = fs.readFileSync(p, 'utf8');
      summaries[id] = extractOneParagraphSummary(raw);
      found = true;
      break;
    }
  }
  if (!found) {
    summaries[id] = `Skill ${id} (arquivo SKILL.md não encontrado localmente).`;
  }
}

const outPath = path.join(process.cwd(), 'lib', 'prompts', 'skills-summary.json');
fs.writeFileSync(outPath, JSON.stringify(summaries, null, 2), 'utf8');
console.log(`Generated ${Object.keys(summaries).length} skill summaries at ${outPath}`);
