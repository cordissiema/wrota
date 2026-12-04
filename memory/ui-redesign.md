# WROTA UI Redesign — Luxury Dark Editorial

**Date**: 2026-11-30  
**Status**: Implemented in mockups, ready for integration

## Design Choice
Selected **Option 3: Luxury Dark Editorial** from the 4 design concepts explored.

## Design Characteristics
- **Color Palette**: Deep charcoal/dark gray (`#0a0a0a`, `#1a1a1a`, `#0f0f10`) with warm gold accents (`#b8860b`, `#d4af37`)
- **Typography**: 
  - Headings: Playfair Display (serif, weights 400/700/800)
  - Body: Roboto (sans-serif, weights 300/400/500/700)
- **Layout**: Editorial-style grid with 140px sidebars, generous whitespace
- **Animations**: Subtle hover states, smooth transitions, no glitch effects

## Files Created
Located in `/Users/cordis/.orca/bots/wrota-researcher/web-design-mockups/`:

| File | Description |
|------|-------------|
| `design-detail-3-refined.html` | **Primary refined design** — full 6-page structure |
| `design-detail-3.html` | Original Option 3 mockup |
| `index.html` | Design choice landing page |
| `design-detail-1.html` | Option 1: Minimalist Dark Tech |
| `design-detail-2.html` | Option 2: Neon Cyberpunk |
| `design-detail-4.html` | Option 4: Modern Portfolio |
| `design-detail-5.html` through `design-detail-10.html` | Additional variations |
| `CHOICE-OPTIONS.md` | Documentation of all 4 options with comparison matrix |

## 6-Page Site Structure (from refined design)
1. **Home** (`index.html`) — Hero with large serif typography, gold-accented nav, CTA
2. **Database** (`database.html`) — Substance browser with search/filter
3. **Substance** (`substance.html`) — Individual substance profile page
4. **Sources** (`sources.html`) — Source attribution and methodology
5. **Statistics** (`statistics.html`) — Database stats and coverage metrics
6. **Contact** (`contact.html`) — Contact form and project info

## CSS/JS Architecture
- `css/styles.css` — Shared styles (in progress)
- `js/app.js` — Main application logic (in progress)
- Each page is currently a standalone HTML file with embedded styles

## Integration Notes
- Current WROTA site at `/Users/cordis/Documents/erowid wrota/site/` uses different architecture (vanilla JS + i18n.js)
- New design uses Playfair Display font (Google Fonts import)
- Color variables defined in CSS custom properties
- Responsive: grid collapses on mobile, sidebar content moves to footer

## Next Steps for Integration
1. Extract CSS variables and component styles into shared `css/styles.css`
2. Create `js/app.js` with routing for SPA-like navigation
3. Integrate with existing WROTA data layer (`site/data/substances.json`, `site/data/s/*.json`)
4. Preserve i18n.js internationalization (EN/PL)
5. Maintain casual-friendly copywriting tone from recent updates
6. Deploy to GitHub Pages alongside existing site

## Design Tokens (from refined design)
```css
:root {
  --bg-deep: #0a0a0a;
  --bg-mid: #1a1a1a;
  --bg-surface: #0f0f10;
  --gold-primary: #b8860b;
  --gold-bright: #d4af37;
  --text-primary: #e8e8e8;
  --text-muted: #888;
  --text-accent: #b8860b;
  --border-subtle: rgba(184, 134, 110, 0.15);
  --overlay: rgba(0, 0, 0, 0.6);
  --font-heading: 'Playfair Display', Georgia, serif;
  --font-body: 'Roboto', -apple-system, sans-serif;
}
```

## Rationale for Choice
- Aligns with WROTA's educational/harm-reduction mission (sophisticated, trustworthy)
- Serif headings convey authority and readability for long-form content
- Gold accents provide warmth without being flashy
- Editorial grid handles dense information well (dose tables, interaction charts)
- Timeless aesthetic — won't look dated quickly
- Distinguishes from typical "tech/SaaS" or "cyberpunk" harm-reduction sites