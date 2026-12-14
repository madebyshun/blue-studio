export const BRAND = {
  name: 'Blew',
  domain: 'tryblue.studio',
  wordmark: 'blew*',
  tagline: 'Your private blue room for design, art & motion.',
  palette: {
    cobalt: '#0d47ff',
    cobaltInk: '#0a35c4',
    skyBlue: '#3f7bf6',
    mist: '#9cc0fa',
    tint: '#eaf1ff',
    paper: '#fbf6ec',
    paperWarm: '#f4ecdc',
    coral: '#ff6a3d',
    sage: '#9db36b',
    ink: '#0e1a3a',
    inkSecondary: '#3a4766',
    muted: '#6b7590',
    line: '#e6dfcf',
    night: '#070d1f',
    nightSurface: '#0c1630',
    nightLine: '#1b2747'
  },
  typography: {
    display: "'Instrument Serif', Georgia, serif",
    heading: "'Manrope', system-ui, sans-serif",
    body: "'DM Sans', system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace"
  },
  assets: {
    og: '/brand/og.png',
    xHeader: '/brand/x-header.png',
    avatar: '/brand/avatar.png',
    skyHalftone: '/brand/sky-halftone.png',
    skyPrint: '/brand/sky-print.png',
    launchFilm: '/brand/launch-film.mp4'
  }
} as const;
