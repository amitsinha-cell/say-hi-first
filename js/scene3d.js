import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMHumanBoneName, VRMUtils } from "@pixiv/three-vrm";
import { GIRLS } from "./data/girls.js";

// Only the 5 girls appear in the selection lineup (males removed)
const LINEUP_LAYOUT = {
  ananya: { x: -2.5, z: 0.0, rotY: 0.08 },
  riya: { x: -1.25, z: 0.0, rotY: 0.04 },
  meera: { x: 0.0, z: 0.0, rotY: 0.0 },
  kavya: { x: 1.25, z: 0.0, rotY: -0.04 },
  sana: { x: 2.5, z: 0.0, rotY: -0.08 },
};

const SIDE_CHARACTERS = [
  { id: "player", label: "You", url: "./models/player.vrm", x: -2.0, z: 0.0, rotY: 0.25, color: "#3c8d7a" },
  { id: "rohan", label: "Rohan", url: "./models/rohan.vrm", x: 2.0, z: 0.0, rotY: -0.25, color: "#5c6bc0" },
];

// Clean resting personality poses (NO wild/waving animations)
// Numbers are subtle offsets from each arm's calibrated lowered T-pose.
const PERSONALITY_POSES = {
  player: { armOut: 0.04, elbowBend: -0.18, spineX: 0.03, headZ: -0.04, headX: 0.02 },
  rohan: { armOut: 0.11, elbowBend: -0.22, spineX: -0.03, headZ: 0.04, headX: -0.02 },
  ananya: { armOut: 0.02, elbowBend: -0.24, spineX: 0.03, headZ: -0.05, headX: 0.03 }, // quiet bookworm
  riya: { armOut: 0.1, elbowBend: -0.14, spineX: -0.04, headZ: 0.0, headX: -0.02 },    // upright athlete
  meera: { armOut: 0.07, elbowBend: -0.22, spineX: 0.0, headZ: 0.06, headX: 0.0 },    // thoughtful artist
  kavya: { armOut: 0.08, elbowBend: -0.18, spineX: 0.01, headZ: -0.03, headX: 0.0 },  // relaxed coder
  sana: { armOut: 0.1, elbowBend: -0.2, spineX: -0.02, headZ: 0.05, headX: -0.01 },   // warm social butterfly
};

const EXPRESSION_PRESETS = ["happy", "angry", "sad", "relaxed", "surprised"];

const MOOD_EXPRESSIONS = {
  cold: { happy: 0.0, angry: 0.18, sad: 0.12, relaxed: 0.0, surprised: 0.0 },
  friendly: { happy: 0.42, angry: 0.0, sad: 0.0, relaxed: 0.35, surprised: 0.0 },
  crush: { happy: 0.78, angry: 0.0, sad: 0.0, relaxed: 0.38, surprised: 0.0 },
};

const GIRL_REACTION_EXPRESSIONS = {
  great: { happy: 0.95, angry: 0.0, sad: 0.0, relaxed: 0.25, surprised: 0.0 },
  bad: { happy: 0.0, angry: 0.48, sad: 0.58, relaxed: 0.0, surprised: 0.0 },
  ask_out: { happy: 1.0, angry: 0.0, sad: 0.0, relaxed: 0.15, surprised: 0.3 },
};

const PLAYER_REACTION_EXPRESSIONS = {
  great: { happy: 0.85, angry: 0.0, sad: 0.0, relaxed: 0.3, surprised: 0.0 },
  bad: { happy: 0.0, angry: 0.0, sad: 0.65, relaxed: 0.0, surprised: 0.2 },
  ask_out: { happy: 1.0, angry: 0.0, sad: 0.0, relaxed: 0.25, surprised: 0.2 },
};

const GROUND_SETTLE_OFFSET = 0.06;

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

