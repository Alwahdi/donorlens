import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { VariantPicker } from '../VariantPicker';

describe('VariantPicker', () => {
  it('renders nothing for single variant', () => {
    const { container } = render(
      <VariantPicker variants={['one']} activeIndex={0} onChange={vi.fn()} />
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders A/B/C buttons for 3 variants', () => {
    render(<VariantPicker variants={['a', 'b', 'c']} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByText('A')).toBeDefined();
    expect(screen.getByText('B')).toBeDefined();
    expect(screen.getByText('C')).toBeDefined();
  });

  it('highlights the active variant', () => {
    render(<VariantPicker variants={['a', 'b']} activeIndex={1} onChange={vi.fn()} />);
    expect(screen.getByText('B').className).toContain('bg-primary');
    expect(screen.getByText('A').className).toContain('bg-muted');
  });

  it('calls onChange with the variant index', () => {
    const onChange = vi.fn();
    render(<VariantPicker variants={['a', 'b', 'c']} activeIndex={0} onChange={onChange} />);
    fireEvent.click(screen.getByText('B'));
    expect(onChange).toHaveBeenCalledWith(1);
  });
});
