import {
  BikeId,
  BIKES,
  BIKE_TRIMS,
  BikeSpec,
  BikeTrim,
  BikeTrimId,
  GameStateData,
  LOCATIONS,
  LocationPreset,
} from './types';
import { getRoadHeightAt, TAIL_BASE_ANGLE } from './physics';

function getBike(bikeId: BikeId): BikeSpec {
  return BIKES[bikeId] ?? BIKES.surron;
}

function resolveBikeTrim(bike: BikeSpec, baseTrim: BikeTrim): BikeTrim {
  if (!bike.useCustomPalette || !bike.palette) return baseTrim;
  return {
    ...baseTrim,
    primary: bike.palette.primary,
    secondary: bike.palette.secondary,
    frame: bike.palette.frame,
    frameHighlight: bike.palette.frameHighlight,
    fork: bike.palette.fork,
    forkGuard: bike.palette.forkGuard,
    seatStitch: bike.palette.seatStitch,
    riderStripe: bike.palette.primary,
  };
}

interface Vec2 {
  x: number;
  y: number;
}

interface AttachPoints {
  bar: Vec2;
  peg: Vec2;
  seatX: number;
  seatY: number;
}

function solveIK(hip: Vec2, foot: Vec2, len1: number, len2: number, bendDir: number): Vec2 {
  const dx = foot.x - hip.x;
  const dy = foot.y - hip.y;
  let dist = Math.hypot(dx, dy);
  const maxDist = len1 + len2 - 0.5;
  const minDist = Math.abs(len1 - len2) + 0.5;
  if (dist > maxDist) dist = maxDist;
  if (dist < minDist) dist = minDist;

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)));
  const jointOffset = Math.acos(cosAngle) * bendDir;
  return {
    x: hip.x + Math.cos(baseAngle + jointOffset) * len1,
    y: hip.y + Math.sin(baseAngle + jointOffset) * len1,
  };
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  c: Vec2,
  thickness: number,
  color: string,
  outline = '#0B0E14',
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = thickness + 3.4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}

function drawSkyAndParallax(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  groundY: number,
  state: GameStateData,
  loc: LocationPreset,
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, loc.skyTop);
  skyGrad.addColorStop(0.58, loc.skyMid);
  skyGrad.addColorStop(1, loc.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, groundY + 12);

  if (loc.isNight) {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197.3 - state.distancePx * 0.01) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const sy = ((i * 89.7) % Math.max(80, groundY * 0.62)) + 16;
      const twinkle = 0.4 + 0.6 * Math.sin(state.time * 2.2 + i * 1.9);
      ctx.globalAlpha = twinkle * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const sunX = w * 0.72;
  const sunY = groundY * 0.42;
  const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 200);
  halo.addColorStop(0, loc.sunGlow);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 200, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = loc.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, loc.isNight ? 28 : 44, 0, Math.PI * 2);
  ctx.fill();

  if (!loc.isNight) {
    ctx.fillStyle = loc.id === 'sunset' ? 'rgba(255, 232, 200, 0.28)' : 'rgba(255, 255, 255, 0.34)';
    const cloudSpan = w + 380;
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 290 - state.distancePx * 0.03 - state.time * 5) % cloudSpan) + cloudSpan) % cloudSpan - 190;
      const cy = 62 + (i % 3) * 44 + Math.sin(i * 1.7) * 14;
      const cw = 90 + (i % 3) * 45;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, 16, 8);
      ctx.roundRect(cx + cw * 0.2, cy - 12, cw * 0.48, 16, 8);
      ctx.fill();
    }
  }

  const farScroll = state.distancePx * 0.09;
  const farTile = 120;
  const startFar = Math.floor(farScroll / farTile) - 1;
  const endFar = startFar + Math.ceil(w / farTile) + 3;
  ctx.fillStyle = loc.farCity;
  for (let i = startFar; i <= endFar; i++) {
    const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const bx = i * farTile - farScroll;
    const bw = 62 + hash * 64;
    const bh = loc.id === 'docklands' ? 50 + hash * 75 : 58 + hash * 125;
    ctx.fillRect(bx, groundY - bh, bw, bh + 4);

    if (loc.isNight && hash > 0.32) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      for (let wy = groundY - bh + 12; wy < groundY - 22; wy += 16) {
        for (let wx = bx + 8; wx < bx + bw - 12; wx += 14) {
          if (Math.floor(wx * 7 + wy * 3) % 5 === 0) {
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
      ctx.fillStyle = loc.farCity;
    }

    if (loc.id === 'docklands' && i % 4 === 0) {
      ctx.strokeStyle = loc.farCity;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx + 20, groundY - bh);
      ctx.lineTo(bx + 28, groundY - bh - 76);
      ctx.lineTo(bx + 122, groundY - bh - 82);
      ctx.moveTo(bx + 28, groundY - bh - 55);
      ctx.lineTo(bx - 16, groundY - bh - 68);
      ctx.stroke();
    }
  }

  const midScroll = state.distancePx * 0.28;
  const midTile = 210;
  const startMid = Math.floor(midScroll / midTile) - 1;
  const endMid = startMid + Math.ceil(w / midTile) + 3;
  for (let i = startMid; i <= endMid; i++) {
    const hash = Math.abs(Math.sin(i * 78.233) * 14921.3) % 1;
    const x = i * midTile - midScroll;
    const bH = 38 + hash * 48;
    const bW = 128 + hash * 58;
    ctx.fillStyle = loc.midLayer;
    ctx.fillRect(x, groundY - bH - 22, bW, bH + 26);

    ctx.fillStyle = loc.isNight ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, groundY - bH - 22, bW, 3);

    if (loc.id !== 'docklands' && i % 2 === 0) {
      const tx = x + bW + 24;
      const th = 108 + hash * 52;
      const curve = (hash - 0.5) * 28;
      ctx.strokeStyle = loc.midLayer;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, groundY - 20);
      ctx.quadraticCurveTo(tx + curve * 0.6, groundY - th * 0.55, tx + curve, groundY - th);
      ctx.stroke();

      const topX = tx + curve;
      const topY = groundY - th;
      const angles = [-2.6, -2.05, -1.4, -0.75, -0.2, 0.35];
      ctx.lineWidth = 4;
      for (const a of angles) {
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(
          topX + Math.cos(a) * 24,
          topY + Math.sin(a) * 16 - 6,
          topX + Math.cos(a) * 42,
          topY + Math.sin(a) * 28 + 14,
        );
        ctx.stroke();
      }
    }
  }

  const lampScroll = state.distancePx * 0.72;
  const lampTile = 340;
  const startLamp = Math.floor(lampScroll / lampTile) - 1;
  const endLamp = startLamp + Math.ceil(w / lampTile) + 2;
  for (let i = startLamp; i <= endLamp; i++) {
    const lx = i * lampTile - lampScroll;
    ctx.strokeStyle = loc.isNight ? '#1E293B' : '#2E3440';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx, groundY - 12);
    ctx.lineTo(lx, groundY - 175);
    ctx.lineTo(lx + 34, groundY - 180);
    ctx.stroke();

    const cone = ctx.createRadialGradient(lx + 34, groundY - 178, 3, lx + 34, groundY - 95, 118);
    cone.addColorStop(0, loc.isNight ? 'rgba(253, 224, 71, 0.5)' : loc.lightGlow);
    cone.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx + 34, groundY - 178);
    ctx.lineTo(lx - 48, groundY + 12);
    ctx.lineTo(lx + 116, groundY + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = loc.isNight ? '#FEF08A' : '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(lx + 24, groundY - 181, 18, 5, 2);
    ctx.fill();
  }
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  groundY: number,
  bikeScreenX: number,
  state: GameStateData,
  loc: LocationPreset,
): void {
  const camOffsetX = state.distancePx - bikeScreenX;

  const curbTile = 44;
  const startCurb = Math.floor(camOffsetX / curbTile) - 1;
  const endCurb = startCurb + Math.ceil(w / curbTile) + 2;
  for (let i = startCurb; i <= endCurb; i++) {
    ctx.fillStyle = i % 2 === 0 ? loc.curbA : loc.curbB;
    ctx.fillRect(i * curbTile - camOffsetX, groundY - 14, curbTile + 1, 10);
  }

  const roadGrad = ctx.createLinearGradient(0, groundY - 4, 0, h);
  roadGrad.addColorStop(0, loc.roadTop);
  roadGrad.addColorStop(0.28, loc.roadBody);
  roadGrad.addColorStop(1, '#14171D');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, groundY - 4, w, h - groundY + 10);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, groundY - 4, w, 2);

  const dashTile = 128;
  const startDash = Math.floor(camOffsetX / dashTile) - 1;
  const endDash = startDash + Math.ceil(w / dashTile) + 2;
  ctx.fillStyle = loc.lineColor;
  ctx.globalAlpha = loc.isNight ? 0.85 : 0.72;
  for (let i = startDash; i <= endDash; i++) {
    ctx.beginPath();
    ctx.roundRect(i * dashTile - camOffsetX, groundY + 34, 62, 6, 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  const grainTile = 86;
  const startGrain = Math.floor(camOffsetX / grainTile) - 1;
  const endGrain = startGrain + Math.ceil(w / grainTile) + 2;
  for (let i = startGrain; i <= endGrain; i++) {
    const hash = Math.abs(Math.sin(i * 41.3) * 9999) % 1;
    const gx = i * grainTile - camOffsetX;
    const gy = groundY + 14 + hash * Math.max(40, h - groundY - 24);
    ctx.fillRect(gx, gy, 18 + hash * 26, 2);
  }

  for (const r of state.rollers) {
    const sx = r.x - camOffsetX;
    if (sx + r.width < -20 || sx > w + 20) continue;

    if (r.kind === 'ramp') {
      const lipX = sx + r.width * 0.92;
      const lipY = groundY - r.height;

      // Wooden/steel kicker wedge body
      ctx.beginPath();
      ctx.moveTo(sx, groundY + 2);
      const steps = 16;
      for (let s = 1; s <= steps; s++) {
        const t = (s / steps) * 0.92;
        const py = groundY - Math.pow(s / steps, 1.35) * r.height;
        ctx.lineTo(sx + t * r.width, py);
      }
      ctx.lineTo(sx + r.width, groundY + 2);
      ctx.closePath();

      ctx.fillStyle = '#2B303A';
      ctx.fill();
      ctx.strokeStyle = '#14171D';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Diagonal steel bracing struts
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lipX, lipY + 4);
      ctx.lineTo(lipX, groundY);
      ctx.moveTo(sx + r.width * 0.58, groundY - Math.pow(0.58 / 0.92, 1.35) * r.height + 3);
      ctx.lineTo(sx + r.width * 0.58, groundY);
      ctx.stroke();

      // Bright yellow/amber launch deck lip strip
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const t = (s / steps) * 0.92;
        const py = groundY - Math.pow(s / steps, 1.35) * r.height;
        if (s === 0) ctx.moveTo(sx + t * r.width, py);
        else ctx.lineTo(sx + t * r.width, py);
      }
      ctx.stroke();
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(sx, groundY + 2);
    const steps = 18;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const py = groundY - Math.sin(t * Math.PI) * r.height;
      ctx.lineTo(sx + t * r.width, py);
    }
    ctx.lineTo(sx + r.width, groundY + 2);
    ctx.closePath();

    ctx.fillStyle = r.kind === 'speedbump' ? '#474F5B' : loc.roadTop;
    ctx.fill();

    ctx.strokeStyle = r.kind === 'speedbump' ? '#FBBF24' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const py = groundY - Math.sin(t * Math.PI) * r.height;
      if (s === 0) ctx.moveTo(sx + t * r.width, py);
      else ctx.lineTo(sx + t * r.width, py);
    }
    ctx.stroke();
  }
}

