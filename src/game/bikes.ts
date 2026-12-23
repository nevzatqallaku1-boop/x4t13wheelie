export type BikeChassisId =
  | 'surron'
  | 'bmx'
  | 'pitbike'
  | 'dirtjumper'
  | 'supermoto'
  | 'ultrabee'
  | 'starkvarg';

export type BikeId = string;

export type BikeCategory = 'all' | 'emoto' | 'bmx' | 'dirt' | 'supermoto' | 'owned';

export interface BikePalette {
  primary: string;
  secondary: string;
  frame: string;
  frameHighlight: string;
  fork: string;
  forkGuard: string;
  seatStitch: string;
}

export interface BikeSpec {
  id: BikeId;
  chassis: BikeChassisId;
  category: Exclude<BikeCategory, 'all' | 'owned'>;
  name: string;
  subtitle: string;
  price: number;
  scoreMult: number;
  flipSpeedMult: number;
  liftMult: number;
  weightLabel: string;
  speedLabel: string;
  wheelRadius: number;
  wheelbase: number;
  tailDistance: number;
  isElectric: boolean;
  /** Custom factory colorway for this bike (falls back to selected trim for original base models if desired) */
  palette?: BikePalette;
  useCustomPalette: boolean;
  seriesLabel: string;
}

interface ColorwayDef {
  label: string;
  primary: string;
  secondary: string;
  frame: string;
  frameHighlight: string;
  fork: string;
  forkGuard: string;
}

const COLORWAYS: ColorwayDef[] = [
  { label: 'Factory Orange', primary: '#F97316', secondary: '#FDBA74', frame: '#14171D', frameHighlight: '#363D49', fork: '#1E242D', forkGuard: '#F97316' },
  { label: 'Stealth Black', primary: '#E2E8F0', secondary: '#94A3B8', frame: '#0B0D12', frameHighlight: '#272C36', fork: '#11141A', forkGuard: '#334155' },
  { label: 'Gold Rush', primary: '#EAB308', secondary: '#FEF08A', frame: '#111318', frameHighlight: '#323741', fork: '#CA8A04', forkGuard: '#14171D' },
  { label: 'Electric Cyan', primary: '#06B6D4', secondary: '#A5F3FC', frame: '#111827', frameHighlight: '#334155', fork: '#0F172A', forkGuard: '#06B6D4' },
  { label: 'Crimson Works', primary: '#EF4444', secondary: '#FCA5A5', frame: '#14161B', frameHighlight: '#374151', fork: '#1C1917', forkGuard: '#EF4444' },
  { label: 'Acid Lime', primary: '#84CC16', secondary: '#D9F99D', frame: '#14171C', frameHighlight: '#363F4B', fork: '#181C22', forkGuard: '#84CC16' },
  { label: 'Cobalt Racing', primary: '#3B82F6', secondary: '#93C5FD', frame: '#0F172A', frameHighlight: '#334155', fork: '#1E293B', forkGuard: '#3B82F6' },
  { label: 'Studio Mint', primary: '#2DD4BF', secondary: '#99F6E4', frame: '#141920', frameHighlight: '#344150', fork: '#1E293B', forkGuard: '#2DD4BF' },
  { label: 'Ultraviolet', primary: '#A855F7', secondary: '#E9D5FF', frame: '#13111C', frameHighlight: '#322D45', fork: '#1E1B2E', forkGuard: '#A855F7' },
  { label: 'Hot Coral', primary: '#FB7185', secondary: '#FECDD3', frame: '#18181B', frameHighlight: '#3F3F46', fork: '#27272A', forkGuard: '#FB7185' },
  { label: 'Arctic White', primary: '#F8FAFC', secondary: '#38BDF8', frame: '#CBD5E1', frameHighlight: '#FFFFFF', fork: '#334155', forkGuard: '#F8FAFC' },
  { label: 'Copper Bronze', primary: '#D97706', secondary: '#FDE68A', frame: '#1C1917', frameHighlight: '#44403C', fork: '#92400E', forkGuard: '#1C1917' },
  { label: 'Emerald Pro', primary: '#10B981', secondary: '#A7F3D0', frame: '#0E1714', frameHighlight: '#2D3F38', fork: '#17211E', forkGuard: '#10B981' },
  { label: 'Raw Chrome', primary: '#CBD5E1', secondary: '#FFFFFF', frame: '#64748B', frameHighlight: '#E2E8F0', fork: '#94A3B8', forkGuard: '#CBD5E1' },
  { label: 'Candy Magenta', primary: '#EC4899', secondary: '#FBCFE8', frame: '#18141E', frameHighlight: '#3F3247', fork: '#1E1A24', forkGuard: '#EC4899' },
  { label: 'Solar Amber', primary: '#F59E0B', secondary: '#FEF3C7', frame: '#171511', frameHighlight: '#3E372D', fork: '#B45309', forkGuard: '#F59E0B' },
  { label: 'Matte Olive', primary: '#A3E635', secondary: '#ECFCCB', frame: '#293026', frameHighlight: '#4B5647', fork: '#1F241D', forkGuard: '#A3E635' },
  { label: 'Sky Glacier', primary: '#38BDF8', secondary: '#E0F2FE', frame: '#111827', frameHighlight: '#374151', fork: '#0C4A6E', forkGuard: '#38BDF8' },
  { label: 'Indigo Night', primary: '#6366F1', secondary: '#C7D2FE', frame: '#0F1020', frameHighlight: '#2E3159', fork: '#1E1B4B', forkGuard: '#6366F1' },
  { label: 'Blood Orange', primary: '#EA580C', secondary: '#FFEDD5', frame: '#111317', frameHighlight: '#343840', fork: '#7C2D12', forkGuard: '#EA580C' },
  { label: 'Titanium Slate', primary: '#94A3B8', secondary: '#38BDF8', frame: '#334155', frameHighlight: '#64748B', fork: '#1E293B', forkGuard: '#94A3B8' },
  { label: 'Turbo Yellow', primary: '#FACC15', secondary: '#FEF9C3', frame: '#18181B', frameHighlight: '#3F3F46', fork: '#111419', forkGuard: '#FACC15' },
  { label: 'Seafoam Neo', primary: '#14B8A6', secondary: '#CCFBF1', frame: '#111D1E', frameHighlight: '#2B4244', fork: '#0F766E', forkGuard: '#14B8A6' },
  { label: 'Viper Red', primary: '#DC2626', secondary: '#FECACA', frame: '#F8FAFC', frameHighlight: '#FFFFFF', fork: '#18181B', forkGuard: '#DC2626' },
];

