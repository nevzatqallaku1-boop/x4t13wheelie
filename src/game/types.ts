export type GameMode = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type AssistMode = 'arcade' | 'pro';

export type LocationId = 'sunset' | 'docklands' | 'night';

export type BikeTrimId = 'orange' | 'gold' | 'mint';

export type {
  BikeCategory,
  BikeChassisId,
  BikeId,
  BikePalette,
  BikeSpec,
} from './bikes';
export { BIKE_ORDER, BIKES } from './bikes';
import { BikeId, BIKES } from './bikes';

export type TrickId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const MAX_TRICK_SLOTS = 6;
export const BASE_TRICK_SLOTS = 3;
export const TRICK_SLOT_PRICES: readonly number[] = [0, 0, 0, 900, 1900, 3400];

export interface TrickDef {
  id: TrickId;
  keyLabel: string;
  name: string;
  shortName: string;
  description: string;
  price: number;
  points: number;
  holdRate: number; // extra pts/sec while holding this trick!
  duration: number; // minimum crisp tap duration
  angVelKick: number;
  speedKick: number;
  accent: string;
}

export const TRICKS: TrickDef[] = [
  {
    id: 1,
    keyLabel: '1',
    name: 'No-Hander',
    shortName: 'NO-HAND',
    description: 'Throw both hands back while holding your wheelie.',
    price: 0,
    points: 180,
    holdRate: 185,
    duration: 0.45,
    angVelKick: 0.12,
    speedKick: 0.7,
    accent: '#FBBF24',
  },
  {
    id: 2,
    keyLabel: '2',
    name: 'Feet on Seat',
    shortName: 'FEET',
    description: 'Plant both sneakers flat on the seat at balance.',
    price: 450,
    points: 260,
    holdRate: 260,
    duration: 0.52,
    angVelKick: -0.16,
    speedKick: 1.25,
    accent: '#38BDF8',
  },
  {
    id: 3,
    keyLabel: '3',
    name: 'Seat Surf',
    shortName: 'SURF',
    description: 'Stand straight up on the seat with arms out wide.',
    price: 1100,
    points: 300,
    holdRate: 290,
    duration: 0.5,
    angVelKick: 0.22,
    speedKick: 1.1,
    accent: '#FB923C',
  },
  {
    id: 4,
    keyLabel: '4',
    name: '12° Scrape',
    shortName: 'SCRAPE',
    description: 'Hang off the back and drag sparks along the road.',
    price: 2200,
    points: 350,
    holdRate: 320,
    duration: 0.48,
    angVelKick: 0.65,
    speedKick: 0.55,
    accent: '#EF4444',
  },
  {
    id: 5,
    keyLabel: '5',
    name: 'Can-Can',
    shortName: 'CAN-CAN',
    description: 'Kick one leg out over the seat while gripping bars.',
    price: 3200,
    points: 310,
    holdRate: 280,
    duration: 0.48,
    angVelKick: 0.14,
    speedKick: 0.9,
    accent: '#A78BFA',
  },
  {
    id: 6,
    keyLabel: '6',
    name: 'One-Hander',
    shortName: '1-HAND',
    description: 'Throw one fist high in the sky and steer single-handed.',
    price: 3800,
    points: 240,
    holdRate: 220,
    duration: 0.45,
    angVelKick: 0.08,
    speedKick: 0.75,
    accent: '#34D399',
  },
  {
    id: 7,
    keyLabel: '7',
    name: 'Knee Knocker',
    shortName: 'KNEE',
    description: 'Tuck one foot up on the seat and dangle the other low.',
    price: 4600,
    points: 340,
    holdRate: 305,
    duration: 0.5,
    angVelKick: -0.1,
    speedKick: 1.05,
    accent: '#F472B6',
  },
  {
    id: 8,
    keyLabel: '8',
    name: 'Heel Clicker',
    shortName: 'CLICK',
    description: 'Kick both sneakers high past the bars at balance.',
    price: 5800,
    points: 400,
    holdRate: 350,
    duration: 0.54,
    angVelKick: 0.18,
    speedKick: 1.35,
    accent: '#2DD4BF',
  },
];

