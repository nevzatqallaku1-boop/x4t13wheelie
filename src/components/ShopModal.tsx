import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Coins, Lock, Search, Sparkles, X } from 'lucide-react';
import { renderBikePreview } from '../game/renderer';
import {
  BIKE_ORDER,
  BIKE_TRIMS,
  BikeCategory,
  BikeId,
  BIKES,
  BikeTrimId,
  MAX_TRICK_SLOTS,
  TRICK_SLOT_PRICES,
  TrickId,
  TRICKS,
} from '../game/types';

interface ShopModalProps {
  coins: number;
  ownedBikes: BikeId[];
  ownedTricks: TrickId[];
  unlockedSlots: number;
  trickSlots: (TrickId | null)[];
  selectedBike: BikeId;
  trim: BikeTrimId;
  onBuy: (bikeId: BikeId) => void;
  onBuyTrick: (trickId: TrickId) => void;
  onBuySlot: () => void;
  onEquipTrick: (slotIndex: number, trickId: TrickId | null) => void;
  onSelect: (bikeId: BikeId) => void;
  onClose: () => void;
}

type ShopTab = 'bikes' | 'tricks';

const PAGE_SIZE = 24;

const CATEGORY_TABS: { id: BikeCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'emoto', label: 'E-Moto' },
  { id: 'bmx', label: 'BMX' },
  { id: 'dirt', label: 'Dirt & Pit' },
  { id: 'supermoto', label: 'Supermoto' },
  { id: 'owned', label: 'Owned' },
];

function BikePreviewCanvas({ bikeId, trim }: { bikeId: BikeId; trim: BikeTrimId }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      renderBikePreview(ref.current, bikeId, trim);
    }
  }, [bikeId, trim]);

  return <canvas ref={ref} className="h-[112px] w-full max-w-[240px]" />;
}

