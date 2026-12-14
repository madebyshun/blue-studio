export type StudioFormatId = 'web' | 'marketing' | 'app' | 'art' | 'film';

export type StudioFormat = {
  id: StudioFormatId;
  name: string;
  shortLabel: string;
  description: string;
  defaultRatio: '1:1' | '9:16' | '16:9';
  directive: string;
};

export type TastePreset = {
  id: string;
  name: string;
  tagline: string;
  palette: [string, string, string];
  preview: string;
  artDirection: string;
};

export function tastePreviewPath(id: string): string {
  return `/brand/tastes/${id}.svg`;
}

export const STUDIO_FORMATS: StudioFormat[] = [
  {
    id: 'web',
    name: 'Web & Landing',
    shortLabel: 'Web',
    description: 'Hero visuals, product backdrops, and crisp web compositions.',
    defaultRatio: '16:9',
    directive: 'Clean web hero composition with generous negative space for layout framing, crisp focal hierarchy.'
  },
  {
    id: 'marketing',
    name: 'Marketing & Social',
    shortLabel: 'Marketing',
    description: 'Campaign key visuals, launch announcements, and brand graphics.',
    defaultRatio: '1:1',
    directive: 'High-impact campaign key visual with immediate silhouette clarity and balanced editorial framing.'
  },
  {
    id: 'app',
    name: 'App & UI',
    shortLabel: 'App UI',
    description: 'Interface concepts, tactile product hardware, and clean system art.',
    defaultRatio: '16:9',
    directive: 'Precision industrial/interface design aesthetic, crisp edges, clean studio lighting, zero visual clutter.'
  },
  {
    id: 'art',
    name: 'Art & Poster',
    shortLabel: 'Art',
    description: 'Gallery-grade sculptural visuals, brand art, and poster compositions.',
    defaultRatio: '1:1',
    directive: 'Gallery-grade art direction, intentional negative space, museum-quality lighting and material texture.'
  },
  {
    id: 'film',
    name: 'Short Film',
    shortLabel: 'Film',
    description: 'Cinematic keyframes ready for 3-step Venice motion direction.',
    defaultRatio: '9:16',
    directive: 'Cinematic still frame composed for smooth camera motion, clear foreground/background separation.'
  }
];

