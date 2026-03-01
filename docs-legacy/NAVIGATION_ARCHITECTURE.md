# Navigation Architecture - Enterprise Platform Design

## Overview

This document defines the navigation structure for a multi-app enterprise platform with future scalability in mind.

## Design Philosophy

- **Progressive disclosure**: Show what's relevant, hide complexity
- **Consistent patterns**: Same navigation model across all apps
- **Fast access**: Keyboard shortcuts, command palette, favorites
- **Context awareness**: Breadcrumbs, active states, smart defaults
- **Mobile-first responsive**: Adapts to all screen sizes

---

## 3-Tier Navigation Hierarchy

### Tier 1: Platform Level (Top Bar)

**Purpose**: Global navigation, org switching, cross-app features

```
┌───────────────────────────────────────────────────────────────────┐
│ [DL Logo] [Org ▼] [🔍 Search...] [🔔] [Settings ⚙] [Avatar ▼]   │
└───────────────────────────────────────────────────────────────────┘
```

**Components:**

- **Logo**: Always returns to main dashboard
- **Organization Switcher**: Dropdown for multi-tenant switching
- **Global Search** (Cmd+K):
  - Search across ALL apps/modules
  - "Jump to..." quick navigation
  - Recent items
  - Keyboard-first (type to search, arrows to navigate)
- **Notifications**: Bell icon with badge count
- **Settings**: Platform-wide settings
- **User Menu**: Profile, preferences, logout

**Fixed Height**: 56px - 64px (never collapses)

---

### Tier 2: App Level (Left Sidebar)

**Purpose**: Navigate between apps and within current app

#### Structure:

```
┌────────────────┐
│  APP SWITCHER  │  ← Top section (collapsible to icons)
├────────────────┤
│  🏠 Dashboard  │
│  👥 CRM        │  ← You are here (highlighted)
│  💰 Fundraising│
│  📊 Analytics  │
│  📧 Email      │
│  ⚙️  Settings  │
├────────────────┤
│  CURRENT APP   │  ← Expands when app is active
│  NAVIGATION    │
├────────────────┤
│  📋 Contacts   │  ✓ Current module
│  💳 Donations  │
│  📢 Campaigns  │
│  🏢 Orgs       │
└────────────────┘
```

#### App Groupings (Future):

**Core Apps** (always visible):

- 🏠 **Dashboard** - Home, analytics overview
- 👥 **CRM** - Contacts, Donations, Campaigns, Organizations
- 💰 **Fundraising** - Payments, Recurring, P2P, Events
- 📊 **Analytics** - Reports, Dashboards, Insights
- 📧 **Communications** - Email, SMS, Templates
- ⚙️ **Settings** - Platform admin, integrations, users

**Optional Apps** (feature-flagged):

- 📅 **Events** - Event management, ticketing
- 🤝 **Volunteers** - Volunteer coordination
- 📦 **Inventory** - Merchandise, assets
- 🎓 **Programs** - Program management
- 🔗 **Integrations** - Third-party connections

#### Sidebar Behavior:

- **Expanded** (240px): Full labels, icons
- **Collapsed** (64px): Icons only, tooltips on hover
- **Mobile**: Drawer overlay (hidden by default)
- **Persistence**: User preference saved to localStorage

---

### Tier 3: Module Level (Page Header + Tabs/Filters)

**Purpose**: Navigate within a specific module

```
┌─────────────────────────────────────────────────────────────┐
│ Contacts > All Contacts                    [+ New Contact]  │ ← Breadcrumb + Actions
├─────────────────────────────────────────────────────────────┤
│ [All] [Active] [Archived] [Starred]    [🔍 Search] [Filter] │ ← Tabs + Tools
└─────────────────────────────────────────────────────────────┘
```

**Components:**

- **Breadcrumbs**: Shows hierarchy (App > Module > Page)
- **Primary Actions**: "New", "Import", "Export" (top-right)
- **Tabs/Views**: Different data views
- **Filters & Search**: Module-specific filtering
- **Bulk Actions**: Shown when rows selected

---

## Current Implementation (Phase 1)

### Apps Structure

For initial launch with 4 modules, organize under **CRM App**:

