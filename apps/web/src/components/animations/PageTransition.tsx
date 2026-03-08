'use client';

import { ReactNode } from 'react';

interface PageTransitionProps {
  children: ReactNode;
}

export function PageTransition({ children }: PageTransitionProps) {
  return <>{children}</>;
}

export function FadeTransition({ children }: PageTransitionProps) {
  return <>{children}</>;
}

export function SlideTransition({ children }: PageTransitionProps) {
  return <>{children}</>;
}

export function ScaleTransition({ children }: PageTransitionProps) {
  return <>{children}</>;
}
