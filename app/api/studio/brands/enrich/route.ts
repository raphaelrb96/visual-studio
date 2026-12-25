import { NextRequest, NextResponse } from 'next/server';

interface EnrichBrandRequest {
  name: string;
  segment?: string;
  tagline?: string;
  website?: string;
  notes?: string;
  extractedColors?: string[];
  accentColor?: string;
}

function buildFallbackBrandSchema(body: EnrichBrandRequest) {
  const name = (body.name || 'Marca').trim();
  const segment = (body.segment || 'Negócios & Conteúdo Digital').trim();
  const primary = body.extractedColors?.[0] || body.accentColor || '#d4af37';
  const secondary = body.extractedColors?.[1] || '#27272a';
  const highlight = body.extractedColors?.[2] || '#f4e1a3';
  const tagline =
    (body.tagline || '').trim() ||
    `${name}: autoridade e clareza em ${segment} para transformar atenção em resultado.`;

  return {
    segment,
    tagline,
    ttsPronunciation: name,
    defaultVoice: 'pt-BR-AntonioNeural',
    defaultFormat: '1080x1920 (9:16)',
    defaultFps: 30,
    accentColor: primary,
    primaryColor: primary,
    secondaryColor: secondary,
    colors: {
      brand: [
        { hex: primary, label: 'Primária' },
        { hex: secondary, label: 'Secundária' },
        { hex: highlight, label: 'Destaque' },
      ],
      semantic: [
        { hex: '#10B981', label: 'Sucesso' },
        { hex: '#F59E0B', label: 'Alerta' },
      ],
      surfaces: [
        { hex: '#050505', label: 'Fundo Escuro' },
        { hex: '#111111', label: 'Card Escuro' },
        { hex: '#F4F4F5', label: 'Texto Claro' },
      ],
    },
    typography: {
      display: 'Plus Jakarta Sans (800)',
      editorial: 'Playfair Display (700)',
      body: 'Inter (500, 600)',
      mono: 'JetBrains Mono (600)',
    },
    videoPrefs: {
      pacing: 'Dinâmico (cortes a cada 2.5–3.5s)',
      approvedStyle: 'Kinetic Typography + B-Roll Cinematográfico',
      subtitles: 'Legendas dinâmicas centralizadas com destaque em palavra-chave',
      bgm: 'Moderno, limpo e envolvente',
      sfx: 'Whoosh, pop e impactos sutis',
      forbidden: 'Evitar texto pequeno, baixo contraste ou poluição visual',
    },
    communication: {
      tone: 'Direto, confiante e persuasivo',
      channels: 'Reels, TikTok, YouTube Shorts',
      defaultCta: body.website ? `Acesse ${body.website}` : 'Saiba mais no link da bio',
      audience: `Público interessado em ${segment}`,
    },
    brandDossier: {
      summary: `${name} atua em ${segment}. ${tagline}`,
      targetAudience: `Público digital interessado em ${segment} nos formatos verticais`,
      toneOfVoice: 'Direto, confiante e persuasivo',
      keyDifferentials: tagline,
      visualGuidelines: `Usar ${primary} como cor de destaque sobre superfícies escuras (${secondary})`,
      ctaDefault: body.website ? `Acesse ${body.website}` : 'Saiba mais no link da bio',
    },
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as EnrichBrandRequest;
    if (!body?.name?.trim()) {
      return NextResponse.json({ error: 'Nome da marca é obrigatório.' }, { status: 400 });
    }

    const fallback = buildFallbackBrandSchema(body);
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ schema: fallback, source: 'deterministic' });
    }

    const prompt = `Você é um diretor de branding e estratégia audiovisual.
Preencha TODO o schema JSON de Brand Kit para a marca abaixo em português do Brasil.
Dados fornecidos:
- Nome: ${body.name}
- Segmento: ${body.segment || 'Não informado'}
- Tagline/Ideia: ${body.tagline || 'Não informado'}
- Website: ${body.website || 'Não informado'}
- Observações: ${body.notes || 'Nenhuma'}
- Cores extraídas da logo: ${(body.extractedColors || []).join(', ') || body.accentColor || '#d4af37'}

Retorne APENAS um JSON válido com exatamente estas chaves:
{
  "segment": "string",
  "tagline": "string",
  "ttsPronunciation": "string (como pronunciar em português)",
  "defaultVoice": "pt-BR-AntonioNeural ou pt-BR-ThalitaMultilingualNeural ou pt-BR-FranciscaNeural",
  "defaultFormat": "1080x1920 (9:16)",
  "defaultFps": 30,
  "accentColor": "#hex",
  "primaryColor": "#hex",
  "secondaryColor": "#hex",
  "colors": {
    "brand": [{"hex": "#hex", "label": "string"}],
    "semantic": [{"hex": "#hex", "label": "string"}],
    "surfaces": [{"hex": "#hex", "label": "string"}]
  },
  "typography": { "display": "string", "editorial": "string", "body": "string", "mono": "string" },
  "videoPrefs": { "pacing": "string", "approvedStyle": "string", "subtitles": "string", "bgm": "string", "sfx": "string", "forbidden": "string" },
  "communication": { "tone": "string", "channels": "string", "defaultCta": "string", "audience": "string" },
  "brandDossier": { "summary": "string", "targetAudience": "string", "toneOfVoice": "string", "keyDifferentials": "string", "visualGuidelines": "string", "ctaDefault": "string" }
}`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.5,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return NextResponse.json({ schema: fallback, source: 'fallback' });
    }

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json({ schema: fallback, source: 'fallback' });
    }

    const parsed = JSON.parse(rawText);
    return NextResponse.json({
      schema: { ...fallback, ...parsed },
      source: 'gemini',
    });
  } catch {
    return NextResponse.json(
      { error: 'Falha ao enriquecer schema da marca.' },
      { status: 500 }
    );
  }
}
