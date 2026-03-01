'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import NProgress from 'nprogress';
import { motion } from 'framer-motion';
import { cn } from '@dl/ui/lib/utils';

interface AnimatedLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  prefetch?: boolean;
}

export function AnimatedLink({ href, children, className, prefetch = true }: AnimatedLinkProps) {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    NProgress.start();
    router.push(href);
  };

  return (
    <Link
      href={href}
      onClick={handleClick}
      prefetch={prefetch}
      className={cn('transition-colors hover:text-primary', className)}
    >
      {children}
    </Link>
  );
}

export function AnimatedButtonLink({ href, children, className }: AnimatedLinkProps) {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    NProgress.start();
    router.push(href);
  };

  return (
    <motion.button
      onClick={handleClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        'inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium transition-colors hover:bg-primary/90',
        className
      )}
    >
      {children}
    </motion.button>
  );
}
