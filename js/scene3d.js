import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMHumanBoneName, VRMUtils } from "@pixiv/three-vrm";
import { GIRLS } from "./data/girls.js";

const LINEUP_LAYOUT = {
  ananya: { x: -2.4, z: -0.85, rotY: 0.1 },
  riya: { x: -1.2, z: -1.05, rotY: 0.05 },
  meera: { x: 0.0, z: -1.12, rotY: 0.0 },
  kavya: { x: 1.2, z: -1.05, rotY: -0.05 },
  sana: { x: 2.4, z: -0.85, rotY: -0.1 },
};

const SIDE_CHARACTERS = [
  { id: "player", label: "You", url: "./models/player.vrm", x: -3.25, z: 1.55, rotY: 0.65, color: "#3c8d7a" },
  { id: "rohan", label: "Rohan", url: "./models/rohan.vrm", x: 3.25, z: 1.55, rotY: -0.65, color: "#5c6bc0" },
];

const EXPRESSION_PRESETS = ["happy", "angry", "sad", "relaxed", "surprised"];

const MOOD_EXPRESSIONS = {
  cold: { happy: 0.0, angry: 0.16, sad: 0.12, relaxed: 0.0, surprised: 0.0 },
  friendly: { happy: 0.38, angry: 0.0, sad: 0.0, relaxed: 0.32, surprised: 0.0 },
  crush: { happy: 0.72, angry: 0.0, sad: 0.0, relaxed: 0.36, surprised: 0.0 },
};

const REACTION_EXPRESSIONS = {
  great: { happy: 0.95, angry: 0.0, sad: 0.0, relaxed: 0.25, surprised: 0.0 },
  okay: { happy: 0.45, angry: 0.0, sad: 0.0, relaxed: 0.4, surprised: 0.0 },
  bad: { happy: 0.0, angry: 0.42, sad: 0.58, relaxed: 0.0, surprised: 0.0 },
  ask_out: { happy: 1.0, angry: 0.0, sad: 0.0, relaxed: 0.15, surprised: 0.3 },
};

export function isWebGLAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function getBone(vrm, name) {
  if (!vrm?.humanoid) return null;
  if (typeof vrm.humanoid.getNormalizedBoneNode === "function") {
    return vrm.humanoid.getNormalizedBoneNode(name);
  }
  if (typeof vrm.humanoid.getRawBoneNode === "function") {
    return vrm.humanoid.getRawBoneNode(name);
  }
  return null;
}

/**
 * Lowers a VRM avatar's arms from the default T-pose into a relaxed standing pose.
 * Automatically picks the Z-rotation sign that moves each elbow downward in world space
 * so it works identically for both VRM 0.x and VRM 1.0 rigs.
 */
function lowerArmsFromTPose(vrm) {
  const leftUpper = getBone(vrm, VRMHumanBoneName.LeftUpperArm);
  const rightUpper = getBone(vrm, VRMHumanBoneName.RightUpperArm);
  const leftLower = getBone(vrm, VRMHumanBoneName.LeftLowerArm);
  const rightLower = getBone(vrm, VRMHumanBoneName.RightLowerArm);

  const tmpUpperPos = new THREE.Vector3();
  const tmpLowerPos = new THREE.Vector3();

  const applyDownwardZ = (upper, lower, angleMag) => {
    if (!upper) return 0;
    upper.rotation.set(0.06, 0, -angleMag);
    vrm.scene.updateMatrixWorld(true);
    if (lower) {
      upper.getWorldPosition(tmpUpperPos);
      lower.getWorldPosition(tmpLowerPos);
      const yNeg = tmpLowerPos.y;

      upper.rotation.set(0.06, 0, angleMag);
      vrm.scene.updateMatrixWorld(true);
      lower.getWorldPosition(tmpLowerPos);
      const yPos = tmpLowerPos.y;

      const bestSign = yPos < yNeg ? 1 : -1;
      upper.rotation.set(0.06, 0, bestSign * angleMag);
      vrm.scene.updateMatrixWorld(true);
      return bestSign;
    }
    return -1;
  };

  const leftSign = applyDownwardZ(leftUpper, leftLower, 1.24);
  const rightSign = applyDownwardZ(rightUpper, rightLower, 1.24);

  if (leftLower) {
    leftLower.rotation.set(0, 0, leftSign * 0.14);
  }
  if (rightLower) {
    rightLower.rotation.set(0, 0, rightSign * 0.14);
  }

  return {
    leftUpper,
    rightUpper,
    leftBaseZ: leftUpper ? leftUpper.rotation.z : 0,
    rightBaseZ: rightUpper ? rightUpper.rotation.z : 0,
    leftSign,
    rightSign,
  };
}

