/**
 * Kost Room 3D Pricing Visualizer - Main Controller
 * Coordinates State, 3D Scene, Pricing Calculation, Scrollspy, and UI Events.
 */

import { RATE_CONFIG, getDefaultSceneState } from './config.js';
import { calculatePricing, exportInvoiceCSV } from './pricing.js';
import { RoomScene } from './scene.js';

class AppController {
  constructor() {
    this.state = getDefaultSceneState();
    this.pricingResult = calculatePricing(this.state, RATE_CONFIG);
    this.sectionScrollOffsets = {}; // Records scroll position per section
    this.isDrawerMinimized = false;

    this.initDOM();
    this.initScene();
    this.bindEvents();
    this.setupScrollspy();
    this.updateAll();
  }

  initDOM() {
    // Top Bar
    this.sceneNameInput = document.getElementById('sceneNameInput');
    this.btnResetScene = document.getElementById('btnResetScene');

    // 3D Viewport
    this.viewportContainer = document.getElementById('viewportContainer');
    this.btnResetCamera = document.getElementById('btnResetCamera');
    this.tapInfoCard = document.getElementById('tapInfoCard');
    this.infoCardTitle = document.getElementById('infoCardTitle');
    this.infoCardSpecs = document.getElementById('infoCardSpecs');
    this.infoCardPriceVal = document.getElementById('infoCardPriceVal');
    this.infoCardClose = document.getElementById('infoCardClose');

    // Drawer & Totals
    this.drawerContainer = document.getElementById('drawerContainer');
    this.drawerHandle = document.getElementById('drawerHandle');
    this.drawerToggleBtn = document.getElementById('drawerToggleBtn');
    this.slimTotalVal = document.getElementById('slimTotalVal');
    this.scrollContainer = document.getElementById('scrollContainer');
    this.summaryTotal = document.getElementById('summaryTotal');
    this.quickPricingList = document.getElementById('quickPricingList');
    this.grandTotalVal = document.getElementById('grandTotalVal');

    // Section Subtotals
    this.subtotalWallOpenings = document.getElementById('subtotalWallOpenings');
    this.subtotalPlumbing = document.getElementById('subtotalPlumbing');
    this.subtotalFurniture = document.getElementById('subtotalFurniture');
    this.subtotalInvoice = document.getElementById('subtotalInvoice');

    // Badges & Labels
    this.badgeWallBlock = document.getElementById('badgeWallBlock');
    this.badgeWallCat = document.getElementById('badgeWallCat');
    this.badgeFloor = document.getElementById('badgeFloor');
    this.badgeDoorStyle = document.getElementById('badgeDoorStyle');
    this.badgeTeralis = document.getElementById('badgeTeralis');
    this.badgeToiletFacing = document.getElementById('badgeToiletFacing');
    this.statElbowCount = document.getElementById('statElbowCount');
    this.statPipeCost = document.getElementById('statPipeCost');

    this.badgeFurnBed = document.getElementById('badgeFurnBed');
    this.badgeFurnDesk = document.getElementById('badgeFurnDesk');
    this.badgeFurnWardrobe = document.getElementById('badgeFurnWardrobe');

    // Door Controls
    this.toggleDoor = document.getElementById('toggleDoor');
    this.doorControlsWrapper = document.getElementById('doorControlsWrapper');
    this.sliderDoorW = document.getElementById('sliderDoorW');
    this.sliderDoorH = document.getElementById('sliderDoorH');
    this.sliderDoorZ = document.getElementById('sliderDoorZ');
    this.valDoorW = document.getElementById('valDoorW');
    this.valDoorH = document.getElementById('valDoorH');
    this.valDoorZ = document.getElementById('valDoorZ');

    // Window Controls
    this.toggleWindow = document.getElementById('toggleWindow');
    this.windowControlsWrapper = document.getElementById('windowControlsWrapper');
    this.sliderWinW = document.getElementById('sliderWinW');
    this.sliderWinH = document.getElementById('sliderWinH');
    this.sliderWinZ = document.getElementById('sliderWinZ');
    this.valWinW = document.getElementById('valWinW');
    this.valWinH = document.getElementById('valWinH');
    this.valWinZ = document.getElementById('valWinZ');

    // Invoice & Nav
    this.invoiceTableBody = document.getElementById('invoiceTableBody');
    this.btnExportCsv = document.getElementById('btnExportCsv');
    this.navItems = document.querySelectorAll('.nav-item, .landscape-tab-btn');
  }