```
Platform Shell
├── Top Bar (Global)
│   ├── Logo
│   ├── Organization Switcher
│   ├── Search (Cmd+K)
│   ├── Notifications
│   └── User Menu
│
└── Sidebar
    ├── App Switcher Section
    │   └── 👥 CRM (only app for now)
    │
    └── CRM Navigation (expanded)
        ├── 🏠 Dashboard
        ├── 📋 Contacts
        ├── 💳 Donations
        ├── 📢 Campaigns
        └── 🏢 Organizations
```

### URL Structure

**Pattern**: `/{orgSlug}/app/{appName}/{module}/{action?}/{id?}`

**Examples:**

```
/acme-nonprofit/app/crm/dashboard
/acme-nonprofit/app/crm/contacts
/acme-nonprofit/app/crm/contacts/new
/acme-nonprofit/app/crm/contacts/123
/acme-nonprofit/app/crm/contacts/123/edit
/acme-nonprofit/app/crm/donations
/acme-nonprofit/app/crm/campaigns/456
```

**Benefits:**

- Organization is always in URL (tenant isolation)
- App name allows future expansion
- RESTful patterns
- Shareable links
- Browser back/forward works naturally

---

## Component Architecture

### 1. Shell Components

```
apps/web/src/layouts/
├── platform-shell.tsx          # Main layout wrapper
├── top-bar/
│   ├── top-bar.tsx            # Global navigation bar
│   ├── org-switcher.tsx       # Multi-tenant selector
│   ├── global-search.tsx      # Cmd+K search
│   ├── notifications.tsx      # Bell icon + dropdown
│   └── user-menu.tsx          # Avatar + dropdown
├── sidebar/
│   ├── sidebar.tsx            # Main sidebar container
│   ├── app-switcher.tsx       # App selection
│   ├── app-nav.tsx            # Current app navigation
│   └── sidebar-item.tsx       # Reusable nav item
└── command-palette/
    └── command-palette.tsx    # Cmd+K quick actions
```

### 2. Page Layout Components

```
packages/ui/src/components/layouts/
├── page-shell.tsx             # Standard page wrapper
├── page-header.tsx            # Breadcrumbs + actions
├── page-tabs.tsx              # Tab navigation
└── page-filters.tsx           # Search + filters
```

---

## Navigation State Management

### Current Route Context

```typescript
interface RouteContext {
  // Tenant
  orgSlug: string;
  orgId: string;

  // App
  currentApp: 'crm' | 'fundraising' | 'analytics' | 'settings';

  // Module
  currentModule: 'contacts' | 'donations' | 'campaigns' | 'organizations';

  // Page
  currentView?: 'list' | 'detail' | 'edit' | 'new';
  currentId?: string;
}
```

### Sidebar State

```typescript
interface SidebarState {
  collapsed: boolean; // User preference
  activeApp: string; // Current app
  activeModule: string; // Current module
  pinnedItems: string[]; // User favorites
}
```

---

## Responsive Behavior

### Desktop (≥1280px)

- Top bar: Full
- Sidebar: Expanded by default (240px)
- Content: Fills remaining space

### Tablet (768px - 1279px)

- Top bar: Full
- Sidebar: Collapsed to icons (64px), expands on hover
- Content: Fills remaining space

### Mobile (<768px)

- Top bar: Condensed (hamburger menu)
- Sidebar: Drawer overlay (hidden by default)
- Content: Full width

---

## Keyboard Shortcuts

### Global