export class Campus3DScene {
  constructor({ onHoverGirl, onSelectGirl, onLabelsUpdate }) {
    this.onHoverGirl = onHoverGirl || (() => {});
    this.onSelectGirl = onSelectGirl || (() => {});
    this.onLabelsUpdate = onLabelsUpdate || (() => {});

    this.mode = "lineup"; // "lineup" | "conversation"
    this.activeConversationGirlId = null;
    this.hoveredGirlId = null;
    this.selectedGirlId = null;
    this.lockedBy = {};
    this.moods = {};
    this.failedGirlIds = new Set();
    this.isLoaded = false;
    this.isReady = false;
    this.destroyed = false;

    this.characters = new Map(); // id -> entry
    this.hitMeshes = [];

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.tmpProj = new THREE.Vector3();

    this.container = null;
    this.resizeObserver = null;
    this.rafId = null;

    this._initRendererAndScene();
    this._bindEvents();
  }

  _initRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.className = "campus-webgl-canvas";
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.touchAction = "manipulation";

    this.scene = new THREE.Scene();

    // Soft warm campus backdrop fog for depth
    this.scene.fog = new THREE.Fog("#f5ebde", 10, 22);

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 40);
    this.camera.position.set(0, 1.85, 6.2);
    this.camera.lookAt(0, 1.0, 0);

    // Warm three-point + hemisphere campus lighting
    const hemi = new THREE.HemisphereLight("#fff7ea", "#c9b59e", 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fff1d6", 1.35);
    keyLight.position.set(3.5, 6.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    const d = 4.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#d6e9ff", 0.55);
    rimLight.position.set(-4.5, 3.2, -3.5);
    this.scene.add(rimLight);

    // Soft transparent courtyard ground so the school background illustration shines through
    const groundGeo = new THREE.CircleGeometry(7.8, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      color: "#f2e7d8",
      roughness: 0.94,
      metalness: 0.0,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // Subtle decorative walkway ring
    const decoRingGeo = new THREE.RingGeometry(4.15, 4.3, 64);
    const decoRingMat = new THREE.MeshBasicMaterial({
      color: "#fff8ef",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.decoRing = new THREE.Mesh(decoRingGeo, decoRingMat);
    this.decoRing.rotation.x = -Math.PI / 2;
    this.decoRing.position.y = 0.005;
    this.scene.add(this.decoRing);

    this.loader = new GLTFLoader();
    this.loader.register((parser) => new VRMLoaderPlugin(parser));

    this.resizeObserver = new ResizeObserver(() => this.resize());
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (this.mode !== "lineup" || !this.isReady) return;
      if (e.pointerType === "touch") return;
      const hitId = this._pickGirlAtClientPos(e.clientX, e.clientY);
      if (hitId !== this.hoveredGirlId) {
        this.hoveredGirlId = hitId;
        this.canvas.style.cursor = hitId ? "pointer" : "default";
        this.onHoverGirl(hitId, { isTouch: false });
      }
    };

    this._onPointerLeave = () => {
      if (this.mode !== "lineup") return;
      if (this.hoveredGirlId !== null) {
        this.hoveredGirlId = null;
        this.canvas.style.cursor = "default";
        this.onHoverGirl(null, { isTouch: false });
      }
    };

    this._onPointerUp = (e) => {
      if (this.mode !== "lineup" || !this.isReady) return;
      const isTouch =
        e.pointerType === "touch" ||
        window.matchMedia("(hover: none)").matches ||
        window.innerWidth <= 768;
      const hitId = this._pickGirlAtClientPos(e.clientX, e.clientY);

      if (!hitId) {
        if (isTouch && this.selectedGirlId) {
          this.selectedGirlId = null;
          this.onHoverGirl(null, { isTouch: true });
        }
        return;
      }

      if (isTouch) {
        // On phones, first tap shows the card with the "Say hi" button
        this.selectedGirlId = hitId;
        this.hoveredGirlId = hitId;
        this.onHoverGirl(hitId, { isTouch: true });
      } else {
        // On desktop, clicking opens the conversation screen (if not locked)
        this.onSelectGirl(hitId);
      }
    };

    this.canvas.addEventListener("pointermove", this._onPointerMove);
    this.canvas.addEventListener("pointerleave", this._onPointerLeave);
    this.canvas.addEventListener("pointerup", this._onPointerUp);
  }

  _pickGirlAtClientPos(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return null;
    return hits[0].object.userData.girlId || null;
  }

  mount(targetContainer) {
    if (!targetContainer) return;
    if (this.container && this.resizeObserver) {
      this.resizeObserver.unobserve(this.container);
    }
    this.container = targetContainer;
    this.container.innerHTML = "";
    this.container.appendChild(this.canvas);
    this.resizeObserver.observe(this.container);
    this.resize();
    this._startLoop();
  }

  async loadAllModels(onProgress = () => {}) {
    if (this.isLoaded) return { loadedCount: this.characters.size, failedGirlIds: this.failedGirlIds };

    const tasks = [
      ...GIRLS.map((g) => ({
        id: g.id,
        kind: "girl",
        url: `./models/${g.id}.vrm`,
        color: g.accent,
        layout: LINEUP_LAYOUT[g.id],
      })),
      ...SIDE_CHARACTERS.map((c) => ({
        id: c.id,
        kind: "side",
        label: c.label,
        url: c.url,
        color: c.color,
        layout: { x: c.x, z: c.z, rotY: c.rotY },
      })),
    ];

    const total = tasks.length;
    const progressByTask = new Array(total).fill(0);
    let completed = 0;

    const emitProgress = (label) => {
      const sum = progressByTask.reduce((a, b) => a + b, 0);
      const pct = Math.min(100, Math.round((sum / total) * 100));
      onProgress({ percent: pct, completed, total, label });
    };

    emitProgress(`Loading campus models (0/${total})...`);

    const loadOne = (task, idx) =>
      new Promise((resolve) => {
        this.loader.load(
          task.url,
          (gltf) => {
            try {
              const vrm = gltf.userData.vrm;
              if (!vrm) throw new Error("Missing VRM data");

              if (typeof VRMUtils.removeUnnecessaryVertices === "function") {
                VRMUtils.removeUnnecessaryVertices(vrm.scene);
              }
              if (typeof VRMUtils.removeUnnecessaryJoints === "function") {
                VRMUtils.removeUnnecessaryJoints(vrm.scene);
              }
              if (typeof VRMUtils.rotateVRM0 === "function") {
                VRMUtils.rotateVRM0(vrm);
              }

              vrm.scene.traverse((obj) => {
                if (obj.isMesh) {
                  obj.castShadow = true;
                  obj.receiveShadow = true;
                  obj.frustumCulled = false;
                }
              });

              const root = new THREE.Group();
              root.add(vrm.scene);

              const armRig = lowerArmsFromTPose(vrm);

              // Ground character so feet rest squarely at y = 0
              vrm.scene.updateMatrixWorld(true);
              const box = new THREE.Box3().setFromObject(vrm.scene);
              if (Number.isFinite(box.min.y)) {
                vrm.scene.position.y -= box.min.y;
              }
              const size = new THREE.Vector3();
              box.getSize(size);
              const height = THREE.MathUtils.clamp(size.y || 1.65, 1.35, 2.05);

              root.position.set(task.layout.x, 0, task.layout.z);
              root.rotation.y = task.layout.rotY;

              // Glowing selection/hover ring beneath feet
              const ringGeo = new THREE.RingGeometry(0.36, 0.5, 48);
              const ringMat = new THREE.MeshBasicMaterial({
                color: task.color,
                transparent: true,
                opacity: task.kind === "side" ? 0.32 : 0.0,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const ring = new THREE.Mesh(ringGeo, ringMat);
              ring.rotation.x = -Math.PI / 2;
              ring.position.y = 0.025;
              root.add(ring);

              // Soft outer glow halo for hovered/selected girls
              const glowGeo = new THREE.RingGeometry(0.49, 0.64, 48);
              const glowMat = new THREE.MeshBasicMaterial({
                color: task.color,
                transparent: true,
                opacity: 0.0,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const glow = new THREE.Mesh(glowGeo, glowMat);
              glow.rotation.x = -Math.PI / 2;
              glow.position.y = 0.02;
              root.add(glow);

              let hitMesh = null;
              if (task.kind === "girl") {
                const hitGeo = new THREE.CylinderGeometry(0.46, 0.46, height + 0.18, 16);
                const hitMat = new THREE.MeshBasicMaterial({
                  visible: false,
                });
                hitMesh = new THREE.Mesh(hitGeo, hitMat);
                hitMesh.position.y = (height + 0.18) / 2;
                hitMesh.userData.girlId = task.id;
                root.add(hitMesh);
                this.hitMeshes.push(hitMesh);
              }

              this.scene.add(root);

              this.characters.set(task.id, {
                id: task.id,
                kind: task.kind,
                label: task.label || task.id,
                color: task.color,
                vrm,
                root,
                ring,
                glow,
                hitMesh,
                armRig,
                headBone: getBone(vrm, VRMHumanBoneName.Head),
                height,
                homePos: { x: task.layout.x, y: 0, z: task.layout.z },
                homeRotY: task.layout.rotY,
                phase: idx * 1.13,
                currentScale: 1,
                currentRingOpacity: task.kind === "side" ? 0.32 : 0,
                mood: this.moods[task.id] || "cold",
                reaction: null,
                reactionUntil: 0,
                exprWeights: { happy: 0, angry: 0, sad: 0, relaxed: 0, surprised: 0 },
                nextBlinkAt: 1.5 + idx * 0.7,
                blinkProgress: -1,
              });
            } catch (err) {
              console.warn(`[3D] Failed to initialize ${task.id}:`, err);
              if (task.kind === "girl") this.failedGirlIds.add(task.id);
            }

            completed++;
            progressByTask[idx] = 1;
            emitProgress(`Loading campus models (${completed}/${total})...`);
            resolve();
          },
          (xhr) => {
            if (xhr.lengthComputable && xhr.total > 0) {
              progressByTask[idx] = Math.min(0.98, xhr.loaded / xhr.total);
              emitProgress(`Loading campus models (${completed}/${total})...`);
            }
          },
          (err) => {
            console.warn(`[3D] Failed to load ${task.url}:`, err);
            if (task.kind === "girl") this.failedGirlIds.add(task.id);
            completed++;
            progressByTask[idx] = 1;
            emitProgress(`Loading campus models (${completed}/${total})...`);
            resolve();
          }
        );
      });

    await Promise.all(tasks.map((t, i) => loadOne(t, i)));

    this.isLoaded = true;
    const loadedGirls = GIRLS.filter((g) => this.characters.has(g.id)).length;
    this.isReady = loadedGirls > 0;
    this._applyModeTransforms();
    this.resize();
    return {
      loadedCount: this.characters.size,
      loadedGirls,
      failedGirlIds: this.failedGirlIds,
    };
  }

  hasGirlModel(girlId) {
    return this.characters.has(girlId);
  }

  setLockedState(lockedBy) {
    this.lockedBy = { ...lockedBy };
  }

  setMoods(moodMap) {
    this.moods = { ...moodMap };
    for (const [id, mood] of Object.entries(this.moods)) {
      const entry = this.characters.get(id);
      if (entry) entry.mood = mood;
    }
  }

  setGirlMood(girlId, mood) {
    this.moods[girlId] = mood;
    const entry = this.characters.get(girlId);
    if (entry) entry.mood = mood;
  }

  triggerReaction(girlId, reaction, durationSec = 4.0) {
    const entry = this.characters.get(girlId);
    if (!entry) return;
    if (REACTION_EXPRESSIONS[reaction]) {
      entry.reaction = reaction;
      entry.reactionUntil = this.clock.elapsedTime + durationSec;
    }
  }

  clearReaction(girlId) {
    const entry = this.characters.get(girlId);
    if (!entry) return;
    entry.reaction = null;
    entry.reactionUntil = 0;
  }

  _updateExpression(entry, t, delta) {
    const mgr = entry.vrm?.expressionManager;
    if (!mgr || typeof mgr.setValue !== "function") return;

    // Clear expired interaction reaction
    if (entry.reaction && t >= entry.reactionUntil) {
      entry.reaction = null;
    }

    let target;
    if (entry.reaction && REACTION_EXPRESSIONS[entry.reaction]) {
      target = REACTION_EXPRESSIONS[entry.reaction];
    } else if (entry.kind === "girl") {
      target = MOOD_EXPRESSIONS[entry.mood] || MOOD_EXPRESSIONS.cold;
    } else if (entry.id === "rohan") {
      target = { happy: 0.35, angry: 0, sad: 0, relaxed: 0.25, surprised: 0 };
    } else {
      target = { happy: 0.12, angry: 0, sad: 0, relaxed: 0.2, surprised: 0 };
    }

    const blend = Math.min(1, delta * 5.5);
    for (const key of EXPRESSION_PRESETS) {
      const desired = target[key] || 0;
      const next = entry.exprWeights[key] + (desired - entry.exprWeights[key]) * blend;
      entry.exprWeights[key] = next;
      try {
        mgr.setValue(key, next);
      } catch {
        // Preset not present on this specific VRM model
      }
    }

    // Natural subtle blink every 3–5.5 seconds
    let blinkVal = 0;
    if (t >= entry.nextBlinkAt) {
      entry.blinkProgress = 0;
      entry.nextBlinkAt = t + 3.0 + ((entry.phase * 1.7 + Math.sin(t)) % 2.4 + 2.4) % 2.4;
    }
    if (entry.blinkProgress >= 0) {
      entry.blinkProgress += delta / 0.18;
      if (entry.blinkProgress >= 1) {
        entry.blinkProgress = -1;
        blinkVal = 0;
      } else {
        blinkVal = Math.sin(entry.blinkProgress * Math.PI);
      }
    }
    try {
      mgr.setValue("blink", blinkVal);
    } catch {
      // Ignore if blink preset isn't supported
    }
  }

  setSelectedGirl(girlId) {
    this.selectedGirlId = girlId;
  }

  setMode(mode, girlId = null) {
    this.mode = mode;
    this.activeConversationGirlId = mode === "conversation" ? girlId : null;
    if (mode === "conversation") {
      this.hoveredGirlId = null;
      this.selectedGirlId = null;
      this.canvas.style.cursor = "default";
    }
    this._applyModeTransforms();
    this.resize();
  }

  _applyModeTransforms() {
    const isLineup = this.mode === "lineup";
    if (this.ground) this.ground.visible = isLineup;
    if (this.decoRing) this.decoRing.visible = isLineup;

    for (const entry of this.characters.values()) {
      if (isLineup) {
        entry.root.visible = true;
        entry.root.position.set(entry.homePos.x, entry.homePos.y, entry.homePos.z);
        entry.root.rotation.y = entry.homeRotY;
        if (entry.hitMesh) entry.hitMesh.visible = true;
      } else {
        const show = entry.id === this.activeConversationGirlId;
        entry.root.visible = show;
        if (show) {
          entry.root.position.set(0, 0, 0);
          entry.root.rotation.y = 0.14;
          entry.root.scale.setScalar(1);
        }
        if (entry.hitMesh) entry.hitMesh.visible = false;
      }
    }
  }

  resize() {
    if (!this.container) return;
    const width = this.container.clientWidth || 320;
    const height = this.container.clientHeight || 240;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;

    if (this.mode === "lineup") {
      this._frameLineupCamera(width, height);
    } else {
      this._frameConversationCamera(width, height);
    }

    this.camera.updateProjectionMatrix();
  }

  _frameLineupCamera(width, height) {
    const aspect = width / height;
    const vFov = this.camera.fov * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    // Lineup span: player/rohan at x = ±3.25 (z = +1.55), girls in back arc (z = -0.85..-1.12)
    const targetWidth = aspect < 0.9 ? 8.1 : 7.8;
    const targetHeight = 2.75;

    const distForWidth = targetWidth / (2 * Math.tan(hFov / 2));
    const distForHeight = targetHeight / (2 * Math.tan(vFov / 2));
    // Account for front-row characters being at z = +1.55
    const dist = Math.max(distForWidth, distForHeight) + 1.6;

    const camY = aspect < 0.9 ? 2.35 : 1.9;
    const lookY = aspect < 0.9 ? 0.92 : 0.96;

    this.camera.position.set(0, camY, dist);
    this.camera.lookAt(0, lookY, 0.05);
  }

  _frameConversationCamera() {
    const entry = this.characters.get(this.activeConversationGirlId);
    const h = entry ? entry.height : 1.65;
    const eyeY = h * 0.84;
    const lookY = h * 0.66;
    const dist = h * 1.48;
    this.camera.position.set(0, eyeY, dist);
    this.camera.lookAt(0, lookY, 0);
  }

  _startLoop() {
    if (this.rafId !== null || this.destroyed) return;
    this.clock.start();

    const tick = () => {
      if (this.destroyed) return;
      this.rafId = requestAnimationFrame(tick);

      const delta = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;

      const labelPositions = [];

      for (const entry of this.characters.values()) {
        if (!entry.root.visible) continue;

        // Gentle idle sway + subtle breathing arm motion
        const sway = Math.sin(t * 1.25 + entry.phase);
        const swaySlow = Math.sin(t * 0.72 + entry.phase * 1.4);

        const baseRotY =
          this.mode === "lineup" ? entry.homeRotY : 0.14;
        entry.root.rotation.y = baseRotY + swaySlow * 0.045;
        entry.root.position.y = Math.sin(t * 1.8 + entry.phase) * 0.012;

        if (entry.armRig.leftUpper) {
          entry.armRig.leftUpper.rotation.z =
            entry.armRig.leftBaseZ + sway * 0.032 * entry.armRig.leftSign;
        }
        if (entry.armRig.rightUpper) {
          entry.armRig.rightUpper.rotation.z =
            entry.armRig.rightBaseZ - sway * 0.032 * entry.armRig.rightSign;
        }

        // Hover / selection highlight & smooth scale-up
        const isHighlighted =
          this.mode === "lineup" &&
          entry.kind === "girl" &&
          (entry.id === this.hoveredGirlId || entry.id === this.selectedGirlId);

        const lockedOwner = this.lockedBy[entry.id];
        const targetScale = isHighlighted ? 1.065 : 1.0;
        entry.currentScale += (targetScale - entry.currentScale) * Math.min(1, delta * 10);
        entry.root.scale.setScalar(entry.currentScale);

        let targetRing = 0.0;
        let targetGlow = 0.0;
        if (entry.kind === "side") {
          targetRing = 0.34;
        } else if (isHighlighted) {
          targetRing = 0.92;
          targetGlow = 0.42 + Math.sin(t * 4.2) * 0.14;
        } else if (lockedOwner) {
          targetRing = 0.55;
          entry.ring.material.color.set(lockedOwner === "player" ? "#d6456b" : "#5c6bc0");
        } else {
          entry.ring.material.color.set(entry.color);
        }

        if (this.mode === "conversation") {
          targetRing = 0.48;
          targetGlow = 0.18 + Math.sin(t * 2.5) * 0.06;
        }

        entry.currentRingOpacity +=
          (targetRing - entry.currentRingOpacity) * Math.min(1, delta * 10);
        entry.ring.material.opacity = entry.currentRingOpacity;
        entry.glow.material.opacity = targetGlow;

        this._updateExpression(entry, t, delta);

        if (typeof entry.vrm.update === "function") {
          entry.vrm.update(delta);
        }

        // Project labels for "You" and "Rohan" in lineup mode
        if (this.mode === "lineup" && entry.kind === "side" && this.container) {
          const w = this.container.clientWidth;
          const h = this.container.clientHeight;
          this.tmpProj.set(entry.root.position.x, entry.height + 0.18, entry.root.position.z);
          this.tmpProj.project(this.camera);
          const sx = (this.tmpProj.x * 0.5 + 0.5) * w;
          const sy = (-this.tmpProj.y * 0.5 + 0.5) * h;
          const visible = this.tmpProj.z < 1 && sx > -40 && sx < w + 40 && sy > -40 && sy < h + 40;
          labelPositions.push({ id: entry.id, label: entry.label, x: sx, y: sy, visible });
        }
      }

      if (this.mode === "lineup") {
        this.onLabelsUpdate(labelPositions);
      }

      this.renderer.render(this.scene, this.camera);
    };

    tick();
  }

  dispose() {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointermove", this._onPointerMove);
    this.canvas.removeEventListener("pointerleave", this._onPointerLeave);
    this.canvas.removeEventListener("pointerup", this._onPointerUp);
    this.renderer.dispose();
  }
}