export interface BikeTrim {
  id: BikeTrimId;
  label: string;
  primary: string;
  secondary: string;
  fork: string;
  forkGuard: string;
  frame: string;
  frameHighlight: string;
  riderHoodie: string;
  riderStripe: string;
  seatStitch: string;
}

export const BIKE_TRIMS: Record<BikeTrimId, BikeTrim> = {
  orange: {
    id: 'orange',
    label: 'Factory Orange',
    primary: '#F97316',
    secondary: '#FDBA74',
    fork: '#1E242D',
    forkGuard: '#F97316',
    frame: '#14171D',
    frameHighlight: '#363D49',
    riderHoodie: '#F5F5F4',
    riderStripe: '#F97316',
    seatStitch: '#F97316',
  },
  gold: {
    id: 'gold',
    label: 'Black & Gold',
    primary: '#EAB308',
    secondary: '#FEF08A',
    fork: '#D97706',
    forkGuard: '#14171D',
    frame: '#111318',
    frameHighlight: '#323741',
    riderHoodie: '#1F2329',
    riderStripe: '#EAB308',
    seatStitch: '#EAB308',
  },
  mint: {
    id: 'mint',
    label: 'Studio Mint',
    primary: '#2DD4BF',
    secondary: '#99F6E4',
    fork: '#1E293B',
    forkGuard: '#2DD4BF',
    frame: '#141920',
    frameHighlight: '#344150',
    riderHoodie: '#E2E8F0',
    riderStripe: '#14B8A6',
    seatStitch: '#2DD4BF',
  },
};

export interface LocationPreset {
  id: LocationId;
  label: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunGlow: string;
  farCity: string;
  midLayer: string;
  roadTop: string;
  roadBody: string;
  curbA: string;
  curbB: string;
  lineColor: string;
  lightGlow: string;
  isNight: boolean;
}

export const LOCATIONS: Record<LocationId, LocationPreset> = {
  sunset: {
    id: 'sunset',
    label: 'Sunset Strip',
    skyTop: '#243B61',
    skyMid: '#B96F5D',
    skyHorizon: '#F7C98E',
    sunColor: '#FFF3D1',
    sunGlow: 'rgba(255, 200, 118, 0.42)',
    farCity: '#3B364D',
    midLayer: '#242533',
    roadTop: '#3E434D',
    roadBody: '#262A32',
    curbA: '#D6D3D1',
    curbB: '#78716C',
    lineColor: '#F59E0B',
    lightGlow: 'rgba(255, 210, 140, 0.16)',
    isNight: false,
  },
  docklands: {
    id: 'docklands',
    label: 'Docklands',
    skyTop: '#385872',
    skyMid: '#7C98AB',
    skyHorizon: '#DBE4EA',
    sunColor: '#FFFFFF',
    sunGlow: 'rgba(255, 250, 235, 0.45)',
    farCity: '#546676',
    midLayer: '#2C3741',
    roadTop: '#474E56',
    roadBody: '#2C3239',
    curbA: '#F59E0B',
    curbB: '#334155',
    lineColor: '#E2E8F0',
    lightGlow: 'rgba(226, 232, 240, 0.12)',
    isNight: false,
  },
  night: {
    id: 'night',
    label: 'Night Run',
    skyTop: '#0B1325',
    skyMid: '#182442',
    skyHorizon: '#31385A',
    sunColor: '#E2E8F0',
    sunGlow: 'rgba(186, 210, 255, 0.22)',
    farCity: '#131B2E',
    midLayer: '#0D121F',
    roadTop: '#262C38',
    roadBody: '#161A22',
    curbA: '#64748B',
    curbB: '#1E293B',
    lineColor: '#FBBF24',
    lightGlow: 'rgba(251, 191, 36, 0.28)',
    isNight: true,
  },
};

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'dust' | 'burst' | 'smoke' | 'ring';
  gravity: number;
}

export interface Afterimage {
  distancePx: number;
  rearY: number;
  angle: number;
  visualSpin: number;
  alpha: number;
  color: string;
  trick: TrickId | null;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  subtext?: string;
  color: string;
  scale: number;
}

