import { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Lock, Pause, Play, RotateCcw, Store, Volume2, VolumeX } from 'lucide-react';
import { ShopModal } from './components/ShopModal';
import { SoundEngine } from './game/audio';
import { createInitialGameState, startNewRun, stepGame, triggerTrick } from './game/physics';
import { renderFrame } from './game/renderer';
import {
  AssistMode,
  BIKE_ORDER,
  BikeId,
  BIKES,
  BIKE_TRIMS,
  BikeTrimId,
  GameMode,
  GameStateData,
  HudSnapshot,
  InputState,
  loadStats,
  LocationId,
  LOCATIONS,
  MAX_TRICK_SLOTS,
  PX_PER_METER,
  SaveStats,
  saveStats,
  TRICK_SLOT_PRICES,
  TrickId,
  TRICKS,
} from './game/types';

function makeHudSnapshot(state: GameStateData, stats: SaveStats): HudSnapshot {
  return {
    score: state.score,
    pendingScore: state.pendingScore,
    combo: state.combo,
    flowCount: state.flowCount,
    distance: Math.floor(state.distancePx / PX_PER_METER),
    wheelieDistance: Math.floor(state.wheelieDistanceM),
    currentWheelieRun: Math.floor(state.currentWheelieRunM),
    speedKmh: Math.round(state.speed * 0.145),
    angleDeg: Math.round((state.angle * 180) / Math.PI),
    inSweetSpot: state.inSweetSpot,
    isWheelie: state.isWheelie,
    isScraping: state.isScraping,
    activeTrick: state.activeTrick,
    heldTrick: state.heldTrick,
    trickHoldSeconds: state.trickHoldTime,
    trickFlashTime: state.trickTimer > 0 && state.trickDuration > 0 ? state.trickTimer / state.trickDuration : 0,
    tricksLanded: state.tricksLanded,
    maxComboRun: state.maxComboRun,
    longestWheelieRun: Math.floor(state.longestWheelieRunM),
    crashReason: state.crashReason,
    bestScore: stats.bestScore,
    isNewBest: state.isNewBest,
    coinsEarnedRun: state.coinsEarnedRun,
  };
}

