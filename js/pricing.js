/**
 * Kost Room 3D Pricing Visualizer - Pure Pricing Engine
 * Computes live itemized breakdown and grand total from state & config.
 */

import { RATE_CONFIG } from './config.js';

/**
 * Derives the elbow count based on toilet rotation angle.
 * 0°   -> 0 elbows (direct straight shot)
 * 90°  -> 1 elbow
 * 180° -> 2 elbows (loop around)
 * 270° -> 1 elbow
 */
export function getElbowCount(facingDegrees) {
  const angle = ((parseInt(facingDegrees, 10) % 360) + 360) % 360;
  switch (angle) {
    case 0:
      return 0;
    case 90:
      return 1;
    case 180:
      return 2;
    case 270:
      return 1;
    default:
      return 1;
  }
}

/**
 * Pure function: calculatePricing(sceneState, rateConfig)
 * @param {Object} state - The current scene state
 * @param {Object} config - The rate sheet config (default: RATE_CONFIG)
 * @returns {Object} itemized breakdown, subtotals, and grand total
 */
export function calculatePricing(state, config = RATE_CONFIG) {
  const items = [];

  // 1. Wall Calculation
  // Room dimensions: Outer perimeter (3 + 4 + 3 + 4 = 14m) + WC partition (1.5 + 1.0 = 2.5m)
  const wallHeight = config.room.height;
  const grossWallLength = (config.room.mainWidth * 2) + (config.room.mainDepth * 2) + config.room.wcWidth + config.room.wcDepth;
  const grossWallArea = grossWallLength * wallHeight; // 46.2 sqm

  const doorOpeningArea = state.door.on ? (state.door.x * state.door.y) : 0;
  const windowOpeningArea = state.window.on ? (state.window.x * state.window.y) : 0;
  const netWallArea = Math.max(0, grossWallArea - doorOpeningArea - windowOpeningArea);

  const blockConfig = config.wallBlocks[state.wall.block] || config.wallBlocks.batu_putih;
  const catConfig = config.wallCat[state.wall.cat] || config.wallCat.cat_putih;
  const combinedWallRate = blockConfig.rate + catConfig.rate;
  const wallTotal = netWallArea * combinedWallRate;

  items.push({
    id: 'wall',
    category: 'Structure',
    name: 'Dinding & Finishing (Wall & Paint)',
    specs: `${blockConfig.label} + ${catConfig.label} (${netWallArea.toFixed(2)} m²)`,
    unitRate: `$${combinedWallRate.toFixed(2)}/m²`,
    quantity: `${netWallArea.toFixed(2)} m²`,
    cost: wallTotal
  });

  // 2. Floor Calculation
  const floorConfig = config.floorMaterials[state.floor.material] || config.floorMaterials.keramik;
  const floorArea = config.room.floorAreaSqm;
  const floorTotal = floorArea * floorConfig.rate;

  items.push({
    id: 'floor',
    category: 'Finishes',
    name: 'Lantai (Flooring)',
    specs: `${floorConfig.label} (${floorArea.toFixed(1)} m²)`,
    unitRate: `$${floorConfig.rate.toFixed(2)}/m²`,
    quantity: `${floorArea.toFixed(1)} m²`,
    cost: floorTotal
  });

  // 3. Door Calculation
  let doorTotal = 0;
  const doorStyleConfig = config.door.baseRateByStyle[state.door.style] || config.door.baseRateByStyle.panel;
  if (state.door.on) {
    const doorArea = state.door.x * state.door.y;
    const doorAreaCost = doorArea * doorStyleConfig.rate;
    const doorThicknessCost = state.door.z * config.door.thicknessRatePerMeter;
    doorTotal = doorAreaCost + doorThicknessCost;

    items.push({
      id: 'door',
      category: 'Openings',
      name: 'Pintu Utama (Main Door)',
      specs: `${doorStyleConfig.label} (${state.door.x.toFixed(2)}m × ${state.door.y.toFixed(2)}m, thk ${(state.door.z * 100).toFixed(0)}cm)`,
      unitRate: `$${doorStyleConfig.rate.toFixed(2)}/m² + thick.`,
      quantity: `1 unit (${doorArea.toFixed(2)} m²)`,
      cost: doorTotal
    });
  } else {
    items.push({
      id: 'door',
      category: 'Openings',
      name: 'Pintu Utama (Main Door)',
      specs: 'OFF / Solid Wall',
      unitRate: '$0.00',
      quantity: '0 unit',
      cost: 0
    });
  }

  // 4. Window Calculation
  let windowTotal = 0;
  if (state.window.on) {
    const windowArea = state.window.x * state.window.y;
    const windowAreaCost = windowArea * config.window.baseRatePerSqm;
    const windowThicknessCost = state.window.z * config.window.thicknessRatePerMeter;
    windowTotal = windowAreaCost + windowThicknessCost;

    items.push({
      id: 'window',
      category: 'Openings',
      name: 'Jendela Kaca (Window)',
      specs: `Aluminium Frame (${state.window.x.toFixed(2)}m × ${state.window.y.toFixed(2)}m, thk ${(state.window.z * 100).toFixed(0)}cm)`,
      unitRate: `$${config.window.baseRatePerSqm.toFixed(2)}/m² + thick.`,
      quantity: `1 unit (${windowArea.toFixed(2)} m²)`,
      cost: windowTotal
    });

    // 4.1 Teralis Add-on
    const teralisConfig = config.teralisStyles[state.window.teralis] || config.teralisStyles.none;
    const teralisTotal = teralisConfig.price;
    if (state.window.teralis !== 'none') {
      items.push({
        id: 'teralis',
        category: 'Openings',
        name: 'Teralis Jendela (Window Security Bars)',
        specs: `${teralisConfig.label}`,
        unitRate: `$${teralisTotal.toFixed(2)}/set`,
        quantity: '1 set',
        cost: teralisTotal
      });
    }
  } else {
    items.push({
      id: 'window',
      category: 'Openings',
      name: 'Jendela Kaca (Window)',
      specs: 'OFF / Solid Wall',
      unitRate: '$0.00',
      quantity: '0 unit',
      cost: 0
    });
  }

  // 5. Plumbing & Toilet Facing
  const elbowCount = getElbowCount(state.toilet.facing);
  const pipeTotal = config.pipe.baseRunRate + (elbowCount * config.pipe.elbowRate);

  items.push({
    id: 'pipe',
    category: 'Plumbing',
    name: 'Instalasi Pipa Pembuangan (Waste Pipe Run)',
    specs: `Toilet facing ${state.toilet.facing}° → ${elbowCount} Elbow Fitting(s)`,
    unitRate: `Base $${config.pipe.baseRunRate} + $${config.pipe.elbowRate}/elbow`,
    quantity: `${elbowCount} elbow(s)`,
    cost: pipeTotal
  });

  // 6. Furniture (Bed, Desk, Wardrobe)
  const furnitures = [
    { key: 'bed', itemConfig: config.furnitureBase.bed, defaultMat: 'wood_jati' },
    { key: 'desk', itemConfig: config.furnitureBase.desk, defaultMat: 'wood_jati' },
    { key: 'wardrobe', itemConfig: config.furnitureBase.wardrobe, defaultMat: 'steel' }
  ];

  furnitures.forEach(({ key, itemConfig, defaultMat }) => {
    const matKey = state.furniture[key] || defaultMat;
    const matConfig = config.materialMultipliers[matKey] || config.materialMultipliers.wood_jati;
    const furnCost = itemConfig.basePrice * matConfig.multiplier;

    items.push({
      id: `furn_${key}`,
      category: 'Furniture',
      name: itemConfig.label,
      specs: `Material: ${matConfig.label} (${matConfig.multiplier}x multiplier)`,
      unitRate: `Base $${itemConfig.basePrice.toFixed(2)} × ${matConfig.multiplier}x`,
      quantity: '1 unit',
      cost: furnCost
    });
  });

  // 7. Fixed Bathroom Fixtures (Included in total)
  const fixedItems = [
    { id: 'fix_toilet', key: 'toiletBody', conf: config.fixedFixtures.toiletBody },
    { id: 'fix_sink', key: 'sinkUnit', conf: config.fixedFixtures.sinkUnit },
    { id: 'fix_wc_door', key: 'wcDoor', conf: config.fixedFixtures.wcDoor }
  ];

  fixedItems.forEach(({ id, conf }) => {
    items.push({
      id,
      category: 'Fixtures',
      name: conf.label,
      specs: 'Standard Kost Grade (Fixed)',
      unitRate: `$${conf.price.toFixed(2)}/unit`,
      quantity: '1 unit',
      cost: conf.price
    });
  });

  // Calculate Grand Total
  const grandTotal = items.reduce((acc, curr) => acc + curr.cost, 0);

  // Grouped Categories for quick breakdown
  const categorySubtotals = items.reduce((acc, curr) => {
    acc[curr.category] = (acc[curr.category] || 0) + curr.cost;
    return acc;
  }, {});

  return {
    items,
    categorySubtotals,
    grandTotal,
    grossWallArea,
    netWallArea,
    doorOpeningArea,
    windowOpeningArea,
    elbowCount,
    formattedTotal: `$${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  };
}

/**
 * Generates and triggers instant browser download for CSV Invoice
 */
export function exportInvoiceCSV(pricingResult, sceneName = 'Kost Room A') {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const rows = [
    ['KOST ROOM 3D PRICING VISUALIZER - INVOICE ESTIMATE'],
    ['Scene Name', sceneName],
    ['Generated At', timestamp],
    ['Currency', 'USD ($)'],
    [''],
    ['Category', 'Item Description', 'Specification / Dimensions', 'Unit Rate', 'Qty', 'Amount ($)']
  ];

  pricingResult.items.forEach(item => {
    rows.push([
      `"${item.category}"`,
      `"${item.name.replace(/"/g, '""')}"`,
      `"${item.specs.replace(/"/g, '""')}"`,
      `"${item.unitRate}"`,
      `"${item.quantity}"`,
      item.cost.toFixed(2)
    ]);
  });

  rows.push(['']);
  rows.push(['', '', '', '', 'GRAND TOTAL ($)', pricingResult.grandTotal.toFixed(2)]);

  const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => e.join(',')).join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  const safeFilename = sceneName.trim().replace(/[^a-z0-9]/gi, '_').toLowerCase();
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `kost_room_${safeFilename}_estimate.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
