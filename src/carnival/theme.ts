/**
 * The carnival's colours, fonts and sizes. Games draw with these rather than
 * their own values, so every booth on the midway looks like it belongs.
 *
 * The palette is a winter fair in a northern castle yard: a long night sky,
 * snow and frost, weathered timber, lantern light and a weirwood red.
 */
export const theme = {
  colors: {
    background: '#151d2b',
    surface: '#34465f',
    text: '#f2f5f8',
    muted: '#a9b8cc',
    accent: '#ffb347',
    danger: '#ff6b6b',
    stripeA: '#b3263a',
    stripeB: '#eef2f6',
    water: '#7cc6e8',
    wood: '#7a5536',
  },
  font: {
    family: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
    small: 14,
    body: 18,
    title: 32,
  },
  radius: 12,
  canvas: {
    width: 800,
    height: 500,
  },
} as const;

/** Canvas font string, e.g. canvasFont('title') → 'bold 32px "Trebuchet MS", …'. */
export function canvasFont(size: 'small' | 'body' | 'title', weight: 'normal' | 'bold' = 'normal') {
  return `${weight} ${theme.font[size]}px ${theme.font.family}`;
}

/** Exposes the theme to CSS as custom properties, e.g. --color-accent. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const [name, value] of Object.entries(theme.colors)) {
    root.style.setProperty(`--color-${name}`, value);
  }
  root.style.setProperty('--font-family', theme.font.family);
  root.style.setProperty('--radius', `${theme.radius}px`);
}
