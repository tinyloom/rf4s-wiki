# DESIGN.md: RF4S Wiki

## Direction

**The Selphia town almanac**, made for Rune Factory 4 Special: the book a new Prince or
Princess would keep in the castle while running the town. Warm parchment, leafy header
gradient, gold trim, and clear answers first. It uses Starlight as the framework with a
custom theme.

Signature element: the **season strip** (Spring, Summer, Autumn, Winter) on crops, fish,
events and birthdays. The site mark is an original rune seed: a gold diamond holding a
sharp **4** and a zigzag rune, with a two-leaf sprout on a deep-teal tile. The 4 and the
rune are original geometric glyphs, not traces of game runes. The same SVG is the header
mark and the favicon. Draw original art; never trace the game's UI or runes.

Season tokens and element icons pair original CSS/SVG glyphs with a text label; the site
mark is original SVG. None are copies or tracings of the game's HUD art. Revisit if the
asset policy changes.

Voice: plain and friendly, using game terms (Prince Points, Rune Points, Order) exactly
as the game writes them.

## Colour tokens

Parchment and deep teal form the base, green and gold the structure. Source: an
approximate palette chosen for the theme, not extracted from game assets. Dark mode and
body ink are derived.

| Token    | Use                                       | Light     | Dark      |
| -------- | ----------------------------------------- | --------- | --------- |
| `bg`     | Page                                      | `#F6EED6` | `#092128` |
| `paper`  | Cards, tables, nav                        | `#FFFDF4` | `#10323A` |
| `paper2` | Alt surface                               | `#FDF7E7` | `#0D2B32` |
| `text`   | Body                                      | `#243024` | `#FFF7E3` |
| `muted`  | Secondary text                            | `#696B57` | `#B6CEC8` |
| `border` | Dividers                                  | `#D8CFA9` | `#295058` |
| `teal`   | Headings                                  | `#0B5154` | `#82D9D6` |
| `forest` | Links, active state                       | `#216041` | `#A8DB87` |
| `gold`   | Trim under header and titles, never text  | `#CDBA40` | `#E4C85A` |
| `gold-bright` | Header border / bright accent        | `#FFDB69` | `#FFDB69` |
| `surface` | Element chip / neutral chip surface  | `var(--paper)` | `var(--paper)` |
| `header-text` | Header brand text                 | `#FFFBE9` | `#FFFBE9` |
| `header-muted` | Header muted icons/text           | `#FFF8D6` | `#FFF8D6` |
| `shadow-card` | Card / callout shadow             | `0 10px 24px -18px rgba(11,81,84,.5)` | `0 10px 24px -18px rgba(0,0,0,.7)` |

```css
:root, :root[data-theme='dark'] {
  --bg:#092128; --paper:#10323A; --paper2:#0D2B32; --text:#FFF7E3; --muted:#B6CEC8;
  --border:#295058; --teal:#82D9D6; --forest:#A8DB87; --gold:#E4C85A; --gold-bright:#FFDB69;
  --pink:#FF8BA0; --danger:#FF8A9B; --caution:#F0B36A;
}
:root[data-theme='light'] {
  --bg:#F6EED6; --paper:#FFFDF4; --paper2:#FDF7E7; --text:#243024; --muted:#696B57;
  --border:#D8CFA9; --teal:#0B5154; --forest:#216041; --gold:#CDBA40; --gold-bright:#FFDB69;
  --pink:#F7657D; --danger:#C92F56; --caution:#9A6420;
}
:root {
  --header-bg: linear-gradient(270deg, #0A3F36 0%, #1B5C3A 50%, #356F2C 75%, #3E7A2A 100%);
  --header-title-backing: rgba(4, 28, 26, 0.20);
}
header.header { background: var(--header-bg); border-bottom: 4px solid var(--gold-bright); }
header .site-title { background: var(--header-title-backing); }
:root, :root[data-theme] {
  --sl-color-white:var(--text); --sl-color-black:var(--bg);
  --sl-color-gray-1:var(--text); --sl-color-gray-2:var(--text);
  --sl-color-gray-3:var(--muted); --sl-color-gray-4:var(--muted);
  --sl-color-gray-5:var(--border); --sl-color-gray-6:var(--paper2);
  --sl-color-gray-7:var(--paper);
  --sl-color-accent:var(--forest); --sl-color-accent-high:var(--teal);
  --sl-color-text:var(--text); --sl-color-text-accent:var(--forest);
  --sl-color-bg:var(--bg); --sl-color-bg-sidebar:color-mix(in srgb,var(--paper2) 72%,var(--bg));
  --sl-font:'Nunito Sans',sans-serif; --sl-line-height:1.55;
  --sl-text-sm:0.875rem; --sl-text-base:1rem; --sl-text-xl:1.25rem;
  --sl-text-h1:1.875rem; --sl-text-h2:1.5rem; --sl-text-h3:1.25rem;
}
@media (min-width:50em) { :root, :root[data-theme] { --sl-text-h1:2.375rem; } }
h1, h2, h3, h4, h5, h6 { font-family:'Bitter',serif; }
```

