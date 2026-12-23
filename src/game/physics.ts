import {
  AssistMode,
  BikeId,
  BIKES,
  BikeSpec,
  BikeTrimId,
  GameStateData,
  InputState,
  LocationId,
  PX_PER_METER,
  RiderPose,
  RoadRoller,
  TrickId,
  TRICKS,
} from './types';
import { SoundEngine } from './audio';

export const WHEEL_RADIUS = 28;
export const WHEELBASE = 104;
export const TAIL_DISTANCE = 54;
export const TAIL_BASE_ANGLE = 0.4;

const DEG = Math.PI / 180;
const MAX_WHEELIE_ANGLE = 111 * DEG;
const SCRAPE_ANGLE = 74 * DEG;
const MAX_AIR_HEIGHT = 215;

let coinPopupTick = 0;

function getBike(bikeId: BikeId): BikeSpec {
  return BIKES[bikeId] ?? BIKES.surron;
}

export function createNeutralPose(): RiderPose {
  return {
    lean: -0.22,
    hipX: 24,
    hipY: -59,
    shoulderX: 46,
    shoulderY: -98,
    leftHandMode: 'bar',
    rightHandMode: 'bar',
    leftFootMode: 'peg',
    rightFootMode: 'peg',
    superFactor: 0,
    surfFactor: 0,
    scrapeFactor: 0,
    tuckFactor: 0,
  };
}