function drawCoinsAndCones(
  ctx: CanvasRenderingContext2D,
  w: number,
  groundY: number,
  camOffsetX: number,
  state: GameStateData,
): void {
  // Golden spinning coin pickups
  for (const coin of state.coins) {
    if (coin.collected) continue;
    const sx = coin.x - camOffsetX;
    if (sx < -30 || sx > w + 30) continue;
    const bob = Math.sin(state.time * 4.5 + coin.bobPhase) * 4.5;
    const sy = groundY - coin.y + bob;
    const spinW = Math.max(0.28, Math.abs(Math.cos(state.time * 4.2 + coin.bobPhase)));

    ctx.save();
    ctx.translate(sx, sy);

    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(spinW, 1);
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(-1.8, -5, 3.6, 10);
    ctx.restore();
  }

  // Street traffic cones (orange body + reflective white collar!)
  for (const cone of state.cones) {
    const sx = cone.x - camOffsetX;
    if (sx < -40 || sx > w + 40) continue;
    const sy = groundY - cone.y;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(cone.rot);

    // Rubber square base
    ctx.fillStyle = '#181C24';
    ctx.beginPath();
    ctx.roundRect(-12, -4, 24, 5, 2);
    ctx.fill();

    // Cone body
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#0F131A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-3, -28);
    ctx.lineTo(3, -28);
    ctx.lineTo(9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reflective white collar stripes
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-6.2, -14);
    ctx.lineTo(-4.8, -19.5);
    ctx.lineTo(4.8, -19.5);
    ctx.lineTo(6.2, -14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawSpokedWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  accentColor: string,
  opts: { knobby: boolean; stuntSprocket: boolean; hasRotor: boolean; tireWidth: number; peg?: boolean },
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Rubber tire ring
  ctx.strokeStyle = '#0E1116';
  ctx.lineWidth = opts.tireWidth;
  ctx.beginPath();
  ctx.arc(0, 0, radius - opts.tireWidth * 0.48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, radius - opts.tireWidth * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.rotate(rotation);

  if (opts.knobby) {
    ctx.fillStyle = '#090B0E';
    const knobs = 18;
    for (let i = 0; i < knobs; i++) {
      const a = (i / knobs) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(radius - 2.4, -2.4, 4.6, 4.8);
      ctx.restore();
    }
  }

  // Rim wall
  const rimR = radius - opts.tireWidth;
  ctx.strokeStyle = '#1D222B';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.stroke();

  // Accent rim decal arcs
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const startA = (i * Math.PI * 2) / 3 + 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, rimR - 0.2, startA, startA + 0.62);
    ctx.stroke();
  }

  // Stainless spokes
  ctx.strokeStyle = 'rgba(220, 228, 238, 0.56)';
  ctx.lineWidth = 1.15;
  const spokeCount = radius < 25 ? 14 : 16;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const tangent = i % 2 === 0 ? 0.24 : -0.24;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a + tangent) * 6, Math.sin(a + tangent) * 6);
    ctx.lineTo(Math.cos(a) * (rimR - 1), Math.sin(a) * (rimR - 1));
    ctx.stroke();
  }

  if (opts.stuntSprocket) {
    ctx.fillStyle = '#1A1F27';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentColor;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (opts.hasRotor) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4.5, Math.sin(a) * 4.5);
      ctx.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 10.5);
      ctx.stroke();
    }
  }

  // Hub
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // BMX axle stunt peg!
  if (opts.peg) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-8, -3.5, 16, 7, 3);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** Authentic Street BMX 20" chromoly bike renderer! */