Supporting tokens in `src/styles/theme.css` cover the header band (`header-bg`,
`header-title-backing`, `header-divider`, `header-hover-border`, `header-hover-text`),
the page grain (`body-grain-dot`), season chips (`season-border`), and the mobile TOC
popover shadow (`shadow-popover`). Raw colour values stay inside token definitions.

The full Starlight variable mapping, asides, sidebar, search, and table rules live in
`src/styles/theme.css`.

Implemented in `src/styles/theme.css` and loaded through `customCss` in `astro.config.mjs`.

### Seasons

Accents only (strip, badges, tabs), never page themes. Always add a text label.

| Season | Fill      | Soft background (light mode) |
| ------ | --------- | ---------------------------- |
| Spring | `#EF7498` | `#F9E0EC`                    |
| Summer | `#7CC5FA` | `#F9E9D3`                    |
| Autumn | `#E79D58` | `#ECF0DA`                    |
| Winter | `#B3BAFA` | `#E1F3FB`                    |

Fills keep the same hue in both themes; chips use `#22332B` text on light and `text` on
dark. Dark soft backgrounds are `#3A2B3B`, `#243A43`, `#3D3229`, `#29304A` for spring,
summer, autumn, and winter. Hearts (love points, gifts) always sit beside a text label.
Use `#F7657D` on light and `#FF8BA0` on dark.

Input and control borders use `muted`; `border` is for dividers only.

## Type

- Headings: **Bitter**, 600. Body and UI: **Nunito Sans**, 400 and 700. Self-hosted as two
  Latin woff2 subsets in `public/fonts/` with `font-display: swap` and `serif`/`sans-serif`
  fallbacks; see `NOTICE.md` for the font licenses.
- Scale: 14, 16, 20, 24, 30, 38px (mapped to `--sl-text-*` above). Body 16px, line height
  1.55. Headings 1.15.
- Sentence case. Tabular numerals for stats and prices.

## Space and shape

- Spacing: 4, 8, 12, 16, 24, 32, 48px.
- Content column stays 45rem. Data tables may break out to 60rem in their own wrapper,
  only where space allows; otherwise they scroll.
- Radius: 6px controls, 10px cards, 999px chips. Borders 1px; cards and callouts use a soft
  shadow, with no heavy elevation elsewhere.

## Components

The sections below describe the target wiki design. The current build ships the site
shell (header, theme switch, sidebar, search, table of contents, footer, 404) and the
landing, About, and Takedown pages. Grouped wiki navigation, data pages, filters,
InfoBox, and SeasonStrip are staged for when the first datasets land.

