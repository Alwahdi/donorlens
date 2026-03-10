import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ToneSelector } from '../ToneSelector';

describe('ToneSelector', () => {
  const tones = ['professional', 'warm', 'casual'] as const;

  it('renders all tone buttons', () => {
    render(<ToneSelector tones={[...tones]} value="professional" onChange={vi.fn()} />);
    expect(screen.getByText('Professional')).toBeDefined();
    expect(screen.getByText('Warm')).toBeDefined();
    expect(screen.getByText('Casual')).toBeDefined();
  });

  it('highlights the active tone', () => {
    render(<ToneSelector tones={[...tones]} value="warm" onChange={vi.fn()} />);
    const warmBtn = screen.getByText('Warm');
    expect(warmBtn.className).toContain('bg-primary');
    const proBtn = screen.getByText('Professional');
    expect(proBtn.className).toContain('bg-muted');
  });

  it('calls onChange when clicking a tone', () => {
    const onChange = vi.fn();
    render(<ToneSelector tones={[...tones]} value="professional" onChange={onChange} />);
    fireEvent.click(screen.getByText('Casual'));
    expect(onChange).toHaveBeenCalledWith('casual');
  });
});
