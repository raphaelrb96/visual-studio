import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export interface RenderedVideoItem {
  id: string;
  title: string;
  styleId: string | null;
  styleLabel: string;
  videoUrl: string;
  sizeBytes: number;
  sizeLabel: string;
  aspectRatio: string;
  updatedAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export async function GET() {
  try {
    const projectsDir = path.join(process.cwd(), 'render-engine', 'projects');
    if (!fs.existsSync(projectsDir)) {
      return NextResponse.json({ videos: [] }, { status: 200 });
    }

    const items: RenderedVideoItem[] = [];
    const dirs = fs.readdirSync(projectsDir, { withFileTypes: true });

    for (const dir of dirs) {
      if (!dir.isDirectory()) continue;
      const projPath = path.join(projectsDir, dir.name);
      const outputMp4 = path.join(projPath, 'output.mp4');
      if (!fs.existsSync(outputMp4)) continue;

      const stat = fs.statSync(outputMp4);
      let title = dir.name.replace(/_/g, ' ');
      let styleId: string | null = null;
      let styleLabel = 'Custom Render';
      let aspectRatio = '9:16';

      const varsPath = path.join(projPath, 'variables.json');
      if (fs.existsSync(varsPath)) {
        try {
          const vars = JSON.parse(fs.readFileSync(varsPath, 'utf8'));
          if (vars.project_name || vars.title || vars.brand_name) {
            title = vars.project_name || vars.title || vars.brand_name;
          }
          if (vars.style_id) {
            styleId = vars.style_id;
            styleLabel = vars.style_name || vars.style_id;
          }
          if (vars.aspect_ratio) {
            aspectRatio = vars.aspect_ratio;
          }
        } catch {}
      }

      items.push({
        id: dir.name,
        title,
        styleId,
        styleLabel,
        videoUrl: `/api/media/projects/${encodeURIComponent(dir.name)}/output.mp4`,
        sizeBytes: stat.size,
        sizeLabel: formatBytes(stat.size),
        aspectRatio,
        updatedAt: stat.mtime.toISOString(),
      });
    }

    items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return NextResponse.json({ videos: items }, { status: 200 });
  } catch (error) {
    console.error('[GET /api/studio/videos] Erro:', error);
    return NextResponse.json({ videos: [] }, { status: 500 });
  }
}
