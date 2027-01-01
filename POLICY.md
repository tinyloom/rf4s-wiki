# RF4S Wiki — Content & Copyright Policy

Applies to the public wiki repository, its generated data, and the public asset host.

This is an engineering/editorial policy, not legal advice. It is designed to match the
Rune Factory Wiki's *coverage* (every item, recipe, monster, quest, character, and place
has a page) with the smallest reasonable amount of redistributed game expression.

## 1. Guiding principle

- **Publish facts and original writing.** Structured game data (stats, prices, recipes,
  drops, spawn tables, growth times, gift preferences) and our own descriptions are the
  backbone of the wiki.
- **The raw rip stays private.** Raw game files are private local source material, never
  committed to a public repository or deployed to any asset host, bucket, or release.
  No game files, rips, archives, or full-resolution asset packs are offered for download
  anywhere on the site.
- **All game assets are exceptions, not defaults.** Any image/model/string that comes
  from the game must be explicitly allowlisted, web-optimized, and hosted on the separate
  public asset host so it can be removed quickly.
- **No content from Fandom or other fan wikis.** Everything is derived from the private
  local source or written by contributors. Do not copy text, tables, or images from other
  wikis.

## 2. Text

| Content | Handling |
|---|---|
| Names, labels, menu strings, parameter labels | Allowed verbatim (names/short functional labels). |
| Item names, stats, prices, recipes, effects, skill/menu help text | Allowed verbatim — short functional descriptions, as used on existing fan wikis. |
| Quest text, NPC/shop dialogue, event scripts, story prose | Paraphrase or summarize only. Short exact quotes only where wording matters. |
| Original descriptions, guides, explanations | Preferred. Licensed under CC-BY-SA-4.0 (see §6). |
| Raw localization files (`.eng`, `.strings`, etc.) or concatenated dumps of them | Never committed or generated. |

The generator must whitelist fields per data table. It may emit `name`, `description`,
`effects`, and `help` for items, skills, and monsters (short functional text only);
dialogue/quest/NPC text must not be exported into public JSON.

## 3. Visual assets

All public visual assets must be web derivatives, not the original rip files, and must
appear in `assets.manifest.json` (see §5).

**Allowed, subject to allowlist:**

- Small icons (item, crop, monster, equipment, status) at 32–64 px, lossless WebP/PNG
  or carefully scaled with nearest-neighbor for pixel art.
- Character portraits / face art, downscaled to web sizes (e.g. two responsive widths),
  WebP/AVIF.
- Full area maps and minimaps as rendered/stitched display images, two responsive widths.
- Chest / point-of-interest markers as our own overlay: JSON coordinates + our own icons
  and CSS drawn over the map image. No raw `.rf4m` files are served.
- Animated 3D models for a small allowlisted subset: optimized GLB with selected
  animations only, lazy-loaded on the relevant pages.

**Never public:**

- Raw or full-resolution texture files, texture packs, or whole texture folders.
- Cutscene illustrations, UI chrome, title screens, key art, official logos, game fonts
  (use open-licensed web fonts and our own wordmark).
- Raw `.model`, `.bfskl`, `.rf4m`, `.bin`, `.sav`, or script files.
- Bulk exports of the model or animation library.

**3D viewer rules:** export only chosen models and clips, optimize with gltf-transform
(texture resize, prune, resample, compression), serve one GLB per model on the asset
host, and load three.js `AnimationMixer` only on pages that need it.

## 4. Audio, video, music

- **Do not host** voice, music, cutscene videos, or any media from the rip.
- **Prefer official sources** (see `OFFICIAL-SOURCES.md`): link to or embed official
  Marvelous / XSEED / Marvelous Europe videos, store pages, and official social posts.
- **Do not embed unofficial uploads** (YouTube reuploads of OST/voice/cutscenes, fan
  Spotify playlists). If no official source exists — as is the case for the RF4S
  soundtrack — link to the official store/product page instead. Never rip media from
  YouTube, Spotify, or any streaming service.

## 5. Asset governance and takedown resilience

- Game-derived public assets (`game-excerpt`) live on a **separate public asset host**,
  not in the content repository or the site deployment. Original site assets
  (`original`, e.g. the favicon and site mark) and `licensed` assets (e.g. self-hosted
  web fonts) may live in `public/` when listed in `assets.manifest.json`. The content
  repository is the source of truth for pages and data; the asset host URL is
  configurable so files and hosts can move without content edits.
- Every asset is recorded in `assets.manifest.json`:

  ```json
  {
    "id": "item/iron-sword",
    "file": "items/iron-sword-64.webp",
    "source": "iron-sword-icon",
    "status": "game-excerpt",
    "width": 64,
    "height": 64,
    "variants": [{ "w": 32, "file": "items/iron-sword-32.webp" }]
  }
  ```

  Allowed `status` values: `original` (our own art), `licensed` (explicit permission /
  free license), `game-excerpt` (allowlisted low-res excerpt from the game). Any asset
  without a manifest entry fails the build.
- Game-derived assets (`game-excerpt`) must be referenced through the configurable
  public base URL, with a neutral placeholder fallback when an asset is missing or
  removed, so pages still render.
- On a takedown or complaint: remove the file from the asset host and its manifest
  entry, rebuild the site with placeholders, acknowledge receipt, and do not re-add the
  asset.

## 6. Licensing and notice

- **Code** (site, generator scripts): MIT (`LICENSE`).
- **Original wiki text**: CC-BY-SA-4.0 (`LICENSE-CONTENT`). Contributors agree their
  contributions are licensed under these terms.
- **Game-derived data and assets**: excluded from both licenses. Generated game data
  (names, labels, stats, prices, recipes, drops, spawn tables, and other facts derived
  from the game) and game-derived assets remain © Marvelous Inc. / their respective
  owners. No license is granted over them; the manifest marks assets as `game-excerpt`.
- **`NOTICE.md` and site footer**: unofficial fan project; not affiliated with or
  endorsed by Marvelous, XSEED Games, or Marvelous Europe; Rune Factory and its assets
  are trademarks/copyright of Marvelous; rights holders may request removal via the
  contact channel shown on `/takedown/`.
- Do not use official logos or game fonts as site branding; do not name the site so it
  looks official ("Unofficial" in the footer and site description).
- A license or "fair use" note cannot authorize use of assets we do not own. The
  protections here are: facts + original text, a minimal curated asset set, separate
  hosting, and fast removal.

## 7. Contributions

- Pull requests only; all changes reviewed before publishing. No public upload forms or
  arbitrary media uploads.
- Original content or correctly attributed free-licensed content only. No game rips, no
  Fandom text/images, no unauthorized media.
- Every new game-derived asset must add a manifest entry and satisfy §3 limits.
- Do not commit `.eng`, `.strings`, raw `.bin`/`.rf4m`, or raw model/animation files.

## 8. Private source material

- The raw game rip is private local source material. Keep it out of the public
  repository, the public asset host, and any release or bucket.
- Generator scripts read private local source material from their local environment.
  Only derived, allowlisted public data is committed; source binaries are not.