  initScene() {
    this.roomScene = new RoomScene(this.viewportContainer, (selectedInfo) => {
      this.handleElementSelected(selectedInfo);
    });
  }

  bindEvents() {
    // 1. Scene Name & Reset
    this.sceneNameInput.addEventListener('input', (e) => {
      this.state.sceneName = e.target.value || 'Kost Room';
    });

    this.btnResetScene.addEventListener('click', () => {
      if (confirm('Reset all parameters to default Kost Room setup?')) {
        this.state = getDefaultSceneState();
        this.syncInputsFromState();
        this.updateAll();
        this.roomScene.resetCamera();
      }
    });

    this.btnResetCamera.addEventListener('click', () => {
      this.roomScene.resetCamera();
    });

    // 2. Info Card Close
    this.infoCardClose.addEventListener('click', () => {
      this.tapInfoCard.style.display = 'none';
    });

    // 3. Drawer Toggle (Collapse / Expand)
    this.drawerHandle.addEventListener('click', (e) => {
      // Don't toggle if clicking on other inner links
      this.toggleDrawer();
    });

    // 4. Wall & Cat & Floor Radios
    document.querySelectorAll('input[name="wall_block"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.wall.block = e.target.value;
        this.updateAll();
      });
    });

    document.querySelectorAll('input[name="wall_cat"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.wall.cat = e.target.value;
        this.updateAll();
      });
    });

    document.querySelectorAll('input[name="floor_material"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.floor.material = e.target.value;
        this.updateAll();
      });
    });

    // 5. Door Inputs
    this.toggleDoor.addEventListener('change', (e) => {
      this.state.door.on = e.target.checked;
      this.doorControlsWrapper.style.opacity = e.target.checked ? '1' : '0.4';
      this.doorControlsWrapper.style.pointerEvents = e.target.checked ? 'auto' : 'none';
      this.updateAll();
    });

    document.querySelectorAll('input[name="door_style"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.door.style = e.target.value;
        this.updateAll();
      });
    });

    this.sliderDoorW.addEventListener('input', (e) => {
      this.state.door.x = parseFloat(e.target.value);
      this.valDoorW.textContent = `${this.state.door.x.toFixed(2)} m`;
      this.updateAll();
    });

    this.sliderDoorH.addEventListener('input', (e) => {
      this.state.door.y = parseFloat(e.target.value);
      this.valDoorH.textContent = `${this.state.door.y.toFixed(2)} m`;
      this.updateAll();
    });

    this.sliderDoorZ.addEventListener('input', (e) => {
      this.state.door.z = parseFloat(e.target.value);
      this.valDoorZ.textContent = `${(this.state.door.z * 100).toFixed(1)} cm`;
      this.updateAll();
    });

    // 6. Window Inputs
    this.toggleWindow.addEventListener('change', (e) => {
      this.state.window.on = e.target.checked;
      this.windowControlsWrapper.style.opacity = e.target.checked ? '1' : '0.4';
      this.windowControlsWrapper.style.pointerEvents = e.target.checked ? 'auto' : 'none';
      this.updateAll();
    });

    this.sliderWinW.addEventListener('input', (e) => {
      this.state.window.x = parseFloat(e.target.value);
      this.valWinW.textContent = `${this.state.window.x.toFixed(2)} m`;
      this.updateAll();
    });

    this.sliderWinH.addEventListener('input', (e) => {
      this.state.window.y = parseFloat(e.target.value);
      this.valWinH.textContent = `${this.state.window.y.toFixed(2)} m`;
      this.updateAll();
    });

    this.sliderWinZ.addEventListener('input', (e) => {
      this.state.window.z = parseFloat(e.target.value);
      this.valWinZ.textContent = `${(this.state.window.z * 100).toFixed(1)} cm`;
      this.updateAll();
    });

    document.querySelectorAll('input[name="window_teralis"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.window.teralis = e.target.value;
        this.updateAll();
      });
    });

    // 7. Toilet Rotation
    document.querySelectorAll('input[name="toilet_facing"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.toilet.facing = parseInt(e.target.value, 10);
        this.updateAll();
      });
    });

    // 8. Furniture Radios
    document.querySelectorAll('input[name="furn_bed"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.furniture.bed = e.target.value;
        this.updateAll();
      });
    });

    document.querySelectorAll('input[name="furn_desk"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.furniture.desk = e.target.value;
        this.updateAll();
      });
    });

    document.querySelectorAll('input[name="furn_wardrobe"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.state.furniture.wardrobe = e.target.value;
        this.updateAll();
      });
    });

    // 9. Navigation clicks with section scroll memory & auto expand
    this.navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const targetId = item.getAttribute('data-target');
        this.navigateToSection(targetId);
      });
    });

    // 10. CSV Export
    this.btnExportCsv.addEventListener('click', () => {
      exportInvoiceCSV(this.pricingResult, this.state.sceneName);
    });
  }

  /**
   * Syncs DOM inputs to match state (used on reset)
   */
  syncInputsFromState() {
    this.sceneNameInput.value = this.state.sceneName;

    // Wall & Floor
    const setCheckedRadio = (name, val) => {
      const r = document.querySelector(`input[name="${name}"][value="${val}"]`);
      if (r) r.checked = true;
    };

    setCheckedRadio('wall_block', this.state.wall.block);
    setCheckedRadio('wall_cat', this.state.wall.cat);
    setCheckedRadio('floor_material', this.state.floor.material);

    // Door
    this.toggleDoor.checked = this.state.door.on;
    this.sliderDoorW.value = this.state.door.x;
    this.sliderDoorH.value = this.state.door.y;
    this.sliderDoorZ.value = this.state.door.z;
    this.valDoorW.textContent = `${this.state.door.x.toFixed(2)} m`;
    this.valDoorH.textContent = `${this.state.door.y.toFixed(2)} m`;
    this.valDoorZ.textContent = `${(this.state.door.z * 100).toFixed(1)} cm`;
    setCheckedRadio('door_style', this.state.door.style);
    this.doorControlsWrapper.style.opacity = this.state.door.on ? '1' : '0.4';
    this.doorControlsWrapper.style.pointerEvents = this.state.door.on ? 'auto' : 'none';

    // Window
    this.toggleWindow.checked = this.state.window.on;
    this.sliderWinW.value = this.state.window.x;
    this.sliderWinH.value = this.state.window.y;
    this.sliderWinZ.value = this.state.window.z;
    this.valWinW.textContent = `${this.state.window.x.toFixed(2)} m`;
    this.valWinH.textContent = `${this.state.window.y.toFixed(2)} m`;
    this.valWinZ.textContent = `${(this.state.window.z * 100).toFixed(1)} cm`;
    setCheckedRadio('window_teralis', this.state.window.teralis);
    this.windowControlsWrapper.style.opacity = this.state.window.on ? '1' : '0.4';
    this.windowControlsWrapper.style.pointerEvents = this.state.window.on ? 'auto' : 'none';

    // Toilet
    setCheckedRadio('toilet_facing', this.state.toilet.facing);

    // Furniture
    setCheckedRadio('furn_bed', this.state.furniture.bed);
    setCheckedRadio('furn_desk', this.state.furniture.desk);
    setCheckedRadio('furn_wardrobe', this.state.furniture.wardrobe);
  }

  /**
   * Toggles drawer minimize / expand state
   */
  toggleDrawer(forceState) {
    if (forceState !== undefined) {
      this.isDrawerMinimized = forceState;
    } else {
      this.isDrawerMinimized = !this.isDrawerMinimized;
    }

    if (this.isDrawerMinimized) {
      this.drawerContainer.classList.add('is-minimized');
    } else {
      this.drawerContainer.classList.remove('is-minimized');
      // Trigger scene resize
      setTimeout(() => this.roomScene.onResize(), 300);
    }
  }

  /**
   * Navigates to a specific section, expanding drawer if minimized and restoring scroll memory
   */
  navigateToSection(sectionId) {
    if (this.isDrawerMinimized) {
      this.toggleDrawer(false);
    }

    const targetEl = document.getElementById(sectionId);
    if (!targetEl) return;

    // Check if we have a saved offset for this section
    const savedOffset = this.sectionScrollOffsets[sectionId];
    if (savedOffset !== undefined) {
      this.scrollContainer.scrollTo({
        top: savedOffset,
        behavior: 'smooth'
      });
    } else {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    this.updateActiveNavTab(sectionId);
  }

  updateActiveNavTab(sectionId) {
    this.navItems.forEach(item => {
      if (item.getAttribute('data-target') === sectionId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });
  }

  /**
   * Sets up IntersectionObserver scrollspy to highlight active nav tab as user scrolls
   */
  setupScrollspy() {
    const sections = document.querySelectorAll('.content-section');
    const observerOptions = {
      root: this.scrollContainer,
      rootMargin: '-10% 0px -70% 0px',
      threshold: 0
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const sectionId = entry.target.id;
          // Record current scroll position for this section
          this.sectionScrollOffsets[sectionId] = this.scrollContainer.scrollTop;
          this.updateActiveNavTab(sectionId);
        }
      });
    }, observerOptions);

    sections.forEach(sec => observer.observe(sec));
  }

  /**
   * Handles 3D element tap/click to show floating info card
   */
  handleElementSelected({ id, label, screenX, screenY }) {
    // Find matching item from pricing calculation
    const matchedItem = this.pricingResult.items.find(it => {
      if (it.id === id) return true;
      if (id.startsWith('furn_') && it.id === id) return true;
      if (id.startsWith('fix_') && it.id === id) return true;
      return false;
    });

    this.infoCardTitle.textContent = label || (matchedItem ? matchedItem.name : 'Component');
    this.infoCardSpecs.textContent = matchedItem ? matchedItem.specs : 'Custom Specification';
    this.infoCardPriceVal.textContent = matchedItem ? `$${matchedItem.cost.toFixed(2)}` : '$0.00';

    // Position floating card relative to viewport container
    const vpRect = this.viewportContainer.getBoundingClientRect();
    const relX = THREE.MathUtils.clamp(screenX - vpRect.left, 80, vpRect.width - 80);
    const relY = THREE.MathUtils.clamp(screenY - vpRect.top, 80, vpRect.height - 40);

    this.tapInfoCard.style.left = `${relX}px`;
    this.tapInfoCard.style.top = `${relY}px`;
    this.tapInfoCard.style.display = 'block';
  }

  /**
   * Master update method: calculates pricing, refreshes 3D scene, and updates DOM
   */
  updateAll() {
    // 1. Recalculate Pricing
    this.pricingResult = calculatePricing(this.state, RATE_CONFIG);

    // 2. Update 3D Scene
    if (this.roomScene) {
      this.roomScene.update(this.state);
    }

    // 3. Update DOM Totals & Badges
    this.renderTotalsAndBadges();

    // 4. Update Quick Pricing List
    this.renderQuickPricingList();

    // 5. Update Invoice Table
    this.renderInvoiceTable();
  }

  renderTotalsAndBadges() {
    const totalStr = this.pricingResult.formattedTotal;
    this.slimTotalVal.textContent = totalStr;
    this.summaryTotal.textContent = totalStr;
    this.grandTotalVal.textContent = totalStr;

    // Subtotals
    const cats = this.pricingResult.categorySubtotals;
    const structureAndOpenings = (cats['Structure'] || 0) + (cats['Finishes'] || 0) + (cats['Openings'] || 0);
    this.subtotalWallOpenings.textContent = `$${structureAndOpenings.toFixed(2)}`;
    this.subtotalPlumbing.textContent = `$${(cats['Plumbing'] || 0).toFixed(2)}`;
    this.subtotalFurniture.textContent = `$${(cats['Furniture'] || 0).toFixed(2)}`;
    this.subtotalInvoice.textContent = totalStr;

    // Badges
    const blockConf = RATE_CONFIG.wallBlocks[this.state.wall.block];
    if (blockConf) this.badgeWallBlock.textContent = `$${blockConf.rate}/m²`;

    const catConf = RATE_CONFIG.wallCat[this.state.wall.cat];
    if (catConf) this.badgeWallCat.textContent = `+$${catConf.rate}/m²`;

    const floorConf = RATE_CONFIG.floorMaterials[this.state.floor.material];
    if (floorConf) this.badgeFloor.textContent = `$${floorConf.rate}/m²`;

    const doorStyleConf = RATE_CONFIG.door.baseRateByStyle[this.state.door.style];
    if (doorStyleConf) this.badgeDoorStyle.textContent = `${doorStyleConf.label} ($${doorStyleConf.rate}/m²)`;

    const teralisConf = RATE_CONFIG.teralisStyles[this.state.window.teralis];
    if (teralisConf) this.badgeTeralis.textContent = `${teralisConf.label} (+$${teralisConf.price})`;

    const elbowCount = this.pricingResult.elbowCount;
    this.badgeToiletFacing.textContent = `${this.state.toilet.facing}° (${elbowCount} Elbow)`;
    this.statElbowCount.textContent = `${elbowCount} Fitting${elbowCount !== 1 ? 's' : ''}`;
    const pipeCost = RATE_CONFIG.pipe.baseRunRate + (elbowCount * RATE_CONFIG.pipe.elbowRate);
    this.statPipeCost.textContent = `$${pipeCost.toFixed(2)}`;

    const getMatBadge = (itemKey, matKey) => {
      const mc = RATE_CONFIG.materialMultipliers[matKey] || RATE_CONFIG.materialMultipliers.wood_jati;
      const base = RATE_CONFIG.furnitureBase[itemKey].basePrice;
      return `${mc.label} (${mc.multiplier}x · $${(base * mc.multiplier).toFixed(0)})`;
    };

    this.badgeFurnBed.textContent = getMatBadge('bed', this.state.furniture.bed);
    this.badgeFurnDesk.textContent = getMatBadge('desk', this.state.furniture.desk);
    this.badgeFurnWardrobe.textContent = getMatBadge('wardrobe', this.state.furniture.wardrobe);
  }

  renderQuickPricingList() {
    this.quickPricingList.innerHTML = '';
    this.pricingResult.items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'pricing-row';
      row.innerHTML = `
        <span class="pricing-row-name">${item.name}</span>
        <span class="pricing-row-cost">$${item.cost.toFixed(2)}</span>
      `;
      this.quickPricingList.appendChild(row);
    });
  }

  renderInvoiceTable() {
    this.invoiceTableBody.innerHTML = '';
    this.pricingResult.items.forEach(item => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${item.name}</strong></td>
        <td><small style="color: var(--text-secondary);">${item.specs}</small></td>
        <td class="cost-col">$${item.cost.toFixed(2)}</td>
      `;
      this.invoiceTableBody.appendChild(tr);
    });

    // Grand total row
    const totalTr = document.createElement('tr');
    totalTr.style.borderTop = '2px solid var(--accent-cyan)';
    totalTr.innerHTML = `
      <td colspan="2" style="font-weight: 700; color: var(--accent-cyan);">TOTAL ESTIMATE</td>
      <td class="cost-col" style="font-size: 13px; font-weight: 800; color: var(--accent-amber);">${this.pricingResult.formattedTotal}</td>
    `;
    this.invoiceTableBody.appendChild(totalTr);
  }
}

// Instantiate on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.app = new AppController();
});
