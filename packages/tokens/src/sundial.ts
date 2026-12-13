// The app's "Sundial" design language (Jira PM-780, approved by Guy on 10 Dec 2026; built in PM-799).
// Source of truth: the approved clickable mockup and docs/design/sundial/tokens.json. The mockup wins over this file.
// Keys are the same as the Duet palettes, so every screen keeps its colour roles; Sundial adds a few roles of its own
// (sundialExtras) that only Sundial screens read.
import { day, night } from './generated/tokens.ts';

export const sundialDay = {
  ...day,
  surfaceBg: '#F7F7F3', // bg
  surfaceGroup: '#FFFFFF', // card
  surfaceGroupRaised: '#FFFFFF',
  surfaceFill: '#ECECE6', // track
  surfaceHairline: '#E6E5DE', // hair
  surfaceLine: '#CFCDC4', // ring
  surfaceInverse: '#1D1B16',
  ink: '#1D1B16',
  ink2: '#5A5D55',
  secondary: '#5A5D55',
  tertiary: '#5A5D55',
  onAccent: '#FFFFFF', // btnOn
  accent: '#0B7A75', // acc / btn
  accentText: '#0A6560', // accT
  accentPressed: '#085E5A',
  accentSoft: '#E4F2F1', // soft
  accentSoft2: '#9CCFC9', // inrS
  below: '#B86200',
  belowText: '#9A340C',
  belowBg: '#FBE7DE',
  inrange: '#0B7A75', // inr
  inrangeText: '#07514D', // inrT
  inrangeBg: '#9CCFC9', // inrS
  above: '#2B2E63', // nite
  aboveText: '#2B2E63',
  aboveBg: '#E6E7F3', // niteSoft
  nodata: '#ECECE6',
  dangerBg: '#FBE9E4',
  dangerText: '#C62828', // err
} as const satisfies Record<keyof typeof day, string>;

export const sundialNight = {
  ...night,
  surfaceBg: '#0E0F1F',
  surfaceGroup: '#24263F',
  surfaceGroupRaised: '#24263F',
  surfaceFill: '#30324F',
  surfaceHairline: '#363859',
  surfaceLine: '#4C4E74',
  surfaceInverse: '#F5F1E8',
  ink: '#F5F1E8',
  ink2: '#B5B0A3',
  secondary: '#B5B0A3',
  tertiary: '#B5B0A3',
  onAccent: '#04201E',
  accent: '#14958D',
  accentText: '#6FD6CD',
  accentPressed: '#13938B', // a shade under accent: the dark label keeps 4.5:1 when pressed
  accentSoft: '#10302E',
  accentSoft2: '#1E5A55',
  below: '#F79009',
  belowText: '#F79009',
  belowBg: '#3A2218',
  inrange: '#14958D',
  inrangeText: '#6FD6CD',
  inrangeBg: '#1E5A55',
  above: '#6E9CF0',
  aboveText: '#6E9CF0',
  aboveBg: '#24264A',
  nodata: '#30324F',
  dangerBg: '#3C1F18',
  dangerText: '#FF8A80',
} as const satisfies Record<keyof typeof night, string>;

/** Sundial roles that have no Duet key. Duet screens never read them. */
export const sundialExtras = {
  day: {
    nite: '#2B2E63',
    niteSoft: '#E6E7F3',
    band: '#DCEDEA',
    inrB: '#4FA39A',
    belowOn: '#000000',
    plate: '#E9E3D6',
    plateIn: '#F7F3EA',
    scrim: 'rgba(29,27,22,0.45)',
    warnFill: '#F79009',
    warnText: '#1F1300',
    dangerFill: '#C62828',
    dangerOn: '#FFFFFF',
    islandTop: '#FFFFFF',
    islandBottom: '#F2F0E9',
    islandBorder: '#E6E5DE',
    cardTop: '#FFFFFF',
    cardBottom: '#F4F2EC',
    apBg: '#000000',
    apFg: '#FFFFFF',
    gBg: '#FFFFFF',
    gBd: '#747775',
    gFg: '#1F1F1F',
    /** Secondary and red text that sits straight on the sky image (WCAG AA on every sky). */
    skyInk2: '#4D5049',
    skyErr: '#AD1F1F',
    /** Walk arc on the day sky. */
    skyWalk: '#0A6560',
  },
  night: {
    nite: '#6E9CF0',
    niteSoft: '#24264A',
    band: '#16312F',
    inrB: '#1E5A55',
    belowOn: '#1F1300',
    plate: '#3A3527',
    plateIn: '#4A4434',
    scrim: 'rgba(0,0,0,0.55)',
    warnFill: '#F79009',
    warnText: '#1F1300',
    dangerFill: '#C62828',
    dangerOn: '#FFFFFF',
    islandTop: '#2A2C48',
    islandBottom: '#1E2038',
    islandBorder: 'rgba(255,255,255,0.08)',
    cardTop: '#2A2C48',
    cardBottom: '#1E2038',
    apBg: '#FFFFFF',
    apFg: '#000000',
    gBg: '#131314',
    gBd: '#8E918F',
    gFg: '#E3E3E3',
    skyInk2: '#B5B0A3',
    skyErr: '#FF8A80',
    skyWalk: '#14958D',
  },
} as const;

