/**
 * EXAMPLE: How to use the new animation and UI components
 *
 * This file demonstrates all the smooth animation features available in the app.
 * Copy patterns from here to use throughout your application.
 */

'use client';

import { Plus, Settings, Bell } from 'lucide-react';
import { ScrollReveal, StaggerContainer, StaggerItem } from '../animations';
import {
  AnimatedButton,
  AnimatedCard,
  AnimatedCardGrid,
  AnimatedCardItem,
  FloatingActionButton,
  FloatingActionMenu,
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from '../ui';
import { SkeletonCard, SkeletonTable } from '../loading';
import { useAutoAnimate } from '../../hooks/useAutoAnimate';

export function AnimatedFeaturesExample() {
  const [items, setItems] = React.useState(['Item 1', 'Item 2', 'Item 3']);
  const listRef = useAutoAnimate<HTMLUListElement>();
  const [isLoading, setIsLoading] = React.useState(false);

  // Example 1: Scroll Reveal Animation
  const ScrollRevealExample = () => (
    <ScrollReveal direction="up" delay={0.2}>
      <h2 className="text-3xl font-bold">This fades in when scrolled into view</h2>
    </ScrollReveal>
  );

  // Example 2: Stagger Container for Lists
  const StaggerExample = () => (
    <StaggerContainer staggerDelay={0.1}>
      <StaggerItem>
        <p>Item 1 - Appears first</p>
      </StaggerItem>
      <StaggerItem>
        <p>Item 2 - Appears second</p>
      </StaggerItem>
      <StaggerItem>
        <p>Item 3 - Appears third</p>
      </StaggerItem>
    </StaggerContainer>
  );

  // Example 3: Animated Cards
  const AnimatedCardExample = () => (
    <AnimatedCardGrid className="grid-cols-1 md:grid-cols-3">
      <AnimatedCardItem>
        <AnimatedCard>
          <h3 className="font-semibold">Card 1</h3>
          <p>Hover me for smooth scale and glow effect</p>
        </AnimatedCard>
      </AnimatedCardItem>
      <AnimatedCardItem>
        <AnimatedCard>
          <h3 className="font-semibold">Card 2</h3>
          <p>I animate in with a stagger effect</p>
        </AnimatedCard>
      </AnimatedCardItem>
      <AnimatedCardItem>
        <AnimatedCard>
          <h3 className="font-semibold">Card 3</h3>
          <p>All cards have smooth transitions</p>
        </AnimatedCard>
      </AnimatedCardItem>
    </AnimatedCardGrid>
  );

  // Example 4: Auto-Animate List
  const AutoAnimateExample = () => (
    <div>
      <AnimatedButton onClick={() => setItems([...items, `Item ${items.length + 1}`])}>
        Add Item
      </AnimatedButton>

      <ul ref={listRef} className="mt-4 space-y-2">
        {items.map((item, index) => (
          <li key={index} className="bg-card p-4 rounded-lg border">
            {item}
            <button
              onClick={() => setItems(items.filter((_, i) => i !== index))}
              className="ml-4 text-destructive"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  // Example 5: Loading Skeletons
  const SkeletonExample = () => (
    <div>
      <AnimatedButton onClick={() => setIsLoading(!isLoading)}>Toggle Loading</AnimatedButton>

      <div className="mt-4">
        {isLoading ? (
          <SkeletonCard count={3} />
        ) : (
          <div className="space-y-4">
            <AnimatedCard>
              <h3>Real Content 1</h3>
              <p>This content loads smoothly after skeleton</p>
            </AnimatedCard>
            <AnimatedCard>
              <h3>Real Content 2</h3>
              <p>Skeleton provides visual feedback</p>
            </AnimatedCard>
            <AnimatedCard>
              <h3>Real Content 3</h3>
              <p>Creates a premium loading experience</p>
            </AnimatedCard>
          </div>
        )}
      </div>
    </div>
  );

  // Example 6: Floating Action Button
  const FABExample = () => (
    <>
      <FloatingActionButton position="bottom-right">
        <Plus className="w-6 h-6" />
      </FloatingActionButton>

      {/* Or with a menu */}
      <FloatingActionMenu
        trigger={<Plus className="w-6 h-6" />}
        position="bottom-left"
        items={[
          {
            icon: <Settings className="w-5 h-5" />,
            label: 'Settings',
            onClick: () => console.log('Settings'),
          },
          {
            icon: <Bell className="w-5 h-5" />,
            label: 'Notifications',
            onClick: () => console.log('Notifications'),
          },
        ]}
      />
    </>
  );

  // Example 7: Drawer (Bottom Sheet)
  const DrawerExample = () => (
    <Drawer>
      <DrawerTrigger asChild>
        <AnimatedButton>Open Drawer</AnimatedButton>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Smooth Bottom Sheet</DrawerTitle>
          <DrawerDescription>This drawer slides up smoothly from the bottom</DrawerDescription>
        </DrawerHeader>

        <div className="p-4">
          <p>Content goes here...</p>
        </div>

        <DrawerFooter>
          <DrawerClose asChild>
            <AnimatedButton variant="outline">Close</AnimatedButton>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );

  return (
    <div className="space-y-16 p-8">
      <section>
        <h2 className="text-2xl font-bold mb-4">1. Scroll Reveal</h2>
        <ScrollRevealExample />
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">2. Stagger Animation</h2>
        <StaggerExample />
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">3. Animated Cards</h2>
        <AnimatedCardExample />
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">4. Auto-Animate List</h2>
        <AutoAnimateExample />
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">5. Loading Skeletons</h2>
        <SkeletonExample />
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">6. Drawers</h2>
        <DrawerExample />
      </section>

      <FABExample />
    </div>
  );
}

/**
 * USAGE NOTES:
 *
 * 1. Smooth Scrolling - Automatically enabled globally via SmoothScrollProvider
 *
 * 2. Page Loading Bar - Automatically shown on navigation via ProgressBar component
 *
 * 3. Scroll Reveals - Use ScrollReveal component:
 *    <ScrollReveal direction="up" delay={0.2}>Content</ScrollReveal>
 *
 * 4. Stagger Animations - Use StaggerContainer + StaggerItem:
 *    <StaggerContainer><StaggerItem>Item</StaggerItem></StaggerContainer>
 *
 * 5. Auto-Animate Lists - Use useAutoAnimate hook:
 *    const ref = useAutoAnimate<HTMLDivElement>();
 *    return <div ref={ref}>{items}</div>
 *
 * 6. Animated Buttons - Replace Button with AnimatedButton for micro-interactions
 *
 * 7. Animated Cards - Use AnimatedCard for hover effects and glow
 *
 * 8. Loading States - Use Skeleton components instead of spinners
 *
 * 9. Floating Actions - Use FloatingActionButton or FloatingActionMenu
 *
 * 10. Drawers - Use Drawer components for mobile-friendly bottom sheets
 */

import * as React from 'react';