function drawBmxChassis(
  ctx: CanvasRenderingContext2D,
  wheelRot: number,
  crankAngle: number,
  trim: typeof BIKE_TRIMS['orange'],
  silhouetteOnly: boolean,
): AttachPoints {
  const wb = BIKES.bmx.wheelbase;
  const r = BIKES.bmx.wheelRadius;
  const bbX = 33;
  const bbY = -2;
  const seatClusterX = 24;
  const seatClusterY = -33;
  const headTopX = 68;
  const headTopY = -39;
  const headBotX = 72;
  const headBotY = -25;
  const barX = 64;
  const barY = -66;

  // Fat smooth-sidewall BMX street tires + axle stunt pegs!
  drawSpokedWheel(ctx, 0, 0, r, wheelRot, trim.primary, {
    knobby: false,
    stuntSprocket: false,
    hasRotor: false,
    tireWidth: 7.4,
    peg: true,
  });
  drawSpokedWheel(ctx, wb, 0, r, wheelRot, trim.primary, {
    knobby: false,
    stuntSprocket: false,
    hasRotor: false,
    tireWidth: 7.4,
    peg: true,
  });

  // Chain
  if (!silhouetteOnly) {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(bbX, bbY - 8);
    ctx.moveTo(0, 6);
    ctx.lineTo(bbX, bbY + 8);
    ctx.stroke();
  }

  // Classic Chromoly Double-Triangle BMX Frame
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090C11';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(bbX, bbY); // chainstay
  ctx.lineTo(seatClusterX, seatClusterY); // seat tube
  ctx.lineTo(0, 0); // seatstay
  ctx.moveTo(seatClusterX, seatClusterY);
  ctx.lineTo(headTopX, headTopY); // top tube
  ctx.moveTo(bbX, bbY);
  ctx.lineTo(headBotX, headBotY); // down tube
  ctx.moveTo(headTopX, headTopY);
  ctx.lineTo(headBotX, headBotY); // head tube
  ctx.stroke();

  ctx.strokeStyle = trim.primary;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(bbX, bbY);
  ctx.lineTo(seatClusterX, seatClusterY);
  ctx.lineTo(0, 0);
  ctx.moveTo(seatClusterX, seatClusterY);
  ctx.lineTo(headTopX, headTopY);
  ctx.moveTo(bbX, bbY);
  ctx.lineTo(headBotX, headBotY);
  ctx.moveTo(headTopX, headTopY);
  ctx.lineTo(headBotX, headBotY);
  ctx.stroke();

  // Rigid BMX front fork
  ctx.strokeStyle = '#0F131A';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(headBotX, headBotY);
  ctx.lineTo(wb, 0);
  ctx.stroke();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(headBotX + 1, headBotY + 1);
  ctx.lineTo(wb, 0);
  ctx.stroke();

  // Tall 2-piece BMX Crossbar Handlebars
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(headTopX, headTopY);
  ctx.lineTo(barX, barY);
  ctx.moveTo(barX - 7, barY + 10);
  ctx.lineTo(barX + 9, barY + 10); // classic BMX crossbar!
  ctx.stroke();

  if (!silhouetteOnly) {
    // BMX rubber grip & anodized bar end
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(barX, barY, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Small 25T BMX sprocket & 3-piece crankset + pedal
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(bbX, bbY, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = trim.secondary;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const px = bbX + Math.cos(crankAngle) * 10;
    const py = bbY + Math.sin(crankAngle) * 10;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bbX, bbY);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.fillStyle = '#0F131A';
    ctx.beginPath();
    ctx.roundRect(px - 5.5, py - 2.2, 11, 4.4, 2);
    ctx.fill();
  }

  // Slammed pivotal BMX saddle
  const seatX = seatClusterX - 2;
  const seatY = seatClusterY - 12;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(seatClusterX, seatClusterY);
  ctx.lineTo(seatX, seatY + 2);
  ctx.stroke();
  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.ellipse(seatX + 1, seatY, 12, 4.5, -0.18, 0, Math.PI * 2);
  ctx.fill();

  return { bar: { x: barX, y: barY }, peg: { x: bbX - 1, y: bbY + 3 }, seatX: seatX + 2, seatY: seatY - 3 };
}

/** Authentic Sloped Dirt Jumper 26" MTB renderer! */
function drawDirtJumperChassis(
  ctx: CanvasRenderingContext2D,
  wheelRot: number,
  forkComp: number,
  trim: typeof BIKE_TRIMS['orange'],
  silhouetteOnly: boolean,
): AttachPoints {
  const wb = BIKES.dirtjumper.wheelbase;
  const r = BIKES.dirtjumper.wheelRadius;
  const forkShift = silhouetteOnly ? 0 : forkComp * 9;
  const bbX = 36;
  const bbY = -3;
  const seatClusterX = 25;
  const seatClusterY = -35;
  const headTopX = 72;
  const headTopY = -50 + forkShift * 0.5;
  const headBotX = 76;
  const headBotY = -34 + forkShift * 0.5;
  const barX = 68;
  const barY = -66 + forkShift * 0.5;

  drawSpokedWheel(ctx, 0, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: false,
    hasRotor: true,
    tireWidth: 7.8,
  });
  drawSpokedWheel(ctx, wb, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: false,
    hasRotor: true,
    tireWidth: 7.8,
  });

  if (!silhouetteOnly) {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(bbX, bbY - 8);
    ctx.moveTo(0, 6);
    ctx.lineTo(bbX, bbY + 8);
    ctx.stroke();
  }

  // Thick sloped alloy hardtail frame
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090C11';
  ctx.lineWidth = 9.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(bbX, bbY);
  ctx.lineTo(seatClusterX, seatClusterY);
  ctx.lineTo(0, 0);
  ctx.moveTo(seatClusterX, seatClusterY);
  ctx.lineTo(headTopX, headTopY);
  ctx.moveTo(bbX, bbY);
  ctx.lineTo(headBotX, headBotY);
  ctx.stroke();

  ctx.strokeStyle = trim.frame === '#14171D' ? '#2B3240' : trim.frame;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(bbX, bbY);
  ctx.lineTo(seatClusterX, seatClusterY);
  ctx.lineTo(0, 0);
  ctx.moveTo(seatClusterX, seatClusterY);
  ctx.lineTo(headTopX, headTopY);
  ctx.moveTo(bbX, bbY);
  ctx.lineTo(headBotX, headBotY);
  ctx.stroke();

  if (!silhouetteOnly) {
    ctx.strokeStyle = trim.primary;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(41, -10);
    ctx.lineTo(71, -35 + forkShift * 0.4);
    ctx.stroke();
  }

  // Suspension DJ Fork (Pike / Bomber style)
  const midX = headBotX + (wb - headBotX) * 0.45;
  const midY = headBotY + (0 - headBotY) * 0.45;
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(headBotX, headBotY);
  ctx.lineTo(midX, midY);
  ctx.stroke();
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(wb, 0);
  ctx.stroke();

  // Wide riser MTB bars
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(headTopX, headTopY);
  ctx.lineTo(barX, barY);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(barX, barY, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(bbX, bbY, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(bbX, bbY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const seatX = seatClusterX - 2;
  const seatY = seatClusterY - 12;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(seatClusterX, seatClusterY);
  ctx.lineTo(seatX, seatY + 2);
  ctx.stroke();
  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.ellipse(seatX + 2, seatY, 13.5, 4.5, -0.15, 0, Math.PI * 2);
  ctx.fill();

  return { bar: { x: barX, y: barY }, peg: { x: bbX - 2, y: bbY + 3 }, seatX: seatX + 3, seatY: seatY - 3 };
}

/** Authentic Surron Light Bee X & Ultra Bee electric moto renderer! */
function drawSurronChassis(
  ctx: CanvasRenderingContext2D,
  bike: BikeSpec,
  wheelRot: number,
  rearComp: number,
  forkComp: number,
  isScraping: boolean,
  trim: BikeTrim,
  silhouetteOnly = false,
): AttachPoints {
  const isUltra = bike.chassis === 'ultrabee';
  const s = isUltra ? 1.09 : 1.0;
  const wb = bike.wheelbase;
  const r = bike.wheelRadius;
  const tailDist = bike.tailDistance;

  const rearShift = silhouetteOnly ? 0 : rearComp * 8;
  const forkShift = silhouetteOnly ? 0 : forkComp * 12;

  const pivotX = 39 * s;
  const pivotY = -14 * s + rearShift * 0.4;
  const headX = 76 * s;
  const headY = -62 * s + forkShift * 0.52;
  const barX = 73 * s;
  const barY = -80 * s + forkShift * 0.52;
  const pegX = 34 * s;
  const pegY = -12 * s + rearShift * 0.35;
  const seatBackX = -10 * s;
  const seatBackY = -53 * s + rearShift * 0.72;
  const seatFrontX = 58 * s;
  const seatFrontY = -56 * s + rearShift * 0.55;

  drawSpokedWheel(ctx, 0, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: true,
    hasRotor: false,
    tireWidth: isUltra ? 10 : 9.2,
  });
  drawSpokedWheel(ctx, wb, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: false,
    hasRotor: true,
    tireWidth: isUltra ? 10 : 9.2,
  });

  if (!silhouetteOnly) {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -wheelRot * 12;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(pivotX + 8, pivotY - 5);
    ctx.moveTo(0, 13);
    ctx.lineTo(pivotX + 8, pivotY + 7);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Sculpted cast-aluminum swingarm
  ctx.fillStyle = trim.frame;
  ctx.strokeStyle = '#090C11';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2, -4);
  ctx.lineTo(pivotX + 2, pivotY - 8);
  ctx.lineTo(pivotX + 4, pivotY + 5);
  ctx.lineTo(-2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.frameHighlight;
    ctx.fillRect(10 * s, pivotY * 0.38 - 1, 18 * s, 2.2);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(1, -18 * s, 9, 7, 2);
    ctx.fill();
  }

  // Rear shock linkage + coil
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(28 * s, -12 * s + rearShift * 0.3);
  ctx.lineTo(52 * s, -44 * s + rearShift);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.strokeStyle = trim.primary;
    ctx.lineWidth = 3.8;
    ctx.setLineDash([3.5, 3]);
    ctx.beginPath();
    ctx.moveTo(32 * s, -17 * s + rearShift * 0.35);
    ctx.lineTo(48 * s, -39 * s + rearShift * 0.85);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = trim.fork;
    ctx.beginPath();
    ctx.roundRect(45 * s, -45 * s + rearShift, 6, 13, 2);
    ctx.fill();
  }

  // Mid-drive electric motor cylinder
  ctx.fillStyle = '#0F131A';
  ctx.beginPath();
  ctx.roundRect(35 * s, -28 * s + rearShift * 0.42, 28 * s, 22 * s, 6);
  ctx.fill();
  if (!silhouetteOnly) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.moveTo((39 + f * 5) * s, -25 * s + rearShift * 0.42);
      ctx.lineTo((39 + f * 5) * s, -9 * s + rearShift * 0.42);
      ctx.stroke();
    }
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(42 * s, -15 * s + rearShift * 0.4, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F131A';
    ctx.beginPath();
    ctx.arc(42 * s, -15 * s + rearShift * 0.4, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Iconic angled Surron Battery Pack
  ctx.save();
  ctx.translate(56 * s, -38 * s + rearShift * 0.62);
  ctx.rotate(-0.44);
  const bw = isUltra ? 34 : 30;
  const bh = isUltra ? 53 : 48;
  ctx.fillStyle = '#101319';
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -27, bw, bh, 4);
  ctx.fill();
  if (!silhouetteOnly) {
    ctx.strokeStyle = '#2A313D';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#262C36';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 2, -31, bw - 4, 7, 3);
    ctx.fill();
    ctx.fillStyle = trim.primary;
    ctx.fillRect(-bw / 2 + 4, -18, bw - 8, 12);
    ctx.fillStyle = '#0E1116';
    ctx.font = '800 5.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isUltra ? 'ULTRA' : 'SUR-RON', 0, -10.2);
    ctx.fillStyle = trim.secondary;
    ctx.fillRect(-bw / 2 + 6, -4, bw - 12, 2.4);
  }
  ctx.restore();

  // Forged split-cradle twin-spar frame
  ctx.fillStyle = trim.frame;
  ctx.strokeStyle = '#090C11';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pivotX - 4, pivotY - 4);
  ctx.lineTo(39 * s, -44 * s + rearShift * 0.72);
  ctx.lineTo(75 * s, -62 * s + rearShift * 0.42);
  ctx.lineTo(75 * s, -42 * s + rearShift * 0.42);
  ctx.lineTo(49 * s, -45 * s + rearShift * 0.65);
  ctx.lineTo(44 * s, -22 * s + rearShift * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = trim.frame;
  ctx.lineWidth = 8.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pivotX + 2, pivotY - 2);
  ctx.lineTo(74 * s, -46 * s + rearShift * 0.45);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.strokeStyle = trim.frameHighlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(41 * s, -43 * s + rearShift * 0.7);
    ctx.lineTo(73 * s, -61 * s + rearShift * 0.42);
    ctx.stroke();
    ctx.fillStyle = trim.primary;
    ctx.fillRect(51 * s, -55 * s + rearShift * 0.52, 16 * s, 2.4);
  }

  // Subframe & 12 o'clock scrape bar
  ctx.strokeStyle = '#1E242D';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(pivotX + 1, -26 * s + rearShift * 0.5);
  ctx.lineTo(-14 * s, -47 * s + rearShift * 0.72);
  ctx.moveTo(39 * s, -44 * s + rearShift * 0.72);
  ctx.lineTo(-14 * s, -50 * s + rearShift * 0.72);
  ctx.stroke();

  const tailTipX = -Math.cos(TAIL_BASE_ANGLE) * tailDist;
  const tailTipY = -Math.sin(TAIL_BASE_ANGLE) * tailDist + rearShift * 0.6;
  ctx.strokeStyle = isScraping && !silhouetteOnly ? '#FEF08A' : '#14171D';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-4, -49 * s + rearShift * 0.72);
  ctx.quadraticCurveTo(-28 * s, -50 * s + rearShift * 0.72, tailTipX + 6, tailTipY - 22);
  ctx.stroke();

  if (!silhouetteOnly) {
    if (isScraping) {
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(tailTipX + 6, tailTipY - 22, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tailTipX + 6, tailTipY - 22, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(-27 * s, -51 * s + rearShift * 0.72, 11, 4.2, 2);
    ctx.fill();
  }

  // Ribbed MX Seat
  ctx.fillStyle = '#0D0F14';
  ctx.beginPath();
  ctx.moveTo(seatBackX, seatBackY);
  ctx.lineTo(seatFrontX, seatFrontY);
  ctx.lineTo(seatFrontX + 12, seatFrontY - 5);
  ctx.lineTo(seatFrontX - 4, seatFrontY - 11);
  ctx.lineTo(seatBackX + 4, seatBackY - 9);
  ctx.closePath();
  ctx.fill();
  if (!silhouetteOnly) {
    ctx.strokeStyle = trim.seatStitch;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const rx = seatBackX + (14 + i * 9) * s;
      ctx.beginPath();
      ctx.moveTo(rx, seatBackY - 2);
      ctx.lineTo(rx - 2, seatBackY - 9);
      ctx.stroke();
    }
  }

  // Footpeg
  ctx.fillStyle = trim.primary;
  ctx.beginPath();
  ctx.roundRect(pegX - 5, pegY - 2.5, 12, 5, 2);
  ctx.fill();

  // USD Inverted Front Forks
  const midForkX = headX + (wb - headX) * 0.56;
  const midForkY = headY + (0 - headY) * 0.56;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 5.4 * s;
  ctx.beginPath();
  ctx.moveTo(midForkX, midForkY);
  ctx.lineTo(wb, 0);
  ctx.stroke();
  ctx.strokeStyle = isUltra ? '#D97706' : trim.fork;
  ctx.lineWidth = 8.4 * s;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(midForkX, midForkY);
  ctx.stroke();

  if (!silhouetteOnly) {
    ctx.strokeStyle = trim.forkGuard;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(midForkX + 4, midForkY - 2);
    ctx.lineTo(wb + 4, -5);
    ctx.stroke();
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.roundRect(headX - 6, headY - 4, 13, 5, 2);
    ctx.roundRect(headX - 6, headY + 9, 13, 5, 2);
    ctx.fill();
  }

  // High MX front fender + LED headlight mask + dash
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(74 * s, -45 * s + forkShift * 0.45);
  ctx.quadraticCurveTo(98 * s, -53 * s + forkShift * 0.45, 122 * s, -39 * s + forkShift * 0.45);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.strokeStyle = trim.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(82 * s, -47 * s + forkShift * 0.45);
    ctx.quadraticCurveTo(100 * s, -52 * s + forkShift * 0.45, 118 * s, -41 * s + forkShift * 0.45);
    ctx.stroke();
  }

  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.roundRect(80 * s, -70 * s + forkShift * 0.48, 13, 17, 3);
  ctx.fill();
  if (!silhouetteOnly) {
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(80 * s + 9, -67 * s + forkShift * 0.48, 4.2, 11);
  }

  // Riser handlebars
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(headX, headY - 2);
  ctx.lineTo(barX, barY);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(barX, barY, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return { bar: { x: barX, y: barY }, peg: { x: pegX, y: pegY }, seatX: seatBackX + 24 * s, seatY: seatBackY - 9 };
}

