---
name: archive-org-visual-db
description: >-
  Uses Internet Archive (archive.org) as the primary free Visual Reference, Stock Footage, Vintage Commercials, VJ Loops, and Film Textures database via its public JSON APIs (advancedsearch.php, services/search/v1/scrape, metadata/{id}, download/{id}/{file}). Use whenever searching for video/motion references, public-domain B-roll, analog film grain/dust overlays, retro commercials, CRT/VHS textures, or visual inspiration to feed into design-system-extractor or motion-style-replicator.
---

# Archive.org Visual Reference Database

Treats **Internet Archive (`archive.org`)** as our primary zero-cost, no-API-key visual reference, motion, stock footage, and analog texture database.

## Core Public Endpoints (No Auth Required)

1. **Advanced Search API** (up to 10,000 sorted results):
   `https://archive.org/advancedsearch.php?q=<LUCENE_QUERY>&fl[]=identifier&fl[]=title&fl[]=downloads&fl[]=year&fl[]=licenseurl&sort[]=downloads+desc&rows=20&output=json`
2. **Scraping API** (deep pagination > 10,000 items via cursor):
   `https://archive.org/services/search/v1/scrape?q=<LUCENE_QUERY>`
3. **Item Metadata API** (exact `.mp4` filenames, resolution, duration, license):
   `https://archive.org/metadata/<identifier>`
4. **Direct Asset & Thumbnail URLs**:
   - Video/File: `https://archive.org/download/<identifier>/<filename>`
   - Thumbnail: `https://archive.org/services/img/<identifier>`

## Curated Visual & Motion Collections

| Collection ID | Best For |
| :--- | :--- |
| `prelinger` | 10,500+ public-domain mid-century ads, industrial films, retro motion graphics, raw analog grain/dust |
| `35mmstockfootage` | High-res 35mm film scans, newsreels, authentic analog film textures & light leaks |
| `ctvc` | Classic TV commercials (1950s–1980s), retro typography, product shots, quirky pacing |
| `ANALOG_RECYCLING_VJ_LOOPS` | Analog video synthesis, CRT feedback, abstract VJ loops & glitch art |
| `stock_footage` / `opensource_movies` | General B-roll, modern open-license video clips & backgrounds |

## CLI Helper Script

Use [archive_search.js](./scripts/archive_search.js) directly:

```powershell
# Search curated collections or keywords
node ".agents/skills/archive-org-visual-db/scripts/archive_search.js" --collection prelinger --q "commercial" --rows 10

# Inspect an item to get direct MP4 download URL, duration, resolution & license
node ".agents/skills/archive-org-visual-db/scripts/archive_search.js" --info AboutBan1935
```

## Pipeline Integration
1. Search & shortlist references with `archive_search.js`.
2. Always check `licenseurl` (`publicdomain` / `creativecommons.org/publicdomain/zero` / `by`) before commercial use.
3. Pass the resolved `https://archive.org/download/<id>/<file.mp4>` URL straight into **`design-system-extractor`** (`resolve_media.js` → `extract_video_ds.js`) or into **Motion Studio (`+ Novo Modelo`)** to compile a new Style Pack!
