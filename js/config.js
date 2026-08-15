/**
 * Kost Room 3D Pricing Visualizer - Rate Sheet & Configuration
 * Single source of truth for rate configs and initial state.
 */

export const RATE_CONFIG = {
  currency: 'USD',
  currencySymbol: '$',

  // Dimensions (Meters)
  room: {
    mainWidth: 3.0,    // Kamar 3m width (X)
    mainDepth: 4.0,    // Kamar 4m depth (Z)
    wcWidth: 1.5,      // WC 1.5m width (X)
    wcDepth: 1.0,      // WC 1.0m depth (Z)
    height: 2.8,       // Ceiling height 2.8m (Y)
    floorAreaSqm: 12.0 // Fixed 12 sqm main floor as per spec
  },

  // Wall Structure ($/sqm)
  wallBlocks: {
    batu_putih: { label: 'Batu Putih', rate: 35.0, description: 'Lightweight aerated white block' },
    batu_merah: { label: 'Batu Merah', rate: 48.0, description: 'Traditional red clay brick masonry' }
  },

  // Wall Finish / Cat ($/sqm added to block rate)
  wallCat: {
    cat_putih: { label: 'Cat Putih', rate: 12.0, description: 'Standard matte white emulsion' },
    cat_warna: { label: 'Cat Warna', rate: 20.0, description: 'Custom tint interior paint' },
    cat_premium: { label: 'Cat Premium', rate: 34.0, description: 'Washable anti-bacterial sheen finish' }
  },

  // Floor Materials ($/sqm)
  floorMaterials: {
    keramik: { label: 'Keramik (60x60)', rate: 28.0, description: 'Polished ceramic tiles' },
    vinyl: { label: 'Vinyl Wood Planks', rate: 45.0, description: 'Waterproof luxury vinyl plank' },
    semen: { label: 'Semen Ekspos / Acian', rate: 16.0, description: 'Industrial polished cement' }
  },

  // Door Configuration
  door: {
    baseRateByStyle: {
      plain: { label: 'Plain Flush Door', rate: 85.0 },
      panel: { label: 'Engineered Panel Door', rate: 135.0 },
      modern: { label: 'Modern Minimalist Glass-Insert', rate: 190.0 }
    },
    thicknessRatePerMeter: 350.0 // rate scaled by thickness z in meters (e.g. 0.05m * 350 = $17.50)
  },

  // Window Configuration
  window: {
    baseRatePerSqm: 65.0,
    thicknessRatePerMeter: 300.0
  },

  // Teralis (Window Security Bars) Styles (Fixed Add-on)
  teralisStyles: {
    none: { label: 'None', price: 0.0 },
    vertical: { label: 'Vertical (Jailcell)', price: 45.0 },
    squared: { label: 'Squared Grid', price: 70.0 },
    flowered: { label: 'Flowered Simple Lattice', price: 110.0 }
  },

  // Plumbing Configuration
  pipe: {
    baseRunRate: 85.0,     // Base installation & standard run rate
    elbowRate: 30.0        // Rate per 90° elbow fitting
  },

  // Fixed Fixtures (Non-editable structure / Tap-to-inspect)
  fixedFixtures: {
    toiletBody: { label: 'Sanitary Closet / WC Unit', price: 160.0 },
    sinkUnit: { label: 'Wall-hung Ceramic Sink & Faucet', price: 95.0 },
    wcDoor: { label: 'PVC Waterproof WC Door', price: 70.0 }
  },

  // Furniture Base Rates
  furnitureBase: {
    bed: { label: 'Single Bed (120x200cm) with Frame & Headboard', basePrice: 320.0 },
    desk: { label: 'Study Desk & Ergonomic Chair', basePrice: 190.0 },
    wardrobe: { label: '2-Door Compact Wardrobe (100x200cm)', basePrice: 260.0 }
  },

  // 4-Tier "For Fun" Material Multipliers (Plastic / Wood Jati / Steel / Gold)
  materialMultipliers: {
    plastic: { label: 'Eco Plastic', multiplier: 0.5, color: '#90caf9', roughness: 0.5, metalness: 0.1 },
    wood_jati: { label: 'Wood Jati (Teak)', multiplier: 1.0, color: '#8d5b36', roughness: 0.8, metalness: 0.0 },
    steel: { label: 'Industrial Steel', multiplier: 1.8, color: '#b0bec5', roughness: 0.3, metalness: 0.8 },
    gold: { label: '24K Luxury Gold', multiplier: 10.0, color: '#ffd700', roughness: 0.2, metalness: 0.95 }
  }
};

/**
 * Creates a fresh default scene state object
 */
export function getDefaultSceneState() {
  return {
    sceneName: 'Kost Room A',
    wall: {
      block: 'batu_putih',
      cat: 'cat_putih'
    },
    floor: {
      material: 'keramik'
    },
    door: {
      on: true,
      x: 1.0,     // 1.0m width
      y: 2.1,     // 2.1m height
      z: 0.05,    // 5cm thickness
      style: 'panel'
    },
    window: {
      on: true,
      x: 1.0,     // 1.0m width
      y: 0.8,     // 0.8m height
      z: 0.03,    // 3cm thickness
      teralis: 'vertical'
    },
    toilet: {
      facing: 90  // degrees: 0, 90, 180, 270
    },
    furniture: {
      bed: 'wood_jati',
      desk: 'wood_jati',
      wardrobe: 'steel'
    }
  };
}