const MODEL_NAMES: Record<BikeChassisId, string[]> = {
  surron: [
    'Surron Light Bee X',
    'Talaria Sting R',
    'E-Ride Pro SS',
    'Segway Dirt eBike X260',
    'Surron Light Bee S',
    'Talaria XXX Street',
    'E-Ride Pro S',
    'Altis Sigma E-Moto',
    '79Bike Falcon M',
    'Surron Storm Bee Lite',
    'Rerode R1 Pro',
    'Rawrr Mantis X',
    'Kukirin E-Dirt',
    'Arctic Leopard EX',
    'Surron Light Bee L1E',
    'Talaria MX3 Stunt',
    'E-Ride Pro SR',
    'Surron Bee Carbon',
    'Talaria Sting Street',
    'Light Bee 72V Build',
    'Surron X Factory',
    'Falcon E-Stunt',
    'Mantis 72V Street',
    'Light Bee Apex',
    'Surron X Titanium',
  ],
  bmx: [
    'Street BMX 20"',
    'Cult Devotion 20"',
    'Sunday Soundwave',
    'SE Big Ripper 29"',
    'Kink Whip XL',
    'Subrosa Letum',
    'Fiend Type O',
    'WeThePeople Crysis',
    'FitBikeCo STR',
    'Haro Midway',
    'SE Fast Ripper',
    'Mongoose Legion L100',
    'Flybikes Proton',
    'BSD Freedom',
    'Odyssey Park Pro',
    'Federal Perrin',
    'S&M ATF 22"',
    'GT Performer 20"',
    'SE Monster Quad',
    'Tall Order 215',
    'Volume Bermuda',
    'Colony Premise',
    'Redline Flight',
    'Total Killabee',
    'SE Blocks Flyer',
  ],
  pitbike: [
    '125cc Pit Bike',
    'Honda CRF110F',
    'Kawasaki KLX110R',
    'Yamaha TT-R110E',
    'Kayo TT140',
    'SSR SR125 Semi',
    'Apollo RFZ 125',
    'Pitster Pro LXR',
    'Thumpstar TSX 140',
    'YCF Pilot F150',
    'BBR KLX 143',
    'Honda Grom Mini',
    'Z125 Pro Stunt',
    'CRF50 Classic',
    'KLX110L Stunt',
    'M2R RF140',
    'Stomp Z3 140',
    'SSR SR150 TR',
    'Kayo TSD110',
    'Pitster X4R',
    'Apollo DB-X18',
    'YCF Bigy 150',
    'CRF125F Big Wheel',
    'Orion RXB 140',
    'Daytona 190 Pit',
  ],
  dirtjumper: [
    'Dirt Jumper 26"',
    'Trek Ticket DJ',
    'Specialized P.3',
    'Santa Cruz Jackal',
    'NS Bikes Movement',
    'YT Dirt Love',
    'Canyon Stitched 360',
    'Commencal Absolut',
    'Transition PBJ',
    'Marin Alcatraz',
    'GT La Bomba',
    'DMR Rhythm',
    'Polygon Trid ZZ',
    'Norco Rampage',
    'Pivot Point DJ',
    'Harvester DJ Pro',
    'Octane One Zircus',
    'Rose The Bruce',
    'Kona Shonky',
    'Scott Voltage YZ',
    'Salsa Timberjack DJ',
    'Chromag Monk',
    'Cannondale Dave',
    'Dartmoor Two6Player',
    'Forbidden DJ Works',
  ],
  supermoto: [
    'Supermoto 450',
    'KTM 450 SMR',
    'Husqvarna FS 450',
    'Yamaha YZ450SM',
    'GasGas SM 700',
    'KTM 690 SMC R',
    'Suzuki DR-Z400SM',
    'Honda CRF450RSM',
    'Kawasaki KLX300SM',
    'Aprilia SXV 550',
    'TM SMX 450',
    'Beta RR 480 SM',
    'Husaberg FS 570',
    'Ducati Hypermotard',
    'KTM 500 EXC SM',
    'Husky 701 Supermoto',
    'YZ250F Street SM',
    'CRF300L Rally SM',
    'SWM SM 500R',
    'Honda XR650R SM',
    'Sherco 450 SM',
    'RM-Z450 Track SM',
    'KX450X Street SM',
    'GasGas EC 450 SM',
    'TM SMX 530 Pro',
  ],
  ultrabee: [
    'Surron Ultra Bee',
    'Surron Storm Bee',
    'Surron Ultra Bee R',
    'Ultra Bee Carbon',
    'Talaria Dragon',
    'Zero FXE Street',
    'Zero FX Dual',
    'Surron Ultra 74V',
    'Ultra Bee Supermoto',
    'Ultra Bee Desert',
    'Storm Bee Factory',
    'Ultra Bee Track',
    'Ultra Bee Stealth',
    'Zero DSR/X Lite',
    'Volcon Grunt Evo',
    'Caofen F80 Pro',
    'Baja E-Beast 74V',
    'Ultra Bee X Pro',
    'Talaria Dragon SM',
    'Ultra Bee Gold',
    'Storm Bee Works',
    'Ultra Bee Apex',
    'Zero FX Stunt',
    'Ultra Bee Hyper',
    'Surron Ultra One',
  ],
  starkvarg: [
    'Stark Varg MX',
    'Stark Varg Alpha',
    'Stark Varg EX',
    'Stark Varg SM',
    'KTM 450 SX-F',
    'Yamaha YZ450F Pro',
    'Honda CRF450R Works',
    'Kawasaki KX450 SR',
    'Husqvarna FC 450',
    'GasGas MC 450F',
    'Suzuki RM-Z450',
    'Stark Varg 80HP',
    'KTM 350 SX-F',
    'Beta 450 RX',
    'Triumph TF 450',
    'Ducati Desmo450 MX',
    'Stark Varg Carbon',
    'Stark Varg Titanium',
    'Fantic XXF 450',
    'TM MX 450 Fi',
    'Stark Varg Street',
    'Stark Varg Gold',
    'Factory 80HP Beast',
    'Varg Apex Edition',
    'Stark Varg Legend',
  ],
};