export function getTargetPose(activeTrick: TrickId | null, isWheelie: boolean, angle: number): RiderPose {
  const baseLean = isWheelie ? Math.min(0.32, angle * 0.25 - 0.16) : -0.2;

  switch (activeTrick) {
    case 1: // No-Hander: arched tall, BOTH arms thrown straight behind back!
      return {
        lean: 0.42,
        hipX: 18,
        hipY: -64,
        shoulderX: -2,
        shoulderY: -108,
        leftHandMode: 'behind',
        rightHandMode: 'behind',
        leftFootMode: 'peg',
        rightFootMode: 'peg',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
    case 2: // FEET ON SEAT: both sneakers planted flat on the seat, gripping bars tight!
      return {
        lean: -0.45,
        hipX: 16,
        hipY: -96,
        shoulderX: 48,
        shoulderY: -120,
        leftHandMode: 'bar',
        rightHandMode: 'bar',
        leftFootMode: 'seat',
        rightFootMode: 'seat',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
    case 3: // SEAT SURF: standing skyscraper-tall straight on seat, heel click + arms wide!
      return {
        lean: 0.04,
        hipX: 22,
        hipY: -100,
        shoulderX: 22,
        shoulderY: -144,
        leftHandMode: 'wide',
        rightHandMode: 'wide',
        leftFootMode: 'seat',
        rightFootMode: 'sky',
        superFactor: 0,
        surfFactor: 1,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
    case 4: // 12 O'CLOCK SCRAPE: hanging off the back, hand dragging sparks on asphalt!
      return {
        lean: 0.72,
        hipX: 6,
        hipY: -54,
        shoulderX: -20,
        shoulderY: -86,
        leftHandMode: 'drag',
        rightHandMode: 'bar',
        leftFootMode: 'tail',
        rightFootMode: 'peg',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 1,
        tuckFactor: 0,
      };
    case 5: // CAN-CAN: kick one leg high and wide over the seat while gripping bars!
      return {
        lean: -0.18,
        hipX: 16,
        hipY: -76,
        shoulderX: 40,
        shoulderY: -112,
        leftHandMode: 'bar',
        rightHandMode: 'bar',
        leftFootMode: 'cancan',
        rightFootMode: 'peg',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
    case 6: // ONE-HANDER: lean tall, throw left fist straight up while steering one-handed!
      return {
        lean: 0.28,
        hipX: 20,
        hipY: -62,
        shoulderX: 12,
        shoulderY: -108,
        leftHandMode: 'up',
        rightHandMode: 'bar',
        leftFootMode: 'peg',
        rightFootMode: 'peg',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
    case 7: // KNEE KNOCKER: one sneaker planted on the seat, other leg dangling low!
      return {
        lean: -0.32,
        hipX: 14,
        hipY: -84,
        shoulderX: 42,
        shoulderY: -116,
        leftHandMode: 'bar',
        rightHandMode: 'bar',
        leftFootMode: 'seat',
        rightFootMode: 'dangle',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 0,
        tuckFactor: 1,
      };
    case 8: // HEEL CLICKER: kick both sneakers high past the handlebars!
      return {
        lean: -0.52,
        hipX: 20,
        hipY: -98,
        shoulderX: 46,
        shoulderY: -124,
        leftHandMode: 'bar',
        rightHandMode: 'bar',
        leftFootMode: 'highbar',
        rightFootMode: 'highbar',
        superFactor: 0,
        surfFactor: 0.4,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
    default:
      return {
        lean: baseLean,
        hipX: 22,
        hipY: -59,
        shoulderX: isWheelie ? 28 : 44,
        shoulderY: isWheelie ? -102 : -98,
        leftHandMode: 'bar',
        rightHandMode: 'bar',
        leftFootMode: 'peg',
        rightFootMode: 'peg',
        superFactor: 0,
        surfFactor: 0,
        scrapeFactor: 0,
        tuckFactor: 0,
      };
  }
}

export function createInitialGameState(
  location: LocationId = 'sunset',
  trim: BikeTrimId = 'orange',
  assist: AssistMode = 'arcade',
  bikeId: BikeId = 'surron',
): GameStateData {
  return {
    mode: 'TITLE_MENU',
    assist,
    location,
    trim,
    bikeId,

    distancePx: 0,
    speed: 255,
    wheelRot: 0,
    crankAngle: 0,

    rearY: 0,
    rearVy: 0,
    angle: 0.58,
    angVel: 0,
    forkComp: 0,
    rearComp: 0,
    airborne: false,

    visualSpin: 0,
    flipActive: false,
    flipTimer: 0,
    flipDuration: 0.52,
    flipCountAir: 0,
    camZoom: 0,

    activeTrick: null,
    heldTrick: null,
    trickHoldTime: 0,
    trickTimer: 0,
    trickDuration: 0,
    trickCooldown: 0,
    trickHistory: [],
    lastTrickId: null,
    trickSpamPulse: 0,
    currentPose: createNeutralPose(),

    score: 0,
    pendingScore: 0,
    coinsEarnedRun: 0,
    combo: 0,
    comboTimer: 0,
    flowCount: 0,
    tricksLanded: 0,
    maxComboRun: 0,
    wheelieDistanceM: 0,
    currentWheelieRunM: 0,
    longestWheelieRunM: 0,
    isWheelie: false,
    isScraping: false,
    inSweetSpot: false,
    wheelieBankGrace: 0,

    crashed: false,
    crashTimer: 0,
    crashReason: '',
    riderOffX: 0,
    riderOffY: 0,
    riderOffVx: 0,
    riderOffVy: 0,
    riderOffRot: 0,
    riderOffRotVel: 0,
    bikeSlideVx: 0,

    shake: 0,
    hitStop: 0,
    time: 0,
    slowMo: 1,
    scarfPhase: 0,
    lastBankFlash: 0,
    isNewBest: false,

    particles: [],
    afterimages: [],
    floatingTexts: [],
    rollers: [],
    coins: [],
    cones: [],
    nextRollerX: 980,
    nextCoinClusterX: 700,
    nextConeX: 1450,
  };
}

export function startNewRun(state: GameStateData): void {
  state.mode = 'PLAYING';
  state.distancePx = 0;
  state.speed = 310;
  state.wheelRot = 0;
  state.crankAngle = 0;
  state.rearY = 0;
  state.rearVy = 0;
  state.angle = 0.08;
  state.angVel = 0;
  state.forkComp = 0;
  state.rearComp = 0;
  state.airborne = false;

  const bike = getBike(state.bikeId);
  state.bikeId = bike.id;
  coinPopupTick = 0;

  state.visualSpin = 0;
  state.flipActive = false;
  state.flipTimer = 0;
  state.flipDuration = 0.52 / bike.flipSpeedMult;
  state.flipCountAir = 0;
  state.camZoom = 0;

  state.activeTrick = null;
  state.heldTrick = null;
  state.trickHoldTime = 0;
  state.trickTimer = 0;
  state.trickDuration = 0;
  state.trickCooldown = 0;
  state.trickHistory = [];
  state.lastTrickId = null;
  state.trickSpamPulse = 0;
  state.currentPose = createNeutralPose();

  state.score = 0;
  state.pendingScore = 0;
  state.coinsEarnedRun = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.flowCount = 0;
  state.tricksLanded = 0;
  state.maxComboRun = 0;
  state.wheelieDistanceM = 0;
  state.currentWheelieRunM = 0;
  state.longestWheelieRunM = 0;
  state.isWheelie = false;
  state.isScraping = false;
  state.inSweetSpot = false;
  state.wheelieBankGrace = 0;

  state.crashed = false;
  state.crashTimer = 0;
  state.crashReason = '';
  state.riderOffX = 0;
  state.riderOffY = 0;
  state.riderOffVx = 0;
  state.riderOffVy = 0;
  state.riderOffRot = 0;
  state.riderOffRotVel = 0;
  state.bikeSlideVx = 0;

  state.shake = 0;
  state.hitStop = 0;
  state.slowMo = 1;
  state.lastBankFlash = 0;
  state.isNewBest = false;

  state.particles = [];
  state.afterimages = [];
  state.floatingTexts = [];
  state.rollers = [];
  state.coins = [];
  state.cones = [];
  state.nextRollerX = 1100;
  state.nextCoinClusterX = 680;
  state.nextConeX = 1520;
}

export function getRoadHeightAt(worldX: number, rollers: RoadRoller[]): number {
  let h = 0;
  for (let i = 0; i < rollers.length; i++) {
    const r = rollers[i];
    const rel = worldX - r.x;
    if (rel > 0 && rel < r.width) {
      const t = rel / r.width;
      let bump = 0;
      if (r.kind === 'ramp') {
        // Crisp wedge launch kicker with steep lip at 92% width!
        bump = t < 0.92 ? Math.pow(t / 0.92, 1.35) * r.height : (1 - (t - 0.92) / 0.08) * r.height;
      } else {
        bump = Math.sin(t * Math.PI) * r.height;
      }
      if (bump > h) h = bump;
    }
  }
  return h;
}

function spawnSparkBurst(state: GameStateData, worldX: number, worldY: number, count: number, boost = 1): void {
  const colors = ['#FFFBEB', '#FDE047', '#FB923C', '#F97316', '#EF4444'];
  for (let i = 0; i < count; i++) {
    const speed = (170 + Math.random() * 340) * boost;
    const ang = Math.PI + (Math.random() - 0.35) * 0.95;
    state.particles.push({
      x: worldX,
      y: worldY,
      vx: Math.cos(ang) * speed - state.speed * 0.25,
      vy: Math.sin(ang) * speed * 0.55 + 70 + Math.random() * 170,
      life: 0,
      maxLife: 0.24 + Math.random() * 0.32,
      size: 2.2 + Math.random() * 2.8,
      color: colors[Math.floor(Math.random() * colors.length)],
      kind: 'spark',
      gravity: 700,
    });
  }
}

function spawnDust(state: GameStateData, worldX: number, worldY: number, count: number, color = 'rgba(225,220,210,0.52)'): void {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: worldX + (Math.random() - 0.5) * 20,
      y: worldY + Math.random() * 6,
      vx: -state.speed * (0.2 + Math.random() * 0.35) + (Math.random() - 0.5) * 45,
      vy: 30 + Math.random() * 95,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.32,
      size: 6 + Math.random() * 10,
      color,
      kind: 'dust',
      gravity: -35,
    });
  }
}

function spawnTrickPop(state: GameStateData, worldX: number, worldY: number, color: string, big = false): void {
  state.particles.push({
    x: worldX,
    y: worldY,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.32,
    size: big ? 28 : 18,
    color,
    kind: 'ring',
    gravity: 0,
  });

  const count = big ? 16 : 10;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const spd = (big ? 110 : 80) + Math.random() * (big ? 210 : 140);
    state.particles.push({
      x: worldX,
      y: worldY,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd + 45,
      life: 0,
      maxLife: 0.28 + Math.random() * 0.24,
      size: (big ? 3.8 : 3) + Math.random() * 3.2,
      color,
      kind: 'burst',
      gravity: 160,
    });
  }
}

function spawnAfterimage(state: GameStateData, color: string): void {
  state.afterimages.push({
    distancePx: state.distancePx,
    rearY: state.rearY,
    angle: state.angle,
    visualSpin: state.visualSpin,
    alpha: 0.42,
    color,
    trick: state.activeTrick,
  });
  if (state.afterimages.length > 10) {
    state.afterimages.shift();
  }
}

function addFloatingText(
  state: GameStateData,
  text: string,
  color: string,
  subtext?: string,
  offsetY = 175,
  scale = 1,
): void {
  state.floatingTexts.push({
    x: state.distancePx + (Math.random() - 0.5) * 32,
    y: state.rearY + offsetY,
    vy: 74,
    life: 0,
    maxLife: 1.0,
    text,
    subtext,
    color,
    scale,
  });
  if (state.floatingTexts.length > 10) {
    state.floatingTexts.shift();
  }
}

export function bankPendingScore(state: GameStateData, audio: SoundEngine, reason?: string): void {
  if (state.pendingScore <= 0 && state.combo <= 0) return;

  const bike = getBike(state.bikeId);
  const mult = Math.max(1, 1 + Math.min(state.combo, 30) * 0.25 + state.flowCount * 0.15);
  const assistMult = state.assist === 'pro' ? 1.5 : 1;
  const totalBanked = Math.round(state.pendingScore * mult * assistMult * bike.scoreMult);

  state.score += totalBanked;
  const coinsGained = Math.floor(totalBanked / 65);
  state.coinsEarnedRun += coinsGained;

  state.lastBankFlash = 0.5;
  const isBig = totalBanked >= 1500;
  audio.playBank(isBig);

  const label = reason || (state.combo >= 4 ? `CLEAN ${state.combo}× COMBO` : 'BANKED');
  addFloatingText(
    state,
    `+${totalBanked.toLocaleString()}`,
    isBig ? '#FDE047' : '#86EFAC',
    coinsGained > 0 ? `${label} · +${coinsGained}¢` : label,
    190,
    isBig ? 1.38 : 1.12,
  );

  if (isBig) {
    spawnTrickPop(state, state.distancePx + 18, state.rearY + 110, '#FDE047', true);
  }

  state.pendingScore = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.flowCount = 0;
  state.trickHistory = [];
}

export function triggerTrick(state: GameStateData, trickId: TrickId, audio: SoundEngine): boolean {
  if (state.mode !== 'PLAYING' || state.crashed) return false;
  if (state.trickCooldown > 0) return false;

  const bike = getBike(state.bikeId);
  const def = TRICKS[trickId - 1];
  const canTrick = state.angle >= 10 * DEG || state.airborne || state.rearY > 8;

  if (!canTrick) {
    state.angle = Math.max(state.angle, 30 * DEG);
    state.angVel = Math.max(state.angVel, 2.5 * bike.liftMult);
    state.speed = Math.max(state.speed, 340);
    state.isWheelie = true;
    spawnDust(state, state.distancePx, 0, 7);
    audio.playPop();
  }

  state.trickCooldown = 0.085;
  state.activeTrick = trickId;
  state.trickHoldTime = 0;
  state.trickDuration = def.duration;
  state.trickTimer = def.duration;
  state.trickSpamPulse = 1;
  state.combo += 1;
  state.comboTimer = 2.6;
  state.tricksLanded += 1;
  if (state.combo > state.maxComboRun) {
    state.maxComboRun = state.combo;
  }

  const isDistinct = state.lastTrickId !== trickId;
  const recentHas = state.trickHistory.slice(-2).includes(trickId);
  const isFlow = isDistinct && !recentHas && state.combo >= 2;
  if (isFlow) {
    state.flowCount = Math.min(10, state.flowCount + 1);
  }
  state.trickHistory.push(trickId);
  if (state.trickHistory.length > 6) state.trickHistory.shift();
  state.lastTrickId = trickId;

  const varietyFactor = isFlow ? 1.35 : isDistinct ? 1.15 : 0.9;
  const angleDeg = state.angle / DEG;
  const sweetBonus = angleDeg >= 52 && angleDeg <= 92 ? 1.25 : 1.0;

  const customLabel = def.name.toUpperCase();

  if (trickId === 2) {
    state.camZoom = Math.max(state.camZoom, 0.036);
    state.shake = Math.max(state.shake, 3.6);
    spawnAfterimage(state, def.accent);
    spawnTrickPop(state, state.distancePx + 16, state.rearY + 108, def.accent, true);
  } else if (trickId === 3) {
    if (!state.airborne) {
      state.airborne = true;
      state.rearVy = 210;
    }
    state.rearComp = 0.85;
    state.camZoom = Math.max(state.camZoom, 0.032);
    state.shake = Math.max(state.shake, 3.6);
    spawnTrickPop(state, state.distancePx + 18, state.rearY + 145, def.accent, true);
  } else if (trickId === 4) {
    if (state.angle < 72 * DEG) {
      state.angVel += state.assist === 'arcade' ? 1.5 : 1.75;
    } else if (state.angle > 88 * DEG && state.assist === 'arcade') {
      state.angVel = Math.min(state.angVel, 0.3);
    }
    const scrapeX = state.distancePx - Math.cos(state.angle + TAIL_BASE_ANGLE) * bike.tailDistance;
    spawnSparkBurst(state, scrapeX, Math.max(2, state.rearY + 6), 24, 1.35);
    state.camZoom = Math.max(state.camZoom, 0.036);
    state.shake = Math.max(state.shake, 5.5);
    spawnAfterimage(state, def.accent);
  } else if (trickId === 5 || trickId === 7) {
    state.camZoom = Math.max(state.camZoom, 0.03);
    state.shake = Math.max(state.shake, 3.2);
    spawnAfterimage(state, def.accent);
    spawnTrickPop(state, state.distancePx + 18, state.rearY + 116, def.accent, true);
  } else if (trickId === 8) {
    if (!state.airborne) {
      state.airborne = true;
      state.rearVy = 195;
    }
    state.camZoom = Math.max(state.camZoom, 0.042);
    state.shake = Math.max(state.shake, 4.4);
    spawnAfterimage(state, def.accent);
    spawnTrickPop(state, state.distancePx + 24, state.rearY + 135, def.accent, true);
  } else {
    state.shake = Math.max(state.shake, 2.8);
    spawnAfterimage(state, def.accent);
    spawnTrickPop(state, state.distancePx + 14, state.rearY + 115, def.accent, false);
  }

  const pts = Math.round(def.points * varietyFactor * sweetBonus * bike.scoreMult);
  state.pendingScore += pts;

  const kickScale = state.assist === 'arcade' ? 0.45 : 0.85;
  state.angVel += def.angVelKick * kickScale * bike.liftMult;
  state.speed = Math.min(780, state.speed + def.speedKick * 18);
  state.rearComp = Math.min(1, state.rearComp + 0.35);

  audio.playTrick(trickId, state.combo, isFlow);

  const subtext = isFlow
    ? `FLOW ${state.combo}× · +${pts}`
    : isDistinct
      ? `${state.combo}× · +${pts}`
      : `SPAM ${state.combo}× · +${pts}`;

  addFloatingText(
    state,
    customLabel,
    def.accent,
    subtext,
    165 + (trickId === 3 ? 38 : 0),
    isFlow || trickId === 2 ? 1.24 : 1.08,
  );

  return true;
}

function triggerCrash(state: GameStateData, reason: string, audio: SoundEngine): void {
  if (state.crashed) return;
  state.crashed = true;
  state.mode = 'GAME_OVER';
  state.crashReason = reason;
  state.crashTimer = 0;

  const distanceCoins = Math.floor(state.distancePx / PX_PER_METER / 60);
  if (distanceCoins > 0) {
    state.coinsEarnedRun += distanceCoins;
  }

  state.pendingScore = 0;
  state.combo = 0;
  state.flowCount = 0;
  state.activeTrick = null;
  state.heldTrick = null;
  state.flipActive = false;
  state.visualSpin = 0;
  state.shake = 18;
  state.hitStop = 0.08;
  state.slowMo = 0.42;

  state.riderOffX = -22;
  state.riderOffY = 54;
  state.riderOffVx = -Math.max(125, state.speed * 0.48);
  state.riderOffVy = 230;
  state.riderOffRot = -state.angle * 0.7;
  state.riderOffRotVel = -5.5;
  state.bikeSlideVx = Math.max(165, state.speed * 0.55);

  spawnSparkBurst(state, state.distancePx - 24, Math.max(4, state.rearY + 12), 30, 1.45);
  spawnDust(state, state.distancePx, 0, 16, 'rgba(235,220,195,0.65)');
  audio.playCrash();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function updatePose(state: GameStateData, dt: number): void {
  const target = getTargetPose(state.activeTrick, state.isWheelie, state.angle);
  const k = Math.min(1, dt * 22);
  const p = state.currentPose;
  p.lean = lerp(p.lean, target.lean, k);
  p.hipX = lerp(p.hipX, target.hipX, k);
  p.hipY = lerp(p.hipY, target.hipY, k);
  p.shoulderX = lerp(p.shoulderX, target.shoulderX, k);
  p.shoulderY = lerp(p.shoulderY, target.shoulderY, k);
  p.superFactor = lerp(p.superFactor, target.superFactor, k);
  p.surfFactor = lerp(p.surfFactor, target.surfFactor, k);
  p.scrapeFactor = lerp(p.scrapeFactor, target.scrapeFactor, k);
  p.tuckFactor = lerp(p.tuckFactor, target.tuckFactor, k);
  p.leftHandMode = target.leftHandMode;
  p.rightHandMode = target.rightHandMode;
  p.leftFootMode = target.leftFootMode;
  p.rightFootMode = target.rightFootMode;
}

function updateParticles(state: GameStateData, dt: number): void {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life += dt;
    if (pt.life >= pt.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    if (pt.kind !== 'ring') {
      pt.vy -= pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'spark' && pt.y < 1) {
        pt.y = 1;
        pt.vy = Math.abs(pt.vy) * 0.45;
        pt.vx *= 0.8;
      }
    }
  }

  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    state.afterimages[i].alpha -= dt * 1.9;
    if (state.afterimages[i].alpha <= 0) {
      state.afterimages.splice(i, 1);
    }
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life += dt;
    if (ft.life >= ft.maxLife) {
      state.floatingTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= 0.94;
  }
}

export function stepGame(
  state: GameStateData,
  input: InputState,
  rawDt: number,
  audio: SoundEngine,
  onGameOver: () => void,
): void {
  const dtBase = Math.min(rawDt, 0.05);
  state.time += dtBase;
  state.scarfPhase += dtBase * (6 + state.speed * 0.025);

  const bike = getBike(state.bikeId);

  if (state.mode === 'PAUSED') {
    audio.updateMotor(0, false, false, false, bike.isElectric);
    return;
  }

  if (state.hitStop > 0) {
    state.hitStop -= dtBase;
    return;
  }

  const dt = state.crashed ? dtBase * state.slowMo : dtBase;
  if (state.crashed) {
    state.slowMo = Math.min(1, state.slowMo + dtBase * 0.9);
  }

  state.shake = Math.max(0, state.shake - dtBase * 34);
  state.camZoom = Math.max(0, state.camZoom - dtBase * 0.16);
  state.trickSpamPulse = Math.max(0, state.trickSpamPulse - dtBase * 4.2);
  state.lastBankFlash = Math.max(0, state.lastBankFlash - dtBase * 1.4);

  if (state.mode === 'TITLE_MENU') {
    state.distancePx += state.speed * dt;
    state.wheelRot += (state.speed / bike.wheelRadius) * dt;
    if (!bike.isElectric) {
      state.crankAngle += (state.speed / 44) * dt;
    }
    state.angle = 0.6 + Math.sin(state.time * 1.6) * 0.12;
    state.isWheelie = true;
    state.rearComp = Math.sin(state.time * 4.5) * 0.05;
    state.activeTrick = null;
    updatePose(state, dt);
    if (Math.random() < 0.07) {
      spawnDust(state, state.distancePx - 8, 2, 1, 'rgba(245,210,165,0.22)');
    }
    updateParticles(state, dt);
    audio.updateMotor(0, false, false, false, bike.isElectric);
    return;
  }

  if (state.crashed) {
    state.crashTimer += dtBase;
    state.distancePx += state.bikeSlideVx * dt;
    state.bikeSlideVx = Math.max(0, state.bikeSlideVx - 210 * dt);
    state.wheelRot += (state.bikeSlideVx / bike.wheelRadius) * dt * 0.4;
    state.angle = lerp(state.angle, 1.85, Math.min(1, dt * 8));
    state.rearY = Math.max(0, state.rearY - 200 * dt);

    state.riderOffX += state.riderOffVx * dt;
    state.riderOffVy -= 680 * dt;
    state.riderOffY += state.riderOffVy * dt;
    state.riderOffRot += state.riderOffRotVel * dt;
    if (state.riderOffY < 10) {
      state.riderOffY = 10;
      state.riderOffVy = Math.abs(state.riderOffVy) * 0.3;
      state.riderOffVx *= 0.72;
      state.riderOffRotVel *= 0.65;
    }

    if (state.bikeSlideVx > 40 && Math.random() < 0.45) {
      spawnSparkBurst(state, state.distancePx - 32, 3, 2, 0.7);
    }

    updateParticles(state, dt);
    audio.updateMotor(0, false, false, false, bike.isElectric);
    return;
  }

  // Smooth flat road — no speed bumps or rollers interrupting wheelies!
  if (state.rollers.length > 0) {
    state.rollers = [];
  }

  // Scarcer golden coin lines along wheelie height
  while (state.nextCoinClusterX < state.distancePx + 1800) {
    const baseH = 54 + Math.random() * 48;
    const count = 3 + Math.floor(Math.random() * 2);
    for (let c = 0; c < count; c++) {
      state.coins.push({
        x: state.nextCoinClusterX + c * 46,
        y: baseH + Math.sin((c / (count - 1)) * Math.PI) * 28,
        collected: false,
        bobPhase: c * 0.55,
      });
    }
    state.nextCoinClusterX += 950 + Math.random() * 550;
  }

  // Spawn traffic cones to wheelie over or launch flying!
  while (state.nextConeX < state.distancePx + 1800) {
    const count = Math.random() < 0.35 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      state.cones.push({
        x: state.nextConeX + k * 42,
        y: 0,
        vx: 0,
        vy: 0,
        rot: 0,
        rotVel: 0,
        knocked: false,
        skipped: false,
      });
    }
    state.nextConeX += 920 + Math.random() * 680;
  }

  // Collect coins
  for (let i = state.coins.length - 1; i >= 0; i--) {
    const coin = state.coins[i];
    if (coin.collected || coin.x < state.distancePx - 280) {
      state.coins.splice(i, 1);
      continue;
    }
    const dx = coin.x - (state.distancePx + 36);
    const dy = coin.y - (state.rearY + 62);
    if (dx * dx + dy * dy < 72 * 72) {
      coin.collected = true;
      coinPopupTick += 1;
      state.coinsEarnedRun += 3;
      state.pendingScore += 20;
      spawnTrickPop(state, coin.x, coin.y, '#FDE047', false);
      audio.playPop();
      if (coinPopupTick % 2 === 1) {
        addFloatingText(state, '+3¢', '#FDE047', undefined, 118, 0.9);
      }
      state.coins.splice(i, 1);
    }
  }

  for (let i = state.cones.length - 1; i >= 0; i--) {
    const cone = state.cones[i];
    if (cone.x < state.distancePx - 360) {
      state.cones.splice(i, 1);
      continue;
    }
    if (cone.knocked) {
      cone.vy -= 860 * dt;
      cone.x += cone.vx * dt;
      cone.y += cone.vy * dt;
      cone.rot += cone.rotVel * dt;
      if (cone.y < 0) {
        cone.y = 0;
        cone.vy = Math.abs(cone.vy) * 0.35;
        cone.vx *= 0.72;
        cone.rotVel *= 0.65;
      }
      continue;
    }
    const dx = cone.x - state.distancePx;
    if (Math.abs(dx) < 32 && !cone.skipped) {
      if (state.isWheelie || state.rearY > 24 || state.airborne) {
        cone.skipped = true;
        cone.knocked = true;
        cone.vx = state.speed * 0.62 + 120;
        cone.vy = 210;
        cone.rotVel = 12;
        const skipPts = Math.round(180 * bike.scoreMult);
        state.pendingScore += skipPts;
        state.coinsEarnedRun += 8;
        state.combo += 1;
        state.comboTimer = 2.6;
        if (state.combo > state.maxComboRun) state.maxComboRun = state.combo;
        audio.playTrick(1, state.combo, true);
        addFloatingText(state, 'CONE SKIP!', '#FB923C', `+${skipPts} · +8¢`, 132, 0.98);
      } else {
        // Clipped flat — gently kicks the cone spinning down the road
        cone.knocked = true;
        cone.vx = state.speed * 0.9 + 180;
        cone.vy = 260;
        cone.rotVel = 16;
        state.speed = Math.max(210, state.speed - 45);
        state.shake = Math.max(state.shake, 3.2);
        audio.playLand(0.5);
      }
    }
  }

  // === HOLD-TO-TRICK ENGINE (1-4, unlocked via Shop) ===
  state.heldTrick = input.heldTrick;
  if (state.trickCooldown > 0) state.trickCooldown -= dt;

  if (input.heldTrick !== null) {
    const heldId = input.heldTrick;
    const def = TRICKS[heldId - 1];

    if (state.angle < 12 * DEG && !state.airborne) {
      state.angle = Math.max(state.angle, 28 * DEG);
      state.angVel = Math.max(state.angVel, 2.4 * bike.liftMult);
    }

    state.activeTrick = heldId;
    state.trickHoldTime += dt;
    state.trickTimer = Math.max(state.trickTimer, 0.14);
    state.comboTimer = 2.6;

    const holdEscalation = Math.min(2.5, 1 + state.trickHoldTime * 0.45);
    state.pendingScore += Math.round(def.holdRate * holdEscalation * bike.scoreMult * dt);

    if (heldId === 2) {
      if (Math.random() < 0.35) spawnAfterimage(state, def.accent);
    } else if (heldId === 3) {
      if (Math.random() < 0.14) spawnAfterimage(state, def.accent);
    } else if (heldId === 4) {
      if (state.assist === 'arcade') {
        if (state.angle < 80 * DEG) state.angVel += 4.2 * dt;
        else if (state.angle > 93 * DEG) state.angVel -= 6.5 * dt;
      }
      if (Math.random() < 0.3) spawnAfterimage(state, def.accent);
    } else if (heldId === 8) {
      if (Math.random() < 0.36) spawnAfterimage(state, def.accent);
    } else if (heldId === 5 || heldId === 7) {
      if (Math.random() < 0.2) spawnAfterimage(state, def.accent);
    }
  } else {
    state.trickHoldTime = 0;
    if (state.trickTimer > 0) {
      state.trickTimer -= dt;
      if (state.trickTimer <= 0) {
        state.activeTrick = null;
      }
    }
  }

  state.flipActive = false;
  state.visualSpin = 0;

  // Longitudinal speed
  const minSpeed = state.assist === 'arcade' ? 240 : 200;
  const maxSpeed = bike.isElectric ? 730 : 650;
  if (input.throttle) {
    state.speed += (bike.isElectric ? 390 : 320) * dt;
    // Real pedaling motion on BMX & Dirt Jumper!
    if (!bike.isElectric) {
      state.crankAngle += (state.speed / 44) * dt;
    }
  } else if (input.brake) {
    state.speed -= 310 * dt;
  } else {
    const targetCruise = bike.isElectric ? 355 : 320;
    state.speed += (targetCruise - state.speed) * 0.45 * dt;
  }
  state.speed = Math.max(minSpeed, Math.min(maxSpeed, state.speed));

  const prevRoadH = getRoadHeightAt(state.distancePx, state.rollers);
  state.distancePx += state.speed * dt;
  const newRoadH = getRoadHeightAt(state.distancePx, state.rollers);
  const roadSlopeVy = (newRoadH - prevRoadH) / Math.max(dt, 0.001);

  const prevAirborne = state.airborne;
  if (!state.airborne) {
    if (prevRoadH > newRoadH + 0.8 && roadSlopeVy < -110 && state.speed > 290) {
      state.airborne = true;
      const isRampLaunch = prevRoadH > 34;
      state.rearVy = isRampLaunch
        ? Math.max(380, Math.min(540, state.speed * 0.88))
        : Math.max(185, Math.min(350, state.speed * 0.5));
      state.rearY = newRoadH + 2;
      spawnDust(state, state.distancePx, newRoadH, isRampLaunch ? 10 : 6);
      if (isRampLaunch) {
        state.angVel = Math.max(state.angVel, 1.8);
        audio.playPop();
        addFloatingText(state, 'BIG AIR!', '#FDE047', undefined, 148, 1.05);
      }
    } else {
      state.rearY = newRoadH;
      state.rearVy = 0;
    }
  } else {
    state.rearVy -= 920 * dt;
    state.rearY += state.rearVy * dt;
    if (state.rearY >= MAX_AIR_HEIGHT) {
      state.rearY = MAX_AIR_HEIGHT;
      if (state.rearVy > 0) state.rearVy *= 0.25;
    }
    if (state.rearY <= newRoadH) {
      const impact = Math.abs(state.rearVy) / 400;
      state.rearY = newRoadH;
      state.rearVy = 0;
      state.airborne = false;
      state.flipCountAir = 0;
      state.rearComp = Math.min(1, 0.35 + impact * 0.65);
      state.forkComp = Math.min(1, state.angle < 0.2 ? 0.4 + impact * 0.5 : 0.15);
      spawnDust(state, state.distancePx, newRoadH, 8);
      audio.playLand(impact);
      if (prevAirborne && impact > 0.35) {
        state.shake = Math.max(state.shake, 4.8);
      }
    }
  }

  // Wheelie rotational physics around rear axle
  const isArcade = state.assist === 'arcade';
  const balancePoint = 77 * DEG;
  const gravityTorque = isArcade
    ? -Math.sin(balancePoint - state.angle) * 2.1
    : -Math.sin(balancePoint - state.angle) * 3.1;

  let controlTorque = 0;
  if (input.throttle) {
    const lift = (isArcade ? 5.8 : 6.4) * bike.liftMult;
    controlTorque += lift * (state.angle > 72 * DEG ? 0.62 : 1.0);
    if (state.angle < 0.08 && !state.airborne) {
      spawnDust(state, state.distancePx - 4, state.rearY, 1, 'rgba(220,215,205,0.45)');
    }
  }
  if (input.brake) {
    controlTorque -= isArcade ? 6.8 : 7.6;
  }

  // Gentle auto-balance stabilization while holding tricks 1, 2, 3 in Arcade mode so holding feels epic!
  let arcadeAssistTorque = 0;
  if (isArcade && state.angle > 24 * DEG && state.angle < 92 * DEG) {
    if (input.heldTrick !== null && input.heldTrick !== 4) {
      arcadeAssistTorque = (62 * DEG - state.angle) * 2.2 - state.angVel * 2.6;
    } else if (!input.throttle && !input.brake && input.heldTrick !== 4) {
      arcadeAssistTorque = (58 * DEG - state.angle) * 1.9 - state.angVel * 2.2;
    } else if (input.throttle && state.angle > 78 * DEG) {
      arcadeAssistTorque = -(state.angle - 78 * DEG) * 2.4;
    }
  }

  if (!state.airborne && roadSlopeVy > 85) {
    state.angVel += (roadSlopeVy / 650) * dt * 10;
  }

  const damping = isArcade ? 3.2 : 2.1;
  state.angVel += (gravityTorque + controlTorque + arcadeAssistTorque - state.angVel * damping) * dt;
  state.angVel = Math.max(-7.5, Math.min(7.2, state.angVel));
  state.angle += state.angVel * dt;

  if (state.angle <= 0) {
    if (state.angVel < -1.4) {
      state.forkComp = Math.min(1, Math.abs(state.angVel) / 4.5);
      audio.playLand(Math.abs(state.angVel) / 5);
      spawnDust(state, state.distancePx + bike.wheelbase, state.rearY, 5);
    }
    state.angle = 0;
    state.angVel = Math.max(0, state.angVel);
  }

  state.forkComp = Math.max(0, state.forkComp - dt * 4.5);
  state.rearComp = Math.max(0, state.rearComp - dt * 4.8);
  state.wheelRot += (state.speed / bike.wheelRadius) * dt;

  const scrapingByAngle = !state.airborne && state.angle >= SCRAPE_ANGLE && state.angle < MAX_WHEELIE_ANGLE;
  const scrapingByTrick = !state.airborne && state.activeTrick === 4 && state.angle >= 50 * DEG;
  state.isScraping = scrapingByAngle || scrapingByTrick;

  if (state.isScraping) {
    const scrapeX = state.distancePx - Math.cos(state.angle + TAIL_BASE_ANGLE) * bike.tailDistance;
    if (Math.random() < 0.92) {
      spawnSparkBurst(state, scrapeX, Math.max(2, state.rearY + 2), state.activeTrick === 4 ? 4 : 2, 1.15);
    }
    if (state.activeTrick === 4 && Math.random() < 0.65) {
      spawnSparkBurst(state, scrapeX - 18, Math.max(2, state.rearY + 3), 2, 0.95);
    }
    state.pendingScore += Math.round(105 * bike.scoreMult * dt);
    state.shake = Math.max(state.shake, 1.9);
  }

  if (state.angle >= MAX_WHEELIE_ANGLE) {
    triggerCrash(state, 'LOOPED OUT', audio);
    onGameOver();
    return;
  }

  const wasWheelie = state.isWheelie;
  state.isWheelie = state.angle >= 12 * DEG || state.airborne;
  state.inSweetSpot = state.angle >= 48 * DEG && state.angle <= 86 * DEG;

  if (state.isWheelie) {
    state.wheelieBankGrace = 0.25;
    const distM = (state.speed * dt) / PX_PER_METER;
    state.wheelieDistanceM += distM;
    state.currentWheelieRunM += distM;
    if (state.currentWheelieRunM > state.longestWheelieRunM) {
      state.longestWheelieRunM = state.currentWheelieRunM;
    }

    const rate = state.inSweetSpot ? 72 : 30;
    state.pendingScore += Math.round(rate * bike.scoreMult * dt);

    if (!wasWheelie && state.angle > 14 * DEG) {
      audio.playPop();
    }
  } else if (input.heldTrick === null) {
    if (state.wheelieBankGrace > 0) {
      state.wheelieBankGrace -= dt;
    } else {
      if (state.pendingScore > 0 || state.combo > 0) {
        bankPendingScore(state, audio);
      }
      state.currentWheelieRunM = 0;
    }
  }

  if (state.combo > 0 && !state.isWheelie && input.heldTrick === null) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      bankPendingScore(state, audio);
    }
  }

  updatePose(state, dt);
  updateParticles(state, dt);

  audio.updateMotor((state.speed - 120) / 560, input.throttle, state.isScraping, true, bike.isElectric);
}
