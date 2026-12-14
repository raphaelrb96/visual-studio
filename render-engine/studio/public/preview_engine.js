/**
 * studio/public/preview_engine.js
 * Universal 60fps Motion Preview Engine for ALL 130 Style Packs across all 11 visual Kits
 * + dedicated forensic renderers (Industrial Kinetic Collage & Spatial 3D Editorial UI)
 * + crisp stylized card mini-covers (window.renderStyleMiniCover).
 */
(function (global) {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ease = {
    expoOut: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * Math.max(0, t))),
    backOut: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      const x = Math.max(0, Math.min(1, t));
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    },
    sineInOut: (t) => -(Math.cos(Math.PI * Math.max(0, Math.min(1, t))) - 1) / 2,
    clamp01: (v) => Math.max(0, Math.min(1, v)),
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  function resolveKitKey(style) {
    if (!style) return 'graphic';
    if (style.id === 'industrial-kinetic-collage') return 'forensic_industrial';
    if (style.id === 'spatial-3d-editorial-ui') return 'forensic_spatial';
    const kit = String(style.subcategory || style.attributes?.kit || '').toLowerCase();
    if (kit.includes('diagrama')) return 'diagrams';
    if (kit.includes('impresso') || kit.includes('cinejornal')) return 'print';
    if (kit.includes('3d') || kit.includes('miniatura')) return 'mini3d';
    if (kit.includes('feito') || kit.includes('mão')) return 'handdrawn';
    if (kit.includes('computador') || kit.includes('retrô')) return 'retro';
    if (kit.includes('design gráfico')) return 'graphic';
    if (kit.includes('cinema') || kit.includes('desenho')) return 'cinema';
    if (kit.includes('telas') || kit.includes('apps')) return 'screens';
    if (kit.includes('artes tradicionais')) return 'crafts';
    if (kit.includes('mangá') || kit.includes('hq')) return 'manga';
    if (kit.includes('pintura')) return 'painting';
    return 'graphic';
  }

  function getPalette(style) {
    const p = style?.attributes?.palette;
    if (Array.isArray(p) && p.length >= 3) return p;
    if (style?.id === 'spatial-3d-editorial-ui') return ['#888379', '#A9A196', '#F9E4B8', '#F8F4EE'];
    return ['#0F1415', '#2A3131', '#E6A336', '#ECEBE9'];
  }

  /**
   * Generates a distinct, recognizable, styled visual SVG artwork for every card cover!
   */
  function renderStyleMiniCover(style) {
    const kitKey = resolveKitKey(style);
    const pal = getPalette(style);
    const title = esc((style.name || style.id).toUpperCase().slice(0, 16));
    const [c0, c1, c2, c3 = '#FFFFFF'] = pal;

    // Seed subtle visual variation per style slug so sibling cards in the same kit look unique
    let hash = 0;
    for (let i = 0; i < (style.id || '').length; i++) hash = (hash * 31 + style.id.charCodeAt(i)) % 360;
    const rot = (hash % 40) - 20;

    switch (kitKey) {
      case 'diagrams':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <g stroke="${c2}" stroke-opacity="0.22" stroke-width="1">
            <path d="M0 32H320M0 64H320M0 96H320M0 128H320M40 0V160M100 0V160M160 0V160M220 0V160M280 0V160"/>
          </g>
          <circle cx="160" cy="80" r="46" fill="none" stroke="${c2}" stroke-width="1.5" stroke-dasharray="6 4"/>
          <circle cx="160" cy="80" r="24" fill="${c1}" fill-opacity="0.55" stroke="${c2}" stroke-width="1.5"/>
          <path d="M62 118 L120 80 L204 80 L254 44" fill="none" stroke="${c3}" stroke-width="2"/>
          <circle cx="120" cy="80" r="4" fill="${c2}"/><circle cx="204" cy="80" r="4" fill="${c2}"/><circle cx="254" cy="44" r="5" fill="${c3}"/>
          <text x="16" y="24" fill="${c2}" font-family="monospace" font-size="9" opacity="0.85">SYS // ${title}</text>
        </svg>`;
      case 'print':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <rect x="14" y="14" width="292" height="132" fill="none" stroke="${c2}" stroke-width="2"/>
          <line x1="14" y1="42" x2="306" y2="42" stroke="${c2}" stroke-width="1.5"/>
          <text x="24" y="34" fill="${c2}" font-family="Georgia,serif" font-weight="700" font-size="14">${title}</text>
          <rect x="24" y="54" width="124" height="78" fill="${c3}" opacity="0.85"/>
          <circle cx="86" cy="93" r="24" fill="${c0}" opacity="0.85"/>
          <g fill="${c2}" opacity="0.32">
            <rect x="162" y="56" width="128" height="7" rx="2"/><rect x="162" y="70" width="110" height="7" rx="2"/>
            <rect x="162" y="84" width="122" height="7" rx="2"/><rect x="162" y="102" width="90" height="7" rx="2"/>
          </g>
        </svg>`;
      case 'mini3d':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <defs><linearGradient id="g3d${hash}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c3}"/></linearGradient></defs>
          <rect width="320" height="160" fill="url(#g3d${hash})"/>
          <ellipse cx="160" cy="130" rx="64" ry="12" fill="#000" opacity="0.18"/>
          <g transform="translate(160,74) rotate(${rot * 0.25})">
            <polygon points="0,-42 48,-18 0,6 -48,-18" fill="${c3}" stroke="${c0}" stroke-opacity="0.25"/>
            <polygon points="-48,-18 0,6 0,48 -48,24" fill="${c2}" opacity="0.92"/>
            <polygon points="48,-18 0,6 0,48 48,24" fill="${c0}" opacity="0.82"/>
          </g>
          <text x="16" y="24" fill="${c0}" font-family="sans-serif" font-weight="700" font-size="10" opacity="0.72">${title}</text>
        </svg>`;
      case 'handdrawn':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <path d="M24 128 Q90 36 162 84 T296 42" fill="none" stroke="${c2}" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
          <path d="M44 52 C88 26, 134 118, 200 60" fill="none" stroke="${c3}" stroke-width="3.5" stroke-dasharray="10 6" stroke-linecap="round"/>
          <circle cx="238" cy="96" r="24" fill="none" stroke="${c1}" stroke-width="3" stroke-dasharray="5 3"/>
          <text x="20" y="28" fill="${c1}" font-family="cursive,sans-serif" font-weight="700" font-size="13">${title}</text>
        </svg>`;
      case 'retro':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <rect x="28" y="22" width="264" height="114" rx="4" fill="${c2}" stroke="#fff" stroke-width="2"/>
          <rect x="30" y="24" width="260" height="20" fill="${c1}"/>
          <text x="38" y="38" fill="#fff" font-family="monospace" font-size="10" font-weight="700">${title}.EXE</text>
          <rect x="44" y="56" width="232" height="66" fill="#0B0F14"/>
          <text x="54" y="80" fill="${c3}" font-family="monospace" font-size="11">&gt; INIT_MOTION_</text>
          <text x="54" y="98" fill="${c3}" font-family="monospace" font-size="10" opacity="0.7">FPS:30 MODE:CRT_OK</text>
        </svg>`;
      case 'graphic':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <circle cx="242" cy="52" r="46" fill="${c2}"/>
          <rect x="22" y="28" width="96" height="96" fill="${c3}" transform="rotate(${rot * 0.4} 70 76)"/>
          <polygon points="150,136 206,36 262,136" fill="${c1}" opacity="0.88"/>
          <text x="22" y="142" fill="${c1}" font-family="sans-serif" font-weight="900" font-size="18" letter-spacing="1">${title}</text>
        </svg>`;
      case 'cinema':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <rect x="0" y="0" width="24" height="160" fill="#000"/><rect x="296" y="0" width="24" height="160" fill="#000"/>
          <g fill="${c1}" opacity="0.55">
            <rect x="6" y="14" width="12" height="16" rx="2"/><rect x="6" y="48" width="12" height="16" rx="2"/><rect x="6" y="82" width="12" height="16" rx="2"/><rect x="6" y="116" width="12" height="16" rx="2"/>
            <rect x="302" y="14" width="12" height="16" rx="2"/><rect x="302" y="48" width="12" height="16" rx="2"/><rect x="302" y="82" width="12" height="16" rx="2"/><rect x="302" y="116" width="12" height="16" rx="2"/>
          </g>
          <circle cx="160" cy="80" r="44" fill="none" stroke="${c3}" stroke-width="2" opacity="0.7"/>
          <line x1="160" y1="24" x2="160" y2="136" stroke="${c3}" opacity="0.35"/><line x1="90" y1="80" x2="230" y2="80" stroke="${c3}" opacity="0.35"/>
          <text x="160" y="85" text-anchor="middle" fill="${c1}" font-family="sans-serif" font-weight="800" font-size="14">${title}</text>
        </svg>`;
      case 'screens':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <rect x="24" y="20" width="272" height="120" rx="12" fill="rgba(255,255,255,0.06)" stroke="${c1}" stroke-width="1.5"/>
          <circle cx="42" cy="36" r="4" fill="#ff5f56"/><circle cx="56" cy="36" r="4" fill="#ffbd2e"/><circle cx="70" cy="36" r="4" fill="#27c93f"/>
          <rect x="40" y="54" width="130" height="68" rx="8" fill="${c1}" opacity="0.28"/>
          <rect x="184" y="54" width="94" height="30" rx="6" fill="${c2}" opacity="0.82"/>
          <rect x="184" y="92" width="94" height="30" rx="6" fill="rgba(255,255,255,0.12)"/>
          <text x="48" y="94" fill="${c3}" font-family="monospace" font-size="11" font-weight="700">${title}</text>
        </svg>`;
      case 'crafts':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <circle cx="220" cy="70" r="44" fill="${c2}" opacity="0.9"/>
          <path d="M0 120 Q80 78 160 112 T320 100 L320 160 L0 160 Z" fill="${c1}" opacity="0.88"/>
          <path d="M0 136 Q96 106 192 134 T320 122 L320 160 L0 160 Z" fill="${c3}" opacity="0.82"/>
          <text x="20" y="34" fill="${c1}" font-family="Georgia,serif" font-weight="700" font-size="13">${title}</text>
        </svg>`;
      case 'manga':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <g stroke="${c1}" stroke-width="1.5" opacity="0.25">
            <line x1="160" y1="80" x2="0" y2="0"/><line x1="160" y1="80" x2="80" y2="0"/><line x1="160" y1="80" x2="240" y2="0"/><line x1="160" y1="80" x2="320" y2="0"/>
            <line x1="160" y1="80" x2="0" y2="160"/><line x1="160" y1="80" x2="320" y2="160"/>
          </g>
          <polygon points="18,16 144,16 122,144 18,144" fill="${c3}" stroke="${c1}" stroke-width="3"/>
          <polygon points="154,16 302,16 302,144 132,144" fill="${c2}" stroke="${c1}" stroke-width="3"/>
          <text x="160" y="88" text-anchor="middle" fill="#fff" stroke="#111" stroke-width="4" paint-order="stroke" font-family="sans-serif" font-weight="900" font-style="italic" font-size="20">${title}</text>
        </svg>`;
      case 'painting':
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <defs><filter id="pb${hash}"><feGaussianBlur stdDeviation="12"/></filter></defs>
          <rect width="320" height="160" fill="${c0}"/>
          <circle cx="96" cy="76" r="54" fill="${c2}" opacity="0.65" filter="url(#pb${hash})"/>
          <circle cx="210" cy="92" r="58" fill="${c1}" opacity="0.58" filter="url(#pb${hash})"/>
          <circle cx="164" cy="48" r="42" fill="${c3}" opacity="0.6" filter="url(#pb${hash})"/>
          <text x="22" y="138" fill="${c1}" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="16">${title}</text>
        </svg>`;
      default:
        return `<svg viewBox="0 0 320 160" class="mini-art" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="160" fill="${c0}"/>
          <text x="160" y="88" text-anchor="middle" fill="${c2}" font-family="sans-serif" font-weight="900" font-size="20">${title}</text>
        </svg>`;
    }
  }

  /**
   * 60fps Live Animated Preview Player supporting ALL 130 models across all 11 Kits + 2 Forensic Packs
   */
  class MotionPreviewEngine {
    constructor(container, opts = {}) {
      this.container = container;
      this.onTimeUpdate = opts.onTimeUpdate || (() => {});
      this.style = null;
      this.duration = 5.5;
      this.currentTime = 0;
      this.playing = true;
      this.rafId = null;
      this.lastTs = null;
      this.dom = {};
    }

    load(style) {
      this.style = style;
      this.kitKey = resolveKitKey(style);
      this.palette = getPalette(style);
      this.duration = this.kitKey === 'forensic_spatial' ? 5.2 : 6.0;
      this.currentTime = 0;
      this.playing = true;
      this.mountDOM();
      this.renderFrame(0);
      this.start();
    }

    seek(sec) {
      this.currentTime = Math.max(0, Math.min(this.duration, sec));
      this.renderFrame(this.currentTime);
      this.onTimeUpdate(this.currentTime, this.duration);
    }

    setPlaying(flag) {
      this.playing = Boolean(flag);
      this.lastTs = null;
    }

    start() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.lastTs = null;
      const tick = (ts) => {
        if (this.playing) {
          if (this.lastTs !== null) {
            const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
            this.currentTime = (this.currentTime + dt) % this.duration;
            this.renderFrame(this.currentTime);
            this.onTimeUpdate(this.currentTime, this.duration);
          }
          this.lastTs = ts;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    mountDOM() {
      const s = this.style;
      const [c0, c1, c2, c3 = '#FFFFFF'] = this.palette;
      const title = esc((s.name || s.id).toUpperCase());
      const sub = esc(s.subcategory || s.category || 'STYLE PACK');
      const fps = s.attributes?.fps || 24;

      if (this.kitKey === 'forensic_spatial') {
        this.container.innerHTML = `
          <div class="pv-root pv-spatial" style="--c0:${c0};--c1:${c1};--c2:${c2};--c3:${c3}">
            <div class="pv-gobo" data-ref="gobo"></div>
            <div class="pv-shadow" data-ref="shadow"></div>
            <div class="pv-phone" data-ref="phone">
              <div class="pv-notch"></div>
              <div class="pv-halo"></div>
              <div class="pv-phead">${title}</div>
              <div class="pv-pfeed" data-ref="feed">
                <div class="pv-pcard"><strong>Editorial 3D UI</strong><span>Órbita +28° → -24°</span></div>
                <div class="pv-pgrid"><span></span><span></span></div>
              </div>
              <div class="pv-pop" data-ref="pop">3D Break-Out</div>
              <div class="pv-sat pv-s1" data-ref="s1"></div>
              <div class="pv-sat pv-s2" data-ref="s2"></div>
            </div>
          </div>`;
      } else if (this.kitKey === 'forensic_industrial') {
        this.container.innerHTML = `
          <div class="pv-root pv-kinetic" style="--c0:${c0};--c1:${c1};--c2:${c2};--c3:${c3}">
            <div class="pv-frame"></div>
            <div class="pv-hud-tl">${fps} FPS · 9:16</div>
            <div class="pv-hud-br">>>>></div>
            <div class="pv-beat" data-ref="b1">
              <div class="pv-stack" data-ref="b1t">
                <span class="pv-out">KINETIC</span>
                <span class="pv-sol">KINETIC</span>
                <span class="pv-out">KINETIC</span>
              </div>
              <div class="pv-monolith" data-ref="b1m">ROTO ALPHA</div>
              <div class="pv-saber" data-ref="saber"></div>
            </div>
            <div class="pv-beat pv-inv" data-ref="b2">
              <div class="pv-inv-txt">INVERT FLASH</div>
            </div>
            <div class="pv-beat pv-paper" data-ref="b3">
              <div class="pv-paper-txt" data-ref="b3t">COLLAGE<small>EXPLODED CUTOUT</small></div>
              <div class="pv-shard" data-ref="sh1">PART 01</div>
              <div class="pv-shard" data-ref="sh2">PART 02</div>
              <div class="pv-shard" data-ref="sh3">PART 03</div>
              <div class="pv-shard" data-ref="sh4">PART 04</div>
            </div>
          </div>`;
      } else {
        // Universal Kit-Aware High-Craft 60fps Stage (Adapts layout, textures, FX & typography to all 11 Kits!)
        const overlayClass =
          this.kitKey === 'retro' ? 'ov-scanlines' :
          this.kitKey === 'diagrams' ? 'ov-grid' :
          this.kitKey === 'print' ? 'ov-halftone' :
          this.kitKey === 'manga' ? 'ov-speedlines' :
          this.kitKey === 'cinema' ? 'ov-film' :
          this.kitKey === 'painting' ? 'ov-wash' :
          'ov-clean';

        const fontClass =
          this.kitKey === 'retro' || this.kitKey === 'diagrams' ? 'f-mono' :
          this.kitKey === 'print' || this.kitKey === 'crafts' || this.kitKey === 'painting' ? 'f-serif' :
          'f-sans';

        this.container.innerHTML = `
          <div class="pv-root pv-kit ${overlayClass} ${fontClass}" style="--c0:${c0};--c1:${c1};--c2:${c2};--c3:${c3}">
            <div class="pv-kit-bg" data-ref="kbg"></div>
            <div class="pv-kit-top"><span>${sub}</span><span>${fps} FPS</span></div>

            <!-- Animated Kit Visual Hero Element -->
            <div class="pv-kit-stage">
              <div class="pv-kit-orb1" data-ref="orb1"></div>
              <div class="pv-kit-orb2" data-ref="orb2"></div>
              <div class="pv-kit-card" data-ref="kcard">
                <div class="pv-kit-art">${renderStyleMiniCover(s)}</div>
                <div class="pv-kit-title" data-ref="ktitle">${title}</div>
                <div class="pv-kit-sub" data-ref="ksub">BEAT 01 · ABERTURA</div>
              </div>
              <div class="pv-kit-badge" data-ref="kbadge">${esc(s.attributes?.energy_level || 'medium').toUpperCase()}</div>
            </div>

            <!-- Live Progress Accent Bar -->
            <div class="pv-kit-bar"><div class="pv-kit-fill" data-ref="kfill"></div></div>
          </div>`;
      }

      this.dom = {};
      this.container.querySelectorAll('[data-ref]').forEach((el) => {
        this.dom[el.dataset.ref] = el;
      });
    }

    renderFrame(t) {
      if (this.kitKey === 'forensic_spatial') {
        const p = ease.sineInOut(t / this.duration);
        const rot = lerp(28, -24, p);
        const fy = Math.sin(t * 2.1) * 6;
        if (this.dom.phone) this.dom.phone.style.transform = `rotateY(${rot.toFixed(1)}deg) translateY(${fy.toFixed(1)}px)`;
        if (this.dom.shadow) this.dom.shadow.style.transform = `scale(${(1 - fy * 0.01).toFixed(3)})`;
        if (this.dom.feed) this.dom.feed.style.transform = `translateY(${lerp(10, -24, p).toFixed(1)}px)`;
        if (this.dom.pop) this.dom.pop.style.transform = `translateZ(44px) translateY(${(Math.sin(t * 2.5) * 6).toFixed(1)}px)`;
        if (this.dom.s1) this.dom.s1.style.transform = `translateZ(24px) translateY(${(Math.sin(t * 2 + 1) * 7).toFixed(1)}px)`;
        if (this.dom.s2) this.dom.s2.style.transform = `translateZ(30px) translateY(${(Math.cos(t * 2) * 7).toFixed(1)}px)`;
        return;
      }

      if (this.kitKey === 'forensic_industrial') {
        const show = (k, v) => { if (this.dom[k]) this.dom[k].style.opacity = v ? '1' : '0'; };
        const in1 = t < 2.4, in2 = t >= 2.4 && t < 2.75, in3 = t >= 2.75;
        show('b1', in1); show('b2', in2); show('b3', in3);
        if (in1) {
          const p = ease.expoOut(t / 0.45);
          if (this.dom.b1t) this.dom.b1t.style.transform = `translateX(${lerp(-90, 0, p).toFixed(1)}px)`;
          if (this.dom.b1m) this.dom.b1m.style.transform = `scale(${lerp(0.84, 1.04, p).toFixed(3)})`;
          if (this.dom.saber) {
            const sp = ease.clamp01((t - 0.1) / 0.7);
            this.dom.saber.style.transform = `translateX(${lerp(-340, 340, sp)}px) rotate(-32deg)`;
            this.dom.saber.style.opacity = sp < 1 ? String(1 - sp * 0.65) : '0';
          }
        } else if (in3) {
          const p = ease.backOut((t - 2.75) / 0.55);
          if (this.dom.b3t) this.dom.b3t.style.transform = `scale(${lerp(0.65, 1, p).toFixed(3)})`;
          [['sh1', -82, -118, -9], ['sh2', 82, -104, 8], ['sh3', -80, 114, -7], ['sh4', 82, 120, 10]].forEach(([k, x, y, r]) => {
            if (this.dom[k]) this.dom[k].style.transform = `translate(${(x * p).toFixed(1)}px,${(y * p).toFixed(1)}px) rotate(${(r * p).toFixed(1)}deg)`;
          });
        }
        return;
      }

      // Universal Kit-Aware 3-Beat Choreography (0-2s Enter, 2-4s Showcase Motion, 4-6s Impact Outro)
      const beat = t < 2.0 ? 0 : t < 4.0 ? 1 : 2;
      const lt = t - beat * 2.0;
      const isCalm = this.style?.attributes?.energy_level === 'calm';
      const p = isCalm ? ease.sineInOut(lt / 1.4) : beat === 1 ? ease.backOut(lt / 0.55) : ease.expoOut(lt / 0.45);

      if (this.dom.kfill) this.dom.kfill.style.width = `${((t / this.duration) * 100).toFixed(1)}%`;

      if (this.dom.kcard) {
        if (beat === 0) {
          this.dom.kcard.style.transform = `translateY(${lerp(36, 0, p).toFixed(1)}px) scale(${lerp(0.88, 1, p).toFixed(3)})`;
        } else if (beat === 1) {
          const sway = Math.sin(lt * 3.1) * (isCalm ? 4 : 7);
          this.dom.kcard.style.transform = `rotateY(${sway.toFixed(1)}deg) scale(${lerp(1, 1.05, p).toFixed(3)})`;
        } else {
          this.dom.kcard.style.transform = `scale(${lerp(1.08, 0.96, p).toFixed(3)}) translateY(${(Math.sin(lt * 3) * 4).toFixed(1)}px)`;
        }
      }

      if (this.dom.ksub) {
        const labels = ['BEAT 01 · HOOK VISUAL', 'BEAT 02 · DESENVOLVIMENTO', 'BEAT 03 · FECHAMENTO'];
        this.dom.ksub.textContent = labels[beat];
      }

      if (this.dom.orb1) {
        this.dom.orb1.style.transform = `translate(${(Math.cos(t * 1.3) * 28).toFixed(1)}px, ${(Math.sin(t * 1.5) * 24).toFixed(1)}px)`;
      }
      if (this.dom.orb2) {
        this.dom.orb2.style.transform = `translate(${(Math.sin(t * 1.2) * -30).toFixed(1)}px, ${(Math.cos(t * 1.4) * 26).toFixed(1)}px)`;
      }
      if (this.dom.kbadge) {
        this.dom.kbadge.style.transform = `translateY(${(Math.sin(t * 2.8) * 5).toFixed(1)}px)`;
      }
    }
  }

  global.MotionPreviewEngine = MotionPreviewEngine;
  global.renderStyleMiniCover = renderStyleMiniCover;
})(window);
