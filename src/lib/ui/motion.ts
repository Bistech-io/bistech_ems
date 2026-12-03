/**
 * Shared silky Ease-In-Out motion curves and presets across sidebars,
 * side panels / drawers, and modals so users visibly feel smooth
 * acceleration and deceleration on every tap and interaction.
 */
export const SMOOTH_EASE_IN_OUT = [0.45, 0, 0.2, 1] as const;

export const BACKDROP_TRANSITION = {
  duration: 0.34,
  ease: SMOOTH_EASE_IN_OUT,
} as const;

export const SIDEBAR_WIDTH_TRANSITION = {
  duration: 0.44,
  ease: SMOOTH_EASE_IN_OUT,
} as const;

export const SIDEBAR_LABEL_TRANSITION = {
  duration: 0.34,
  ease: SMOOTH_EASE_IN_OUT,
} as const;

export const SIDE_PANEL_TRANSITION = {
  duration: 0.42,
  ease: SMOOTH_EASE_IN_OUT,
} as const;

export const MODAL_TRANSITION = {
  duration: 0.36,
  ease: SMOOTH_EASE_IN_OUT,
} as const;

export const SUBMENU_TRANSITION = {
  duration: 0.32,
  ease: SMOOTH_EASE_IN_OUT,
} as const;

export const MODAL_INITIAL = { opacity: 0, scale: 0.92, y: 20 } as const;
export const MODAL_ANIMATE = { opacity: 1, scale: 1, y: 0 } as const;
export const MODAL_EXIT = { opacity: 0, scale: 0.93, y: 16 } as const;

export const DRAWER_RIGHT_INITIAL = { x: '100%', opacity: 0.88 } as const;
export const DRAWER_RIGHT_ANIMATE = { x: 0, opacity: 1 } as const;
export const DRAWER_RIGHT_EXIT = { x: '100%', opacity: 0.88 } as const;

export const DRAWER_LEFT_INITIAL = { x: '-100%', opacity: 0.9 } as const;
export const DRAWER_LEFT_ANIMATE = { x: 0, opacity: 1 } as const;
export const DRAWER_LEFT_EXIT = { x: '-100%', opacity: 0.9 } as const;