const CHASSIS_BASE: Record<
  BikeChassisId,
  {
    category: Exclude<BikeCategory, 'all' | 'owned'>;
    basePrice: number;
    priceStep: number;
    baseScore: number;
    baseFlip: number;
    baseLift: number;
    weightLabel: string;
    speedLabel: string;
    wheelRadius: number;
    wheelbase: number;
    tailDistance: number;
    isElectric: boolean;
    subtitle: string;
  }
> = {
  surron: {
    category: 'emoto',
    basePrice: 0,
    priceStep: 145,
    baseScore: 1.0,
    baseFlip: 1.0,
    baseLift: 1.0,
    weightLabel: 'Medium',
    speedLabel: 'Fast',
    wheelRadius: 28,
    wheelbase: 104,
    tailDistance: 54,
    isElectric: true,
    subtitle: 'Agile electric stunt bike with instant torque.',
  },
  bmx: {
    category: 'bmx',
    basePrice: 250,
    priceStep: 110,
    baseScore: 1.15,
    baseFlip: 1.4,
    baseLift: 1.24,
    weightLabel: 'Light',
    speedLabel: 'Snappy',
    wheelRadius: 23,
    wheelbase: 86,
    tailDistance: 40,
    isElectric: false,
    subtitle: 'Featherlight chromoly frame with axle pegs and snappy wheelies.',
  },
  pitbike: {
    category: 'dirt',
    basePrice: 500,
    priceStep: 130,
    baseScore: 1.2,
    baseFlip: 1.3,
    baseLift: 1.22,
    weightLabel: 'Light',
    speedLabel: 'Zippy',
    wheelRadius: 22,
    wheelbase: 90,
    tailDistance: 45,
    isElectric: true,
    subtitle: 'Rowdy mini moto with high pipe and punchy wheelies.',
  },
  dirtjumper: {
    category: 'dirt',
    basePrice: 750,
    priceStep: 140,
    baseScore: 1.28,
    baseFlip: 1.22,
    baseLift: 1.14,
    weightLabel: 'Light',
    speedLabel: 'Quick',
    wheelRadius: 27,
    wheelbase: 98,
    tailDistance: 46,
    isElectric: false,
    subtitle: 'Hardtail street frame built for smooth holds and pedaling flow.',
  },
  supermoto: {
    category: 'supermoto',
    basePrice: 1100,
    priceStep: 195,
    baseScore: 1.38,
    baseFlip: 1.16,
    baseLift: 1.2,
    weightLabel: 'Medium',
    speedLabel: 'Blazing',
    wheelRadius: 27,
    wheelbase: 108,
    tailDistance: 56,
    isElectric: true,
    subtitle: 'Street slicks, race plates, and razor scrape balance.',
  },
  ultrabee: {
    category: 'emoto',
    basePrice: 1600,
    priceStep: 235,
    baseScore: 1.48,
    baseFlip: 1.1,
    baseLift: 1.18,
    weightLabel: 'Heavy',
    speedLabel: 'Rocket',
    wheelRadius: 31,
    wheelbase: 114,
    tailDistance: 60,
    isElectric: true,
    subtitle: 'Heavyweight 74V electric beast with huge torque.',
  },
  starkvarg: {
    category: 'emoto',
    basePrice: 3200,
    priceStep: 320,
    baseScore: 1.75,
    baseFlip: 1.28,
    baseLift: 1.28,
    weightLabel: 'Pro',
    speedLabel: 'Insane',
    wheelRadius: 32,
    wheelbase: 118,
    tailDistance: 62,
    isElectric: true,
    subtitle: 'Full-size 80HP electric factory weapon for massive scores.',
  },
};

