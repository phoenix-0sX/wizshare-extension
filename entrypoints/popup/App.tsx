import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import type { Capture } from '@/lib/model/capture';
import { consumePending, PENDING_KEY } from '@/lib/platform/pending';

// M1 shell. The real state machine (loading/ready/empty/unsupported/delivering/
// success/failure) arrives in M2-6. This only proves the hand-off (spike A).
export function App() {
  const [capture, setCapture] = useState<Capture | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      consumePending().then((c) => {
        if (!active) return;
        if (c) setCapture(c);
        setLoaded(true);
      });
    void load();
    // Safeguard: the capture may be saved a moment after the popup opens.
    const onChange = (changes: Record<string, unknown>) => {
      if (PENDING_KEY in changes) void load();
    };
    browser.storage.session.onChanged.addListener(onChange);
    return () => {
      active = false;
      browser.storage.session.onChanged.removeListener(onChange);
    };
  }, []);

  return (
    <main className="p-4">
      <h1 className="text-lg font-semibold">WizShare</h1>
      <p className="text-sm">Your magic shortcut for sharing.</p>
      <section aria-live="polite" className="mt-3 text-sm" data-testid="status">
        {!loaded && <p>Loading…</p>}
        {loaded && !capture && <p>No capture yet. Select text, then use the context menu.</p>}
        {capture && (
          <div>
            <p className="font-medium">Captured from {capture.origin}</p>
            <pre className="mt-1 whitespace-pre-wrap break-words" data-testid="captured-text">
              {capture.text}
            </pre>
            <p className="mt-1 break-all" data-testid="captured-source">
              {capture.source.title} · {capture.source.url}
            </p>
          </div>
        )}
      </section>
      <button
        type="button"
        className="mt-3 rounded bg-primary-strong px-3 py-1.5 text-sm font-medium text-white"
      >
        Token check
      </button>
    </main>
  );
}