- `Cmd/Ctrl + K`: Command palette (global search)
- `Cmd/Ctrl + /`: Keyboard shortcuts help
- `Cmd/Ctrl + \`: Toggle sidebar
- `G then D`: Go to Dashboard
- `G then C`: Go to Contacts
- `G then O`: Go to Organizations
- `N`: New item (context-aware)
- `Esc`: Close modal/drawer

### Navigation

- `Arrow Up/Down`: Navigate search results
- `Enter`: Select item
- `/`: Focus search input

---

## Command Palette Structure

```typescript
interface CommandPaletteAction {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  keywords: string[]; // For fuzzy search
  action: () => void;
  section: 'navigation' | 'actions' | 'recent';
}
```

**Example Commands:**

- "Go to Contacts" → Navigate to /app/crm/contacts
- "New Contact" → Open create modal
- "Search donations..." → Switch to donations + search
- Recent: "Contact: John Doe" → Jump to detail page

---

## Visual Design Tokens

### Colors

```typescript
const navigation = {
  bg: {
    primary: '#FFFFFF', // Sidebar background
    secondary: '#F9FAFB', // Top bar background
    hover: '#F3F4F6', // Item hover
    active: '#EEF2FF', // Active item
  },
  text: {
    primary: '#111827', // Active text
    secondary: '#6B7280', // Inactive text
    muted: '#9CA3AF', // Disabled text
  },
  border: {
    light: '#E5E7EB', // Dividers
  },
  accent: {
    primary: '#4F46E5', // Active indicator
  },
};
```

### Spacing

- Sidebar width expanded: `240px`
- Sidebar width collapsed: `64px`
- Top bar height: `56px`
- Nav item height: `40px`
- Nav item padding: `12px 16px`

---

## Future Enhancements (Phase 2+)

### 1. Favorites/Pinning

- Users can pin frequently used pages
- Shows at top of sidebar
- Persisted to user preferences

### 2. Recent Items

- Track last 10 visited pages
- Show in command palette
- Quick access dropdown

### 3. Workspaces

- Save custom navigation layouts
- "Fundraising workspace" with specific apps/modules visible
- Switch between workspaces

### 4. Role-based Navigation

- Show/hide apps based on permissions
- "Donor" sees limited view
- "Admin" sees everything

### 5. Customizable Dashboards

- Widget-based home screen
- Drag-and-drop layout
- Per-app dashboards

### 6. Mobile App Navigation

- Bottom tab bar for primary apps
- Native drawer for secondary nav
- Swipe gestures

---

## Implementation Priority

### Phase 1: MVP (Current)

✅ Basic shell with top bar + sidebar
✅ Single app (CRM) with 4 modules
✅ Organization switcher
✅ User menu
✅ Responsive sidebar (collapse/expand)
✅ URL routing

### Phase 2: Enhanced

- Command palette (Cmd+K)
- Notifications system
- Breadcrumbs
- Keyboard shortcuts
- Search within modules

### Phase 3: Advanced

- Multiple apps
- Favorites/pinning
- Recent items
- Role-based visibility
- Custom workspaces

---

## Design References

**Study these for inspiration:**

1. **Linear** - Best-in-class keyboard navigation and command palette
2. **Notion** - Flexible sidebar, workspace switching
3. **Salesforce Lightning** - App launcher, multi-app platform
4. **GitHub** - Global search, context-aware navigation
5. **Vercel Dashboard** - Clean, minimal, fast

**Key Principles from these:**

- Fast keyboard navigation
- Clear visual hierarchy
- Progressive disclosure
- Context awareness
- Minimal chrome, maximum content

---

## Questions to Consider

Before implementation, decide:

1. **Organization Switcher Behavior:**
   - Should switching orgs reload the page?
   - Or soft-switch with React state?
   - (Recommendation: Soft-switch for better UX)

2. **Search Scope:**
   - Global search across all data?
   - Or per-app search?
   - (Recommendation: Both - toggle with filter)

3. **Default Landing Page:**
   - After login, where do users land?
   - Dashboard or last visited page?
   - (Recommendation: Last visited, fallback to dashboard)

4. **Sidebar Persistence:**
   - Remember collapsed/expanded state?
   - Per-device or per-user?
   - (Recommendation: Per-device via localStorage)

5. **Module Icons:**
   - Use emoji or icon library (Lucide, Heroicons)?
   - (Recommendation: Lucide for professional look)

---

## Next Steps

1. **Review & Approve** this architecture
2. **Create wireframes** for key screens
3. **Build shell components** (top bar, sidebar)
4. **Implement routing** with URL structure
5. **Add authentication pages** (login, signup, forgot password)
6. **Build module pages** one by one
7. **Add command palette** (Phase 2)
8. **Polish & test** responsiveness

---

**Status**: 📋 Planning / Awaiting Approval
**Owner**: Architecture Team
**Last Updated**: 2026-02-16
