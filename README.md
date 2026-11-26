# Better Stack — Modern Developer-Tool Frontend

A complete, production-quality frontend for **Better Stack**, a modern observability, uptime monitoring, and logging platform for engineering teams. Built with a dark, premium developer-tool aesthetic inspired by Linear, Vercel, and Raycast.

---

## 🚀 Live Routes

- **Better Stack Landing Page**: [`/better-stack`](http://localhost:3000/better-stack)
- **Alternate Alias**: [`/landing`](http://localhost:3000/landing)
- **ERP Workshop Showroom**: [`/`](http://localhost:3000)

---

## 🎨 Design System & Tokens

### Color Tokens
```css
:root {
  /* Backgrounds */
  --bg-base:        #08080D;  /* Near-black with subtle blue undertone */
  --bg-elevated:    #0E0E16;  /* Cards, panels, dropdowns */
  --bg-subtle:      #14141F;  /* Hover states, inputs */

  /* Borders */
  --border-subtle:  rgba(255, 255, 255, 0.06);
  --border-strong:  rgba(255, 255, 255, 0.12);

  /* Typography */
  --text-primary:   #FFFFFF;
  --text-secondary: #A1A1B5;  /* Soft lavender-gray body */
  --text-muted:     #6B6B80;

  /* Brand Accent */
  --accent:         #5B5BD6;  /* Indigo-violet */
  --accent-hover:   #6E6EE8;
  --accent-text:    #8B8BFF;  /* Links & highlighted text */
  --accent-glow:    rgba(91, 91, 214, 0.35);

  /* Semantic Status */
  --success:        #3DD68C;  /* Operational & up */
  --warning:        #F5A524;  /* Degraded / rate limit */
  --danger:         #F31260;  /* Outage / error */
}
```

### Visual Elements
- **Headline Gradient**: Subtle `linear-gradient(180deg, #FFFFFF, #B8B8D0)` text clip.
- **Button Glow**: Soft indigo-violet outer glow with elevation on hover.
- **Card Highlight**: `inset 0 1px 0 rgba(255, 255, 255, 0.08)` top inner rim.
- **Radial Hero Glow**: Soft `radial-gradient(circle at 50% 30%, rgba(91,91,214,0.22) 0%, transparent 70%)`.

---

## 📐 Page Structure

1. **Navbar** (`Navbar.tsx`):
   - Sticky header with glass backdrop blur (`backdrop-blur-md`).
   - Platform hover dropdown (Logs & Telemetry, Uptime Monitoring, Status Pages).
   - "Sign in" link and primary "Sign up" button with accent glow.
   - Accessible skip-to-content link (`#main-content`).
   - Collapses to a slide-in drawer on mobile (tested at 375px).
2. **Hero Section** (`HeroSection.tsx`):
   - 2.0 release pill with live ping indicator.
   - Giant headline: **"Prevent downtime."**
   - Subheading: **"Better Stack lets you see inside any stack, debug any issue, and resolve any incident."**
   - Single primary CTA ("Sign up for free") + secondary demo link ("Book an enterprise demo →").
   - Interactive tilted dashboard preview with tabbed metrics (Uptime, Telemetry Logs, Incidents).
3. **Social Proof** (`SocialProofSection.tsx`):
   - Caption: **"Relied on by the world's best engineering teams"**.
   - 2-row grayscale logo grid (Decathlon, Brave, Shopify, Airbus, etc.) that brightens on hover.
4. **Feature Section: Logs** (`LogsSection.tsx`):
   - Pill: "Logs".
   - Headline: **"Log everything. Troubleshoot anything."**
   - Feature cards: Log management & Observability dashboards.
   - Interactive live log stream with syntax badges and copyable SQL filter.
   - Testimonial with thin accent left border (Brave Software).
5. **Feature Section: Uptime** (`UptimeSection.tsx`):
   - Alternating layout (image left, copy right).
   - Pill: "Uptime".
   - Headline: **"Resolve downtime faster than ever."**
   - 30-second multi-region checks preview across 16 global nodes.
   - Multi-channel escalation dispatch (SMS, Slack, Teams, Voice).
   - Testimonial (Shopify Merchant Services).
6. **Status Pages** (`StatusPagesSection.tsx`):
   - Centered shield icon, headline: **"Keep your users informed."**
   - Stacked "Status by service" preview with interactive 90-day uptime bars.
   - Hover inspector showing specific day availability and response times.
7. **Final CTA** (`CtaSection.tsx`):
   - Headline: **"Start preventing downtime in 3 minutes."**
   - Accent button with glow + one-click copyable terminal install script.
8. **Footer** (`Footer.tsx`):
   - 4 category link columns (Product, Platform, Resources, Company).
   - Social links (GitHub, X, Discord, LinkedIn).
   - Live operational status indicator ("All systems operational").

---

## ♿ Accessibility (WCAG 2.2 AA)

- Contrast ratio exceeds 4.5:1 on all text layers.
- Keyboard navigation with visible focus rings (`focus-visible:ring-2 focus-visible:ring-[#5B5BD6]`).
- Semantic HTML tags (`header`, `nav`, `main`, `section`, `footer`, `h1`-`h3`).
- Screen reader skip link for instant jump to content.

---

## 📱 Responsive Testing

- **375px (Mobile)**: Full touch targets (min 44px), slide-in mobile navigation drawer, stacked cards, clean typography scaling.
- **768px (Tablet)**: 2-column feature cards and flexible dashboard grid.
- **1024px (Laptop)**: Sticky glass navbar with dropdowns, side-by-side alternating feature sections.
- **1440px (Desktop)**: Max 1200px centered content container with generous 96-128px section spacing.

---

## 🛠️ Getting Started

```bash
# 1. Install dependencies
pnpm install

# 2. Run development server
pnpm dev

# 3. View the Better Stack landing page
open http://localhost:3000/better-stack
```