function keyToSlotIndex(key: string, code: string): number | null {
  if (key === '1' || code === 'Numpad1') return 0;
  if (key === '2' || code === 'Numpad2') return 1;
  if (key === '3' || code === 'Numpad3') return 2;
  if (key === '4' || code === 'Numpad4') return 3;
  if (key === '5' || code === 'Numpad5') return 4;
  if (key === '6' || code === 'Numpad6') return 5;
  return null;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<SoundEngine | null>(null);
  const inputRef = useRef<InputState>({ throttle: false, brake: false, heldTrick: null });
  const keyFlagsRef = useRef({
    throttleKeys: new Set<string>(),
    brakeKeys: new Set<string>(),
    throttleTouch: false,
    brakeTouch: false,
    trickKeysStack: [] as TrickId[],
    trickTouch: null as TrickId | null,
  });

  const [stats, setStats] = useState<SaveStats>(() => loadStats());
  const statsRef = useRef<SaveStats>(stats);

  const [mode, setMode] = useState<GameMode>('TITLE_MENU');
  const [shopOpen, setShopOpen] = useState(false);
  const shopOpenRef = useRef(false);
  const [location, setLocation] = useState<LocationId>('sunset');
  const [trim, setTrim] = useState<BikeTrimId>('orange');
  const [assist, setAssist] = useState<AssistMode>('arcade');
  const [muted, setMuted] = useState(false);
  const [throttleActive, setThrottleActive] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [heldTrickUi, setHeldTrickUi] = useState<TrickId | null>(null);

  const stateRef = useRef<GameStateData>(
    createInitialGameState('sunset', 'orange', 'arcade', statsRef.current.selectedBike),
  );
  const [hud, setHud] = useState<HudSnapshot>(() => makeHudSnapshot(stateRef.current, statsRef.current));

  useEffect(() => {
    shopOpenRef.current = shopOpen;
  }, [shopOpen]);

  const syncInputState = useCallback(() => {
    const f = keyFlagsRef.current;
    const throttle = f.throttleKeys.size > 0 || f.throttleTouch;
    const brake = f.brakeKeys.size > 0 || f.brakeTouch;
    const topKeyTrick = f.trickKeysStack.length > 0 ? f.trickKeysStack[f.trickKeysStack.length - 1] : null;
    const heldTrick = f.trickTouch ?? topKeyTrick;

    inputRef.current.throttle = throttle;
    inputRef.current.brake = brake;
    inputRef.current.heldTrick = heldTrick;
    setThrottleActive(throttle);
    setBrakeActive(brake);
    setHeldTrickUi(heldTrick);
  }, []);

  const commitRunStats = useCallback(() => {
    const st = stateRef.current;
    const prev = statsRef.current;
    const runDist = Math.floor(st.distancePx / PX_PER_METER);
    const runLongest = Math.floor(st.longestWheelieRunM);
    const isNewBest = st.score > prev.bestScore && st.score > 0;
    st.isNewBest = isNewBest;

    const updated: SaveStats = {
      ...prev,
      bestScore: Math.max(prev.bestScore, st.score),
      bestCombo: Math.max(prev.bestCombo, st.maxComboRun),
      longestWheelie: Math.max(prev.longestWheelie, runLongest),
      bestDistance: Math.max(prev.bestDistance, runDist),
      coins: prev.coins + st.coinsEarnedRun,
    };
    statsRef.current = updated;
    setStats(updated);
    saveStats(updated);
  }, []);

  const handleSelectBike = useCallback((bikeId: BikeId) => {
    if (!(bikeId in BIKES)) return;
    if (!statsRef.current.ownedBikes.includes(bikeId)) return;
    audioRef.current?.unlock();
    audioRef.current?.playPop();

    const prev = statsRef.current;
    const updated: SaveStats = {
      ...prev,
      selectedBike: bikeId,
    };
    statsRef.current = updated;
    setStats(updated);
    saveStats(updated);
    stateRef.current.bikeId = bikeId;
  }, []);

  const handleBuyBike = useCallback((bikeId: BikeId) => {
    const bike = BIKES[bikeId];
    if (!bike) return;
    const prev = statsRef.current;
    if (prev.ownedBikes.includes(bikeId)) return;
    if (prev.coins < bike.price) return;

    audioRef.current?.unlock();
    audioRef.current?.playBank(true);

    const updated: SaveStats = {
      ...prev,
      coins: prev.coins - bike.price,
      ownedBikes: [...prev.ownedBikes, bikeId],
      selectedBike: bikeId,
    };
    statsRef.current = updated;
    setStats(updated);
    saveStats(updated);
    stateRef.current.bikeId = bikeId;
  }, []);

  const handleBuyTrick = useCallback((trickId: TrickId) => {
    const trick = TRICKS.find((t) => t.id === trickId);
    if (!trick) return;
    const prev = statsRef.current;
    if (prev.ownedTricks.includes(trickId)) return;
    if (prev.coins < trick.price) return;

    audioRef.current?.unlock();
    audioRef.current?.playBank(true);

    const nextSlots = [...prev.trickSlots];
    const emptyIdx = nextSlots.findIndex((id, idx) => idx < prev.unlockedSlots && id === null);
    if (emptyIdx >= 0 && !nextSlots.includes(trickId)) {
      nextSlots[emptyIdx] = trickId;
    }

    const updated: SaveStats = {
      ...prev,
      coins: prev.coins - trick.price,
      ownedTricks: [...prev.ownedTricks, trickId],
      trickSlots: nextSlots,
    };
    statsRef.current = updated;
    setStats(updated);
    saveStats(updated);
  }, []);

  const handleBuySlot = useCallback(() => {
    const prev = statsRef.current;
    if (prev.unlockedSlots >= MAX_TRICK_SLOTS) return;
    const price = TRICK_SLOT_PRICES[prev.unlockedSlots];
    if (prev.coins < price) return;

    audioRef.current?.unlock();
    audioRef.current?.playBank(true);

    const updated: SaveStats = {
      ...prev,
      coins: prev.coins - price,
      unlockedSlots: prev.unlockedSlots + 1,
    };
    statsRef.current = updated;
    setStats(updated);
    saveStats(updated);
  }, []);

  const handleEquipTrick = useCallback((slotIndex: number, trickId: TrickId | null) => {
    const prev = statsRef.current;
    if (slotIndex < 0 || slotIndex >= prev.unlockedSlots) return;
    if (trickId !== null && !prev.ownedTricks.includes(trickId)) return;

    audioRef.current?.unlock();
    audioRef.current?.playPop();

    const nextSlots = [...prev.trickSlots];
    if (trickId !== null) {
      for (let i = 0; i < nextSlots.length; i++) {
        if (nextSlots[i] === trickId) nextSlots[i] = null;
      }
    }
    nextSlots[slotIndex] = trickId;

    const updated: SaveStats = {
      ...prev,
      trickSlots: nextSlots,
    };
    statsRef.current = updated;
    setStats(updated);
    saveStats(updated);
  }, []);

  const handleTrickPress = useCallback(
    (trickId: TrickId, source: 'key' | 'touch') => {
      if (!statsRef.current.ownedTricks.includes(trickId)) return;
      audioRef.current?.unlock();
      const f = keyFlagsRef.current;
      if (source === 'touch') {
        f.trickTouch = trickId;
      } else {
        f.trickKeysStack = f.trickKeysStack.filter((id) => id !== trickId);
        f.trickKeysStack.push(trickId);
      }
      syncInputState();
      if (audioRef.current && stateRef.current.mode === 'PLAYING') {
        triggerTrick(stateRef.current, trickId, audioRef.current);
      }
    },
    [syncInputState],
  );

  const handleTrickRelease = useCallback(
    (trickId: TrickId, source: 'key' | 'touch') => {
      const f = keyFlagsRef.current;
      if (source === 'touch') {
        if (f.trickTouch === trickId) f.trickTouch = null;
      } else {
        f.trickKeysStack = f.trickKeysStack.filter((id) => id !== trickId);
      }
      syncInputState();
    },
    [syncInputState],
  );

  const clearAllInputs = useCallback(() => {
    const f = keyFlagsRef.current;
    f.throttleKeys.clear();
    f.brakeKeys.clear();
    f.throttleTouch = false;
    f.brakeTouch = false;
    f.trickKeysStack = [];
    f.trickTouch = null;
    syncInputState();
  }, [syncInputState]);

  const handleStart = useCallback(() => {
    const audio = audioRef.current;
    audio?.unlock();
    setShopOpen(false);
    stateRef.current.location = location;
    stateRef.current.trim = trim;
    stateRef.current.assist = assist;
    stateRef.current.bikeId = statsRef.current.selectedBike;
    startNewRun(stateRef.current);
    clearAllInputs();
    setMode('PLAYING');
    setHud(makeHudSnapshot(stateRef.current, statsRef.current));
  }, [assist, clearAllInputs, location, trim]);

  const handleTogglePause = useCallback(() => {
    const st = stateRef.current;
    if (st.mode === 'PLAYING') {
      st.mode = 'PAUSED';
      setMode('PAUSED');
      clearAllInputs();
      audioRef.current?.updateMotor(0, false, false, false);
    } else if (st.mode === 'PAUSED') {
      st.mode = 'PLAYING';
      setMode('PLAYING');
    }
  }, [clearAllInputs]);

  const handleQuitToMenu = useCallback(() => {
    setShopOpen(false);
    const st = createInitialGameState(location, trim, assist, statsRef.current.selectedBike);
    stateRef.current = st;
    clearAllInputs();
    setMode('TITLE_MENU');
    setHud(makeHudSnapshot(st, statsRef.current));
    audioRef.current?.updateMotor(0, false, false, false);
  }, [assist, clearAllInputs, location, trim]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    audioRef.current?.unlock();
    audioRef.current?.setMuted(next);
  }, [muted]);

  useEffect(() => {
    stateRef.current.location = location;
    stateRef.current.trim = trim;
    stateRef.current.assist = assist;
  }, [assist, location, trim]);

  useEffect(() => {
    const audio = new SoundEngine();
    audioRef.current = audio;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = stateRef.current;
      stepGame(st, inputRef.current, dt, audio, () => {
        commitRunStats();
        setMode('GAME_OVER');
        setHud(makeHudSnapshot(st, statsRef.current));
      });

      renderFrame(ctx, viewW, viewH, st);

      hudTick += dt;
      if (hudTick >= 0.045) {
        hudTick = 0;
        if (st.mode === 'PLAYING' || st.mode === 'GAME_OVER') {
          setHud(makeHudSnapshot(st, statsRef.current));
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      audio.updateMotor(0, false, false, false);
    };
  }, [commitRunStats]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const code = e.code;

      if (shopOpenRef.current) {
        if (key === 'escape') setShopOpen(false);
        return;
      }

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      audioRef.current?.unlock();

      if (stateRef.current.mode === 'GAME_OVER') {
        if ((key === 'r' || key === 'enter' || code === 'Space') && !e.repeat) {
          handleStart();
        }
        return;
      }

      if (stateRef.current.mode === 'TITLE_MENU') {
        if ((key === 'enter' || code === 'Space') && !e.repeat) {
          handleStart();
        }
        return;
      }

      if ((key === 'p' || key === 'escape') && !e.repeat) {
        handleTogglePause();
        return;
      }

      if (key === 'm' && !e.repeat) {
        handleToggleMute();
        return;
      }

      if (stateRef.current.mode !== 'PLAYING') return;

      const slotIdx = keyToSlotIndex(key, code);
      if (slotIdx !== null) {
        if (!e.repeat && slotIdx < statsRef.current.unlockedSlots) {
          const equipped = statsRef.current.trickSlots[slotIdx];
          if (equipped !== null) {
            handleTrickPress(equipped, 'key');
          }
        }
        return;
      }

      if (key === 'w' || key === 'd' || code === 'ArrowUp' || code === 'ArrowRight' || code === 'Space') {
        keyFlagsRef.current.throttleKeys.add(code);
        syncInputState();
        return;
      }

      if (key === 's' || key === 'a' || code === 'ArrowDown' || code === 'ArrowLeft') {
        keyFlagsRef.current.brakeKeys.add(code);
        syncInputState();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const code = e.code;
      const slotIdx = keyToSlotIndex(key, code);
      if (slotIdx !== null) {
        const equipped = statsRef.current.trickSlots[slotIdx];
        if (equipped !== null) {
          handleTrickRelease(equipped, 'key');
        }
        return;
      }
      keyFlagsRef.current.throttleKeys.delete(code);
      keyFlagsRef.current.brakeKeys.delete(code);
      syncInputState();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllInputs);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllInputs);
    };
  }, [clearAllInputs, handleStart, handleToggleMute, handleTogglePause, handleTrickPress, handleTrickRelease, syncInputState]);

  const setTouchThrottle = (active: boolean) => {
    audioRef.current?.unlock();
    keyFlagsRef.current.throttleTouch = active;
    syncInputState();
  };

  const setTouchBrake = (active: boolean) => {
    audioRef.current?.unlock();
    keyFlagsRef.current.brakeTouch = active;
    syncInputState();
  };

  const effectiveTrim = BIKE_TRIMS[trim];
  const currentBike = BIKES[stats.selectedBike] ?? BIKES.surron;
  const displayCoins = stats.coins + (mode === 'PLAYING' || mode === 'PAUSED' ? hud.coinsEarnedRun : 0);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#181c23] text-[#f5f3ee]">
      <canvas ref={canvasRef} className="block w-full h-full" />

      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{ background: 'linear-gradient(to bottom, rgba(12,15,22,0.58) 0%, rgba(12,15,22,0) 100%)' }}
      />

      {/* ========== TOP BAR HUD ========== */}
      {(mode === 'PLAYING' || mode === 'PAUSED') && (
        <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 px-5 pt-4 md:px-7 md:pt-5">
          <div className="flex flex-col">
            <div className="font-display text-5xl font-extrabold italic leading-none tracking-tight text-white tabular-nums drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] md:text-6xl">
              {hud.score.toLocaleString()}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs font-medium text-white/80 tabular-nums">
              <span>{currentBike.name}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.distance} m</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                {displayCoins.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center pt-1">
            {hud.pendingScore > 0 && (
              <div className="text-center transition-transform duration-100">
                <div
                  className="font-display text-4xl font-extrabold italic leading-none tabular-nums drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)] md:text-5xl"
                  style={{ color: hud.isScraping ? '#F87171' : hud.inSweetSpot ? '#FDE047' : '#FFFFFF' }}
                >
                  +{hud.pendingScore.toLocaleString()}
                </div>
                <div className="mt-1 flex items-center justify-center gap-2 font-mono text-[11px] font-bold tracking-wide text-white/85 tabular-nums">
                  {hud.combo > 1 && <span className="text-amber-300">{hud.combo}×</span>}
                  <span>
                    {hud.activeTrick
                      ? TRICKS.find((t) => t.id === hud.activeTrick)?.name ?? 'Wheelie'
                      : hud.isScraping
                        ? 'Scraping'
                        : hud.inSweetSpot
                          ? 'Balance'
                          : 'Wheelie'}
                  </span>
                  {hud.currentWheelieRun >= 3 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{hud.currentWheelieRun}m</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="font-mono text-sm font-bold text-white tabular-nums">
                {hud.speedKmh} <span className="text-white/65">km/h</span>
              </div>
              <div className="font-mono text-xs text-white/75 tabular-nums">
                {hud.angleDeg}°{hud.inSweetSpot ? ' · balance' : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/35 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={mode === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/35 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {mode === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          </div>
        </header>
      )}

      {/* ========== BOTTOM CONTROL STRIP (BRAKE + TRICKS 1-4 + GAS) ========== */}
      {mode === 'PLAYING' && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-3 pb-4 md:gap-4 md:px-7 md:pb-6">
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setTouchBrake(true);
            }}
            onPointerUp={() => setTouchBrake(false)}
            onPointerCancel={() => setTouchBrake(false)}
            onLostPointerCapture={() => setTouchBrake(false)}
            className={`flex h-16 min-w-[82px] flex-col items-center justify-center rounded-xl border px-3 transition-all duration-100 select-none sm:min-w-[108px] md:min-w-[132px] ${
              brakeActive
                ? 'scale-95 border-red-400 bg-red-500/85 text-white'
                : 'border-white/15 bg-black/45 text-white/90 backdrop-blur-sm hover:bg-black/60'
            }`}
          >
            <span className="font-display text-lg font-bold italic leading-none tracking-wide md:text-2xl">
              Brake
            </span>
            <span className="mt-1 font-mono text-[10px] text-white/75">S / ↓</span>
          </button>

          <div className="flex flex-1 items-center justify-center gap-1 overflow-x-auto sm:gap-1.5 md:gap-2">
            {Array.from({ length: MAX_TRICK_SLOTS }, (_, slotIdx) => {
              const slotLocked = slotIdx >= stats.unlockedSlots;
              const equippedId = slotLocked ? null : stats.trickSlots[slotIdx];
              const trick = equippedId ? TRICKS.find((t) => t.id === equippedId) : null;
              const isHeld = !!trick && (heldTrickUi === trick.id || hud.heldTrick === trick.id);
              const slotPrice = TRICK_SLOT_PRICES[slotIdx];

              return (
                <button
                  key={slotIdx}
                  type="button"
                  disabled={!trick}
                  onPointerDown={(e) => {
                    if (!trick) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    handleTrickPress(trick.id, 'touch');
                  }}
                  onPointerUp={() => {
                    if (!trick) return;
                    handleTrickRelease(trick.id, 'touch');
                  }}
                  onPointerCancel={() => {
                    if (!trick) return;
                    handleTrickRelease(trick.id, 'touch');
                  }}
                  onLostPointerCapture={() => {
                    if (!trick) return;
                    handleTrickRelease(trick.id, 'touch');
                  }}
                  style={
                    isHeld && trick
                      ? { backgroundColor: trick.accent, borderColor: '#FFFFFF', color: '#0f131a' }
                      : undefined
                  }
                  className={`flex h-16 min-w-[46px] flex-col items-center justify-center rounded-xl border px-1.5 transition-all duration-100 select-none sm:min-w-[66px] md:min-w-[82px] ${
                    !trick
                      ? 'cursor-not-allowed border-white/10 bg-black/32 text-white/35 backdrop-blur-sm'
                      : isHeld
                        ? 'scale-95 font-bold shadow-lg'
                        : 'border-white/15 bg-black/45 text-white/90 backdrop-blur-sm hover:bg-black/60'
                  }`}
                >
                  <div className="flex items-center gap-0.5 font-mono text-[10px] font-extrabold leading-none sm:text-[11px]">
                    {slotLocked && <Lock className="h-2.5 w-2.5" />}
                    <span>{slotIdx + 1}</span>
                  </div>
                  <span className="mt-1 font-mono text-[8px] font-bold tracking-tight uppercase tabular-nums sm:text-[9px]">
                    {trick
                      ? isHeld
                        ? 'HOLDING'
                        : trick.shortName
                      : slotLocked
                        ? `${slotPrice.toLocaleString()}¢`
                        : 'EMPTY'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setTouchThrottle(true);
            }}
            onPointerUp={() => setTouchThrottle(false)}
            onPointerCancel={() => setTouchThrottle(false)}
            onLostPointerCapture={() => setTouchThrottle(false)}
            style={
              throttleActive
                ? {
                    backgroundColor: effectiveTrim.primary,
                    borderColor: effectiveTrim.secondary,
                  }
                : undefined
            }
            className={`flex h-16 min-w-[82px] flex-col items-center justify-center rounded-xl border px-3 transition-all duration-100 select-none sm:min-w-[108px] md:min-w-[132px] ${
              throttleActive
                ? 'scale-95 text-[#0f131a]'
                : 'border-white/15 bg-black/45 text-white/90 backdrop-blur-sm hover:bg-black/60'
            }`}
          >
            <span className="font-display text-lg font-bold italic leading-none tracking-wide md:text-2xl">
              Gas
            </span>
            <span className="mt-1 font-mono text-[10px] opacity-80">W / Space</span>
          </button>
        </div>
      )}

      {/* ========== TITLE MENU OVERLAY ========== */}
      {mode === 'TITLE_MENU' && (
        <main className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 md:p-10">
          <div className="pointer-events-auto flex items-center justify-end gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-black/45 px-3 py-2 font-mono text-sm font-bold text-amber-300 backdrop-blur-sm tabular-nums">
              <Coins className="h-4 w-4" />
              {stats.coins.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/35 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="pointer-events-auto max-w-md space-y-5 pb-6">
            <div>
              <h1 className="font-display text-6xl font-extrabold italic leading-[0.9] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)] md:text-8xl">
                Surron Wheelie
              </h1>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/85 md:text-base">
                Hold <span className="font-mono font-semibold text-white">W</span> / <span className="font-mono font-semibold text-white">Space</span> to lift and{' '}
                <span className="font-mono font-semibold text-white">S</span> for brake. Earn coins on the road to unlock tricks and {BIKE_ORDER.length} bikes in the shop.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] font-medium text-white/80 tabular-nums">
              {Array.from({ length: MAX_TRICK_SLOTS }, (_, slotIdx) => {
                const locked = slotIdx >= stats.unlockedSlots;
                const equippedId = locked ? null : stats.trickSlots[slotIdx];
                const trick = equippedId ? TRICKS.find((t) => t.id === equippedId) : null;
                return (
                  <span key={slotIdx} className="inline-flex items-center gap-1">
                    <span
                      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: trick ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.4)',
                        color: trick ? '#FFFFFF' : 'rgba(255,255,255,0.4)',
                      }}
                    >
                      {slotIdx + 1}
                    </span>
                    <span className={trick ? 'text-white/90' : 'text-white/45'}>
                      {trick ? trick.name : locked ? 'Locked' : 'Empty'}
                    </span>
                  </span>
                );
              })}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="w-16 text-xs font-medium text-white/70">Spot</span>
                <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1 backdrop-blur-sm">
                  {(['sunset', 'docklands', 'night'] as LocationId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setLocation(id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        location === id
                          ? 'bg-white text-[#14171D]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {LOCATIONS[id].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-16 text-xs font-medium text-white/70">Trim</span>
                <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1 backdrop-blur-sm">
                  {(['orange', 'gold', 'mint'] as BikeTrimId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTrim(id)}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        trim === id
                          ? 'bg-white text-[#14171D]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: BIKE_TRIMS[id].primary }}
                      />
                      {id === 'orange' ? 'Orange' : id === 'gold' ? 'Gold' : 'Mint'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-16 text-xs font-medium text-white/70">Mode</span>
                <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => setAssist('arcade')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      assist === 'arcade'
                        ? 'bg-white text-[#14171D]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    Arcade
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssist('pro')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      assist === 'pro'
                        ? 'bg-white text-[#14171D]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    Pro 1.5×
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleStart}
                style={{ backgroundColor: effectiveTrim.primary }}
                className="flex items-center gap-2 rounded-xl px-7 py-3.5 text-base font-bold text-[#101319] shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Riding
              </button>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/45 px-5 py-3.5 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/65"
              >
                <Store className="h-4 w-4" />
                Shop · {BIKE_ORDER.length}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/80 tabular-nums">
              <span>Riding {currentBike.name}</span>
              {stats.bestScore > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Best {stats.bestScore.toLocaleString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>Longest {stats.longestWheelie} m</span>
                </>
              )}
            </div>
          </div>

          <div />
        </main>
      )}

      {/* ========== PAUSE MODAL ========== */}
      {mode === 'PAUSED' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-6 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#161a22]/95 p-6 shadow-2xl">
            <h2 className="font-display text-4xl font-extrabold italic leading-none text-white">
              Paused
            </h2>
            <p className="mt-2 text-xs text-white/65">
              Press <span className="font-mono text-white">Esc</span> or <span className="font-mono text-white">P</span> to resume.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                style={{ backgroundColor: effectiveTrim.primary }}
                className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-[#101319] transition-transform hover:scale-[1.01]"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Run
              </button>
              <button
                type="button"
                onClick={handleQuitToMenu}
                className="w-full rounded-xl py-2.5 text-sm font-medium text-white/75 transition-colors hover:text-white"
              >
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== GAME OVER MODAL ========== */}
      {mode === 'GAME_OVER' && !shopOpen && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-6 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#151921]/92 p-6 shadow-2xl backdrop-blur-md">
            <div className="text-xs font-semibold text-red-400">
              {hud.crashReason || 'Wipeout'}
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <h2 className="font-display text-6xl font-extrabold italic leading-none text-white tabular-nums">
                {hud.score.toLocaleString()}
              </h2>
              {hud.isNewBest && (
                <span className="text-xs font-bold text-amber-300">New Best</span>
              )}
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300 tabular-nums">
              <Coins className="h-3.5 w-3.5" />
              <span>+{hud.coinsEarnedRun.toLocaleString()} coins earned</span>
              <span className="text-white/40">·</span>
              <span className="text-white/75">{stats.coins.toLocaleString()} total</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-y-3 border-y border-white/10 py-4 text-sm tabular-nums">
              <div>
                <div className="text-xs text-white/55">Best Score</div>
                <div className="font-mono font-bold text-white">{stats.bestScore.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Max Combo</div>
                <div className="font-mono font-bold text-white">{hud.maxComboRun}×</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Longest Wheelie</div>
                <div className="font-mono font-bold text-white">{hud.longestWheelieRun} m</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Tricks Landed</div>
                <div className="font-mono font-bold text-white">{hud.tricksLanded}</div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleStart}
                style={{ backgroundColor: effectiveTrim.primary }}
                className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-[#101319] transition-transform hover:scale-[1.01] active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/15"
              >
                <Store className="h-4 w-4" />
                Shop
              </button>
              <button
                type="button"
                onClick={handleQuitToMenu}
                className="w-full rounded-xl py-2 text-sm font-medium text-white/70 transition-colors hover:text-white"
              >
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== SHOP MODAL (175 BIKES + 8 TRICKS + 6 SLOTS) ========== */}
      {shopOpen && (
        <ShopModal
          coins={stats.coins}
          ownedBikes={stats.ownedBikes}
          ownedTricks={stats.ownedTricks}
          unlockedSlots={stats.unlockedSlots}
          trickSlots={stats.trickSlots}
          selectedBike={stats.selectedBike}
          trim={trim}
          onBuy={handleBuyBike}
          onBuyTrick={handleBuyTrick}
          onBuySlot={handleBuySlot}
          onEquipTrick={handleEquipTrick}
          onSelect={handleSelectBike}
          onClose={() => setShopOpen(false)}
        />
      )}
    </div>
  );
}
