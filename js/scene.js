/**
 * Kost Room 3D Pricing Visualizer - Three.js 3D Scene Architecture
 * Handles 3D room construction, dynamic front wall openings, furnishings,
 * plumbing elbow routes, raycasting selection, and material styling.
 */

import { RATE_CONFIG } from './config.js';
import { calculatePricing, getElbowCount } from './pricing.js';

export class RoomScene {
  constructor(canvasContainer, onElementSelect) {
    this.container = canvasContainer;
    this.onElementSelect = onElementSelect;
    this.interactiveObjects = [];
    this.selectedObject = null;
    this.currentHighlight = null;

    this.initThree();
    this.setupLights();
    this.setupEnvironment();
    this.buildStaticStructure();
    
    // Animation loop
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);

    // Resize observer
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(this.container);

    // Setup Raycasting
    this.setupRaycasting();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0f1d);
    this.scene.fog = new THREE.FogExp2(0x0a0f1d, 0.04);

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    // Nice isometric high-angle view into the room
    this.camera.position.set(-4.2, 5.2, 5.8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    // OrbitControls
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI / 2.08; // Prevent looking below floor
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 14.0;
    this.controls.target.set(0, 1.1, 0);
    this.controls.update();
  }

  setupLights() {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0xdce7f5, 0.65);
    this.scene.add(ambientLight);

    // Main directional sunlight
    this.sunLight = new THREE.DirectionalLight(0xfff8e7, 0.9);
    this.sunLight.position.set(5.0, 9.0, 4.5);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 25;
    const d = 5.0;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Secondary fill light for soft shadows and interior depth
    const fillLight = new THREE.DirectionalLight(0x64b5f6, 0.4);
    fillLight.position.set(-5.0, 4.0, -4.0);
    this.scene.add(fillLight);

    // Cozy interior ceiling point light
    this.interiorLight = new THREE.PointLight(0xffeedd, 0.8, 6.0, 1.2);
    this.interiorLight.position.set(-0.3, 2.6, 0.2);
    this.interiorLight.castShadow = true;
    this.interiorLight.shadow.mapSize.width = 1024;
    this.interiorLight.shadow.mapSize.height = 1024;
    this.interiorLight.shadow.bias = -0.001;
    this.scene.add(this.interiorLight);

    // WC small warm downlight
    const wcLight = new THREE.PointLight(0x80deea, 0.6, 3.0);
    wcLight.position.set(0.75, 2.5, -1.5);
    this.scene.add(wcLight);
  }

  setupEnvironment() {
    // Architectural Blueprint Ground Grid
    const gridHelper = new THREE.GridHelper(18, 36, 0x00e5ff, 0x1a2942);
    gridHelper.position.y = -0.01;
    this.scene.add(gridHelper);

    // Outer subtle foundation plinth
    const foundationGeo = new THREE.BoxGeometry(4.2, 0.15, 5.2);
    const foundationMat = new THREE.MeshStandardMaterial({
      color: 0x0e1726,
      roughness: 0.9,
      metalness: 0.1
    });
    const foundation = new THREE.Mesh(foundationGeo, foundationMat);
    foundation.position.set(0, -0.08, 0);
    foundation.receiveShadow = true;
    this.scene.add(foundation);
  }

  buildStaticStructure() {
    // Room Dimensions:
    // Main room: 3m wide (X: -1.5 to +1.5), 4m deep (Z: -2.0 to +2.0), Height: 2.8m
    // WC Notch: 1.5m wide (X: 0 to +1.5), 1.0m deep (Z: -2.0 to -1.0)
    this.roomGroup = new THREE.Group();
    this.scene.add(this.roomGroup);

    // Material definitions (dynamic)
    this.materials = {
      wall: new THREE.MeshStandardMaterial({ color: 0x223046, roughness: 0.85, metalness: 0.05 }),
      wallInner: new THREE.MeshStandardMaterial({ color: 0x2a3d58, roughness: 0.8, metalness: 0.05 }),
      wcWall: new THREE.MeshStandardMaterial({ color: 0x1f3448, roughness: 0.7, metalness: 0.1 }),
      floor: new THREE.MeshStandardMaterial({ color: 0x182438, roughness: 0.6, metalness: 0.1 }),
      wcFloor: new THREE.MeshStandardMaterial({ color: 0x132030, roughness: 0.4, metalness: 0.1 }),
      doorFrame: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 }),
      doorLeaf: new THREE.MeshStandardMaterial({ color: 0x8d5b36, roughness: 0.7, metalness: 0.1 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.4, roughness: 0.1, transmission: 0.8, thickness: 0.05 }),
      windowFrame: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.8 }),
      teralis: new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.3, metalness: 0.7 }),
      pipe: new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.25, metalness: 0.85 }),
      pipeJoint: new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.3, metalness: 0.8 }),
      furnitureWood: new THREE.MeshStandardMaterial({ color: 0x8d5b36, roughness: 0.7 }),
      furnitureSteel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 }),
      furniturePlastic: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5, metalness: 0.1 }),
      furnitureGold: new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.2, metalness: 0.95 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
      mattress: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 }),
      sanitaryWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 })
    };

    // 1. Floor Meshes (L-shaped)
    // Main room floor (3m x 3m portion: Z: -1.0 to +2.0)
    const floorGeo1 = new THREE.BoxGeometry(3.0, 0.06, 3.0);
    this.floorMesh1 = new THREE.Mesh(floorGeo1, this.materials.floor);
    this.floorMesh1.position.set(0, 0.03, 0.5);
    this.floorMesh1.receiveShadow = true;
    this.tagInteractive(this.floorMesh1, 'floor', 'Lantai Utama (Main Floor)');
    this.roomGroup.add(this.floorMesh1);

    // Left nook floor (1.5m x 1m portion: X: -0.75, Z: -1.5)
    const floorGeo2 = new THREE.BoxGeometry(1.5, 0.06, 1.0);
    this.floorMesh2 = new THREE.Mesh(floorGeo2, this.materials.floor);
    this.floorMesh2.position.set(-0.75, 0.03, -1.5);
    this.floorMesh2.receiveShadow = true;
    this.tagInteractive(this.floorMesh2, 'floor', 'Lantai Utama (Main Floor)');
    this.roomGroup.add(this.floorMesh2);

    // WC floor (1.5m x 1m portion: X: +0.75, Z: -1.5)
    const wcFloorGeo = new THREE.BoxGeometry(1.5, 0.08, 1.0);
    this.wcFloorMesh = new THREE.Mesh(wcFloorGeo, this.materials.wcFloor);
    this.wcFloorMesh.position.set(0.75, 0.04, -1.5);
    this.wcFloorMesh.receiveShadow = true;
    this.tagInteractive(this.wcFloorMesh, 'floor', 'Lantai Kamar Mandi (WC Floor)');
    this.roomGroup.add(this.wcFloorMesh);

    // 2. Solid Outer Walls
    const wallThk = 0.15;
    const wallH = 2.8;

    // Left Wall (X = -1.5, span Z: -2.0 to +2.0 -> length 4.0m)
    const leftWallGeo = new THREE.BoxGeometry(wallThk, wallH, 4.0 + wallThk);
    this.leftWall = new THREE.Mesh(leftWallGeo, this.materials.wall);
    this.leftWall.position.set(-1.5 - wallThk / 2, wallH / 2, 0);
    this.leftWall.castShadow = true;
    this.leftWall.receiveShadow = true;
    this.tagInteractive(this.leftWall, 'wall', 'Dinding Samping Kiri (Left Wall)');
    this.roomGroup.add(this.leftWall);

    // Back Wall (Z = -2.0, span X: -1.5 to +1.5 -> length 3.0m)
    const backWallGeo = new THREE.BoxGeometry(3.0 + wallThk * 2, wallH, wallThk);
    this.backWall = new THREE.Mesh(backWallGeo, this.materials.wall);
    this.backWall.position.set(0, wallH / 2, -2.0 - wallThk / 2);
    this.backWall.castShadow = true;
    this.backWall.receiveShadow = true;
    this.tagInteractive(this.backWall, 'wall', 'Dinding Belakang (Back Wall)');
    this.roomGroup.add(this.backWall);

    // Right Wall (X = +1.5, span Z: -2.0 to +2.0 -> length 4.0m)
    const rightWallGeo = new THREE.BoxGeometry(wallThk, wallH, 4.0 + wallThk);
    this.rightWall = new THREE.Mesh(rightWallGeo, this.materials.wall);
    this.rightWall.position.set(1.5 + wallThk / 2, wallH / 2, 0);
    this.rightWall.castShadow = true;
    this.rightWall.receiveShadow = true;
    this.tagInteractive(this.rightWall, 'wall', 'Dinding Samping Kanan (Right Wall)');
    this.roomGroup.add(this.rightWall);

    // 3. WC Partition Walls (Separates WC from Kamar)
    // Partition 1: Front partition of WC (Z = -1.0, X from 0 to 1.5, with small opening for WC door)
    // Left post of WC front partition (X: 0 to 0.4)
    const wcPartFront1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 0.1), this.materials.wcWall);
    wcPartFront1.position.set(0.25, wallH / 2, -1.0);
    wcPartFront1.castShadow = true;
    wcPartFront1.receiveShadow = true;
    this.tagInteractive(wcPartFront1, 'wall', 'Dinding Partisi WC (WC Partition)');
    this.roomGroup.add(wcPartFront1);

    // Transom above WC door (X: 0.5 to 1.3, Y: 2.0 to 2.8)
    const wcPartHeader = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), this.materials.wcWall);
    wcPartHeader.position.set(0.9, 2.4, -1.0);
    wcPartHeader.castShadow = true;
    this.tagInteractive(wcPartHeader, 'wall', 'Dinding Partisi WC (WC Partition)');
    this.roomGroup.add(wcPartHeader);

    // Right post of WC front partition (X: 1.3 to 1.5)
    const wcPartFront2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, 0.1), this.materials.wcWall);
    wcPartFront2.position.set(1.4, wallH / 2, -1.0);
    wcPartFront2.castShadow = true;
    this.tagInteractive(wcPartFront2, 'wall', 'Dinding Partisi WC (WC Partition)');
    this.roomGroup.add(wcPartFront2);

    // Partition 2: Left dividing wall of WC (X = 0, Z from -2.0 to -1.0)
    const wcPartLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, wallH, 1.0), this.materials.wcWall);
    wcPartLeft.position.set(0, wallH / 2, -1.5);
    wcPartLeft.castShadow = true;
    wcPartLeft.receiveShadow = true;
    this.tagInteractive(wcPartLeft, 'wall', 'Dinding Partisi WC (WC Partition)');
    this.roomGroup.add(wcPartLeft);

    // Fixed WC Door panel (semi-open ajar)
    this.wcDoorGroup = new THREE.Group();
    const wcDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.98, 0.04), this.materials.sanitaryWhite);
    wcDoorLeaf.position.set(0.35, 1.0, 0);
    wcDoorLeaf.castShadow = true;
    this.wcDoorGroup.add(wcDoorLeaf);
    this.wcDoorGroup.position.set(0.5, 0, -1.0);
    this.wcDoorGroup.rotation.y = THREE.MathUtils.degToRad(-35); // Ajar
    this.tagInteractive(this.wcDoorGroup, 'fix_wc_door', 'Pintu PVC Kamar Mandi (WC Door)');
    this.roomGroup.add(this.wcDoorGroup);

    // 4. Create Dynamic Front Wall Group (Parametric Door & Window)
    this.frontWallGroup = new THREE.Group();
    this.roomGroup.add(this.frontWallGroup);

    // 5. Create Furniture Group
    this.furnitureGroup = new THREE.Group();
    this.roomGroup.add(this.furnitureGroup);
    this.buildFurniture();

    // 6. Create Plumbing & WC Group
    this.plumbingGroup = new THREE.Group();
    this.roomGroup.add(this.plumbingGroup);
    this.buildPlumbingAndFixtures();
  }

  /**
   * Helper to register an object as clickable for raycasting
   */
  tagInteractive(object, id, label) {
    object.userData = { id, label, isInteractive: true };
    this.interactiveObjects.push(object);
    object.traverse((child) => {
      if (child.isMesh) {
        child.userData = { id, label, isInteractive: true };
        this.interactiveObjects.push(child);
      }
    });
  }

  /**
   * Builds the procedural 3D furniture models
   */
  buildFurniture() {
    // A. Bed (Single 120x200cm, Headboard, Mattress, Pillows, Duvet)
    this.bedGroup = new THREE.Group();
    this.bedGroup.position.set(-0.82, 0, 0.4);

    // Bed Frame
    const frameGeo = new THREE.BoxGeometry(1.25, 0.28, 2.05);
    this.bedFrameMesh = new THREE.Mesh(frameGeo, this.materials.furnitureWood);
    this.bedFrameMesh.position.set(0, 0.14, 0);
    this.bedFrameMesh.castShadow = true;
    this.bedFrameMesh.receiveShadow = true;
    this.bedGroup.add(this.bedFrameMesh);

    // Headboard
    const headboardGeo = new THREE.BoxGeometry(1.25, 0.95, 0.1);
    this.bedHeadboardMesh = new THREE.Mesh(headboardGeo, this.materials.furnitureWood);
    this.bedHeadboardMesh.position.set(0, 0.48, -1.0);
    this.bedHeadboardMesh.castShadow = true;
    this.bedGroup.add(this.bedHeadboardMesh);

    // Mattress
    const mattressGeo = new THREE.BoxGeometry(1.18, 0.22, 1.95);
    const mattressMesh = new THREE.Mesh(mattressGeo, this.materials.mattress);
    mattressMesh.position.set(0, 0.38, 0);
    mattressMesh.castShadow = true;
    this.bedGroup.add(mattressMesh);

    // Quilt / Duvet cover
    const duvetGeo = new THREE.BoxGeometry(1.2, 0.24, 1.3);
    const duvetMesh = new THREE.Mesh(duvetGeo, this.materials.fabric);
    duvetMesh.position.set(0, 0.39, 0.35);
    duvetMesh.castShadow = true;
    this.bedGroup.add(duvetMesh);

    // Dual Pillows
    const pillowGeo = new THREE.BoxGeometry(0.48, 0.12, 0.35);
    const pillow1 = new THREE.Mesh(pillowGeo, this.materials.mattress);
    pillow1.position.set(-0.3, 0.54, -0.68);
    pillow1.rotation.x = THREE.MathUtils.degToRad(-15);
    const pillow2 = new THREE.Mesh(pillowGeo, this.materials.mattress);
    pillow2.position.set(0.3, 0.54, -0.68);
    pillow2.rotation.x = THREE.MathUtils.degToRad(-15);
    this.bedGroup.add(pillow1);
    this.bedGroup.add(pillow2);

    this.tagInteractive(this.bedGroup, 'furn_bed', 'Tempat Tidur Single (Single Bed)');
    this.furnitureGroup.add(this.bedGroup);

    // B. Study Desk & Chair (Located along left wall top corner X: -0.85, Z: -1.35)
    this.deskGroup = new THREE.Group();
    this.deskGroup.position.set(-0.85, 0, -1.35);

    // Desk Tabletop
    const topGeo = new THREE.BoxGeometry(1.15, 0.05, 0.6);
    this.deskTopMesh = new THREE.Mesh(topGeo, this.materials.furnitureWood);
    this.deskTopMesh.position.set(0, 0.74, 0);
    this.deskTopMesh.castShadow = true;
    this.deskGroup.add(this.deskTopMesh);

    // Desk Legs (Steel or Wood)
    const legGeo = new THREE.BoxGeometry(0.04, 0.74, 0.04);
    const legPositions = [
      [-0.52, 0.37, -0.25],
      [0.52, 0.37, -0.25],
      [-0.52, 0.37, 0.25],
      [0.52, 0.37, 0.25]
    ];
    this.deskLegMeshes = [];
    legPositions.forEach(pos => {
      const leg = new THREE.Mesh(legGeo, this.materials.chrome);
      leg.position.set(...pos);
      leg.castShadow = true;
      this.deskGroup.add(leg);
      this.deskLegMeshes.push(leg);
    });

    // Laptop Prop on Desk
    const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.2), this.materials.chrome);
    laptopBase.position.set(-0.1, 0.77, 0.0);
    const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.015), this.materials.doorFrame);
    laptopScreen.position.set(-0.1, 0.86, -0.09);
    laptopScreen.rotation.x = THREE.MathUtils.degToRad(-15);
    this.deskGroup.add(laptopBase);
    this.deskGroup.add(laptopScreen);

    // Desk Lamp
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 16), this.materials.chrome);
    lampBase.position.set(0.4, 0.775, -0.15);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.35), this.materials.teralis);
    lampStem.position.set(0.4, 0.95, -0.15);
    this.deskGroup.add(lampBase);
    this.deskGroup.add(lampStem);

    // Chair
    const chairGroup = new THREE.Group();
    chairGroup.position.set(0, 0, 0.45);
    const seatGeo = new THREE.BoxGeometry(0.42, 0.04, 0.4);
    const seatMesh = new THREE.Mesh(seatGeo, this.materials.fabric);
    seatMesh.position.set(0, 0.45, 0);
    seatMesh.castShadow = true;
    chairGroup.add(seatMesh);

    const backGeo = new THREE.BoxGeometry(0.4, 0.35, 0.04);
    const backMesh = new THREE.Mesh(backGeo, this.materials.fabric);
    backMesh.position.set(0, 0.68, 0.18);
    backMesh.castShadow = true;
    chairGroup.add(backMesh);

    // Chair Stem & 5-star base
    const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45), this.materials.chrome);
    chairStem.position.set(0, 0.225, 0);
    chairGroup.add(chairStem);
    this.deskGroup.add(chairGroup);

    this.tagInteractive(this.deskGroup, 'furn_desk', 'Meja Belajar & Kursi (Study Desk & Chair)');
    this.furnitureGroup.add(this.deskGroup);

    // C. Wardrobe (2-door 95x60x200cm, Along right wall X: +1.1, Z: 0.75)
    this.wardrobeGroup = new THREE.Group();
    this.wardrobeGroup.position.set(1.1, 0, 0.75);

    const wardrobeBodyGeo = new THREE.BoxGeometry(0.65, 2.1, 1.0);
    this.wardrobeBodyMesh = new THREE.Mesh(wardrobeBodyGeo, this.materials.furnitureSteel);
    this.wardrobeBodyMesh.position.set(0, 1.05, 0);
    this.wardrobeBodyMesh.castShadow = true;
    this.wardrobeBodyMesh.receiveShadow = true;
    this.wardrobeGroup.add(this.wardrobeBodyMesh);

    // Modern handles
    const handleGeo = new THREE.BoxGeometry(0.02, 0.3, 0.015);
    const handle1 = new THREE.Mesh(handleGeo, this.materials.chrome);
    handle1.position.set(-0.34, 1.1, -0.05);
    const handle2 = new THREE.Mesh(handleGeo, this.materials.chrome);
    handle2.position.set(-0.34, 1.1, 0.05);
    this.wardrobeGroup.add(handle1);
    this.wardrobeGroup.add(handle2);

    this.tagInteractive(this.wardrobeGroup, 'furn_wardrobe', 'Lemari Pakaian (Wardrobe)');
    this.furnitureGroup.add(this.wardrobeGroup);
  }

  /**
   * Builds the bathroom fixtures (Toilet, Sink, Faucet) and Dynamic Plumbing Pipe run
   */
  buildPlumbingAndFixtures() {
    // 1. Toilet (Pivot centered at X: 0.75, Z: -1.5)
    this.toiletPivot = new THREE.Group();
    this.toiletPivot.position.set(0.75, 0, -1.5);

    // Toilet Pedestal Base
    const baseGeo = new THREE.BoxGeometry(0.38, 0.42, 0.55);
    const toiletBase = new THREE.Mesh(baseGeo, this.materials.sanitaryWhite);
    toiletBase.position.set(0, 0.21, 0);
    toiletBase.castShadow = true;
    this.toiletPivot.add(toiletBase);

    // Toilet Water Tank
    const tankGeo = new THREE.BoxGeometry(0.38, 0.42, 0.22);
    const toiletTank = new THREE.Mesh(tankGeo, this.materials.sanitaryWhite);
    toiletTank.position.set(0, 0.63, -0.165);
    toiletTank.castShadow = true;
    this.toiletPivot.add(toiletTank);

    // Flush Button
    const flushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 16), this.materials.chrome);
    flushBtn.position.set(0, 0.845, -0.165);
    this.toiletPivot.add(flushBtn);

    // Toilet Seat Lid
    const lidGeo = new THREE.BoxGeometry(0.36, 0.03, 0.36);
    const toiletLid = new THREE.Mesh(lidGeo, this.materials.sanitaryWhite);
    toiletLid.position.set(0, 0.435, 0.1);
    this.toiletPivot.add(toiletLid);

    this.tagInteractive(this.toiletPivot, 'fix_toilet', 'Kloset Duduk (Toilet Unit)');
    this.plumbingGroup.add(this.toiletPivot);

    // 2. Wall-mounted Bathroom Sink & Faucet (Located at X: 1.35, Z: -1.2, Y: 0.85)
    this.sinkGroup = new THREE.Group();
    this.sinkGroup.position.set(1.3, 0.8, -1.25);

    const sinkBasinGeo = new THREE.BoxGeometry(0.35, 0.2, 0.45);
    const sinkMesh = new THREE.Mesh(sinkBasinGeo, this.materials.sanitaryWhite);
    sinkMesh.castShadow = true;
    this.sinkGroup.add(sinkMesh);

    // Faucet
    const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12), this.materials.chrome);
    faucetStem.position.set(0, 0.14, 0);
    const faucetSpout = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.08), this.materials.chrome);
    faucetSpout.position.set(0, 0.18, 0.04);
    this.sinkGroup.add(faucetStem);
    this.sinkGroup.add(faucetSpout);

    // Mini Sink Drain P-trap
    const pTrap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25), this.materials.chrome);
    pTrap.position.set(0, -0.18, 0);
    this.sinkGroup.add(pTrap);

    this.tagInteractive(this.sinkGroup, 'fix_sink', 'Wastafel & Kran (Sink Unit)');
    this.plumbingGroup.add(this.sinkGroup);

    // 3. Dynamic Waste Pipe Mesh Group
    this.pipeGroup = new THREE.Group();
    this.tagInteractive(this.pipeGroup, 'pipe', 'Pipa Pembuangan (Waste Pipe)');
    this.plumbingGroup.add(this.pipeGroup);
  }

  /**
   * Rebuilds the dynamic front wall and door/window openings
   */
  updateFrontWall(state) {
    // Clear existing dynamic front wall meshes
    while (this.frontWallGroup.children.length > 0) {
      const obj = this.frontWallGroup.children[0];
      this.frontWallGroup.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
    }

    const wallH = 2.8;
    const wallThk = 0.15;
    const wallZ = 2.0 + wallThk / 2; // Front edge

    // Room front spans X: -1.5 to +1.5 (Total 3.0m width)
    // Left zone (Door): centered around X = -0.85
    // Right zone (Window): centered around X = +0.70

    const doorOn = state.door.on;
    const doorW = THREE.MathUtils.clamp(state.door.x, 0.7, 1.2);
    const doorH = THREE.MathUtils.clamp(state.door.y, 1.8, 2.4);
    const doorZThk = THREE.MathUtils.clamp(state.door.z, 0.03, 0.08);

    const winOn = state.window.on;
    const winW = THREE.MathUtils.clamp(state.window.x, 0.5, 1.5);
    const winH = THREE.MathUtils.clamp(state.window.y, 0.5, 1.2);
    const winZThk = THREE.MathUtils.clamp(state.window.z, 0.02, 0.05);
    const winSillY = 0.95; // 95cm from floor

    // Door position: X center = -0.85
    const doorLeft = -0.85 - doorW / 2;
    const doorRight = -0.85 + doorW / 2;

    // Window position: X center = +0.70
    const winLeft = 0.70 - winW / 2;
    const winRight = 0.70 + winW / 2;

    // Wall X boundaries:
    // Left edge = -1.5, Right edge = +1.5

    // 1. Far Left Wall Segment (X: -1.5 to doorLeft)
    const seg1W = doorOn ? Math.max(0.05, doorLeft - (-1.5)) : 1.5;
    const seg1X = -1.5 + seg1W / 2;
    const seg1 = new THREE.Mesh(new THREE.BoxGeometry(seg1W, wallH, wallThk), this.materials.wall);
    seg1.position.set(seg1X, wallH / 2, wallZ);
    seg1.castShadow = true;
    seg1.receiveShadow = true;
    this.tagInteractive(seg1, 'wall', 'Dinding Depan (Front Wall)');
    this.frontWallGroup.add(seg1);

    // 2. Door Opening & Door Transom
    if (doorOn) {
      // Transom header above door
      const transomH = wallH - doorH;
      if (transomH > 0.02) {
        const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW, transomH, wallThk), this.materials.wall);
        transom.position.set(-0.85, doorH + transomH / 2, wallZ);
        transom.castShadow = true;
        this.tagInteractive(transom, 'wall', 'Dinding Depan (Front Wall)');
        this.frontWallGroup.add(transom);
      }

      // Build 3D Door Mesh
      const doorMeshGroup = new THREE.Group();
      doorMeshGroup.position.set(-0.85, 0, wallZ);

      // Frame
      const frameThk = 0.05;
      const frameMat = this.materials.doorFrame;
      const fLeft = new THREE.Mesh(new THREE.BoxGeometry(frameThk, doorH, wallThk + 0.02), frameMat);
      fLeft.position.set(-doorW / 2 + frameThk / 2, doorH / 2, 0);
      const fRight = new THREE.Mesh(new THREE.BoxGeometry(frameThk, doorH, wallThk + 0.02), frameMat);
      fRight.position.set(doorW / 2 - frameThk / 2, doorH / 2, 0);
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, frameThk, wallThk + 0.02), frameMat);
      fTop.position.set(0, doorH - frameThk / 2, 0);
      doorMeshGroup.add(fLeft, fRight, fTop);

      // Door Leaf (Interactive)
      const leafW = doorW - frameThk * 2;
      const leafH = doorH - frameThk;
      const doorLeafMat = this.materials.doorLeaf;
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, doorZThk), doorLeafMat);
      doorLeaf.position.set(0, leafH / 2, 0);
      doorLeaf.castShadow = true;
      doorMeshGroup.add(doorLeaf);

      // Door Style Details
      if (state.door.style === 'panel') {
        // Recessed / Raised panels
        const panel1 = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.7, leafH * 0.35, doorZThk + 0.01), this.materials.furnitureWood);
        panel1.position.set(0, leafH * 0.7, 0);
        const panel2 = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.7, leafH * 0.35, doorZThk + 0.01), this.materials.furnitureWood);
        panel2.position.set(0, leafH * 0.28, 0);
        doorMeshGroup.add(panel1, panel2);
      } else if (state.door.style === 'modern') {
        // Vertical frosted glass insert
        const glassStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, leafH * 0.75, doorZThk + 0.005), this.materials.glass);
        glassStrip.position.set(leafW * 0.2, leafH * 0.52, 0);
        doorMeshGroup.add(glassStrip);
      }

      // Handle / Lever
      const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12), this.materials.chrome);
      lever.rotation.z = Math.PI / 2;
      lever.position.set(leafW / 2 - 0.08, 0.98, doorZThk / 2 + 0.025);
      doorMeshGroup.add(lever);

      this.tagInteractive(doorMeshGroup, 'door', 'Pintu Utama (Main Door)');
      this.frontWallGroup.add(doorMeshGroup);
    }

    // 3. Middle Wall Segment (Between Door and Window)
    const midLeft = doorOn ? doorRight : -1.5 + seg1W;
    const midRight = winOn ? winLeft : 1.5;
    const midW = Math.max(0.05, midRight - midLeft);
    const midX = midLeft + midW / 2;

    const midSeg = new THREE.Mesh(new THREE.BoxGeometry(midW, wallH, wallThk), this.materials.wall);
    midSeg.position.set(midX, wallH / 2, wallZ);
    midSeg.castShadow = true;
    midSeg.receiveShadow = true;
    this.tagInteractive(midSeg, 'wall', 'Dinding Depan (Front Wall)');
    this.frontWallGroup.add(midSeg);

    // 4. Window Opening & Surroundings
    if (winOn) {
      // Sill section below window
      if (winSillY > 0.02) {
        const sillWall = new THREE.Mesh(new THREE.BoxGeometry(winW, winSillY, wallThk), this.materials.wall);
        sillWall.position.set(0.70, winSillY / 2, wallZ);
        sillWall.castShadow = true;
        this.tagInteractive(sillWall, 'wall', 'Dinding Depan (Front Wall)');
        this.frontWallGroup.add(sillWall);
      }

      // Transom header above window
      const winTopY = winSillY + winH;
      const winTransomH = wallH - winTopY;
      if (winTransomH > 0.02) {
        const winTransom = new THREE.Mesh(new THREE.BoxGeometry(winW, winTransomH, wallThk), this.materials.wall);
        winTransom.position.set(0.70, winTopY + winTransomH / 2, wallZ);
        winTransom.castShadow = true;
        this.tagInteractive(winTransom, 'wall', 'Dinding Depan (Front Wall)');
        this.frontWallGroup.add(winTransom);
      }

      // Build 3D Window Mesh
      const winMeshGroup = new THREE.Group();
      winMeshGroup.position.set(0.70, winSillY, wallZ);

      // Window Outer Frame
      const fThk = 0.04;
      const fMat = this.materials.windowFrame;
      const wLeft = new THREE.Mesh(new THREE.BoxGeometry(fThk, winH, winZThk + 0.02), fMat);
      wLeft.position.set(-winW / 2 + fThk / 2, winH / 2, 0);
      const wRight = new THREE.Mesh(new THREE.BoxGeometry(fThk, winH, winZThk + 0.02), fMat);
      wRight.position.set(winW / 2 - fThk / 2, winH / 2, 0);
      const wBot = new THREE.Mesh(new THREE.BoxGeometry(winW, fThk, winZThk + 0.02), fMat);
      wBot.position.set(0, fThk / 2, 0);
      const wTop = new THREE.Mesh(new THREE.BoxGeometry(winW, fThk, winZThk + 0.02), fMat);
      wTop.position.set(0, winH - fThk / 2, 0);
      winMeshGroup.add(wLeft, wRight, wBot, wTop);

      // Glass Pane
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(winW - fThk * 2, winH - fThk * 2, 0.01), this.materials.glass);
      glassPane.position.set(0, winH / 2, 0);
      winMeshGroup.add(glassPane);

      // Procedural Teralis (Window Security Bars)
      if (state.window.teralis !== 'none') {
        const teralisGroup = new THREE.Group();
        const tMat = this.materials.teralis;
        const innerW = winW - fThk * 2 - 0.02;
        const innerH = winH - fThk * 2 - 0.02;
        const barRadius = 0.008;

        if (state.window.teralis === 'vertical') {
          // Vertical bars (jailcell style)
          const barCount = Math.max(3, Math.round(innerW / 0.12));
          const step = innerW / (barCount + 1);
          for (let i = 1; i <= barCount; i++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(barRadius, barRadius, innerH, 8), tMat);
            bar.position.set(-innerW / 2 + i * step, winH / 2, -winZThk / 2 - 0.015);
            teralisGroup.add(bar);
          }
        } else if (state.window.teralis === 'squared') {
          // Squared Grid
          const cols = Math.max(2, Math.round(innerW / 0.15));
          const rows = Math.max(2, Math.round(innerH / 0.15));
          for (let i = 1; i <= cols; i++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(barRadius, barRadius, innerH, 8), tMat);
            bar.position.set(-innerW / 2 + i * (innerW / (cols + 1)), winH / 2, -winZThk / 2 - 0.015);
            teralisGroup.add(bar);
          }
          for (let j = 1; j <= rows; j++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(barRadius, barRadius, innerW, 8), tMat);
            bar.rotation.z = Math.PI / 2;
            bar.position.set(0, winH / 2 - innerH / 2 + j * (innerH / (rows + 1)), -winZThk / 2 - 0.015);
            teralisGroup.add(bar);
          }
        } else if (state.window.teralis === 'flowered') {
          // Flowered simple lattice (diagonal criss-cross)
          const diagCount = 4;
          for (let i = 0; i < diagCount; i++) {
            const d1 = new THREE.Mesh(new THREE.CylinderGeometry(barRadius, barRadius, Math.hypot(innerW, innerH) * 0.7, 8), tMat);
            d1.rotation.z = Math.PI / 4;
            d1.position.set((i - 1.5) * (innerW / 3), winH / 2, -winZThk / 2 - 0.015);
            const d2 = new THREE.Mesh(new THREE.CylinderGeometry(barRadius, barRadius, Math.hypot(innerW, innerH) * 0.7, 8), tMat);
            d2.rotation.z = -Math.PI / 4;
            d2.position.set((i - 1.5) * (innerW / 3), winH / 2, -winZThk / 2 - 0.015);
            teralisGroup.add(d1, d2);
          }
        }
        winMeshGroup.add(teralisGroup);
        this.tagInteractive(teralisGroup, 'teralis', 'Teralis Jendela (Security Bars)');
      }

      this.tagInteractive(winMeshGroup, 'window', 'Jendela Kaca (Window)');
      this.frontWallGroup.add(winMeshGroup);

      // 5. Far Right Wall Segment (X: winRight to +1.5)
      const seg5W = Math.max(0.05, 1.5 - winRight);
      const seg5X = 1.5 - seg5W / 2;
      const seg5 = new THREE.Mesh(new THREE.BoxGeometry(seg5W, wallH, wallThk), this.materials.wall);
      seg5.position.set(seg5X, wallH / 2, wallZ);
      seg5.castShadow = true;
      seg5.receiveShadow = true;
      this.tagInteractive(seg5, 'wall', 'Dinding Depan (Front Wall)');
      this.frontWallGroup.add(seg5);
    }
  }

  /**
   * Updates plumbing pipe routes and elbows according to toilet facing angle
   */
  updatePlumbing(state) {
    const facing = state.toilet.facing;
    // Rotate toilet pivot (0°, 90°, 180°, 270°)
    this.toiletPivot.rotation.y = THREE.MathUtils.degToRad(-facing + 90);

    // Clear previous pipe meshes
    while (this.pipeGroup.children.length > 0) {
      const p = this.pipeGroup.children[0];
      this.pipeGroup.remove(p);
      if (p.geometry) p.geometry.dispose();
    }

    const elbowCount = getElbowCount(facing);
    const pipeRadius = 0.035;
    const jointRadius = 0.045;
    const pipeY = 0.08; // Just above floor

    // Toilet drain start point
    const tX = 0.75;
    const tZ = -1.5;
    const wallOutletZ = -2.0; // Back wall drain exit

    const pMat = this.materials.pipe;
    const jMat = this.materials.pipeJoint;

    if (elbowCount === 0) {
      // Straight shot: from toilet directly to back wall (0 elbows)
      const len = Math.abs(tZ - wallOutletZ);
      const straight = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius, pipeRadius, len, 16), pMat);
      straight.rotation.x = Math.PI / 2;
      straight.position.set(tX, pipeY, tZ - len / 2);
      this.pipeGroup.add(straight);
    } else if (elbowCount === 1) {
      // 1 Elbow: Runs horizontally right, then straight to back wall
      const elbowX = 1.35;
      const elbowZ = tZ;

      // Segment 1 (X run)
      const lenX = Math.abs(elbowX - tX);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius, pipeRadius, lenX, 16), pMat);
      seg1.rotation.z = Math.PI / 2;
      seg1.position.set(tX + lenX / 2, pipeY, tZ);

      // Elbow fitting 1
      const joint1 = new THREE.Mesh(new THREE.SphereGeometry(jointRadius, 16, 16), jMat);
      joint1.position.set(elbowX, pipeY, elbowZ);

      // Segment 2 (Z run to back wall)
      const lenZ = Math.abs(elbowZ - wallOutletZ);
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius, pipeRadius, lenZ, 16), pMat);
      seg2.rotation.x = Math.PI / 2;
      seg2.position.set(elbowX, pipeY, elbowZ - lenZ / 2);

      this.pipeGroup.add(seg1, joint1, seg2);
    } else if (elbowCount === 2) {
      // 2 Elbows: Runs forward, turns right, then turns back to drain
      const corner1X = tX;
      const corner1Z = -1.2;
      const corner2X = 1.35;
      const corner2Z = -1.2;

      // Segment 1 (Z forward)
      const lenZ1 = Math.abs(corner1Z - tZ);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius, pipeRadius, lenZ1, 16), pMat);
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(tX, pipeY, tZ + lenZ1 / 2);

      // Elbow 1
      const joint1 = new THREE.Mesh(new THREE.SphereGeometry(jointRadius, 16, 16), jMat);
      joint1.position.set(corner1X, pipeY, corner1Z);

      // Segment 2 (X across)
      const lenX = Math.abs(corner2X - corner1X);
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius, pipeRadius, lenX, 16), pMat);
      seg2.rotation.z = Math.PI / 2;
      seg2.position.set(corner1X + lenX / 2, pipeY, corner1Z);

      // Elbow 2
      const joint2 = new THREE.Mesh(new THREE.SphereGeometry(jointRadius, 16, 16), jMat);
      joint2.position.set(corner2X, pipeY, corner2Z);

      // Segment 3 (Z back to wall)
      const lenZ2 = Math.abs(corner2Z - wallOutletZ);
      const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(pipeRadius, pipeRadius, lenZ2, 16), pMat);
      seg3.rotation.x = Math.PI / 2;
      seg3.position.set(corner2X, pipeY, corner2Z - lenZ2 / 2);

      this.pipeGroup.add(seg1, joint1, seg2, joint2, seg3);
    }
  }

  /**
   * Applies material changes to walls, floor, and furniture
   */
  updateMaterials(state) {
    // 1. Wall Colors / Finishes
    let wallColor = 0x223046;
    if (state.wall.block === 'batu_merah') {
      wallColor = state.wall.cat === 'cat_premium' ? 0x8b4538 : (state.wall.cat === 'cat_warna' ? 0x7c3a2e : 0x6e2c20);
    } else {
      wallColor = state.wall.cat === 'cat_premium' ? 0xe2e8f0 : (state.wall.cat === 'cat_warna' ? 0x94a3b8 : 0xcfd8dc);
    }
    this.materials.wall.color.setHex(wallColor);

    // 2. Floor Materials
    let floorColor = 0x1e293b;
    let floorRough = 0.5;
    if (state.floor.material === 'vinyl') {
      floorColor = 0x5c3d2e;
      floorRough = 0.6;
    } else if (state.floor.material === 'semen') {
      floorColor = 0x475569;
      floorRough = 0.85;
    } else {
      // Keramik
      floorColor = 0xd9e2ec;
      floorRough = 0.25;
    }
    this.materials.floor.color.setHex(floorColor);
    this.materials.floor.roughness = floorRough;

    // 3. Furniture Materials (Bed, Desk, Wardrobe)
    const applyMatToGroup = (mesh, matKey) => {
      if (!mesh) return;
      const matConf = RATE_CONFIG.materialMultipliers[matKey] || RATE_CONFIG.materialMultipliers.wood_jati;
      mesh.material.color.setStyle(matConf.color);
      mesh.material.roughness = matConf.roughness;
      mesh.material.metalness = matConf.metalness;
    };

    applyMatToGroup(this.bedFrameMesh, state.furniture.bed);
    applyMatToGroup(this.bedHeadboardMesh, state.furniture.bed);
    applyMatToGroup(this.deskTopMesh, state.furniture.desk);
    applyMatToGroup(this.wardrobeBodyMesh, state.furniture.wardrobe);
  }

  /**
   * Main scene update handler
   */
  update(state) {
    this.currentState = state;
    this.updateFrontWall(state);
    this.updatePlumbing(state);
    this.updateMaterials(state);
  }

  /**
   * Setup click & touch raycasting for tap-to-inspect
   */
  setupRaycasting() {
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    const handlePointer = (event) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const clientX = event.clientX || (event.touches && event.touches[0] ? event.touches[0].clientX : null);
      const clientY = event.clientY || (event.touches && event.touches[0] ? event.touches[0].clientY : null);

      if (clientX === null || clientY === null) return;

      this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.interactiveObjects, true);

      if (intersects.length > 0) {
        // Find topmost interactive item
        let hit = null;
        for (const inter of intersects) {
          if (inter.object.userData && inter.object.userData.isInteractive) {
            hit = inter.object;
            break;
          }
        }

        if (hit && this.onElementSelect) {
          const id = hit.userData.id;
          const label = hit.userData.label;
          this.highlightElement(hit);
          this.onElementSelect({
            id,
            label,
            screenX: clientX,
            screenY: clientY
          });
        }
      }
    };

    // Tap & Click listener
    this.renderer.domElement.addEventListener('pointerup', handlePointer);
  }

  /**
   * Visual highlight pulse effect on tapped element
   */
  highlightElement(mesh) {
    if (this.currentHighlight && this.currentHighlight.material && this.currentHighlight.material.emissive) {
      this.currentHighlight.material.emissive.setHex(0x000000);
    }

    if (mesh && mesh.material && mesh.material.emissive) {
      this.currentHighlight = mesh;
      mesh.material.emissive.setHex(0x00e5ff);
      mesh.material.emissiveIntensity = 0.45;

      setTimeout(() => {
        if (this.currentHighlight === mesh && mesh.material && mesh.material.emissive) {
          mesh.material.emissive.setHex(0x000000);
        }
      }, 1200);
    }
  }

  resetCamera() {
    this.camera.position.set(-4.2, 5.2, 5.8);
    this.controls.target.set(0, 1.1, 0);
    this.controls.update();
  }

  onResize() {
    if (!this.container || !this.renderer) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
