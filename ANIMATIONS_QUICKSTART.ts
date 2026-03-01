/**
 * ═══════════════════════════════════════════════════════════════════════════
 * PREMIUM ANIMATIONS & UX QUICKSTART GUIDE
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * This app now includes enterprise-grade animations and UX enhancements.
 * All features are production-ready and optimized for performance.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * ✅ INSTALLED LIBRARIES
 * ═══════════════════════════════════════════════════════════════════════════
 */

// Core Animation Libraries
import Lenis from 'lenis'; // Buttery smooth scrolling
import { motion, AnimatePresence } from 'framer-motion'; // Already installed
import autoAnimate from '@formkit/auto-animate'; // Zero-config list animations
import NProgress from 'nprogress'; // Page loading progress bar

// UI Enhancement Libraries
import Skeleton from 'react-loading-skeleton'; // Premium loading states
import { useInView } from 'react-intersection-observer'; // Scroll-triggered animations
import { Drawer } from 'vaul'; // Smooth bottom sheets/drawers

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * 🎨 AVAILABLE COMPONENTS
 * ═══════════════════════════════════════════════════════════════════════════
 */

// ─── Animation Components ────────────────────────────────────────────────
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { StaggerContainer, StaggerItem } from '@/components/animations/StaggerContainer';
import { PageTransition, FadeTransition, SlideTransition } from '@/components/animations/PageTransition';

// ─── Enhanced UI Components ──────────────────────────────────────────────
import { AnimatedButton } from '@/components/ui/animated-button';
import { AnimatedCard, AnimatedCardGrid, AnimatedCardItem } from '@/components/ui/animated-card';
import { AnimatedLink, AnimatedButtonLink } from '@/components/ui/animated-link';
import { FloatingActionButton, FloatingActionMenu } from '@/components/ui/floating-action-button';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer';

// ─── Loading Components ──────────────────────────────────────────────────
import { SkeletonCard, SkeletonTable, SkeletonForm, SkeletonText } from '@/components/loading/SkeletonCard';
import { ProgressBar } from '@/components/loading/ProgressBar';

// ─── Hooks ───────────────────────────────────────────────────────────────
import { useAutoAnimate } from '@/hooks/useAutoAnimate';

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * 🚀 QUICK USAGE EXAMPLES
 * ═══════════════════════════════════════════════════════════════════════════
 */

// Example 1: Scroll Reveal (fade in when element enters viewport)
export function ScrollRevealExample() {
  return (
    <ScrollReveal direction="up" delay={0.2}>
      <h1>This animates in when scrolled into view</h1>
    </ScrollReveal>
  );
}

// Example 2: Stagger Animation (sequential reveal)
export function StaggerExample() {
  return (
    <StaggerContainer staggerDelay={0.1}>
      <StaggerItem><div>Item 1</div></StaggerItem>
      <StaggerItem><div>Item 2</div></StaggerItem>
      <StaggerItem><div>Item 3</div></StaggerItem>
    </StaggerContainer>
  );
}

// Example 3: Auto-Animate List (automatic smooth transitions)
export function AutoAnimateListExample() {
  const [items, setItems] = React.useState(['A', 'B', 'C']);
  const listRef = useAutoAnimate<HTMLUListElement>();

  return (
    <ul ref={listRef}>
      {items.map(item => <li key={item}>{item}</li>)}
    </ul>
  );
}

// Example 4: Animated Button (hover & tap effects)
export function ButtonExample() {
  return (
    <AnimatedButton variant="default" size="md" isLoading={false}>
      Click Me
    </AnimatedButton>
  );
}

// Example 5: Animated Card (hover glow & scale)
export function CardExample() {
  return (
    <AnimatedCard hoverScale hoverGlow>
      <h3>Card Title</h3>
      <p>Card content with smooth hover effects</p>
    </AnimatedCard>
  );
}

// Example 6: Loading Skeleton (instead of spinners)
export function LoadingExample() {
  const [loading, setLoading] = React.useState(true);

  return loading ? <SkeletonCard count={3} /> : <div>Loaded content</div>;
}

// Example 7: Floating Action Button
export function FABExample() {
  return (
    <FloatingActionButton position="bottom-right" onClick={() => console.log('clicked')}>
      <Plus className="w-6 h-6" />
    </FloatingActionButton>
  );
}

// Example 8: Bottom Drawer
export function DrawerExample() {
  return (
    <Drawer>
      <DrawerTrigger>Open Drawer</DrawerTrigger>
      <DrawerContent>
        <p>Drawer content</p>
      </DrawerContent>
    </Drawer>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * ⚡ GLOBAL FEATURES (Already Active)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * These features work automatically across the entire app:
 *
 * 1. ✅ Lenis Smooth Scrolling - All scrolling is buttery smooth
 * 2. ✅ NProgress Loading Bar - Appears on page navigation
 * 3. ✅ Skeleton Theme - Matches your app's design system
 * 4. ✅ Enhanced Form Inputs - Better focus states, autofill styling
 * 5. ✅ Animated Auth Pages - Login/register have smooth transitions
 * 6. ✅ Container Queries - Responsive components (Tailwind @container)
 */

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * 📝 BEST PRACTICES
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 1. Use ScrollReveal for hero sections, feature cards, CTAs
 * 2. Use StaggerContainer for lists that appear on page load
 * 3. Use useAutoAnimate for dynamic lists (add/remove items)
 * 4. Use AnimatedButton instead of regular Button for primary actions
 * 5. Use SkeletonCard instead of spinners for better UX
 * 6. Use AnimatedCard for dashboard cards, pricing cards, etc.
 * 7. Use Drawer for mobile-friendly modals/settings panels
 * 8. Use FloatingActionButton for primary CTAs (chat, create, etc.)
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 🎯 PERFORMANCE NOTES
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * - All animations use GPU acceleration (transform, opacity)
 * - Lenis uses requestAnimationFrame for smooth 60fps scrolling
 * - Auto-animate has zero overhead when not animating
 * - Skeleton components are lightweight and performant
 * - Motion components only animate what's in viewport
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 📚 FULL EXAMPLES
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * See: apps/web/src/components/examples/AnimatedFeatures.example.tsx
 *
 * This file contains working examples of all animation features.
 * Copy patterns from there to use throughout your app.
 */

import * as React from 'react';
import { Plus } from 'lucide-react';
