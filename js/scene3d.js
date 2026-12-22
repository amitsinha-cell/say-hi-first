import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMHumanBoneName, VRMUtils } from "@pixiv/three-vrm";
import { GIRLS } from "./data/girls.js";

const LINEUP_LAYOUT = {
  ananya: { x: -2.2, z: 0.0, rotY: 0.08 },
  riya: { x: -1.1, z: 0.0, rotY: 0.04 },
  meera: { x: 0.0, z: 0.0, rotY: 0.0 },
  kavya: { x: 1.1, z: 0.0, rotY: -0.04 },
  sana: { x: 2.2, z: 0.0, rotY: -0.08 },
};

const SIDE_CHARACTERS = [
  { id: "player", label: "You", url: "./models/player.vrm", x: -3.45, z: 0.0, rotY: 0.25, color: "#3c8d7a" },
  { id: "rohan", label: "Rohan", url: "./models/rohan.vrm", x: 3.45, z: 0.0, rotY: -0.25, color: "#5c6bc0" },
];

const EXPRESSION_PRESETS = ["happy", "angry", "sad", "relaxed", "surprised"];

const MOOD_EXPRESSIONS = {
  cold: { happy: 0.0, angry: 0.16, sad: 0.12, relaxed: 0.0, surprised: 0.0 },
  friendly: { happy: 0.38, angry: 0.0, sad: 0.0, relaxed: 0.32, surprised: 0.0 },
  crush: { happy: 0.72, angry: 0.0, sad: 0.0, relaxed: 0.36, surprised: 0.0 },
};

const GIRL_REACTION_EXPRESSIONS = {
  great: { happy: 0.95, angry: 0.0, sad: 0.0, relaxed: 0.25, surprised: 0.0 },
  okay: { happy: 0.48, angry: 0.0, sad: 0.0, relaxed: 0.4, surprised: 0.0 },
  bad: { happy: 0.0, angry: 0.44, sad: 0.58, relaxed: 0.0, surprised: 0.0 },
  ask_out: { happy: 1.0, angry: 0.0, sad: 0.0, relaxed: 0.15, surprised: 0.32 },
};

const PLAYER_REACTION_EXPRESSIONS = {
  great: { happy: 0.9, angry: 0.0, sad: 0.0, relaxed: 0.3, surprised: 0.0 },
  okay: { happy: 0.42, angry: 0.0, sad: 0.0, relaxed: 0.38, surprised: 0.0 },
  bad: { happy: 0.0, angry: 0.0, sad: 0.72, relaxed: 0.0, surprised: 0.28 },
  ask_out: { happy: 1.0, angry: 0.0, sad: 0.0, relaxed: 0.25, surprised: 0.22 },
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

  if (leftLower) leftLower.rotation.set(0, 0, leftSign * 0.14);
  if (rightLower) rightLower.rotation.set(0, 0, rightSign * 0.14);

  return {
    leftUpper,
    rightUpper,
    leftBaseZ: leftUpper ? leftUpper.rotation.z : 0,
    rightBaseZ: rightUpper ? rightUpper.rotation.z : 0,
    leftSign,
    rightSign,
  };
}

function createContactShadowTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(46, 33, 24, 0.42)");
  grad.addColorStop(0.55, "rgba(46, 33, 24, 0.18)");
  grad.addColorStop(1, "rgba(46, 33, 24, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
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

    this.convEnterStart = 0;
    this.convTargetX = 1.25;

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
    this.renderer.toneMappingExposure = 1.1;

    this.canvas = this.renderer.domElement;
    this.canvas.className = "campus-webgl-canvas";
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.touchAction = "manipulation";

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 45);
    this.camera.position.set(0, 1.35, 8.2);
    this.camera.lookAt(0, 0.85, 0);

    // Warm three-point + hemisphere campus lighting
    const hemi = new THREE.HemisphereLight("#fff7ea", "#c9b59e", 1.25);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fff1d6", 1.35);
    keyLight.position.set(3.5, 6.0, 5.5);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#d6e9ff", 0.55);
    rimLight.position.set(-4.5, 3.2, -3.5);
    this.scene.add(rimLight);

    // Soft contact shadow texture shared by all characters to ground feet
    this.shadowTex = createContactShadowTexture();

    // Subtle grounded walkway strip (visible only in lineup mode)
    const groundGeo = new THREE.PlaneGeometry(14, 8);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.18 });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = 0;
    this.scene.add(this.ground);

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
                  obj.frustumCulled = false;
                }
              });

              const root = new THREE.Group();
              root.add(vrm.scene);

              const armRig = lowerArmsFromTPose(vrm);

              // Ensure VRM internal humanoid pose & skeleton matrices are up to date
              if (typeof vrm.update === "function") {
                vrm.update(0);
              }
              vrm.scene.updateMatrixWorld(true);

              // Compute ground offset directly from world-space foot/toe bones.
              // This is immune to skinned-mesh bind-pose boundingBox mismatches!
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
                groundY = Math.min(...toeYs) - 0.025; // tiny sole thickness
              } else if (footYs.length > 0) {
                groundY = Math.min(...footYs) - 0.085; // ankle-to-sole offset
              }

              if (groundY !== null && Number.isFinite(groundY)) {
                vrm.scene.position.y -= groundY;
              } else {
                // Ultimate fallback if a VRM has no foot bones
                const box = new THREE.Box3().setFromObject(vrm.scene);
                if (Number.isFinite(box.min.y)) {
                  vrm.scene.position.y -= box.min.y;
                }
              }

              vrm.scene.updateMatrixWorld(true);
              const headWorldY = getWorldY(VRMHumanBoneName.Head);
              const height =
                headWorldY !== null
                  ? THREE.MathUtils.clamp(headWorldY + 0.24, 1.4, 2.05)
                  : 1.68;

              root.position.set(task.layout.x, 0, task.layout.z);
              root.rotation.y = task.layout.rotY;

              // Grounding contact shadow disc pinned to the ground (world y = 0)
              const shadowGeo = new THREE.PlaneGeometry(0.95, 0.72);
              const shadowMat = new THREE.MeshBasicMaterial({
                map: this.shadowTex,
                transparent: true,
                depthWrite: false,
                opacity: 0.9,
              });
              const shadow = new THREE.Mesh(shadowGeo, shadowMat);
              shadow.rotation.x = -Math.PI / 2;
              shadow.position.set(task.layout.x, 0.004, task.layout.z);
              this.scene.add(shadow);

              // Glowing selection/hover ring pinned flat on the ground (world y = 0)
              const ringGeo = new THREE.RingGeometry(0.36, 0.5, 48);
              const ringMat = new THREE.MeshBasicMaterial({
                color: task.color,
                transparent: true,
                opacity: task.kind === "side" ? 0.36 : 0.0,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const ring = new THREE.Mesh(ringGeo, ringMat);
              ring.rotation.x = -Math.PI / 2;
              ring.position.set(task.layout.x, 0.008, task.layout.z);
              this.scene.add(ring);

              // Soft outer glow halo pinned flat on the ground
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
              glow.position.set(task.layout.x, 0.006, task.layout.z);
              this.scene.add(glow);

              let hitMesh = null;
              if (task.kind === "girl") {
                const hitGeo = new THREE.CylinderGeometry(0.46, 0.46, height + 0.18, 16);
                const hitMat = new THREE.MeshBasicMaterial({ visible: false });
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
                shadow,
                hitMesh,
                armRig,
                headBone: getBone(vrm, VRMHumanBoneName.Head),
                height,
                homePos: { x: task.layout.x, y: 0, z: task.layout.z },
                homeRotY: task.layout.rotY,
                phase: idx * 1.13,
                currentScale: 1,
                currentRingOpacity: task.kind === "side" ? 0.36 : 0,
                mood: this.moods[task.id] || "cold",
                reaction: null,
                reactionStart: 0,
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

  triggerReaction(girlId, reaction, durationSec = 4.2) {
    const now = this.clock.elapsedTime;
    const girlEntry = this.characters.get(girlId);
    if (girlEntry && GIRL_REACTION_EXPRESSIONS[reaction]) {
      girlEntry.reaction = reaction;
      girlEntry.reactionStart = now;
      girlEntry.reactionUntil = now + durationSec;
    }
    const playerEntry = this.characters.get("player");
    if (playerEntry && PLAYER_REACTION_EXPRESSIONS[reaction]) {
      playerEntry.reaction = reaction;
      playerEntry.reactionStart = now;
      playerEntry.reactionUntil = now + durationSec;
    }
  }

  clearReaction(girlId) {
    const girlEntry = this.characters.get(girlId);
    if (girlEntry) {
      girlEntry.reaction = null;
      girlEntry.reactionUntil = 0;
    }
    const playerEntry = this.characters.get("player");
    if (playerEntry) {
      playerEntry.reaction = null;
      playerEntry.reactionUntil = 0;
    }
  }

  setMode(mode, girlId = null) {
    this.mode = mode;
    this.activeConversationGirlId = mode === "conversation" ? girlId : null;
    if (mode === "conversation") {
      this.hoveredGirlId = null;
      this.selectedGirlId = null;
      this.canvas.style.cursor = "default";
      this.convEnterStart = this.clock.elapsedTime;
    }
    this._applyModeTransforms();
    this.resize();
  }

  _applyModeTransforms() {
    const isLineup = this.mode === "lineup";
    if (this.ground) this.ground.visible = isLineup;

    for (const entry of this.characters.values()) {
      if (isLineup) {
        entry.root.visible = true;
        entry.shadow.visible = true;
        entry.ring.visible = true;
        entry.glow.visible = true;
        entry.root.position.set(entry.homePos.x, 0, entry.homePos.z);
        entry.shadow.position.set(entry.homePos.x, 0.004, entry.homePos.z);
        entry.ring.position.set(entry.homePos.x, 0.008, entry.homePos.z);
        entry.glow.position.set(entry.homePos.x, 0.006, entry.homePos.z);
        entry.root.rotation.y = entry.homeRotY;
        if (entry.hitMesh) entry.hitMesh.visible = true;
      } else {
        const show =
          entry.id === this.activeConversationGirlId || entry.id === "player";
        entry.root.visible = show;
        entry.shadow.visible = show;
        entry.ring.visible = show;
        entry.glow.visible = show;
        if (entry.hitMesh) entry.hitMesh.visible = false;
        if (entry.id === this.activeConversationGirlId) {
          entry.root.position.set(-this.convTargetX - 2.3, 0, 0);
          entry.root.rotation.y = 0.42;
          entry.root.scale.setScalar(1);
        } else if (entry.id === "player") {
          entry.root.position.set(this.convTargetX + 1.8, 0, 0);
          entry.root.rotation.y = -0.42;
          entry.root.scale.setScalar(1);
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

    // All 7 characters stand on one level ground line: x from -3.45 to +3.45, z = 0
    const targetWidth = aspect < 0.9 ? 8.2 : 8.0;
    const targetHeight = 2.65;

    const distForWidth = targetWidth / (2 * Math.tan(hFov / 2));
    const distForHeight = targetHeight / (2 * Math.tan(vFov / 2));
    const dist = Math.max(distForWidth, distForHeight) + 0.55;

    const camY = aspect < 0.9 ? 1.48 : 1.38;
    const lookY = 0.92;

    this.camera.position.set(0, camY, dist);
    this.camera.lookAt(0, lookY, 0);
  }

  _frameConversationCamera(width, height) {
    const aspect = width / height;
    // Place girl on left and player on right, comfortably framed above the bottom dialogue box
    this.convTargetX = aspect < 0.75 ? 0.72 : 1.32;
    const vFov = this.camera.fov * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const neededWidth = this.convTargetX * 2 + 1.85;
    const distForWidth = neededWidth / (2 * Math.tan(hFov / 2));
    const distForHeight = 2.65 / (2 * Math.tan(vFov / 2));
    const dist = Math.max(distForWidth, distForHeight);

    this.camera.position.set(0, 1.24, dist);
    // Look below waist height so both characters' full upper bodies & faces sit above the dialogue box
    this.camera.lookAt(0, 0.52, 0);
  }

  _updateExpression(entry, t, delta) {
    const mgr = entry.vrm?.expressionManager;
    if (!mgr || typeof mgr.setValue !== "function") return;

    if (entry.reaction && t >= entry.reactionUntil) {
      entry.reaction = null;
    }

    let target;
    if (entry.reaction) {
      const table =
        entry.id === "player" ? PLAYER_REACTION_EXPRESSIONS : GIRL_REACTION_EXPRESSIONS;
      target = table[entry.reaction] || MOOD_EXPRESSIONS.friendly;
    } else if (entry.kind === "girl") {
      target = MOOD_EXPRESSIONS[entry.mood] || MOOD_EXPRESSIONS.cold;
    } else if (entry.id === "rohan") {
      target = { happy: 0.35, angry: 0, sad: 0, relaxed: 0.25, surprised: 0 };
    } else {
      // Player resting face reflects nervous meter
      target =
        this.playerNervous >= 60
          ? { happy: 0.0, angry: 0.0, sad: 0.32, relaxed: 0.0, surprised: 0.2 }
          : { happy: 0.18, angry: 0.0, sad: 0.0, relaxed: 0.25, surprised: 0.0 };
    }

    const blend = Math.min(1, delta * 5.8);
    for (const key of EXPRESSION_PRESETS) {
      const desired = target[key] || 0;
      const next = entry.exprWeights[key] + (desired - entry.exprWeights[key]) * blend;
      entry.exprWeights[key] = next;
      try {
        mgr.setValue(key, next);
      } catch {
        // Preset unavailable on this VRM
      }
    }

    let blinkVal = 0;
    if (t >= entry.nextBlinkAt) {
      entry.blinkProgress = 0;
      entry.nextBlinkAt = t + 3.0 + (((entry.phase * 1.7 + Math.sin(t)) % 2.4) + 2.4) % 2.4;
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
      // Ignore if unsupported
    }
  }

  _computeReactionMotion(entry, t) {
    const out = { x: 0, y: 0, z: 0, rotY: 0, armLift: 0 };
    if (!entry.reaction) return out;

    const elapsed = t - entry.reactionStart;
    const isGirl = entry.kind === "girl";
    const dirToOther = isGirl ? 1 : -1; // girl faces right (+x), player faces left (-x)

    if (entry.reaction === "great") {
      const hop = elapsed < 0.7 ? Math.abs(Math.sin(elapsed * Math.PI * 3.0)) * 0.1 * (1 - elapsed / 0.7) : 0;
      const env = Math.sin(Math.min(1, elapsed / 2.2) * Math.PI);
      out.x = dirToOther * 0.14 * env;
      out.y = hop;
      out.rotY = isGirl ? 0.1 * env : -0.1 * env;
      out.armLift = 0.24 * env;
    } else if (entry.reaction === "ask_out") {
      const hop = elapsed < 1.0 ? Math.abs(Math.sin(elapsed * Math.PI * 3.5)) * 0.14 * (1 - elapsed / 1.0) : 0;
      const env = Math.sin(Math.min(1, elapsed / 2.8) * Math.PI);
      out.x = dirToOther * 0.2 * env;
      out.y = hop;
      out.armLift = 0.36 * env;
    } else if (entry.reaction === "okay") {
      const env = Math.sin(Math.min(1, elapsed / 1.8) * Math.PI);
      out.x = dirToOther * 0.06 * env;
      out.y = Math.sin(elapsed * 5.0) * 0.015 * env;
      out.armLift = 0.08 * env;
    } else if (entry.reaction === "bad") {
      const env = Math.sin(Math.min(1, elapsed / 2.4) * Math.PI);
      out.x = -dirToOther * 0.16 * env; // step back / recoil
      out.rotY = isGirl ? -0.26 * env : 0.22 * env; // turn slightly away
      out.y = -0.012 * env;
      out.armLift = -0.05 * env;
    }

    return out;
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

        const sway = Math.sin(t * 1.25 + entry.phase);
        const swaySlow = Math.sin(t * 0.72 + entry.phase * 1.4);

        if (this.mode === "lineup") {
          // Keep every character firmly planted on the exact same ground level (y = 0)
          entry.root.position.set(entry.homePos.x, 0, entry.homePos.z);
          entry.root.rotation.y = entry.homeRotY + swaySlow * 0.04;
          entry.shadow.position.set(entry.homePos.x, 0.004, entry.homePos.z);
          entry.ring.position.set(entry.homePos.x, 0.008, entry.homePos.z);
          entry.glow.position.set(entry.homePos.x, 0.006, entry.homePos.z);
        } else {
          // Conversation mode: girl enters smoothly from left, player from right
          const enterT = easeOutCubic((t - this.convEnterStart) / 0.65);
          const motion = this._computeReactionMotion(entry, t);

          const isGirl = entry.id === this.activeConversationGirlId;
          const targetBaseX = isGirl ? -this.convTargetX : this.convTargetX;
          const startX = isGirl ? -this.convTargetX - 2.3 : this.convTargetX + 1.8;
          const curX = startX + (targetBaseX - startX) * enterT;

          const nervousFidget =
            !isGirl && this.playerNervous >= 60
              ? Math.sin(t * 6.5) * 0.014
              : 0;

          const enterBounce =
            enterT < 1 ? Math.abs(Math.sin(enterT * Math.PI * 2.0)) * 0.04 * (1 - enterT) : 0;

          const gx = curX + motion.x + nervousFidget;
          const gz = motion.z;
          entry.root.position.set(
            gx,
            enterBounce + motion.y,
            gz
          );
          // Ground shadow & highlight ring always stay flat on the ground under each character
          entry.shadow.position.set(gx, 0.004, gz);
          entry.ring.position.set(gx, 0.008, gz);
          entry.glow.position.set(gx, 0.006, gz);
          const baseRot = isGirl ? 0.42 : -0.42;
          entry.root.rotation.y = baseRot + swaySlow * 0.035 + motion.rotY;

          // Apply arm lift during happy/excited reactions
          const armLift = motion.armLift || 0;
          if (entry.armRig.leftUpper) {
            entry.armRig.leftUpper.rotation.z =
              entry.armRig.leftBaseZ + (sway * 0.032 - armLift) * entry.armRig.leftSign;
          }
          if (entry.armRig.rightUpper) {
            entry.armRig.rightUpper.rotation.z =
              entry.armRig.rightBaseZ - (sway * 0.032 + armLift) * entry.armRig.rightSign;
          }
        }

        if (this.mode === "lineup") {
          if (entry.armRig.leftUpper) {
            entry.armRig.leftUpper.rotation.z =
              entry.armRig.leftBaseZ + sway * 0.032 * entry.armRig.leftSign;
          }
          if (entry.armRig.rightUpper) {
            entry.armRig.rightUpper.rotation.z =
              entry.armRig.rightBaseZ - sway * 0.032 * entry.armRig.rightSign;
          }
        }

        // Hover / selection highlight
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
          targetRing = this.mode === "lineup" ? 0.36 : 0.32;
        } else if (isHighlighted) {
          targetRing = 0.94;
          targetGlow = 0.44 + Math.sin(t * 4.2) * 0.14;
        } else if (lockedOwner) {
          targetRing = 0.55;
          entry.ring.material.color.set(lockedOwner === "player" ? "#d6456b" : "#5c6bc0");
        } else {
          entry.ring.material.color.set(entry.color);
        }

        if (this.mode === "conversation") {
          targetRing = 0.45;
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

        if (this.mode === "lineup" && entry.kind === "side" && this.container) {
          const w = this.container.clientWidth;
          const h = this.container.clientHeight;
          this.tmpProj.set(entry.root.position.x, entry.height + 0.16, entry.root.position.z);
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