/** 125cc Pit Bike mini moto renderer */
function drawPitBikeChassis(
  ctx: CanvasRenderingContext2D,
  wheelRot: number,
  rearComp: number,
  forkComp: number,
  isScraping: boolean,
  trim: typeof BIKE_TRIMS['orange'],
  silhouetteOnly: boolean,
): AttachPoints {
  const wb = BIKES.pitbike.wheelbase;
  const r = BIKES.pitbike.wheelRadius;
  const rearShift = silhouetteOnly ? 0 : rearComp * 6;
  const forkShift = silhouetteOnly ? 0 : forkComp * 9;

  drawSpokedWheel(ctx, 0, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: true,
    hasRotor: false,
    tireWidth: 8.6,
  });
  drawSpokedWheel(ctx, wb, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: false,
    hasRotor: true,
    tireWidth: 8.6,
  });

  // High exhaust muffler pipe under seat
  if (!silhouetteOnly) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, -12 + rearShift * 0.3);
    ctx.lineTo(24, -26 + rearShift * 0.4);
    ctx.lineTo(-4, -36 + rearShift * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = trim.primary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-14, -41 + rearShift * 0.6, 20, 8, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Mini twin-spar perimeter frame + swingarm
  ctx.strokeStyle = trim.frameHighlight;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, -10 + rearShift * 0.3);
  ctx.lineTo(62, -43 + rearShift * 0.4);
  ctx.stroke();

  // Horizontal 125cc cylinder engine block
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(30, -24 + rearShift * 0.35, 24, 17, 4);
  ctx.fill();
  ctx.fillStyle = '#0F131A';
  ctx.fillRect(46, -22 + rearShift * 0.35, 11, 13);

  // Sloped gas tank shroud + plastics
  ctx.fillStyle = trim.primary;
  ctx.beginPath();
  ctx.moveTo(30, -39 + rearShift * 0.55);
  ctx.lineTo(64, -47 + rearShift * 0.45);
  ctx.lineTo(54, -29 + rearShift * 0.45);
  ctx.lineTo(32, -30 + rearShift * 0.5);
  ctx.closePath();
  ctx.fill();

  // Seat + rear fender
  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.moveTo(-12, -39 + rearShift * 0.65);
  ctx.lineTo(42, -42 + rearShift * 0.55);
  ctx.lineTo(46, -47 + rearShift * 0.55);
  ctx.lineTo(-10, -45 + rearShift * 0.65);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isScraping && !silhouetteOnly ? '#FEF08A' : trim.primary;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, -42 + rearShift * 0.65);
  ctx.lineTo(-28, -45 + rearShift * 0.65);
  ctx.stroke();

  // USD mini forks
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(64, -44 + forkShift * 0.45);
  ctx.lineTo(wb, 0);
  ctx.stroke();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.moveTo(64, -44 + forkShift * 0.45);
  ctx.lineTo(76, -24 + forkShift * 0.25);
  ctx.stroke();

  // High mini fender & bars
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(66, -34 + forkShift * 0.4);
  ctx.quadraticCurveTo(86, -40 + forkShift * 0.4, 102, -30 + forkShift * 0.4);
  ctx.stroke();

  const barX = 62;
  const barY = -65 + forkShift * 0.45;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(64, -44 + forkShift * 0.45);
  ctx.lineTo(barX, barY);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(barX, barY, 4.4, 0, Math.PI * 2);
    ctx.fill();
    // White MX front number plate
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(68, -55 + forkShift * 0.4, 9, 13, 2);
    ctx.fill();
  }

  return { bar: { x: barX, y: barY }, peg: { x: 32, y: -9 }, seatX: 16, seatY: -47 };
}