export interface RiderPose {
  lean: number;
  hipX: number;
  hipY: number;
  shoulderX: number;
  shoulderY: number;
  leftHandMode: 'bar' | 'up' | 'wide' | 'drag' | 'behind';
  rightHandMode: 'bar' | 'up' | 'wide' | 'behind';
  leftFootMode: 'peg' | 'seat' | 'super' | 'tail' | 'sky' | 'cancan' | 'dangle' | 'highbar';
  rightFootMode: 'peg' | 'seat' | 'super' | 'tail' | 'sky' | 'cancan' | 'dangle' | 'highbar';
  superFactor: number;
  surfFactor: number;
  scrapeFactor: number;
  tuckFactor: number;
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  heldTrick: TrickId | null;
}

export interface SaveStats {
  bestScore: number;
  bestCombo: number;
  longestWheelie: number;
  bestDistance: number;
  coins: number;
  ownedBikes: BikeId[];
  ownedTricks: TrickId[];
  unlockedSlots: number;
  trickSlots: (TrickId | null)[];
  selectedBike: BikeId;
}

export interface HudSnapshot {
  score: number;
  pendingScore: number;
  combo: number;
  flowCount: number;
  distance: number;
  wheelieDistance: number;
  currentWheelieRun: number;
  speedKmh: number;
  angleDeg: number;
  inSweetSpot: boolean;
  isWheelie: boolean;
  isScraping: boolean;
  activeTrick: TrickId | null;
  heldTrick: TrickId | null;
  trickHoldSeconds: number;
  trickFlashTime: number;
  tricksLanded: number;
  maxComboRun: number;
  longestWheelieRun: number;
  crashReason: string;
  bestScore: number;
  isNewBest: boolean;
  coinsEarnedRun: number;
}

export interface RoadRoller {
  x: number;
  width: number;
  height: number;
  kind: 'speedbump' | 'roller' | 'ramp';
}

export interface CoinPickup {
  x: number;
  y: number; // height above ground
  collected: boolean;
  bobPhase: number;
}

export interface ConeProp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotVel: number;
  knocked: boolean;
  skipped: boolean;
}

export interface GameStateData {
  mode: GameMode;
  assist: AssistMode;
  location: LocationId;
  trim: BikeTrimId;
  bikeId: BikeId;

  distancePx: number;
  speed: number;
  wheelRot: number;
  crankAngle: number;

  rearY: number;
  rearVy: number;
  angle: number;
  angVel: number;
  forkComp: number;
  rearComp: number;
  airborne: boolean;

  visualSpin: number;
  flipActive: boolean;
  flipTimer: number;
  flipDuration: number;
  flipCountAir: number;
  camZoom: number;

  activeTrick: TrickId | null;
  heldTrick: TrickId | null;
  trickHoldTime: number;
  trickTimer: number;
  trickDuration: number;
  trickCooldown: number;
  trickHistory: TrickId[];
  lastTrickId: TrickId | null;
  trickSpamPulse: number;
  currentPose: RiderPose;

  score: number;
  pendingScore: number;
  coinsEarnedRun: number;
  combo: number;
  comboTimer: number;
  flowCount: number;
  tricksLanded: number;
  maxComboRun: number;
  wheelieDistanceM: number;
  currentWheelieRunM: number;
  longestWheelieRunM: number;
  isWheelie: boolean;
  isScraping: boolean;
  inSweetSpot: boolean;
  wheelieBankGrace: number;

  crashed: boolean;
  crashTimer: number;
  crashReason: string;
  riderOffX: number;
  riderOffY: number;
  riderOffVx: number;
  riderOffVy: number;
  riderOffRot: number;
  riderOffRotVel: number;
  bikeSlideVx: number;

  shake: number;
  hitStop: number;
  time: number;
  slowMo: number;
  scarfPhase: number;
  lastBankFlash: number;
  isNewBest: boolean;

  particles: Particle[];
  afterimages: Afterimage[];
  floatingTexts: FloatingText[];
  rollers: RoadRoller[];
  coins: CoinPickup[];
  cones: ConeProp[];
  nextRollerX: number;
  nextCoinClusterX: number;
  nextConeX: number;
}

