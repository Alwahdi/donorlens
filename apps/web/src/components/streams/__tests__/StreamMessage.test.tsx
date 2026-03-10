import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StreamMessage } from '../StreamMessage';
import type { ChatMessage } from '@/hooks/useStreamChat';

describe('StreamMessage', () => {
  it('renders user message as plain text', () => {
    const message: ChatMessage = { id: 'u1', role: 'user', content: 'Hello there' };
    render(<StreamMessage message={message} />);
    expect(screen.getByText('Hello there')).toBeInTheDocument();
  });

  it('renders assistant message with markdown (bold)', () => {
    const message: ChatMessage = { id: 'a1', role: 'assistant', content: 'This is **bold** text' };
    const { container } = render(<StreamMessage message={message} />);
    const strong = container.querySelector('strong');
    expect(strong).not.toBeNull();
    expect(strong?.textContent).toBe('bold');
  });

  it('renders assistant message with inline code', () => {
    const message: ChatMessage = {
      id: 'a2',
      role: 'assistant',
      content: 'Use `getUser()` to fetch',
    };
    const { container } = render(<StreamMessage message={message} />);
    const code = container.querySelector('code');
    expect(code).not.toBeNull();
    expect(code?.textContent).toBe('getUser()');
  });

  it('renders line breaks in assistant messages', () => {
    const message: ChatMessage = { id: 'a3', role: 'assistant', content: 'Line one\nLine two' };
    const { container } = render(<StreamMessage message={message} />);
    expect(container.querySelectorAll('br').length).toBeGreaterThanOrEqual(1);
  });

  it('user message uses whitespace-pre-wrap (no HTML)', () => {
    const message: ChatMessage = { id: 'u2', role: 'user', content: 'No **bold** here' };
    const { container } = render(<StreamMessage message={message} />);
    expect(container.querySelector('strong')).toBeNull();
    expect(screen.getByText('No **bold** here')).toBeInTheDocument();
  });

  it('renders tool chips for assistant messages', () => {
    const message: ChatMessage = {
      id: 'a4',
      role: 'assistant',
      content: 'Found 3 contacts',
      toolCalls: [
        { id: 'tc1', name: 'search_contacts', label: 'Searching donors', status: 'done' },
      ],
    };
    render(<StreamMessage message={message} />);
    expect(screen.getByText('Searching donors')).toBeInTheDocument();
  });

  it('does not render tool chips for user messages', () => {
    const message: ChatMessage = {
      id: 'u3',
      role: 'user',
      content: 'Search for donors',
      toolCalls: [
        { id: 'tc2', name: 'search_contacts', label: 'Searching donors', status: 'done' },
      ],
    };
    render(<StreamMessage message={message} />);
    expect(screen.queryByText('Searching donors')).not.toBeInTheDocument();
  });

  it('does not render bubble when content is empty', () => {
    const message: ChatMessage = { id: 'a5', role: 'assistant', content: '' };
    const { container } = render(<StreamMessage message={message} />);
    expect(container.querySelectorAll('.rounded-2xl').length).toBe(0);
  });

  it('renders multiple tool calls', () => {
    const message: ChatMessage = {
      id: 'a6',
      role: 'assistant',
      content: 'Here are insights',
      toolCalls: [
        { id: 'tc1', name: 'search_contacts', label: 'Searching donors', status: 'done' },
        { id: 'tc2', name: 'get_donor_insights', label: 'Analyzing donor', status: 'done' },
      ],
    };
    render(<StreamMessage message={message} />);
    expect(screen.getByText('Searching donors')).toBeInTheDocument();
    expect(screen.getByText('Analyzing donor')).toBeInTheDocument();
  });
});