/** Supermoto 450 street weapon renderer */
function drawSupermotoChassis(
  ctx: CanvasRenderingContext2D,
  wheelRot: number,
  rearComp: number,
  forkComp: number,
  isScraping: boolean,
  trim: typeof BIKE_TRIMS['orange'],
  silhouetteOnly: boolean,
): AttachPoints {
  const wb = BIKES.supermoto.wheelbase;
  const r = BIKES.supermoto.wheelRadius;
  const rearShift = silhouetteOnly ? 0 : rearComp * 7;
  const forkShift = silhouetteOnly ? 0 : forkComp * 10;

  // Fat smooth street slicks + giant 320mm front brake rotor!
  drawSpokedWheel(ctx, 0, 0, r, wheelRot, trim.primary, {
    knobby: false,
    stuntSprocket: true,
    hasRotor: false,
    tireWidth: 9.8,
  });
  drawSpokedWheel(ctx, wb, 0, r, wheelRot, trim.primary, {
    knobby: false,
    stuntSprocket: false,
    hasRotor: true,
    tireWidth: 9.8,
  });

  // Twin-spar silver alloy frame & swingarm
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34, -12 + rearShift * 0.35);
  ctx.lineTo(75, -56 + rearShift * 0.4);
  ctx.stroke();

  // Sharp exhaust canister
  if (!silhouetteOnly) {
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = trim.secondary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-24, -46 + rearShift * 0.65, 32, 9, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted 450 engine case
  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.roundRect(33, -34 + rearShift * 0.4, 30, 26, 6);
  ctx.fill();

  // Aggressive angled Supermoto shrouds
  ctx.fillStyle = trim.primary;
  ctx.beginPath();
  ctx.moveTo(32, -48 + rearShift * 0.55);
  ctx.lineTo(80, -61 + rearShift * 0.45);
  ctx.lineTo(68, -32 + rearShift * 0.45);
  ctx.lineTo(34, -36 + rearShift * 0.5);
  ctx.closePath();
  ctx.fill();

  // Side race plate
  if (!silhouetteOnly) {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-4, -46 + rearShift * 0.68);
    ctx.lineTo(24, -47 + rearShift * 0.6);
    ctx.lineTo(18, -35 + rearShift * 0.6);
    ctx.lineTo(-8, -35 + rearShift * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F131A';
    ctx.font = '800 8px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('45', 8, -38.5 + rearShift * 0.65);
  }

  // Flat seat + sharp rear tail & glowing scrape bar
  ctx.fillStyle = '#0D1016';
  ctx.beginPath();
  ctx.moveTo(-18, -50 + rearShift * 0.68);
  ctx.lineTo(58, -54 + rearShift * 0.52);
  ctx.lineTo(62, -60 + rearShift * 0.52);
  ctx.lineTo(-16, -57 + rearShift * 0.68);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isScraping && !silhouetteOnly ? '#FEF08A' : '#111419';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-16, -53 + rearShift * 0.68);
  ctx.lineTo(-38, -57 + rearShift * 0.68);
  ctx.stroke();

  // USD beefy street forks + short supermoto front fender
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(76, -58 + forkShift * 0.45);
  ctx.lineTo(wb, 0);
  ctx.stroke();
  ctx.strokeStyle = '#1E242E';
  ctx.lineWidth = 8.4;
  ctx.beginPath();
  ctx.moveTo(76, -58 + forkShift * 0.45);
  ctx.lineTo(92, -30 + forkShift * 0.25);
  ctx.stroke();

  ctx.strokeStyle = trim.primary;
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.moveTo(84, -40 + forkShift * 0.35);
  ctx.quadraticCurveTo(106, -42 + forkShift * 0.35, 118, -31 + forkShift * 0.35);
  ctx.stroke();

  const barX = 72;
  const barY = -78 + forkShift * 0.48;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(76, -58 + forkShift * 0.45);
  ctx.lineTo(barX, barY);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(barX, barY, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }

  return { bar: { x: barX, y: barY }, peg: { x: 35, y: -11 }, seatX: 20, seatY: -59 };
}

