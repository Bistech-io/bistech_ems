'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type TouchEvent,
} from 'react';
import { animate, useMotionValue, type MotionValue } from 'framer-motion';
import { SMOOTH_EASE_IN_OUT } from './motion';
import { useBodyScrollLock } from './scroll-lock';

const activeDrawers = new Map<string, number>();
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): number {
  let maxOffset = 0;
  for (const width of activeDrawers.values()) {
    if (width > maxOffset) {
      maxOffset = width;
    }
  }
  return maxOffset;
}

function getServerSnapshot(): number {
  return 0;
}

/**
 * Registers a right-side slide-over drawer while open so floating bottom-right
 * controls (e.g. the feedback button) smoothly shift left alongside the drawer.
 */
export function useRegisterRightDrawer(isOpen: boolean, widthPx: number): void {
  const id = useId();
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) {
      if (activeDrawers.delete(id)) {
        emitChange();
      }
      return;
    }

    activeDrawers.set(id, widthPx);
    emitChange();

    return () => {
      if (activeDrawers.delete(id)) {
        emitChange();
      }
    };
  }, [id, isOpen, widthPx]);
}

/**
 * Returns the widest currently open right-side drawer width in pixels (0 when none open).
 */
export function useRightDrawerOffset(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const SWIPE_DEADZONE_PX = 10;
const SWIPE_CLOSE_DISTANCE_PX = 84;
const SWIPE_FLICK_MIN_DISTANCE_PX = 42;
const SWIPE_FLICK_VELOCITY_PX_PER_MS = 0.45;
const EDGE_SWIPE_ZONE_PX = 32;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function hasHorizontalScrollLeft(
  target: EventTarget | null,
  boundary: HTMLElement | null,
): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    if (node.scrollWidth > node.clientWidth + 2 && node.scrollLeft > 0) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

export interface SwipeRightToCloseBindings {
  x: MotionValue<number | string>;
  onTouchStart: (event: TouchEvent<HTMLElement>) => void;
  onTouchMove: (event: TouchEvent<HTMLElement>) => void;
  onTouchEnd: (event: TouchEvent<HTMLElement>) => void;
  onTouchCancel: () => void;
}

/**
 * Adds native-feeling touch swipe-right-to-close to right-side slide-over drawers
 * on mobile/tablet without interfering with vertical scrolling or desktop mouse selection.
 */
export function useSwipeRightToClose(
  isOpen: boolean,
  onClose: () => void,
): SwipeRightToCloseBindings {
  const x = useMotionValue<number | string>(0);
  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    lastDx: number;
    axis: 'horizontal' | 'vertical' | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastDx: 0,
    axis: null,
  });

  useEffect(() => {
    if (!isOpen) {
      gestureRef.current.active = false;
      gestureRef.current.axis = null;
      gestureRef.current.lastDx = 0;
    }
  }, [isOpen]);

  const snapBack = useCallback(() => {
    animate(x, 0, { duration: 0.28, ease: SMOOTH_EASE_IN_OUT });
  }, [x]);

  const onTouchStart = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      if (!isOpen || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const rect = event.currentTarget.getBoundingClientRect();
      const fromLeftEdge = touch.clientX - rect.left <= EDGE_SWIPE_ZONE_PX;

      if (!fromLeftEdge && isEditableTarget(event.target)) return;
      if (!fromLeftEdge && hasHorizontalScrollLeft(event.target, event.currentTarget)) return;

      gestureRef.current = {
        active: true,
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: Date.now(),
        lastDx: 0,
        axis: null,
      };
    },
    [isOpen],
  );

  const onTouchMove = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!g.active || event.touches.length !== 1) return;

      const touch = event.touches[0];
      const dx = touch.clientX - g.startX;
      const dy = touch.clientY - g.startY;

      if (g.axis === null) {
        if (Math.abs(dx) < SWIPE_DEADZONE_PX && Math.abs(dy) < SWIPE_DEADZONE_PX) {
          return;
        }
        if (dx > 0 && dx > Math.abs(dy) * 1.15) {
          g.axis = 'horizontal';
        } else {
          g.axis = 'vertical';
          g.active = false;
          return;
        }
      }

      if (g.axis === 'horizontal') {
        const clamped = Math.max(0, dx);
        g.lastDx = clamped;
        x.set(clamped);
      }
    },
    [x],
  );

  const onTouchEnd = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!g.active) return;

      const wasHorizontal = g.axis === 'horizontal';
      const touch = event.changedTouches[0];
      const dx = touch ? Math.max(0, touch.clientX - g.startX) : g.lastDx;
      const elapsed = Math.max(1, Date.now() - g.startTime);
      const velocity = dx / elapsed;

      g.active = false;
      g.axis = null;
      g.lastDx = 0;

      if (!wasHorizontal) return;

      if (
        dx >= SWIPE_CLOSE_DISTANCE_PX ||
        (dx >= SWIPE_FLICK_MIN_DISTANCE_PX && velocity >= SWIPE_FLICK_VELOCITY_PX_PER_MS)
      ) {
        onClose();
      } else {
        snapBack();
      }
    },
    [onClose, snapBack],
  );

  const onTouchCancel = useCallback(() => {
    const g = gestureRef.current;
    const wasHorizontal = g.active && g.axis === 'horizontal';
    g.active = false;
    g.axis = null;
    g.lastDx = 0;
    if (wasHorizontal) {
      snapBack();
    }
  }, [snapBack]);

  return {
    x,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel,
  };
}