export const TASTE_PRESETS: TastePreset[] = [
  {
    id: 'cobalt-room',
    name: 'Cobalt Room',
    tagline: 'Quiet cobalt light · architectural calm',
    palette: ['#0047FF', '#DCE7FF', '#F8FAFC'],
    preview: '/brand/tastes/cobalt-room.svg',
    artDirection: 'Blew signature aesthetic: crisp gallery white surfaces, International Klein Cobalt (#0047FF) light and accents, serene architectural daylight, ultra-clean composition.'
  },
  {
    id: 'swiss',
    name: 'Swiss Grid',
    tagline: 'Structured geometry · crisp balance',
    palette: ['#0F172A', '#0047FF', '#F1F5F9'],
    preview: '/brand/tastes/swiss.svg',
    artDirection: 'International Swiss graphic design sensibility, disciplined grid alignment, sharp geometric clarity, high contrast, matte studio finish.'
  },
  {
    id: 'editorial',
    name: 'Editorial',
    tagline: 'Magazine daylight · tactile poise',
    palette: ['#1E293B', '#94A3B8', '#F8F7F4'],
    preview: '/brand/tastes/editorial.svg',
    artDirection: 'Contemporary print editorial art direction, natural diffused window light, subtle paper and fabric tactility, refined negative space.'
  },
  {
    id: 'brutalist',
    name: 'Brutalist',
    tagline: 'Raw monoliths · bold shadow',
    palette: ['#18181B', '#71717A', '#E4E4E7'],
    preview: '/brand/tastes/brutalist.svg',
    artDirection: 'Architectural brutalism, raw textured concrete and anodized metal, stark directional sunlight, heavy dramatic shadows, sculptural mass.'
  },
  {
    id: 'luxury',
    name: 'Quiet Luxury',
    tagline: 'Warm stone · understated craft',
    palette: ['#292524', '#D6D3D1', '#FAF8F5'],
    preview: '/brand/tastes/luxury.svg',
    artDirection: 'Understated luxury still life, warm travertine stone, brushed champagne metal, soft diffused studio lighting, calm tonal restraint.'
  },
  {
    id: 'minimal',
    name: 'Pure Minimal',
    tagline: 'Single focus · zero noise',
    palette: ['#0F172A', '#CBD5E1', '#FFFFFF'],
    preview: '/brand/tastes/minimal.svg',
    artDirection: 'Ultra-minimal studio cyclorama, single iconic subject, soft wrap-around daylight, immaculate surfaces, zero background distractions.'
  },
  {
    id: 'retro-tech',
    name: 'Retro Tech',
    tagline: 'Braun industrial · tactile dials',
    palette: ['#1C1917', '#EA580C', '#E7E5E4'],
    preview: '/brand/tastes/retro-tech.svg',
    artDirection: '1970s Dieter Rams industrial design aesthetic, matte bead-blasted aluminum, subtle tactile switches, warm analog 35mm grain.'
  },
  {
    id: 'risograph',
    name: 'Risograph',
    tagline: 'Soy-ink grain · cobalt & coral',
    palette: ['#0047FF', '#FF5C5C', '#FAF7F0'],
    preview: '/brand/tastes/risograph.svg',
    artDirection: 'Tactile risograph print aesthetic, subtle halftone dot grain, cobalt blue and warm coral ink overprint on off-white cotton stock.'
  },
  {
    id: 'cinematic',
    name: 'Cinematic 35mm',
    tagline: 'Anamorphic depth · atmospheric light',
    palette: ['#0B132B', '#3A86FF', '#E2E8F0'],
    preview: '/brand/tastes/cinematic.svg',
    artDirection: 'Shot on 35mm anamorphic film, shallow depth of field, atmospheric volumetric rim lighting, natural color grading, subtle halation.'
  },
  {
    id: 'architectural',
    name: 'Architectural',
    tagline: 'Sunlit plaster · gallery scale',
    palette: ['#334155', '#93C5FD', '#F8FAFC'],
    preview: '/brand/tastes/architectural.svg',
    artDirection: 'Minimalist museum architecture, crisp shafts of afternoon sunlight across white plaster and frosted glass, serene geometric perspective.'
  },
  {
    id: 'kinetic',
    name: 'Kinetic',
    tagline: 'Dynamic motion · frozen subject',
    palette: ['#0047FF', '#38BDF8', '#0F172A'],
    preview: '/brand/tastes/kinetic.svg',
    artDirection: 'High-craft kinetic visual, razor-sharp hero subject paired with intentional directional motion trails, crisp studio strobe lighting.'
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    tagline: 'Silver gelatin · sculpted shadow',
    palette: ['#09090B', '#52525B', '#F4F4F5'],
    preview: '/brand/tastes/monochrome.svg',
    artDirection: 'Fine-art black and white photography, rich silver-gelatin tonal depth, sculpted chiaroscuro lighting, crisp gallery print contrast.'
  },
  {
    id: 'botanical',
    name: 'Botanical Lab',
    tagline: 'Sculptural flora · optical glass',
    palette: ['#0047FF', '#10B981', '#F0FDF4'],
    preview: '/brand/tastes/botanical.svg',
    artDirection: 'Contemporary botanical study, translucent organic forms paired with precision laboratory glass, crisp daylight, fresh clean backdrop.'
  },
  {
    id: 'bauhaus',
    name: 'Bauhaus',
    tagline: 'Modernist forms · primary poise',
    palette: ['#0047FF', '#EAB308', '#F8FAFC'],
    preview: '/brand/tastes/bauhaus.svg',
    artDirection: 'Modernist Bauhaus composition, balanced primary geometric primitives, matte painted wood and metal textures, crisp overhead studio light.'
  },
  {
    id: 'noir-glass',
    name: 'Noir Glass',
    tagline: 'Obsidian reflections · cobalt rim',
    palette: ['#020617', '#1D4ED8', '#60A5FA'],
    preview: '/brand/tastes/noir-glass.svg',
    artDirection: 'Dark obsidian studio surface, frosted optical glass refraction, razor-sharp cobalt blue rim lighting, sleek dramatic reflections.'
  },
  {
    id: 'base-signal',
    name: 'Base Signal',
    tagline: 'Optical cobalt · precision optics',
    palette: ['#0052FF', '#93C5FD', '#FFFFFF'],
    preview: '/brand/tastes/base-signal.svg',
    artDirection: 'Clean futuristic optical design, electric cobalt blue and pure white acrylic/glass prisms, crisp precision grid reflections, zero neon clutter.'
  }
];

export function findTastePreset(id?: string): TastePreset | undefined {
  return id ? TASTE_PRESETS.find((t) => t.id === id) : undefined;
}

export function findStudioFormat(id?: string): StudioFormat | undefined {
  return id ? STUDIO_FORMATS.find((f) => f.id === id) : undefined;
}

export function composeTasteDirective(formatId?: string, tasteId?: string): string {
  const parts: string[] = [];
  const fmt = findStudioFormat(formatId);
  const taste = findTastePreset(tasteId);
  if (fmt) parts.push(`Format (${fmt.name}): ${fmt.directive}`);
  if (taste) parts.push(`Taste Preset (${taste.name}): ${taste.artDirection}`);
  return parts.join('\n');
}