/** Full-size Stark Varg 80HP Electric MX Weapon renderer! */
function drawStarkVargChassis(
  ctx: CanvasRenderingContext2D,
  wheelRot: number,
  rearComp: number,
  forkComp: number,
  isScraping: boolean,
  trim: typeof BIKE_TRIMS['orange'],
  silhouetteOnly: boolean,
): AttachPoints {
  const wb = BIKES.starkvarg.wheelbase;
  const r = BIKES.starkvarg.wheelRadius;
  const rearShift = silhouetteOnly ? 0 : rearComp * 9;
  const forkShift = silhouetteOnly ? 0 : forkComp * 13;

  drawSpokedWheel(ctx, 0, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: true,
    hasRotor: false,
    tireWidth: 10.6,
  });
  drawSpokedWheel(ctx, wb, 0, r, wheelRot, trim.primary, {
    knobby: true,
    stuntSprocket: false,
    hasRotor: true,
    tireWidth: 10.6,
  });

  // Muscular aluminum swingarm & gold coil monoshock
  ctx.fillStyle = '#181C24';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(42, -16 + rearShift * 0.4);
  ctx.lineTo(42, -6 + rearShift * 0.4);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 4.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(32, -15 + rearShift * 0.3);
  ctx.lineTo(54, -49 + rearShift * 0.85);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sculpted carbon battery/motor monocoque core
  ctx.fillStyle = '#101319';
  ctx.beginPath();
  ctx.moveTo(40, -14 + rearShift * 0.4);
  ctx.lineTo(78, -22 + rearShift * 0.4);
  ctx.lineTo(80, -64 + rearShift * 0.45);
  ctx.lineTo(44, -54 + rearShift * 0.65);
  ctx.closePath();
  ctx.fill();

  // Razor-sharp factory electric MX shrouds (signature Stark silhouette!)
  ctx.fillStyle = silhouetteOnly ? trim.primary : '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(34, -54 + rearShift * 0.6);
  ctx.lineTo(88, -68 + rearShift * 0.48);
  ctx.lineTo(76, -34 + rearShift * 0.45);
  ctx.lineTo(40, -40 + rearShift * 0.55);
  ctx.closePath();
  ctx.fill();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.moveTo(44, -52 + rearShift * 0.58);
    ctx.lineTo(86, -65 + rearShift * 0.48);
    ctx.lineTo(76, -54 + rearShift * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F131A';
    ctx.font = '800 6.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VARG', 66, -44 + rearShift * 0.5);
  }

  // Long aggressive flat MX seat + sweeping tail fender
  ctx.fillStyle = '#0B0E14';
  ctx.beginPath();
  ctx.moveTo(-18, -58 + rearShift * 0.72);
  ctx.lineTo(66, -62 + rearShift * 0.52);
  ctx.lineTo(72, -68 + rearShift * 0.52);
  ctx.lineTo(-14, -65 + rearShift * 0.72);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isScraping && !silhouetteOnly ? '#FEF08A' : trim.primary;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-14, -61 + rearShift * 0.72);
  ctx.lineTo(-42, -64 + rearShift * 0.72);
  ctx.stroke();

  // Giant Gold Factory USD Forks + sharp high fender
  const headX = 82;
  const headY = -68 + forkShift * 0.52;
  const midX = headX + (wb - headX) * 0.55;
  const midY = headY + (0 - headY) * 0.55;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 5.8;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(wb, 0);
  ctx.stroke();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 9.2;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(midX, midY);
  ctx.stroke();

  ctx.strokeStyle = silhouetteOnly ? trim.primary : '#F8FAFC';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(80, -48 + forkShift * 0.45);
  ctx.quadraticCurveTo(106, -58 + forkShift * 0.45, 132, -42 + forkShift * 0.45);
  ctx.stroke();

  const barX = 79;
  const barY = -89 + forkShift * 0.52;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(barX, barY);
  ctx.stroke();
  if (!silhouetteOnly) {
    ctx.fillStyle = trim.primary;
    ctx.beginPath();
    ctx.arc(barX, barY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  return { bar: { x: barX, y: barY }, peg: { x: 38, y: -12 }, seatX: 22, seatY: -68 };
}

function drawSelectedBike(
  ctx: CanvasRenderingContext2D,
  bike: BikeSpec,
  wheelRot: number,
  crankAngle: number,
  rearComp: number,
  forkComp: number,
  isScraping: boolean,
  trim: BikeTrim,
  silhouetteOnly = false,
): AttachPoints {
  switch (bike.chassis) {
    case 'bmx':
      return drawBmxChassis(ctx, wheelRot, crankAngle, trim, silhouetteOnly);
    case 'pitbike':
      return drawPitBikeChassis(ctx, wheelRot, rearComp, forkComp, isScraping, trim, silhouetteOnly);
    case 'dirtjumper':
      return drawDirtJumperChassis(ctx, wheelRot, forkComp, trim, silhouetteOnly);
    case 'supermoto':
      return drawSupermotoChassis(ctx, wheelRot, rearComp, forkComp, isScraping, trim, silhouetteOnly);
    case 'starkvarg':
      return drawStarkVargChassis(ctx, wheelRot, rearComp, forkComp, isScraping, trim, silhouetteOnly);
    default:
      return drawSurronChassis(ctx, bike, wheelRot, rearComp, forkComp, isScraping, trim, silhouetteOnly);
  }
}

/** Public helper for rendering live bike previews inside the Shop modal */
export function renderBikePreview(canvas: HTMLCanvasElement, bikeId: BikeId, trimId: BikeTrimId): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 240;
  const h = 112;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const spec = getBike(bikeId);
  const trim = resolveBikeTrim(spec, BIKE_TRIMS[trimId]);
  const scale =
    spec.chassis === 'starkvarg' || spec.chassis === 'ultrabee'
      ? 0.76
      : spec.chassis === 'bmx' || spec.chassis === 'pitbike'
        ? 0.96
        : 0.85;

  ctx.save();
  ctx.translate(w / 2 - (spec.wheelbase * scale) / 2, h - 16 - spec.wheelRadius * scale);
  ctx.scale(scale, scale);
  drawSelectedBike(ctx, spec, 0.35, 0.4, 0, 0, false, trim, false);
  ctx.restore();
}

function drawBalanceArc(
  ctx: CanvasRenderingContext2D,
  rearScreenX: number,
  rearScreenY: number,
  state: GameStateData,
): void {
  if (state.mode !== 'PLAYING' || state.angle < 0.08) return;

  const r = getBike(state.bikeId).wheelRadius + 46;
  ctx.save();
  ctx.translate(rearScreenX, rearScreenY);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.02, -111 * (Math.PI / 180), true);
  ctx.stroke();

  ctx.strokeStyle = state.inSweetSpot ? 'rgba(251, 191, 36, 0.82)' : 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, -48 * (Math.PI / 180), -86 * (Math.PI / 180), true);
  ctx.stroke();

  ctx.strokeStyle = state.angle > 92 * (Math.PI / 180) ? 'rgba(239, 68, 68, 0.96)' : 'rgba(239, 68, 68, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, -94 * (Math.PI / 180), -111 * (Math.PI / 180), true);
  ctx.stroke();

  const mx = Math.cos(-state.angle) * r;
  const my = Math.sin(-state.angle) * r;
  ctx.fillStyle = state.angle > 92 * (Math.PI / 180) ? '#EF4444' : state.inSweetSpot ? '#FDE047' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Detailed skate/MX sneaker rotated cleanly along the ankle angle! */
function drawSneaker(
  ctx: CanvasRenderingContext2D,
  ankle: Vec2,
  footAngle: number,
  upperColor: string,
  accentColor: string,
  isBack: boolean,
): void {
  ctx.save();
  ctx.translate(ankle.x, ankle.y);
  ctx.rotate(footAngle);

  // Subtle ribbed crew sock cuff peeking out above collar
  ctx.fillStyle = isBack ? '#CBD5E1' : '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(-4.5, -6, 9, 5.5, 2);
  ctx.fill();

  // Main upper shoe silhouette (high-top skate shoe profile)
  ctx.fillStyle = upperColor;
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-7.5, -2.5); // heel collar back
  ctx.lineTo(2.5, -3.5); // tongue / ankle front
  ctx.quadraticCurveTo(9, -1, 14.5, 2.5); // vamp curving down to toe box
  ctx.quadraticCurveTo(16.2, 5.2, 13.5, 6.5); // rounded toe cap
  ctx.lineTo(-7.5, 6.5); // flat sole bottom
  ctx.quadraticCurveTo(-9.2, 4.5, -7.5, -2.5); // heel counter
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent side stripe (classic skate shoe wave!)
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 2.2);
  ctx.quadraticCurveTo(2.5, 3.8, 9.5, 2.4);
  ctx.stroke();

  // White vulcanized rubber cup sole & toe bumper
  ctx.fillStyle = isBack ? '#E2E8F0' : '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(-8.2, 4.2, 23.2, 3.2, 1.5);
  ctx.fill();
  // Dark waffle tread underline
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7.5, 7.2);
  ctx.lineTo(14.5, 7.2);
  ctx.stroke();

  // Crisp lace ticks
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(3.5, -1.6);
  ctx.lineTo(5.8, -0.5);
  ctx.moveTo(6.2, -0.2);
  ctx.lineTo(8.5, 0.9);
  ctx.stroke();

  ctx.restore();
}