function applyPersonalityPose(vrm, characterId) {
  const leftUpper = getBone(vrm, VRMHumanBoneName.LeftUpperArm);
  const rightUpper = getBone(vrm, VRMHumanBoneName.RightUpperArm);
  const leftLower = getBone(vrm, VRMHumanBoneName.LeftLowerArm);
  const rightLower = getBone(vrm, VRMHumanBoneName.RightLowerArm);
  const spine = getBone(vrm, VRMHumanBoneName.Spine);
  const head = getBone(vrm, VRMHumanBoneName.Head);

  const p = PERSONALITY_POSES[characterId] || PERSONALITY_POSES.player;
  const tmpLowerPos = new THREE.Vector3();

  // Calibrate sign so each upper arm hangs cleanly downward at the character's side
  const lowerArm = (upper, lower) => {
    if (!upper) return -1;
    const angleMag = Math.max(1.18, 1.32 - p.armOut);
    upper.rotation.set(0.05, 0, -angleMag);
    vrm.scene.updateMatrixWorld(true);
    let sign = -1;
    if (lower) {
      lower.getWorldPosition(tmpLowerPos);
      const yNeg = tmpLowerPos.y;
      upper.rotation.set(0.05, 0, angleMag);
      vrm.scene.updateMatrixWorld(true);
      lower.getWorldPosition(tmpLowerPos);
      const yPos = tmpLowerPos.y;
      sign = yPos < yNeg ? 1 : -1;
    }
    upper.rotation.set(0.05, 0, sign * angleMag);
    vrm.scene.updateMatrixWorld(true);
    return sign;
  };

  const leftSign = lowerArm(leftUpper, leftLower);
  const rightSign = lowerArm(rightUpper, rightLower);

  if (leftLower) leftLower.rotation.set(p.elbowBend, 0, leftSign * 0.1);
  if (rightLower) rightLower.rotation.set(p.elbowBend, 0, rightSign * 0.1);
  if (spine) spine.rotation.set(p.spineX, 0, 0);
  if (head) head.rotation.set(p.headX, 0, p.headZ);
}

function createContactShadowTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(46, 33, 24, 0.45)");
  grad.addColorStop(0.55, "rgba(46, 33, 24, 0.2)");
  grad.addColorStop(1, "rgba(46, 33, 24, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function damp(cur, target, lambda, dt) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

export class Campus3DScene {
  constructor({ onHoverGirl, onSelectGirl, onLabelsUpdate }) {
    this.onHoverGirl = onHoverGirl || (() => {});
    this.onSelectGirl = onSelectGirl || (() => {});
    this.onLabelsUpdate = onLabelsUpdate || (() => {});

    // Modes: "landing" | "intro_game" | "intro_player" | "intro_rohan" | "lineup" | "conversation"
    this.mode = "landing";
    this.activeConversationGirlId = null;
    this.hoveredGirlId = null;
    this.selectedGirlId = null;
    this.lockedBy = {};
    this.moods = {};
    this.playerNervous = 25;
    this.failedGirlIds = new Set();
    this.isLoaded = false;
    this.isReady = false;
    this.destroyed = false;

    this.characters = new Map();
    this.hitMeshes = [];

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.tmpProj = new THREE.Vector3();

    this.convTargetX = 1.45;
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

    this.canvas = this.renderer.domElement;
    this.canvas.className = "campus-webgl-canvas";
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.touchAction = "manipulation";

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 50);
    this.camera.position.set(0, 1.25, 8.2);
    this.camera.lookAt(0, 0.85, 0);

    const hemi = new THREE.HemisphereLight("#fff7ea", "#c9b59e", 1.28);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fff1d6", 1.35);
    keyLight.position.set(3.5, 6.0, 5.5);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#d6e9ff", 0.55);
    rimLight.position.set(-4.5, 3.2, -3.5);
    this.scene.add(rimLight);

    this.shadowTex = createContactShadowTexture();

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
        this.selectedGirlId = hitId;
        this.hoveredGirlId = hitId;
        this.onHoverGirl(hitId, { isTouch: true });
      } else {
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
    if (this.isLoaded) {
      return { loadedCount: this.characters.size, failedGirlIds: this.failedGirlIds };
    }

    const tasks = [
      ...SIDE_CHARACTERS.map((c) => ({
        id: c.id,
        kind: "side",
        label: c.label,
        url: c.url,
        color: c.color,
        layout: { x: c.x, z: c.z, rotY: c.rotY },
      })),
      ...GIRLS.map((g) => ({
        id: g.id,
        kind: "girl",
        url: `./models/${g.id}.vrm`,
        color: g.accent,
        layout: LINEUP_LAYOUT[g.id],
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

    emitProgress(`Loading 3D characters (0/${total})...`);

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
                  obj.frustumCulled = false;
                }
              });

              const root = new THREE.Group();
              root.add(vrm.scene);

              // Apply clean personality pose (NO flailing/wave animations)
              applyPersonalityPose(vrm, task.id);

              if (typeof vrm.update === "function") {
                vrm.update(0);
              }
              vrm.scene.updateMatrixWorld(true);

              // Ground character strictly from world-space toe/foot bones
              const tmpWorld = new THREE.Vector3();
              const getWorldY = (boneName) => {
                const b =
                  vrm.humanoid?.getRawBoneNode?.(boneName) ||
                  vrm.humanoid?.getNormalizedBoneNode?.(boneName);
                if (!b) return null;
                b.updateWorldMatrix(true, false);
                b.getWorldPosition(tmpWorld);
                return Number.isFinite(tmpWorld.y) ? tmpWorld.y : null;
              };

              const toeYs = [
                getWorldY(VRMHumanBoneName.LeftToes),
                getWorldY(VRMHumanBoneName.RightToes),
              ].filter((y) => y !== null);

              const footYs = [
                getWorldY(VRMHumanBoneName.LeftFoot),
                getWorldY(VRMHumanBoneName.RightFoot),
              ].filter((y) => y !== null);

              let groundY = null;
              if (toeYs.length > 0) {
                groundY = Math.min(...toeYs) - 0.015;
              } else if (footYs.length > 0) {
                groundY = Math.min(...footYs) - 0.075;
              }

              if (groundY !== null && Number.isFinite(groundY)) {
                vrm.scene.position.y -= groundY + GROUND_SETTLE_OFFSET;
              } else {
                const box = new THREE.Box3().setFromObject(vrm.scene);
                if (Number.isFinite(box.min.y)) {
                  vrm.scene.position.y -= box.min.y + GROUND_SETTLE_OFFSET;
                }
              }

              vrm.scene.updateMatrixWorld(true);
              const headWorldY = getWorldY(VRMHumanBoneName.Head);
              const height =
                headWorldY !== null
                  ? THREE.MathUtils.clamp(headWorldY + 0.24, 1.38, 1.98)
                  : 1.62;

              root.position.set(task.layout.x, 0, task.layout.z);
              root.rotation.y = task.layout.rotY;

              // Ground-pinned contact shadow disc (world y = 0)
              const shadowGeo = new THREE.PlaneGeometry(1.0, 0.72);
              const shadowMat = new THREE.MeshBasicMaterial({
                map: this.shadowTex,
                transparent: true,
                depthWrite: false,
                opacity: 0.9,
              });
              const shadow = new THREE.Mesh(shadowGeo, shadowMat);
              shadow.rotation.x = -Math.PI / 2;
              shadow.position.set(task.layout.x, 0.002, task.layout.z);
              this.scene.add(shadow);

              // Ground-pinned highlight ring
              const ringGeo = new THREE.RingGeometry(0.36, 0.5, 48);
              const ringMat = new THREE.MeshBasicMaterial({
                color: task.color,
                transparent: true,
                opacity: 0.0,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const ring = new THREE.Mesh(ringGeo, ringMat);
              ring.rotation.x = -Math.PI / 2;
              ring.position.set(task.layout.x, 0.006, task.layout.z);
              this.scene.add(ring);

              // Soft outer glow halo
              const glowGeo = new THREE.RingGeometry(0.49, 0.65, 48);
              const glowMat = new THREE.MeshBasicMaterial({
                color: task.color,
                transparent: true,
                opacity: 0.0,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const glow = new THREE.Mesh(glowGeo, glowMat);
              glow.rotation.x = -Math.PI / 2;
              glow.position.set(task.layout.x, 0.004, task.layout.z);
              this.scene.add(glow);

              // IMPORTANT: keep hitMesh visible=true with colorWrite=false so Three.js
              // ALWAYS raycasts every girl reliably (including Sana on the far right!).
              let hitMesh = null;
              if (task.kind === "girl") {
                const hitGeo = new THREE.CylinderGeometry(0.56, 0.56, height + 0.25, 16);
                const hitMat = new THREE.MeshBasicMaterial({
                  transparent: true,
                  opacity: 0,
                  depthWrite: false,
                  colorWrite: false,
                });
                hitMesh = new THREE.Mesh(hitGeo, hitMat);
                hitMesh.position.set(task.layout.x, (height + 0.25) / 2, task.layout.z);
                hitMesh.userData.girlId = task.id;
                this.scene.add(hitMesh);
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
                shadow,
                hitMesh,
                height,
                homePos: { x: task.layout.x, y: 0, z: task.layout.z },
                homeRotY: task.layout.rotY,
                phase: idx * 1.13,
                currentScale: 1,
                currentRotY: task.layout.rotY,
                currentRingOpacity: 0,
                mood: this.moods[task.id] || "cold",
                reaction: null, // null | "great" | "bad" | "ask_out"
                exprWeights: { happy: 0, angry: 0, sad: 0, relaxed: 0, surprised: 0 },
                nextBlinkAt: 2.0 + idx * 0.65,
                blinkProgress: -1,
              });
            } catch (err) {
              console.warn(`[3D] Failed to initialize ${task.id}:`, err);
              if (task.kind === "girl") this.failedGirlIds.add(task.id);
            }

            completed++;
            progressByTask[idx] = 1;
            emitProgress(`Loading 3D characters (${completed}/${total})...`);
            resolve();
          },
          (xhr) => {
            if (xhr.lengthComputable && xhr.total > 0) {
              progressByTask[idx] = Math.min(0.98, xhr.loaded / xhr.total);
              emitProgress(`Loading 3D characters (${completed}/${total})...`);
            }
          },
          (err) => {
            console.warn(`[3D] Failed to load ${task.url}:`, err);
            if (task.kind === "girl") this.failedGirlIds.add(task.id);
            completed++;
            progressByTask[idx] = 1;
            emitProgress(`Loading 3D characters (${completed}/${total})...`);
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

  setPlayerNervous(val) {
    this.playerNervous = val;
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

  triggerReaction(girlId, reaction) {
    const girlEntry = this.characters.get(girlId);
    const playerEntry = this.characters.get("player");

    // "okay" / generic answers cause NO reaction (stay neutral!)
    if (reaction === "okay") {
      if (girlEntry) girlEntry.reaction = null;
      if (playerEntry) playerEntry.reaction = null;
      return;
    }

    if (girlEntry && GIRL_REACTION_EXPRESSIONS[reaction]) {
      girlEntry.reaction = reaction;
    }
    if (playerEntry && PLAYER_REACTION_EXPRESSIONS[reaction]) {
      playerEntry.reaction = reaction;
    }
  }

  clearReaction(girlId) {
    const girlEntry = this.characters.get(girlId);
    if (girlEntry) girlEntry.reaction = null;
    const playerEntry = this.characters.get("player");
    if (playerEntry) playerEntry.reaction = null;
  }

  setMode(mode, girlId = null) {
    this.mode = mode;
    this.activeConversationGirlId = mode === "conversation" ? girlId : null;
    if (mode !== "lineup") {
      this.hoveredGirlId = null;
      this.selectedGirlId = null;
      this.canvas.style.cursor = "default";
    }
    this._applyModeTransforms();
    this.resize();
  }

  _setEntryVisible(entry, visible) {
    entry.root.visible = visible;
    entry.shadow.visible = visible;
    entry.ring.visible = visible;
    entry.glow.visible = visible;
    if (entry.hitMesh) entry.hitMesh.visible = visible && this.mode === "lineup";
  }

  _applyModeTransforms() {
    for (const entry of this.characters.values()) {
      let show = false;
      if (this.mode === "landing") show = entry.kind === "side";
      else if (this.mode === "intro_game") show = false;
      else if (this.mode === "intro_player") show = entry.id === "player";
      else if (this.mode === "intro_rohan") show = entry.id === "rohan";
      else if (this.mode === "lineup") show = entry.kind === "girl";
      else if (this.mode === "conversation") {
        show = entry.id === this.activeConversationGirlId || entry.id === "player";
      }

      this._setEntryVisible(entry, show);
      if (show) {
        entry.root.scale.setScalar(1);
        if (this.mode === "conversation") {
          const initialRot = entry.id === "player" ? -Math.PI / 4 : Math.PI / 4;
          entry.currentRotY = initialRot;
          entry.root.rotation.y = initialRot;
        }
      }
    }
  }

  resize() {
    if (!this.container) return;
    const width = this.container.clientWidth || 320;
    const height = this.container.clientHeight || 240;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;

    if (this.mode === "landing") {
      this._frameLandingCamera(width, height);
    } else if (this.mode === "intro_player" || this.mode === "intro_rohan") {
      this._frameIntroSingleCamera(width, height);
    } else if (this.mode === "lineup") {
      this._frameLineupCamera(width, height);
    } else if (this.mode === "conversation") {
      this._frameConversationCamera(width, height);
    } else {
      this.camera.position.set(0, 1.3, 8.2);
      this.camera.lookAt(0, 0.9, 0);
    }

    this.camera.updateProjectionMatrix();
  }

  _frameLandingCamera(width, height) {
    const aspect = width / height;
    const vFov = this.camera.fov * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    // Lower the ground plane (y = 0) down to ~84% of the viewport so You & Rohan's
    // feet land right on the foreground stone walkway beside the front benches.
    const spanX = aspect < 0.8 ? 5.6 : 7.8;
    const distW = spanX / (2 * Math.tan(hFov / 2));
    const distH = 4.3 / (2 * Math.tan(vFov / 2));
    const dist = Math.max(distW, distH);

    this.camera.position.set(0, 1.72, dist);
    this.camera.lookAt(0, 1.56, 0);
  }

  _frameIntroSingleCamera(width, height) {
    const aspect = width / height;
    const vFov = this.camera.fov * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const spanX = aspect < 0.8 ? 2.6 : 4.8;
    const distW = spanX / (2 * Math.tan(hFov / 2));
    const distH = 2.6 / (2 * Math.tan(vFov / 2));
    const dist = Math.max(distW, distH);

    this.camera.position.set(0, 1.22, dist);
    this.camera.lookAt(0, 0.9, 0);
  }

  _frameLineupCamera(width, height) {
    const aspect = width / height;
    const vFov = this.camera.fov * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    // Pull back slightly so all 5 girls scale naturally with the campus courtyard & benches
    const targetWidth = aspect < 0.9 ? 6.8 : 7.6;
    const targetHeight = 3.2;

    const distForWidth = targetWidth / (2 * Math.tan(hFov / 2));
    const distForHeight = targetHeight / (2 * Math.tan(vFov / 2));
    const dist = Math.max(distForWidth, distForHeight);

    this.camera.position.set(0, 1.38, dist);
    this.camera.lookAt(0, 0.92, 0);
  }

  _frameConversationCamera(width, height) {
    const aspect = width / height;
    // Wide spacing so options can sit cleanly between them, and FULL HEADS
    // are completely visible above the bottom dialogue box with generous headroom!
    this.convTargetX = aspect < 0.75 ? 0.72 : 1.78;
    const vFov = this.camera.fov * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const neededWidth = this.convTargetX * 2 + 1.8;
    const distForWidth = neededWidth / (2 * Math.tan(hFov / 2));
    const distForHeight = 2.95 / (2 * Math.tan(vFov / 2));
    const dist = Math.max(distForWidth, distForHeight);

    // Look near waist-to-chest height with extra headroom above head!
    this.camera.position.set(0, 1.35, dist);
    this.camera.lookAt(0, 0.98, 0);
  }

  _updateExpression(entry, t, delta) {
    const mgr = entry.vrm?.expressionManager;
    if (!mgr || typeof mgr.setValue !== "function") return;

    let target;
    if (entry.reaction) {
      const table =
        entry.id === "player" ? PLAYER_REACTION_EXPRESSIONS : GIRL_REACTION_EXPRESSIONS;
      target = table[entry.reaction] || MOOD_EXPRESSIONS.friendly;
    } else if (entry.kind === "girl") {
      target = MOOD_EXPRESSIONS[entry.mood] || MOOD_EXPRESSIONS.cold;
    } else if (entry.id === "rohan") {
      target = { happy: 0.42, angry: 0, sad: 0, relaxed: 0.3, surprised: 0 };
    } else {
      target =
        this.playerNervous >= 60
          ? { happy: 0.0, angry: 0.0, sad: 0.32, relaxed: 0.0, surprised: 0.16 }
          : { happy: 0.25, angry: 0.0, sad: 0.0, relaxed: 0.28, surprised: 0.0 };
    }

    for (const key of EXPRESSION_PRESETS) {
      const desired = target[key] || 0;
      const next = damp(entry.exprWeights[key], desired, 6.0, delta);
      entry.exprWeights[key] = next;
      try {
        mgr.setValue(key, next);
      } catch {
        // Preset unavailable on this VRM
      }
    }

    // Subtle natural blink only
    let blinkVal = 0;
    if (t >= entry.nextBlinkAt) {
      entry.blinkProgress = 0;
      entry.nextBlinkAt = t + 3.0 + (((entry.phase * 1.7 + Math.sin(t)) % 2.4) + 2.4) % 2.4;
    }
    if (entry.blinkProgress >= 0) {
      entry.blinkProgress += delta / 0.16;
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
      // Ignore if unsupported
    }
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
      const aspect = this.container
        ? this.container.clientWidth / (this.container.clientHeight || 1)
        : 16 / 9;

      for (const entry of this.characters.values()) {
        if (!entry.root.visible) continue;

        let posX = entry.homePos.x;
        let posZ = entry.homePos.z;
        let targetRotY = entry.homeRotY;

        if (this.mode === "landing") {
          posX = entry.id === "player" ? (aspect < 0.8 ? -1.4 : -2.85) : (aspect < 0.8 ? 1.4 : 2.85);
          targetRotY = entry.id === "player" ? 0.25 : -0.25;
        } else if (this.mode === "intro_player") {
          posX = aspect < 0.8 ? 0 : -1.3;
          targetRotY = aspect < 0.8 ? 0 : 0.28;
        } else if (this.mode === "intro_rohan") {
          posX = aspect < 0.8 ? 0 : 1.3;
          targetRotY = aspect < 0.8 ? 0 : -0.28;
        } else if (this.mode === "lineup") {
          posX = entry.homePos.x;
          posZ = entry.homePos.z;
          targetRotY = entry.homeRotY;
        } else if (this.mode === "conversation") {
          const isGirl = entry.id === this.activeConversationGirlId;
          posX = isGirl ? -this.convTargetX : this.convTargetX;
          posZ = 0;

          if (!isGirl) {
            // User ALWAYS stays at a steady 45-degree angle facing the girl,
            // irrespective of the option selected (never turns his back!).
            targetRotY = -Math.PI / 4;
          } else {
            // Girl starts at +45° mirroring the user:
            //   - Good ("great" / "ask_out"): turn further toward the user
            //   - Bad ("bad"): turn away in the opposite direction
            //   - Generic ("okay" / null): stay at +45° with no reaction
            if (entry.reaction === "great" || entry.reaction === "ask_out") {
              targetRotY = Math.PI / 2.2;
            } else if (entry.reaction === "bad") {
              targetRotY = -1.15;
            } else {
              targetRotY = Math.PI / 4;
            }
          }
        }

        entry.currentRotY = damp(entry.currentRotY, targetRotY, 7.0, delta);
        entry.root.position.set(posX, 0, posZ);
        entry.root.rotation.y = entry.currentRotY;

        entry.shadow.position.set(posX, 0.002, posZ);
        entry.ring.position.set(posX, 0.006, posZ);
        entry.glow.position.set(posX, 0.004, posZ);
        if (entry.hitMesh) {
          entry.hitMesh.position.set(posX, (entry.height + 0.25) / 2, posZ);
        }

        // Hover / selection highlight
        const isHighlighted =
          this.mode === "lineup" &&
          entry.kind === "girl" &&
          (entry.id === this.hoveredGirlId || entry.id === this.selectedGirlId);

        const lockedOwner = this.lockedBy[entry.id];
        const targetScale = isHighlighted ? 1.06 : 1.0;
        entry.currentScale = damp(entry.currentScale, targetScale, 10, delta);
        entry.root.scale.setScalar(entry.currentScale);

        let targetRing = 0.0;
        let targetGlow = 0.0;
        if (this.mode === "landing" || this.mode === "intro_player" || this.mode === "intro_rohan") {
          targetRing = 0.34;
          targetGlow = 0.12;
        } else if (this.mode === "lineup") {
          if (isHighlighted) {
            targetRing = 0.95;
            targetGlow = 0.44 + Math.sin(t * 4.0) * 0.12;
          } else if (lockedOwner) {
            targetRing = 0.58;
            entry.ring.material.color.set(lockedOwner === "player" ? "#d6456b" : "#5c6bc0");
          } else {
            entry.ring.material.color.set(entry.color);
          }
        }

        entry.currentRingOpacity = damp(entry.currentRingOpacity, targetRing, 10, delta);
        entry.ring.material.opacity = entry.currentRingOpacity;
        entry.glow.material.opacity = targetGlow;

        this._updateExpression(entry, t, delta);

        if (typeof entry.vrm.update === "function") {
          entry.vrm.update(delta);
        }

        if (this.mode === "landing" && entry.kind === "side" && this.container) {
          const w = this.container.clientWidth;
          const h = this.container.clientHeight;
          this.tmpProj.set(posX, entry.height + 0.14, posZ);
          this.tmpProj.project(this.camera);
          const sx = (this.tmpProj.x * 0.5 + 0.5) * w;
          const sy = (-this.tmpProj.y * 0.5 + 0.5) * h;
          const visible = this.tmpProj.z < 1 && sx > -40 && sx < w + 40 && sy > -40 && sy < h + 40;
          labelPositions.push({ id: entry.id, label: entry.label, x: sx, y: sy, visible });
        }
      }

      if (this.mode === "landing") {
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