export function ShopModal({
  coins,
  ownedBikes,
  ownedTricks,
  unlockedSlots,
  trickSlots,
  selectedBike,
  trim,
  onBuy,
  onBuyTrick,
  onBuySlot,
  onEquipTrick,
  onSelect,
  onClose,
}: ShopModalProps) {
  const [tab, setTab] = useState<ShopTab>('bikes');
  const [activeSlot, setActiveSlot] = useState<number>(() => {
    const firstEmpty = trickSlots.findIndex((id, idx) => idx < unlockedSlots && id === null);
    return firstEmpty >= 0 ? firstEmpty : 0;
  });
  const [category, setCategory] = useState<BikeCategory>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const safeActiveSlot = Math.min(activeSlot, Math.max(0, unlockedSlots - 1));
  const nextSlotPrice = unlockedSlots < MAX_TRICK_SLOTS ? TRICK_SLOT_PRICES[unlockedSlots] : 0;

  const accent = BIKE_TRIMS[trim].primary;

  const counts = useMemo(() => {
    const map: Record<BikeCategory, number> = {
      all: BIKE_ORDER.length,
      emoto: 0,
      bmx: 0,
      dirt: 0,
      supermoto: 0,
      owned: 0,
    };
    for (const id of BIKE_ORDER) {
      const bike = BIKES[id];
      if (!bike) continue;
      map[bike.category] += 1;
      if (ownedBikes.includes(id)) map.owned += 1;
    }
    return map;
  }, [ownedBikes]);

  const filteredIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BIKE_ORDER.filter((id) => {
      const bike = BIKES[id];
      if (!bike) return false;
      if (category === 'owned') {
        if (!ownedBikes.includes(id)) return false;
      } else if (category !== 'all' && bike.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        bike.name.toLowerCase().includes(q) ||
        bike.seriesLabel.toLowerCase().includes(q) ||
        bike.chassis.toLowerCase().includes(q)
      );
    });
  }, [category, ownedBikes, query]);

  const totalPages = Math.max(1, Math.ceil(filteredIds.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageIds = useMemo(
    () => filteredIds.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filteredIds, safePage],
  );

  const handleCategoryChange = (next: BikeCategory) => {
    setCategory(next);
    setPage(0);
    gridRef.current?.scrollTo({ top: 0 });
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setPage(0);
    gridRef.current?.scrollTo({ top: 0 });
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, nextPage));
    setPage(clamped);
    gridRef.current?.scrollTo({ top: 0 });
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Shop"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#141820]/96 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-4 md:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <h2 className="font-display text-4xl font-extrabold italic leading-none text-white">
                Shop
              </h2>
              <p className="mt-1 text-xs text-white/65 tabular-nums">
                {BIKE_ORDER.length} bikes · {ownedTricks.length}/{TRICKS.length} tricks unlocked
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setTab('bikes')}
                className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors tabular-nums ${
                  tab === 'bikes'
                    ? 'bg-white text-[#12161d]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                Bikes ({BIKE_ORDER.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('tricks')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors tabular-nums ${
                  tab === 'tricks'
                    ? 'bg-white text-[#12161d]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Tricks ({ownedTricks.length}/{TRICKS.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/12 px-3 py-1.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
              <Coins className="h-4 w-4 text-amber-300" />
              {coins.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/8 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tab === 'tricks' ? (
          <div className="flex flex-1 flex-col overflow-y-auto">
            {/* Loadout Slots Bar */}
            <div className="border-b border-white/10 bg-[#101319]/75 px-5 py-4 md:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Trick Slots ({unlockedSlots}/{MAX_TRICK_SLOTS})
                  </h3>
                  <p className="mt-0.5 text-xs text-white/60">
                    Pick a slot below, then click any unlocked trick to equip it to keys 1–{MAX_TRICK_SLOTS}.
                  </p>
                </div>
                {unlockedSlots < MAX_TRICK_SLOTS && (
                  <button
                    type="button"
                    onClick={onBuySlot}
                    disabled={coins < nextSlotPrice}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors tabular-nums ${
                      coins >= nextSlotPrice
                        ? 'bg-amber-400 text-[#11151d] hover:bg-amber-300'
                        : 'cursor-not-allowed border border-white/10 bg-white/[0.04] text-white/45'
                    }`}
                  >
                    {coins >= nextSlotPrice ? (
                      <Coins className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    Unlock Slot {unlockedSlots + 1} · {nextSlotPrice.toLocaleString()}
                  </button>
                )}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {Array.from({ length: MAX_TRICK_SLOTS }, (_, idx) => {
                  const locked = idx >= unlockedSlots;
                  const equippedId = locked ? null : trickSlots[idx];
                  const equippedTrick = equippedId ? TRICKS.find((t) => t.id === equippedId) : null;
                  const isSelected = !locked && safeActiveSlot === idx;
                  const isNextLocked = idx === unlockedSlots;
                  const slotPrice = TRICK_SLOT_PRICES[idx];

                  if (locked) {
                    const canBuyNext = isNextLocked && coins >= slotPrice;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!canBuyNext}
                        onClick={canBuyNext ? onBuySlot : undefined}
                        className={`flex h-16 flex-col items-center justify-center rounded-xl border border-dashed px-2 text-center transition-colors ${
                          canBuyNext
                            ? 'border-amber-400/60 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                            : 'cursor-not-allowed border-white/12 bg-black/25 text-white/40'
                        }`}
                      >
                        <div className="flex items-center gap-1 font-mono text-[11px] font-bold">
                          <Lock className="h-3 w-3" />
                          <span>Slot {idx + 1}</span>
                        </div>
                        <span className="mt-1 font-mono text-[10px] tabular-nums">
                          {isNextLocked ? `${slotPrice.toLocaleString()}¢` : 'Locked'}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={idx}
                      className={`relative flex h-16 flex-col items-center justify-center rounded-xl border px-2 transition-colors ${
                        isSelected
                          ? 'border-amber-400 bg-white/[0.11]'
                          : 'border-white/15 bg-white/[0.035] hover:border-white/28'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveSlot(idx)}
                        className="flex h-full w-full flex-col items-center justify-center"
                      >
                        <span className="font-mono text-[10px] font-bold text-white/60">
                          Key {idx + 1}
                        </span>
                        {equippedTrick ? (
                          <span
                            className="mt-1 text-xs font-extrabold tracking-tight uppercase"
                            style={{ color: equippedTrick.accent }}
                          >
                            {equippedTrick.shortName}
                          </span>
                        ) : (
                          <span className="mt-1 text-[11px] font-medium text-white/40">
                            Empty
                          </span>
                        )}
                      </button>
                      {equippedTrick && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEquipTrick(idx, null);
                          }}
                          aria-label={`Clear slot ${idx + 1}`}
                          className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded bg-black/45 text-white/60 hover:bg-black/75 hover:text-white"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* All 8 Tricks Grid */}
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {TRICKS.map((trick) => {
                const owned = ownedTricks.includes(trick.id);
                const canAfford = coins >= trick.price;
                const diff = Math.max(0, trick.price - coins);
                const equippedIdx = trickSlots.findIndex(
                  (id, idx) => idx < unlockedSlots && id === trick.id,
                );
                const inSelectedSlot = equippedIdx === safeActiveSlot;

                return (
                  <div
                    key={trick.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                      inSelectedSlot
                        ? 'border-amber-400/75 bg-white/[0.065]'
                        : owned
                          ? 'border-white/18 bg-white/[0.04]'
                          : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold"
                            style={{
                              backgroundColor: owned ? trick.accent : '#374151',
                              color: owned ? '#0f131a' : '#E5E7EB',
                            }}
                          >
                            {equippedIdx >= 0 ? `K${equippedIdx + 1}` : '—'}
                          </span>
                          <div>
                            <h3 className="font-display text-2xl font-extrabold italic leading-none text-white">
                              {trick.name}
                            </h3>
                            <div className="mt-1 font-mono text-[10px] font-semibold text-white/60 tabular-nums">
                              +{trick.points} · +{trick.holdRate}/s
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-white/75">
                        {trick.description}
                      </p>
                    </div>

                    <div className="mt-4">
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipTrick(safeActiveSlot, inSelectedSlot ? null : trick.id)}
                          style={
                            inSelectedSlot
                              ? { backgroundColor: trick.accent, color: '#0f131a' }
                              : undefined
                          }
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                            inSelectedSlot
                              ? 'hover:opacity-90'
                              : 'border border-white/15 bg-white/8 text-white hover:bg-white/15'
                          }`}
                        >
                          {inSelectedSlot ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              In Slot {safeActiveSlot + 1} (Tap to Clear)
                            </>
                          ) : equippedIdx >= 0 ? (
                            `Move to Slot ${safeActiveSlot + 1}`
                          ) : (
                            `Equip in Slot ${safeActiveSlot + 1}`
                          )}
                        </button>
                      ) : canAfford ? (
                        <button
                          type="button"
                          onClick={() => onBuyTrick(trick.id)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 py-2 text-xs font-extrabold text-[#11151d] transition-transform hover:scale-[1.01] hover:bg-amber-300 active:scale-[0.99] tabular-nums"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          Unlock · {trick.price.toLocaleString()}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] py-2 text-xs font-semibold text-white/45 tabular-nums"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Need {diff.toLocaleString()} more
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* Filters & Search */}
            <div className="flex flex-col gap-3 border-b border-white/10 bg-[#101319]/65 px-5 py-3 md:flex-row md:items-center md:justify-between md:px-6">
              <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
                {CATEGORY_TABS.map((item) => {
                  const isSelected = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleCategoryChange(item.id)}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors tabular-nums ${
                        isSelected
                          ? 'bg-white text-[#12161d]'
                          : 'text-white/75 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className={isSelected ? 'text-[#12161d]/60' : 'text-white/45'}>
                        {counts[item.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-60">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  placeholder="Search bike or color..."
                  aria-label="Search bikes"
                  className="w-full rounded-lg border border-white/12 bg-black/35 py-2 pr-8 pl-8 text-xs text-white placeholder:text-white/40 focus:border-white/35 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => handleQueryChange('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-white/45 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Bike Grid (capped at 24 live canvas previews per page) */}
            <div
              ref={gridRef}
              className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              {pageIds.length === 0 ? (
                <div className="col-span-full flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm font-medium text-white/75">No bikes match your filter.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('all');
                      setQuery('');
                      setPage(0);
                    }}
                    className="mt-3 rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
                  >
                    Show all {BIKE_ORDER.length} bikes
                  </button>
                </div>
              ) : (
                pageIds.map((id) => {
                  const bike = BIKES[id];
                  if (!bike) return null;
                  const owned = ownedBikes.includes(id);
                  const active = selectedBike === id;
                  const canAfford = coins >= bike.price;
                  const swatch = bike.useCustomPalette && bike.palette ? bike.palette.primary : accent;

                  return (
                    <div
                      key={id}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                        active
                          ? 'border-amber-400/70 bg-white/[0.065]'
                          : 'border-white/10 bg-white/[0.025] hover:border-white/22'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-center rounded-lg bg-[#0d1016]/80 px-2 py-1.5">
                          <BikePreviewCanvas bikeId={id} trim={trim} />
                        </div>

                        <div className="mt-3 flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-2xl font-bold italic leading-tight text-white">
                            {bike.name}
                          </h3>
                          {active && (
                            <span className="shrink-0 text-[11px] font-semibold text-amber-300">
                              Equipped
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-white/60">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: swatch }}
                          />
                          <span className="truncate">{bike.seriesLabel}</span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-white/75 tabular-nums">
                          <span>Score {bike.scoreMult.toFixed(2).replace(/\.00$/, '')}×</span>
                          <span aria-hidden="true">·</span>
                          <span>Lift {bike.liftMult.toFixed(2).replace(/\.00$/, '')}×</span>
                          <span aria-hidden="true">·</span>
                          <span>{bike.weightLabel}</span>
                        </div>
                      </div>

                      <div className="mt-3.5">
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => onSelect(id)}
                            disabled={active}
                            style={active ? { backgroundColor: accent, color: '#0f131a' } : undefined}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                              active
                                ? 'cursor-default'
                                : 'border border-white/15 bg-white/8 text-white hover:bg-white/15'
                            }`}
                          >
                            {active ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Equipped
                              </>
                            ) : (
                              'Ride This Bike'
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onBuy(id)}
                            disabled={!canAfford}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors tabular-nums ${
                              canAfford
                                ? 'bg-amber-400 text-[#11151d] hover:bg-amber-300'
                                : 'cursor-not-allowed border border-white/10 bg-white/[0.03] text-white/45'
                            }`}
                          >
                            {canAfford ? (
                              <Coins className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            Buy · {bike.price.toLocaleString()}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-[#101319]/70 px-5 py-3 md:px-6">
              <div className="font-mono text-xs text-white/60 tabular-nums">
                {filteredIds.length === 0
                  ? '0 bikes'
                  : `Showing ${safePage * PAGE_SIZE + 1}–${Math.min(
                      (safePage + 1) * PAGE_SIZE,
                      filteredIds.length,
                    )} of ${filteredIds.length}`}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage === 0}
                  aria-label="Previous page"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-white transition-colors hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[82px] text-center font-mono text-xs font-semibold text-white/85 tabular-nums">
                  Page {safePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages - 1}
                  aria-label="Next page"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-white transition-colors hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
