import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { savePending } from '@/lib/platform/pending';
import { App } from './App';

describe('popup shell', () => {
  beforeEach(() => fakeBrowser.reset());

  it('shows the empty state when nothing is pending', async () => {
    render(<App />);
    expect(await screen.findByText(/No capture yet/)).toBeInTheDocument();
  });

  it('renders a pending capture as plain text', async () => {
    await savePending({
      id: 'x',
      kind: 'text',
      capturedAt: Date.now(),
      origin: 'context-menu',
      source: { url: 'https://example.com/', title: 'Ex' },
      text: '<img src=x onerror=alert(1)> ✨',
    });
    render(<App />);
    const node = await screen.findByTestId('captured-text');
    expect(node.textContent).toBe('<img src=x onerror=alert(1)> ✨');
    expect(node.querySelector('img')).toBeNull();
  });
});