function drawRider(
  ctx: CanvasRenderingContext2D,
  state: GameStateData,
  trim: typeof BIKE_TRIMS['orange'],
  bar: Vec2,
  peg: Vec2,
  seatX: number,
  seatY: number,
): void {
  const bike = getBike(state.bikeId);
  const pose = state.currentPose;
  const popLift = state.trickSpamPulse * 5;
  const isPedalBike = bike.chassis === 'bmx' || bike.chassis === 'dirtjumper';
  const bikeOffset =
    bike.chassis === 'bmx'
      ? -10
      : bike.chassis === 'pitbike'
        ? -12
        : bike.chassis === 'ultrabee'
          ? 6
          : bike.chassis === 'starkvarg'
            ? 10
            : 0;

  const hip: Vec2 = { x: pose.hipX + (bike.chassis === 'bmx' ? -4 : 0), y: pose.hipY - bikeOffset - popLift * 0.4 };
  const shoulder: Vec2 = { x: pose.shoulderX + (bike.chassis === 'bmx' ? -4 : 0), y: pose.shoulderY - bikeOffset - popLift };

  const getFootData = (mode: string, isLeft: boolean): { pos: Vec2; angle: number } => {
    const spread = isLeft ? -4 : 4;
    if (mode === 'seat') {
      // Both sneakers clearly planted flat right on top of the seat!
      return { pos: { x: seatX + (isLeft ? -7 : 7), y: seatY - 6 }, angle: -0.04 };
    }
    if (mode === 'sky') {
      // Dynamic heel-click kick on Seat Surf!
      return { pos: { x: seatX + 30, y: seatY - 40 }, angle: -0.68 };
    }
    if (mode === 'super') {
      // Toes pointed sleekly backward streamlining straight off the rear fender!
      const bob = Math.sin(state.time * 22 + (isLeft ? 0 : 1.5)) * 4;
      return {
        pos: { x: -102 + (isLeft ? -10 : 4), y: -74 - bikeOffset + (isLeft ? -8 : 10) + bob },
        angle: 0.48,
      };
    }
    if (mode === 'tail') {
      // Back foot resting braced cleanly on the 12 o'clock stunt tailbar
      return { pos: { x: -28, y: -52 - bikeOffset }, angle: 0.32 };
    }
    if (mode === 'cancan') {
      // Leg kicked high and backward over the seat tail!
      const bob = Math.sin(state.time * 16) * 3;
      return { pos: { x: seatX - 38, y: seatY - 34 + bob }, angle: 0.52 };
    }
    if (mode === 'dangle') {
      // Leg dropped low alongside the frame with a relaxed skate angle
      const sway = Math.sin(state.time * 14) * 2.5;
      return { pos: { x: peg.x - 14 + sway, y: peg.y + 12 }, angle: 0.28 };
    }
    if (mode === 'highbar') {
      // Both sneakers kicked straight up past the handlebars!
      const click = Math.sin(state.time * 18) * 3;
      return {
        pos: { x: bar.x + (isLeft ? 10 : 20), y: bar.y - 16 + (isLeft ? -click : click) },
        angle: -0.78,
      };
    }
    // Real pedaling motion on BMX & Dirt Jumper!
    if (isPedalBike) {
      const phase = state.crankAngle + (isLeft ? Math.PI : 0);
      return {
        pos: { x: peg.x + Math.cos(phase) * 10, y: peg.y - 5 + Math.sin(phase) * 10 },
        angle: Math.sin(phase) * 0.22 - 0.08,
      };
    }
    // Normal Surron footpeg stance (slightly angled heel down for control!)
    return { pos: { x: peg.x + spread * 0.5, y: peg.y - 6 }, angle: -0.14 };
  };

  const getHandTarget = (mode: string, isLeft: boolean): Vec2 => {
    if (mode === 'up') return { x: shoulder.x - 16, y: shoulder.y - 48 };
    if (mode === 'behind') {
      return {
        x: shoulder.x - 42 + (isLeft ? -8 : 8),
        y: shoulder.y - 14 + Math.sin(state.time * 20) * 5,
      };
    }
    if (mode === 'wide') return { x: shoulder.x + (isLeft ? -34 : 34), y: shoulder.y - 34 };
    if (mode === 'drag') return { x: -42, y: -12 };
    return { x: bar.x + (isLeft ? -2 : 2), y: bar.y };
  };

  const backFoot = getFootData(pose.leftFootMode, true);
  const frontFoot = getFootData(pose.rightFootMode, false);
  const backHand = getHandTarget(pose.leftHandMode, true);
  const frontHand = getHandTarget(pose.rightHandMode, false);

  const thighLen = 29;
  const shinLen = 28;
  const upperArmLen = 24;
  const foreArmLen = 22;

  // FIXED KNEE IK: bendDir = -1 bends knees FORWARD naturally over the frame/battery!
  const kneeBend = pose.superFactor > 0.45 ? 1 : -1;

  // Back leg & shoe
  const backKnee = solveIK(hip, backFoot.pos, thighLen, shinLen, kneeBend);
  drawLimb(ctx, hip, backKnee, backFoot.pos, 11, '#1E293B');
  drawSneaker(ctx, backFoot.pos, backFoot.angle, '#334155', trim.primary, true);

  // Back arm (elbows bend cleanly backward/downward with bendDir = 1)
  const backElbow = solveIK(shoulder, backHand, upperArmLen, foreArmLen, 1);
  drawLimb(ctx, shoulder, backElbow, backHand, 9.2, '#CBD5E1');
  ctx.fillStyle = '#0F131A';
  ctx.beginPath();
  ctx.arc(backHand.x, backHand.y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering wind scarf
  const wave1 = Math.sin(state.scarfPhase) * 8;
  const wave2 = Math.sin(state.scarfPhase - 1.5) * 14;
  ctx.strokeStyle = trim.primary;
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulder.x - 4, shoulder.y + 4);
  ctx.quadraticCurveTo(shoulder.x - 24, shoulder.y + 9 + wave1, shoulder.x - 46, shoulder.y + 12 + wave2);
  ctx.stroke();

  // Torso (streetwear hoodie)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(shoulder.x, shoulder.y);
  ctx.stroke();

  ctx.strokeStyle = trim.riderHoodie;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(shoulder.x, shoulder.y);
  ctx.stroke();

  ctx.strokeStyle = trim.riderStripe;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hip.x + 3, hip.y - 2);
  ctx.lineTo(shoulder.x + 3, shoulder.y + 4);
  ctx.stroke();

  // Front leg & detailed sneaker!
  const frontKnee = solveIK(hip, frontFoot.pos, thighLen, shinLen, kneeBend);
  drawLimb(ctx, hip, frontKnee, frontFoot.pos, 11.5, '#334155');
  drawSneaker(ctx, frontFoot.pos, frontFoot.angle, '#1E242E', trim.primary, false);

  // Full-face MX helmet
  const dirX = shoulder.x - hip.x;
  const dirY = shoulder.y - hip.y;
  const len = Math.max(1, Math.hypot(dirX, dirY));
  const headX = shoulder.x + (dirX / len) * 18 + 2;
  const headY = shoulder.y + (dirY / len) * 18 - (pose.superFactor > 0.5 ? 6 : 0);

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(pose.superFactor > 0.5 ? 0.35 : pose.lean * 0.4);

  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 12.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim.primary;
  ctx.beginPath();
  ctx.arc(0, 0, 12.8, -Math.PI * 0.85, -Math.PI * 0.18);
  ctx.lineTo(0, -1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0B0E14';
  ctx.beginPath();
  ctx.moveTo(4, -8);
  ctx.lineTo(19, -7);
  ctx.lineTo(15, -1.5);
  ctx.lineTo(3, -3.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = trim.secondary;
  ctx.beginPath();
  ctx.roundRect(3.5, -3.5, 10.5, 7, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillRect(5, -2.5, 3.2, 4.5);
  ctx.restore();

  // Front arm (elbow bent cleanly down/back)
  const frontElbow = solveIK(shoulder, frontHand, upperArmLen, foreArmLen, 1);
  drawLimb(ctx, shoulder, frontElbow, frontHand, 9.8, trim.riderHoodie);
  ctx.fillStyle = trim.primary;
  ctx.beginPath();
  ctx.arc(frontHand.x, frontHand.y, 4.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawTumblingRider(ctx: CanvasRenderingContext2D, trim: typeof BIKE_TRIMS['orange']): void {
  drawLimb(ctx, { x: -4, y: 0 }, { x: -24, y: 14 }, { x: -36, y: 28 }, 11, '#334155');
  drawLimb(ctx, { x: 4, y: 0 }, { x: 16, y: 22 }, { x: 30, y: 12 }, 11, '#1F2937');
  ctx.strokeStyle = trim.riderHoodie;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -32);
  ctx.stroke();
  drawLimb(ctx, { x: 0, y: -28 }, { x: -18, y: -40 }, { x: -30, y: -26 }, 9, trim.riderHoodie);
  drawLimb(ctx, { x: 0, y: -28 }, { x: 20, y: -38 }, { x: 32, y: -48 }, 9, '#CBD5E1');
  ctx.fillStyle = '#111419';
  ctx.beginPath();
  ctx.arc(0, -44, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim.secondary;
  ctx.beginPath();
  ctx.roundRect(4, -47, 9, 6, 2);
  ctx.fill();
}

function drawSurronAndRider(
  ctx: CanvasRenderingContext2D,
  bikeScreenX: number,
  rearScreenY: number,
  groundY: number,
  state: GameStateData,
): void {
  const bike = getBike(state.bikeId);
  const trim = resolveBikeTrim(bike, BIKE_TRIMS[state.trim]);
  const loc = LOCATIONS[state.location];
  const camOffsetX = state.distancePx - bikeScreenX;

  const shadowH = Math.max(0, groundY - getRoadHeightAt(state.distancePx, state.rollers));
  const airFactor = Math.max(0.28, 1 - state.rearY / 210);
  const shadowWidth = bike.wheelbase * 0.65 + Math.cos(state.angle) * 34;
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.4 * airFactor})`;
  ctx.beginPath();
  ctx.ellipse(bikeScreenX + Math.cos(state.angle) * 36, shadowH + 2, shadowWidth * airFactor, 8 * airFactor, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Motion afterimages
  for (const ghost of state.afterimages) {
    const gx = ghost.distancePx - camOffsetX;
    const gy = groundY - bike.wheelRadius - ghost.rearY;
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.55;
    ctx.translate(gx, gy);
    ctx.rotate(-ghost.angle);
    const ghostTrim = { ...trim, primary: ghost.color, riderHoodie: ghost.color, frame: ghost.color };
    const attach = drawSelectedBike(ctx, bike, state.wheelRot, state.crankAngle, 0, 0, false, ghostTrim, true);
    drawRider(ctx, state, ghostTrim, attach.bar, attach.peg, attach.seatX, attach.seatY);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  drawBalanceArc(ctx, bikeScreenX, rearScreenY, state);

  ctx.save();
  ctx.translate(bikeScreenX, rearScreenY);
  ctx.rotate(-state.angle);

  if (loc.isNight && bike.isElectric && !state.crashed) {
    const beam = ctx.createLinearGradient(92, -62, 390, -18);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.48)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(90, -64);
    ctx.lineTo(395, -104);
    ctx.lineTo(395, 36);
    ctx.lineTo(90, -52);
    ctx.closePath();
    ctx.fill();
  }

  const attach = drawSelectedBike(
    ctx,
    bike,
    state.wheelRot,
    state.crankAngle,
    state.rearComp,
    state.forkComp,
    state.isScraping,
    trim,
    false,
  );

  if (!state.crashed) {
    drawRider(ctx, state, trim, attach.bar, attach.peg, attach.seatX, attach.seatY);
  }

  ctx.restore();

  if (state.crashed) {
    ctx.save();
    ctx.translate(bikeScreenX + state.riderOffX, rearScreenY - state.riderOffY);
    ctx.rotate(state.riderOffRot);
    drawTumblingRider(ctx, trim);
    ctx.restore();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  camOffsetX: number,
  groundY: number,
  state: GameStateData,
): void {
  for (const pt of state.particles) {
    const t = pt.life / pt.maxLife;
    const alpha = Math.max(0, 1 - t);
    const sx = pt.x - camOffsetX;
    const sy = groundY - pt.y;

    ctx.globalAlpha = alpha;
    if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1, 6 * (1 - t));
      ctx.beginPath();
      ctx.arc(sx, sy, pt.size + t * 58, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'spark') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - pt.vx * 0.028, sy + pt.vy * 0.028);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(sx, sy, pt.size * (pt.kind === 'dust' ? 1 + t * 0.85 : 1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  camOffsetX: number,
  groundY: number,
  state: GameStateData,
): void {
  ctx.textAlign = 'center';
  for (const ft of state.floatingTexts) {
    const t = ft.life / ft.maxLife;
    const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
    const pop = t < 0.12 ? 0.65 + (t / 0.12) * 0.55 : Math.max(1, 1.2 - (t - 0.12) * 0.65);
    const sx = ft.x - camOffsetX;
    const sy = groundY - ft.y;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(ft.scale * pop, ft.scale * pop);
    ctx.globalAlpha = alpha;

    ctx.font = '800 italic 30px "Barlow Condensed", sans-serif';
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.9)';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);

    if (ft.subtext) {
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.lineWidth = 3.8;
      ctx.strokeText(ft.subtext, 0, 18);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(ft.subtext, 0, 18);
    }
    ctx.restore();
  }
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: GameStateData,
): void {
  const loc = LOCATIONS[state.location];
  const bike = getBike(state.bikeId);
  const groundY = Math.round(height * 0.74);
  const bikeScreenX = state.mode === 'TITLE_MENU' ? width * 0.57 : Math.max(165, Math.min(360, width * 0.28));
  const rearScreenY = groundY - bike.wheelRadius - state.rearY;
  const camOffsetX = state.distancePx - bikeScreenX;

  ctx.save();

  if (state.camZoom > 0.002) {
    const z = 1 + state.camZoom;
    ctx.translate(bikeScreenX, rearScreenY - 50);
    ctx.scale(z, z);
    ctx.translate(-bikeScreenX, -(rearScreenY - 50));
  }

  if (state.shake > 0.2) {
    const dx = (Math.random() - 0.5) * state.shake * 1.4;
    const dy = (Math.random() - 0.5) * state.shake * 1.4;
    ctx.translate(dx, dy);
  }

  drawSkyAndParallax(ctx, width, height, groundY, state, loc);
  drawRoad(ctx, width, height, groundY, bikeScreenX, state, loc);
  drawCoinsAndCones(ctx, width, groundY, camOffsetX, state);

  if (state.mode === 'PLAYING' && state.speed > 440) {
    const intensity = (state.speed - 440) / 260;
    ctx.strokeStyle = `rgba(255, 255, 255, ${intensity * 0.22})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const lx = (((i * 270 - state.distancePx * 1.8) % (width + 200)) + (width + 200)) % (width + 200) - 100;
      const ly = 80 + (i * 83) % (groundY - 120);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 45 - intensity * 72, ly);
      ctx.stroke();
    }
  }

  drawSurronAndRider(ctx, bikeScreenX, rearScreenY, groundY, state);
  drawParticles(ctx, camOffsetX, groundY, state);
  drawFloatingTexts(ctx, camOffsetX, groundY, state);

  if (state.lastBankFlash > 0) {
    ctx.fillStyle = `rgba(253, 224, 71, ${state.lastBankFlash * 0.08})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
