'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

const navLinks = [
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
];

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-slate-950/80 backdrop-blur-2xl border-b border-white/[0.06] shadow-2xl shadow-black/40'
          : 'bg-transparent'
      }`}
    >
      <nav className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative w-8 h-8">
            <div className="absolute inset-0 rounded-lg bg-indigo-500 opacity-20 blur-md group-hover:opacity-40 transition-opacity" />
            <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center shadow-lg">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="3" fill="white" />
                <path d="M8 2 L8 5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M8 11 L8 14" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M2 8 L5 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M11 8 L14 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <span className="text-white font-bold tracking-[-0.03em] text-[15px]">DonorLens</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                pathname === href
                  ? 'text-white bg-white/[0.08]'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-2">
          <Link
            href="/login"
            className="px-4 py-2 text-sm text-slate-300 hover:text-white font-medium transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="relative group px-4 py-2 text-sm font-semibold text-white rounded-lg overflow-hidden"
          >
            <div className="absolute inset-0 bg-emerald-500 group-hover:bg-emerald-400 transition-colors" />
            <div className="absolute inset-0 shadow-lg shadow-emerald-500/30 group-hover:shadow-emerald-500/50 transition-shadow" />
            <span className="relative">Get started free</span>
          </Link>
        </div>

        {/* Mobile toggle */}
        <button
          onClick={() => setOpen(!open)}
          className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-all"
          aria-label="Toggle menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </nav>

      {/* Mobile dropdown */}
      <div
        className={`md:hidden transition-all duration-300 overflow-hidden ${
          open ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="bg-slate-950/95 backdrop-blur-2xl border-b border-white/[0.06] px-5 pb-5 pt-2 space-y-1">
          {navLinks.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="block px-3 py-2.5 text-slate-300 hover:text-white text-sm font-medium rounded-lg hover:bg-white/[0.05] transition-all"
            >
              {label}
            </Link>
          ))}
          <div className="h-px bg-white/[0.06] my-2" />
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="block px-3 py-2.5 text-slate-400 hover:text-white text-sm rounded-lg hover:bg-white/[0.05] transition-all"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            onClick={() => setOpen(false)}
            className="block px-3 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold rounded-lg text-center transition-colors"
          >
            Get started free
          </Link>
        </div>
      </div>
    </header>
  );
}
