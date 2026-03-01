# 🎨 AI-Native CRM Design System

**Clean. Minimal. Smooth. Soft. Wow.**

Inspired by Linear, Vercel, and Stripe - this design system prioritizes clarity, sophistication, and modern aesthetics.

---

## 🎯 Design Principles

1. **Minimal & Clean** - Less is more. Every element serves a purpose.
2. **Soft & Smooth** - Gentle shadows, subtle transitions, refined colors.
3. **Professional** - Sophisticated palette, not flashy or "gamey".
4. **Accessible** - High contrast, clear hierarchy, keyboard-friendly.
5. **Consistent** - Predictable patterns across all interfaces.

---

## 🎨 Color Palette

### Light Mode

- **Background**: Pure white (`#FFFFFF`)
- **Foreground**: Near black (`#1A1A1A`)
- **Primary**: Refined blue (`#3B82F6`) - professional, not loud
- **Accent**: Soft indigo (`#8B5CF6`) - subtle sophistication
- **Muted**: Soft gray (`#F5F5F5`) - gentle backgrounds

### Dark Mode

- **Background**: Deep neutral (`#0A0A0A`) - true dark, not navy
- **Foreground**: Crisp white (`#FAFAFA`)
- **Primary**: Balanced blue (`#60A5FA`) - visible but not harsh
- **Accent**: Soft purple (`#A78BFA`)
- **Muted**: Subtle gray (`#282828`)

### Semantic Colors

- **Success**: `#10B981` (Emerald) - balanced, professional
- **Warning**: `#F59E0B` (Amber) - clear but not alarming
- **Destructive**: `#EF4444` (Red) - clear danger signal
- **Info**: `#0EA5E9` (Sky) - informative, calm

---

## ✨ Shadows

**Philosophy**: Soft, layered, subtle depth - no harsh edges.

```css
/* Extra Small */
--shadow-xs: 0 1px 2px 0 rgb(0 0 0 / 0.03);

/* Small - Default cards */
--shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);

/* Medium - Hover states */
--shadow-md: 0 2px 4px -1px rgb(0 0 0 / 0.06), 0 4px 6px -1px rgb(0 0 0 / 0.03);

/* Large - Modals, popovers */
--shadow-lg: 0 4px 6px -2px rgb(0 0 0 / 0.05), 0 10px 15px -3px rgb(0 0 0 / 0.04);

/* Extra Large - Drawers */
--shadow-xl: 0 10px 25px -5px rgb(0 0 0 / 0.06), 0 20px 40px -10px rgb(0 0 0 / 0.04);

/* Glow - Interactive elements */
--shadow-glow:
  0 0 0 1px rgb(0 0 0 / 0.05), 0 4px 8px rgb(0 0 0 / 0.04), 0 16px 24px rgb(0 0 0 / 0.04);
```

---

## 📐 Spacing Scale

Based on 4px grid for mathematical harmony:

```
xs:  0.125rem (2px)
sm:  0.375rem (6px)
md:  0.5rem   (8px)
lg:  0.75rem  (12px)
xl:  1rem     (16px)
2xl: 1.5rem   (24px)
3xl: 2rem     (32px)
4xl: 3rem     (48px)
```

---

## 🔤 Typography

**Font Family**: Inter (system fallback: -apple-system, BlinkMacSystemFont)

### Scale

```
xs:   0.75rem   (12px)
sm:   0.875rem  (14px)
base: 0.9375rem (15px) - Slightly larger for readability
lg:   1.0625rem (17px)
xl:   1.25rem   (20px)
2xl:  1.5rem    (24px)
3xl:  1.875rem  (30px)
4xl:  2.25rem   (36px)
```

### Weights

- **Normal**: 400 - Body text
- **Medium**: 500 - Subheadings, labels
- **Semibold**: 600 - Headings
- **Bold**: 700 - Major headings

---

## 🎭 Border Radius

Softer, more rounded for modern feel:

```
sm:  0.375rem (6px)  - Small elements
md:  0.5rem   (8px)  - Default
lg:  0.75rem  (12px) - Cards
xl:  1rem     (16px) - Large containers
2xl: 1.5rem   (24px) - Modals
```

---

## ⚡ Transitions

Fast, snappy, purposeful:

```
--duration-fast:   100ms - Hover states
--duration-normal: 150ms - Default
--duration-slow:   200ms - Layout changes
```

**Easing**: `cubic-bezier(0.33, 1, 0.68, 1)` - Smooth ease-out

---

## 📊 Charts (Recharts)

**Why Recharts over Tremor:**

- More flexible and customizable
- Better TypeScript support
- Cleaner, modern aesthetic
- Integrates perfectly with shadcn/ui
- Used by top companies (Vercel, etc.)

### Chart Colors

```js
const chartColors = {
  primary: '#3B82F6',
  secondary: '#8B5CF6',
  tertiary: '#10B981',
  quaternary: '#F59E0B',
  quinary: '#EF4444',
};
```

---

## 🎯 Component Patterns

### Cards

```tsx
<div className="rounded-lg border bg-card p-6 shadow-sm">{/* Clean, minimal card */}</div>
```

### Buttons

- **Primary**: Solid background, clear CTAs
- **Secondary**: Subtle background, less emphasis
- **Ghost**: Transparent, icon buttons
- **Outline**: Border only, minimal footprint

### Data Tables

- Clean headers with subtle borders
- Hover states for rows
- Skeleton loading (no spinners!)
- Empty states with helpful CTAs

---

## 🚀 Best Practices

1. **Use shadows sparingly** - Default to `shadow-sm`, only elevate on interaction
2. **Prefer borders over shadows** for static elements
3. **Keep animations subtle** - 150-200ms, ease-out
4. **White space is your friend** - Don't cram elements
5. **Consistency > Creativity** - Follow established patterns
6. **Test in both modes** - Light and dark should feel equally polished

---

## 📦 Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS 3.4
- **Components**: shadcn/ui
- **Charts**: Recharts
- **Animations**: Framer Motion
- **Forms**: React Hook Form + Zod
- **Tables**: TanStack Table

---

## 🎨 Quick Reference

```css
/* Layout */
max-width: 1280px;
padding: 1.5rem; /* 24px */
gap: 1.5rem; /* 24px between major sections */

/* Cards */
border-radius: 0.75rem;
padding: 1.5rem;
box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);

/* Buttons */
height: 2.5rem; /* 40px */
padding: 0 1rem;
border-radius: 0.5rem;

/* Inputs */
height: 2.5rem;
border-radius: 0.5rem;
border: 1px solid hsl(var(--border));
```

---

Built with ❤️ for AI-native experiences.
