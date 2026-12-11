import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OverlayScrollLockGuard } from '@/components/layout/scroll-lock-guard';
import { acquireBodyScrollLock, useBodyScrollLock } from '@/lib/ui/scroll-lock';

function HookHarness({ locked }: { locked: boolean }) {
  useBodyScrollLock(locked);
  return <div>harness</div>;
}

describe('Viewport Scroll Lock & OverlayScrollLockGuard', () => {
  afterEach(() => {
    document.documentElement.style.overflow = '';
    document.documentElement.style.overscrollBehavior = '';
    delete document.documentElement.dataset.scrollLocked;
    document.body.style.overflow = '';
    document.body.style.overscrollBehavior = '';
    document.body.style.paddingRight = '';
  });

  it('locks both html and body while active and supports nested overlays via ref-counting', () => {
    const releaseOuter = acquireBodyScrollLock();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');
    expect(document.documentElement.dataset.scrollLocked).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.overscrollBehavior).toBe('none');

    const releaseInner = acquireBodyScrollLock();
    releaseInner();
    // Double release is idempotent and keeps outer lock active
    releaseInner();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    releaseOuter();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.documentElement.style.overscrollBehavior).toBe('');
    expect(document.documentElement.dataset.scrollLocked).toBeUndefined();
    expect(document.body.style.overflow).toBe('');
    expect(document.body.style.overscrollBehavior).toBe('');
  });

  it('locks and unlocks via useBodyScrollLock hook', () => {
    const { rerender, unmount } = render(<HookHarness locked={true} />);
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<HookHarness locked={false} />);
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');

    rerender(<HookHarness locked={true} />);
    expect(document.documentElement.style.overflow).toBe('hidden');
    unmount();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('automatically locks scroll via OverlayScrollLockGuard when aria-modal or data-scroll-lock mounts', async () => {
    const { rerender, unmount } = render(
      <>
        <OverlayScrollLockGuard />
        <div>background content</div>
      </>,
    );

    expect(document.documentElement.style.overflow).toBe('');

    rerender(
      <>
        <OverlayScrollLockGuard />
        <div role="dialog" aria-modal="true">
          Modal content
        </div>
      </>,
    );

    await waitFor(() => {
      expect(document.documentElement.style.overflow).toBe('hidden');
      expect(document.body.style.overflow).toBe('hidden');
    });

    rerender(
      <>
        <OverlayScrollLockGuard />
        <aside data-scroll-lock="true">Slide drawer</aside>
      </>,
    );

    expect(document.documentElement.style.overflow).toBe('hidden');

    rerender(
      <>
        <OverlayScrollLockGuard />
        <div>background content</div>
      </>,
    );

    await waitFor(() => {
      expect(document.documentElement.style.overflow).toBe('');
      expect(document.body.style.overflow).toBe('');
    });

    unmount();
  });
});