export const PX_PER_METER = 22;

const STORAGE_KEY = 'surron_wheelie_stats_v2';

function isValidTrickId(id: unknown): id is TrickId {
  return (
    typeof id === 'number' &&
    Number.isInteger(id) &&
    id >= 1 &&
    id <= TRICKS.length
  );
}

function defaultTrickSlots(ownedTricks: TrickId[], unlockedSlots: number): (TrickId | null)[] {
  const slots: (TrickId | null)[] = Array(MAX_TRICK_SLOTS).fill(null);
  for (let i = 0; i < Math.min(unlockedSlots, ownedTricks.length); i++) {
    slots[i] = ownedTricks[i];
  }
  return slots;
}

export function loadStats(): SaveStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('surron_wheelie_stats_v1');
    if (!raw) {
      return {
        bestScore: 0,
        bestCombo: 0,
        longestWheelie: 0,
        bestDistance: 0,
        coins: 50,
        ownedBikes: ['surron'],
        ownedTricks: [1],
        unlockedSlots: BASE_TRICK_SLOTS,
        trickSlots: defaultTrickSlots([1], BASE_TRICK_SLOTS),
        selectedBike: 'surron',
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveStats>;
    const ownedRaw: BikeId[] = Array.isArray(parsed.ownedBikes)
      ? parsed.ownedBikes.filter((id): id is BikeId => typeof id === 'string' && id in BIKES)
      : ['surron'];
    const owned: BikeId[] = Array.from(new Set(ownedRaw));
    if (!owned.includes('surron')) owned.unshift('surron');

    const ownedTricksRaw: TrickId[] = Array.isArray(parsed.ownedTricks)
      ? parsed.ownedTricks.filter(isValidTrickId)
      : [1];
    const ownedTricks: TrickId[] = Array.from(new Set(ownedTricksRaw));
    if (!ownedTricks.includes(1)) ownedTricks.unshift(1);

    const unlockedSlots =
      typeof parsed.unlockedSlots === 'number' && Number.isFinite(parsed.unlockedSlots)
        ? Math.max(BASE_TRICK_SLOTS, Math.min(MAX_TRICK_SLOTS, Math.floor(parsed.unlockedSlots)))
        : Math.max(BASE_TRICK_SLOTS, Math.min(MAX_TRICK_SLOTS, ownedTricks.length));

    let trickSlots: (TrickId | null)[];
    if (Array.isArray(parsed.trickSlots)) {
      const seen = new Set<TrickId>();
      trickSlots = Array.from({ length: MAX_TRICK_SLOTS }, (_, i) => {
        if (i >= unlockedSlots) return null;
        const candidate = parsed.trickSlots?.[i];
        if (isValidTrickId(candidate) && ownedTricks.includes(candidate) && !seen.has(candidate)) {
          seen.add(candidate);
          return candidate;
        }
        return null;
      });
    } else {
      trickSlots = defaultTrickSlots(ownedTricks, unlockedSlots);
    }

    const selected: BikeId =
      typeof parsed.selectedBike === 'string' && owned.includes(parsed.selectedBike) && parsed.selectedBike in BIKES
        ? parsed.selectedBike
        : 'surron';

    return {
      bestScore: Number(parsed.bestScore) || 0,
      bestCombo: Number(parsed.bestCombo) || 0,
      longestWheelie: Number(parsed.longestWheelie) || 0,
      bestDistance: Number(parsed.bestDistance) || 0,
      coins: typeof parsed.coins === 'number' ? Math.max(0, Math.floor(parsed.coins)) : 50,
      ownedBikes: owned,
      ownedTricks,
      unlockedSlots,
      trickSlots,
      selectedBike: selected,
    };
  } catch {
    return {
      bestScore: 0,
      bestCombo: 0,
      longestWheelie: 0,
      bestDistance: 0,
      coins: 50,
      ownedBikes: ['surron'],
      ownedTricks: [1],
      unlockedSlots: BASE_TRICK_SLOTS,
      trickSlots: defaultTrickSlots([1], BASE_TRICK_SLOTS),
      selectedBike: 'surron',
    };
  }
}

export function saveStats(stats: SaveStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}