export type SundialExtra = keyof typeof sundialExtras.day;

/** Sundial type scale (tokens.json "type.scale"): [fontSize, lineHeight, weight]. Hebrew uses the same scale. */
export const sundialType = {
  label: { size: 11, line: 14, weight: 500 },
  small: { size: 13, line: 18, weight: 400 },
  body: { size: 16, line: 22, weight: 400 },
  lead: { size: 17, line: 23, weight: 500 },
  heading: { size: 20, line: 26, weight: 500, letterSpacing: -0.2 },
  title: { size: 32, line: 38, weight: 500 },
} as const;

export const sundialRadius = {
  chip: 7,
  islandBadge: 7,
  field: 14,
  button: 14,
  island: 16,
  row: 18,
  group: 22,
  card: 22,
  insightCard: 24,
  sheet: 30,
} as const;

export const sundialSpacing = {
  screenEdgeCards: 16,
  screenEdgeText: 20,
  rowGap: 12,
  stackGap: 10,
  sectionTop: 18,
  buttonHeight: 50,
  fieldHeight: 50,
  minHitArea: 44,
  tabBarHeight: 88,
} as const;

export const sundialMotion = {
  press: { scale: 0.96, durationMs: 80 },
  rowPress: { tint: 0.07, durationMs: 60 },
  sheet: { durationMs: 300, bezier: [0.32, 0.72, 0, 1] },
  insightOpen: { durationMs: 380, bezier: [0.32, 0.72, 0, 1], dim: 0.65 },
  insightClose: { durationMs: 340, bezier: [0.32, 0.72, 0, 1] },
  tooltip: { durationMs: 160, bezier: [0.23, 1, 0.32, 1], fromScale: 0.96 },
  snackbar: { inMs: 240, outMs: 180, bezier: [0.23, 1, 0.32, 1], fromY: 16, showMs: 4000 },
  floatAlert: { durationMs: 260, fromY: -12 },
  traceDraw: { durationMs: 900 },
  reduced: { fadeMs: 180 },
} as const;

/** The dial (tokens.json "dial"): one SVG with a 316 viewBox drawn at 272 points. */
export const sundialDial = {
  viewBox: 316,
  size: 272,
  centre: 158,
  rInner: 84,
  rOuter: 131,
  hourLabelsR: 152,
  /** Readability marks (Guy, 10 Dec 2026, PM-800): short ticks at 03, 09, 15, 21 inside the disc. */
  minorTicks: { hours: [3, 9, 15, 21], from: 146, to: 153, stroke: 1.2 },
  /** A moon above the disc over "00" and a sun below it under "12" (midnight at the top, PM-862), outside the disc (screen px, ink2). */
  glyphs: { size: 26, gap: 8 }, // Guy 10 Dec 2026: a little more air between the sun/moon and the dial (was 4)
  /** "now" across the hand's inner end, a T (PM-800): baseline at r 74, Heebo 12 semibold, accentText; turned half a
   *  turn where it would read upside down, its baseline then `height` further in, so it stays inside the inner circle. */
  nowWord: { r: 74, height: 9, size: 12 },
  arcR: 138,
  arcStroke: 7,
  nowR: 146,
  mealR: 74,
  /** Bolus diamonds (PM-904, Guy 13 Dec 2026: boluses, not basal): just inside the inner circle, outside the meal dots. */
  bolusR: 80,
  centreSafeR: 78,
  traceStroke: 2.4,
  /** mg/dL -> fraction of the ring. Range band 56%; below and above the same 22% (Guy, 10 Dec 2026). */
  scale: [
    [40, 0],
    [70, 0.22],
    [180, 0.78],
    [250, 0.89],
    [400, 1],
  ],
} as const;

/** Sky veil stops (offset, white or night alpha) over the image; tokens.json "sky". */
export const sundialSky = {
  veilDay: [
    [0, 0.24],
    [0.36, 0.4],
    [0.7, 0.52],
    [1, 0.6],
  ],
  veilNight: [
    [0, 0.05],
    [0.36, 0.12],
    [0.7, 0.22],
    [1, 0.3],
  ],
  /** Night veil colour (rgb of the night bg). */
  nightRgb: '14,15,31',
  imageAspect: 800 / 1000,
} as const;

/** Font files by role and weight, as registered with expo-font (assets/fonts). */
export const SUNDIAL_FONTS = {
  text: { '400': 'Heebo-Regular', '500': 'Heebo-Medium', '700': 'Heebo-Bold' },
  dial: 'Karantina-Regular',
  numbers: 'BarlowCondensed-Medium',
  google: 'Roboto-Medium',
} as const;