const CHASSIS_ORDER: BikeChassisId[] = [
  'surron',
  'bmx',
  'pitbike',
  'dirtjumper',
  'supermoto',
  'ultrabee',
  'starkvarg',
];

function build200Bikes(): { bikes: Record<BikeId, BikeSpec>; order: BikeId[] } {
  const bikes: Record<BikeId, BikeSpec> = {};
  const order: BikeId[] = [];

  // Push the 8 flagship bikes FIRST so they sit right at the top of the shop!
  for (const chassis of CHASSIS_ORDER) {
    const base = CHASSIS_BASE[chassis];
    const name = MODEL_NAMES[chassis][0];
    const cw = COLORWAYS[0];
    bikes[chassis] = {
      id: chassis,
      chassis,
      category: base.category,
      name,
      subtitle: base.subtitle,
      price: base.basePrice,
      scoreMult: Number(base.baseScore.toFixed(2)),
      flipSpeedMult: Number(base.baseFlip.toFixed(2)),
      liftMult: Number(base.baseLift.toFixed(2)),
      weightLabel: base.weightLabel,
      speedLabel: base.speedLabel,
      wheelRadius: base.wheelRadius,
      wheelbase: base.wheelbase,
      tailDistance: base.tailDistance,
      isElectric: base.isElectric,
      useCustomPalette: false, // Original 8 respect your chosen trim switcher too!
      palette: {
        primary: cw.primary,
        secondary: cw.secondary,
        frame: cw.frame,
        frameHighlight: cw.frameHighlight,
        fork: cw.fork,
        forkGuard: cw.forkGuard,
        seatStitch: cw.primary,
      },
      seriesLabel: 'Factory Series',
    };
    order.push(chassis);
  }

  // Generate 24 more bikes per chassis (8 + 8 * 24 = 200 TOTAL BIKES!)
  for (let variant = 1; variant < 25; variant++) {
    for (let cIdx = 0; cIdx < CHASSIS_ORDER.length; cIdx++) {
      const chassis = CHASSIS_ORDER[cIdx];
      const base = CHASSIS_BASE[chassis];
      const id = `${chassis}_${variant + 1}`;
      const modelName = MODEL_NAMES[chassis][variant];
      const cw = COLORWAYS[(variant * 3 + cIdx * 5) % COLORWAYS.length];

      // Smooth progressive stats & pricing
      const price = Math.round((Math.max(180, base.basePrice) + variant * base.priceStep) / 10) * 10;
      const scoreMult = Number((base.baseScore + variant * 0.032).toFixed(2));
      const flipSpeedMult = Number((base.baseFlip + variant * 0.008).toFixed(2));
      const liftMult = Number((base.baseLift + variant * 0.006).toFixed(2));

      bikes[id] = {
        id,
        chassis,
        category: base.category,
        name: modelName,
        subtitle: `${cw.label} edition. ${base.subtitle}`,
        price,
        scoreMult,
        flipSpeedMult,
        liftMult,
        weightLabel: variant >= 18 ? 'Pro' : base.weightLabel,
        speedLabel: variant >= 16 ? 'Hyper' : base.speedLabel,
        wheelRadius: base.wheelRadius,
        wheelbase: base.wheelbase,
        tailDistance: base.tailDistance,
        isElectric: base.isElectric,
        useCustomPalette: true,
        palette: {
          primary: cw.primary,
          secondary: cw.secondary,
          frame: cw.frame,
          frameHighlight: cw.frameHighlight,
          fork: cw.fork,
          forkGuard: cw.forkGuard,
          seatStitch: cw.primary,
        },
        seriesLabel: cw.label,
      };
      order.push(id);
    }
  }

  return { bikes, order };
}

const BUILT = build200Bikes();

export const BIKES: Record<BikeId, BikeSpec> = BUILT.bikes;
export const BIKE_ORDER: BikeId[] = BUILT.order;