| Component | Direction |
| --- | --- |
| Header | Leafy left-to-right gradient, gold bottom trim, rune-seed mark + wiki name with translucent title backing, wide search, theme switch. Sticky, flat. |
| Sidebar | Grouped by Items, Farming, Monsters, Characters, Maps, Guides. Active link: forest text, tinted background, and left bar. |
| Home | Short intro, categories with counts, and the unofficial project callout. No hero banner or search-shortcut hint. |
| Search | `Ctrl K`. Results grouped by type, with icon and one key fact. |
| Entity header | Name, type chip, one-line summary, season strip if seasonal. |
| Info box | Card inside the content column, floated right on desktop, above the body on mobile. Never a third rail. |
| Data table | Sticky header, sortable, numbers right-aligned, horizontal scroll on mobile. |
| Filters | Chips above the table, with result count and "Clear filters". |
| Recipe | Ingredients with quantities as links, then station and level. |
| Character | Portrait, birthday, loved and liked gifts first. Story details collapsed as spoilers. |
| Map | Pan and zoom, toggleable markers, plus a text list of the same points. |
| Callout | Tip, Spoiler, Unverified. Icon and text label, never colour alone. |
| Buttons | One filled accent button per view; others outlined. |
| Empty state | Say what's missing and offer the next step: "No items match. Clear filters." |
| Footer | Unofficial fan project notice, Marvelous/XSEED/Marvelous Europe disclaimer, copyright, and takedown link. |

### Icons and icon buttons

- Render every icon through `src/components/Icon.astro`. It delegates built-in names to Starlight's `Icon` set and keeps the few original project glyphs (`leaf`, `sidebar`) in one map. Do not add inline `<svg>` markup to page components or content.
- Header menu buttons share `.icon-button` (44px, paper fill, 1px border, 6px radius, forest hover/open state). Starlight's generated `.sl-menu-button` is grouped into the same rule so custom and Starlight controls cannot drift. The compact TOC `Hide sidebar` toggle keeps its own 34px visual style so it matches the TOC bar, with a 44px hit area.
- SiteTitle uses the original site mark from `/favicon.svg`; keep one asset rather than inlining a second copy.

## Rune Factory 4 Special pages (planned)

| Page | Lead with | Then |
| --- | --- | --- |
| Crops | Season strip, growth days, sell price | Seed source, soil and level notes, recipes using it |
| Forging, crafting, chemistry, cooking | Station, skill level, ingredients | Result stats, upgrade and inheritance notes |
| Monsters | Location, element weakness, tame item | Drops, produce when tamed |
| Townspeople | Birthday, loved and liked gifts | Schedule, requests; story in spoiler blocks |
| Marriage candidates | Gifts and unlock requirements | Events, collapsed as spoilers |
| Orders | Prince Point cost, unlock condition | What it changes |
| Dungeons | Recommended level, boss weakness | Map, chests, gathering points |
| Festivals | Date and season | How to enter, rewards |

Element chips (Fire, Water, Earth, Wind, Light, Dark, Love) are neutral (`surface` fill,
`muted` border), told apart by text label and original icon. Mark unverified values, and
note differences between the original and Special.

## Responsive layout

Design for mobile first. Breakpoints follow Starlight.

| Element | Mobile (under 50rem) | Tablet (50 to 72rem) | Desktop (72rem and up) |
| --- | --- | --- | --- |
| Sidebar | Menu drawer | Fixed | Fixed |
| Table of contents | Collapsed at top | Collapsed at top | Right column |
| Info box | Above body, full width | Above body | Card floated inside content column |
| Data table | Scrolls sideways, name column stays | Same | Full table |
| Category list | 1 column | 2 columns | Up to 3 columns (auto-fit) |
| Filters | Scrollable chip row | Wrapped chips | Wrapped chips |
| H1 size | 30px | 38px | 38px |
| Page padding | 16px | 24px | 24px |

The season strip stays one row where it fits; if labels don't fit, let it wrap to two
rows and keep full names.

## Accessibility and motion

- Text contrast at least 4.5:1; check both themes.
- Visible 2px `teal` focus ring on paper and background surfaces; `gold-bright` over the
  green header gradient. Touch targets 44px; inline prose links are exempt.
- Motion only in response to an action, under 150ms; respect `prefers-reduced-motion`.

## Rules for the agent

1. Use tokens, never raw colours in components.
2. Reuse Starlight components first.
3. Test at 360px and desktop, in both themes.
4. No ads, copied game UI, or unlisted assets; see [POLICY.md](POLICY.md).
5. Header text backing may include or exclude the icon; the Turnip-style info box header uses the same gradient and backing.
