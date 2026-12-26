import { GIRLS, GIRL_MAP, RIVAL } from "./data/girls.js";
import { sound } from "./audio.js";
import {
  NERVOUS_HIGH_THRESHOLD,
  RIVAL_AHEAD_THRESHOLD,
  advanceRound,
  applyAskOut,
  applyTalkChoice,
  computeRivalFallback,
  createInitialState,
  getAvailableGirls,
  getGirlfriendCounts,
  getMood,
  getMoodLabel,
  getRivalAutoAskOutGirl,
  getTotalAffection,
  markRivalSceneUsed,
  pickSceneForGirl,
  prepareRivalOptions,
  shouldEndGame,
  takeBreath,
  validateRivalResponse,
} from "./game.js";

const RIVAL_API_TIMEOUT_MS = 5000;

let state = createInitialState();
let lastRivalBannerText = "";

// 3D campus controller (loaded on landing so You & Rohan greet immediately)
let campus3D = null;
let scene3DState = "idle"; // "idle" | "loading" | "ready" | "fallback"
let preferCardsView = false;
let hoverCardGirlId = null;
let currentIntroSlide = 0;
let introAutoTimer = null;
const labelEls = new Map();

const INTRO_DURATIONS_MS = [4200, 3400, 3400];

const el = (id) => document.getElementById(id);

const screens = {
  start: el("screen-start"),
  intro: el("screen-intro"),
  main: el("screen-main"),
  conversation: el("screen-conversation"),
  end: el("screen-end"),
};

function showScreen(name) {
  Object.entries(screens).forEach(([key, node]) => {
    node.classList.toggle("active", key === name);
  });
}

function getNervousLabel(val) {
  if (val >= NERVOUS_HIGH_THRESHOLD) return "High (jittery)";
  if (val >= 35) return "Uneasy";
  return "Calm";
}

function formatDelta(n) {
  if (n > 0) return `+${n}`;
  if (n < 0) return `${n}`;
  return "0";
}

function renderDeltaChip(label, delta, extraClass = "") {
  const cls =
    extraClass || (delta > 8 ? "delta-pos" : delta > 0 ? "delta-mid" : "delta-neg");
  const span = document.createElement("span");
  span.className = `delta-chip ${cls}`;
  span.textContent = `${label} ${formatDelta(delta)}`;
  return span;
}

function renderHud() {
  const gfs = getGirlfriendCounts(state);
  el("hud-round").textContent = `Round ${state.round} / ${state.maxRounds}`;
  el("hud-gf-player").textContent = gfs.player;
  el("hud-gf-rival").textContent = gfs.rival;

  const nervousLabel = el("hud-nervous-label");
  nervousLabel.textContent = `${getNervousLabel(state.nervous)} (${state.nervous})`;
  nervousLabel.classList.toggle("high", state.nervous >= NERVOUS_HIGH_THRESHOLD);
  el("hud-nervous-fill").style.width = `${state.nervous}%`;

  const banner = el("last-event-banner");
  if (lastRivalBannerText) {
    banner.textContent = lastRivalBannerText;
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function updateFloatingLabels(labels) {
  const layer = el("landing-3d-labels");
  if (!layer) return;

  for (const item of labels) {
    let node = labelEls.get(item.id);
    if (!node) {
      node = document.createElement("div");
      node.className = `char-tag char-tag-${item.id}`;
      node.textContent = item.label;
      layer.appendChild(node);
      labelEls.set(item.id, node);
    }
    if (item.visible) {
      node.style.left = `${item.x}px`;
      node.style.top = `${item.y}px`;
      node.style.opacity = "1";
    } else {
      node.style.opacity = "0";
    }
  }
}

function renderHoverCard(girlId) {
  const card = el("campus-hover-card");
  const wrap = el("campus-3d-wrap");
  if (!card) return;

  hoverCardGirlId = girlId;
  if (!girlId || !GIRL_MAP[girlId]) {
    card.classList.add("hidden");
    if (wrap) wrap.classList.remove("has-hover");
    return;
  }
  if (wrap) wrap.classList.add("has-hover");

  const girl = GIRL_MAP[girlId];
  const pScore = state.affection.player[girlId];
  const rScore = state.affection.rival[girlId];
  const mood = getMood(pScore);
  const locked = state.lockedBy[girlId];

  el("hc-name").textContent = girl.name;
  el("hc-role").textContent = `${girl.role} · ${girl.major}`;
  el("hc-personality").textContent = girl.personality;
  el("hc-likes").textContent = girl.likes;
  el("hc-dislikes").textContent = girl.dislikes;

  const moodBadge = el("hc-mood");
  moodBadge.className = `mood-badge mood-${mood}`;
  moodBadge.textContent = getMoodLabel(mood);

  el("hc-bar-player").style.width = `${pScore}%`;
  el("hc-val-player").textContent = pScore;
  el("hc-bar-rival").style.width = `${rScore}%`;
  el("hc-val-rival").textContent = rScore;

  const statusEl = el("hc-status");
  const actionBtn = el("hc-action-btn");

  if (locked === "player") {
    statusEl.className = "hc-status tag-player";
    statusEl.textContent = "💖 Dating You";
    statusEl.classList.remove("hidden");
    actionBtn.classList.add("hidden");
  } else if (locked === "rival") {
    statusEl.className = "hc-status tag-rival";
    statusEl.textContent = `😎 Dating ${RIVAL.name}`;
    statusEl.classList.remove("hidden");
    actionBtn.classList.add("hidden");
  } else {
    statusEl.classList.add("hidden");
    actionBtn.classList.remove("hidden");
    actionBtn.className = pScore >= 80 ? "btn btn-heart card-btn" : "btn btn-primary card-btn";
    actionBtn.textContent = pScore >= 80 ? `Talk / Ask out ${girl.name}` : `Say hi to ${girl.name}`;
  }

  card.classList.toggle("hc-left", girlId === "sana" || girlId === "kavya");
  card.classList.remove("hidden");
}

function showFallbackNote(message) {
  const note = el("campus-3d-fallback-note");
  if (!note) return;
  if (message) {
    note.textContent = message;
    note.classList.remove("hidden");
  } else {
    note.classList.add("hidden");
  }
}

function getMoodMap() {
  const map = {};
  for (const g of GIRLS) {
    map[g.id] = getMood(state.affection.player[g.id]);
  }
  return map;
}

function syncMainViewMode() {
  const wrap3D = el("campus-3d-wrap");
  const grid = el("girls-grid");
  const toggleBtn = el("btn-toggle-view");
  const subtitle = el("campus-subtitle");

  const use3D = scene3DState === "ready" && !preferCardsView;

  if (use3D) {
    wrap3D.classList.remove("hidden");
    grid.classList.add("hidden");
    subtitle.innerHTML =
      "Hover (or tap on phone) a classmate to see her details, then say hi. Reach <strong>80+</strong> to ask her out.";
    toggleBtn.classList.remove("hidden");
    toggleBtn.textContent = "Cards view";
    if (campus3D) {
      campus3D.setLockedState(state.lockedBy);
      campus3D.setMoods(getMoodMap());
      campus3D.setMode("lineup");
      campus3D.mount(el("campus-3d-stage"));
    }
  } else {
    wrap3D.classList.add("hidden");
    grid.classList.remove("hidden");
    renderHoverCard(null);
    subtitle.innerHTML =
      "Choose an available classmate to start your turn. Reach <strong>80+</strong> to ask her out.";
    if (scene3DState === "ready") {
      toggleBtn.classList.remove("hidden");
      toggleBtn.textContent = "3D lineup";
    } else {
      toggleBtn.classList.add("hidden");
    }
  }
}

function clearIntroTimer() {
  if (introAutoTimer) {
    clearTimeout(introAutoTimer);
    introAutoTimer = null;
  }
}

function showIntroSlide(idx) {
  clearIntroTimer();
  currentIntroSlide = idx;
  state.phase = "intro";
  showScreen("intro");

  const slides = [el("intro-slide-0"), el("intro-slide-1"), el("intro-slide-2")];
  slides.forEach((s, i) => {
    s.classList.remove("active");
    if (i === idx) {
      void s.offsetWidth;
      s.classList.add("active");
    }
  });

  document.querySelectorAll(".intro-dot").forEach((dot, i) => {
    dot.classList.toggle("active", i === idx);
  });

  const duration = INTRO_DURATIONS_MS[idx] || 3400;
  const fill = el("intro-timer-fill");
  if (fill) {
    fill.style.transition = "none";
    fill.style.width = "0%";
    void fill.offsetWidth;
    fill.style.transition = `width ${duration}ms linear`;
    fill.style.width = "100%";
  }

  if (scene3DState === "ready" && campus3D) {
    const modeMap = ["intro_game", "intro_player", "intro_rohan"];
    campus3D.setMode(modeMap[idx]);
    campus3D.mount(el("intro-3d-slot"));
  }

  // Male character theme plays when Rohan appears in the intro presentation
  if (idx === 2) {
    sound.playRohanIntro();
  }

  // Automatically advance through all intro slides, then land on girl selection
  introAutoTimer = setTimeout(() => {
    if (state.phase !== "intro") return;
    if (idx < 2) {
      showIntroSlide(idx + 1);
    } else {
      state.phase = "main";
      renderMainScreen();
    }
  }, duration);
}

async function ensureCampus3D() {
  if (scene3DState === "ready" || scene3DState === "loading" || scene3DState === "fallback") {
    return;
  }

  scene3DState = "loading";
  const landingLoading = el("landing-loading");
  const fillEl = el("campus-loading-fill");
  const textEl = el("campus-loading-text");
  if (fillEl) fillEl.style.width = "4%";
  if (textEl) textEl.textContent = "Initializing 3D characters…";

  try {
    const mod = await import("./scene3d.js");
    if (!mod.isWebGLAvailable()) {
      throw new Error("WebGL is not available in this browser.");
    }

    campus3D = new mod.Campus3DScene({
      onHoverGirl: (girlId) => {
        if (state.phase === "main") {
          renderHoverCard(girlId);
        }
      },
      onSelectGirl: (girlId) => {
        if (state.phase === "main" && girlId && !state.lockedBy[girlId]) {
          startConversation(girlId);
        }
      },
      onLabelsUpdate: updateFloatingLabels,
    });

    campus3D.setLockedState(state.lockedBy);
    campus3D.setMode("landing");
    campus3D.mount(el("landing-3d-slot"));

    const result = await campus3D.loadAllModels(({ percent, label }) => {
      if (fillEl) fillEl.style.width = `${percent}%`;
      if (textEl) textEl.textContent = `${label} ${percent}%`;
    });

    if (result.loadedGirls === 0) {
      throw new Error("No character models could be loaded.");
    }

    scene3DState = "ready";
    if (landingLoading) landingLoading.classList.add("hidden");

    if (result.failedGirlIds.size > 0) {
      const missing = [...result.failedGirlIds].map((id) => GIRL_MAP[id]?.name || id).join(", ");
      showFallbackNote(`Some 3D models couldn't load (${missing}), so card view is also available.`);
      preferCardsView = true;
    } else {
      showFallbackNote("");
    }

    // Re-sync current screen if user already clicked Start while loading
    if (state.phase === "start") {
      campus3D.setMode("landing");
      campus3D.mount(el("landing-3d-slot"));
    } else if (state.phase === "intro") {
      showIntroSlide(currentIntroSlide);
    } else if (state.phase === "main") {
      syncMainViewMode();
    }
  } catch (err) {
    console.warn("[3D] Falling back to 2D cards:", err);
    scene3DState = "fallback";
    preferCardsView = true;
    if (landingLoading) landingLoading.classList.add("hidden");
    showFallbackNote("3D view couldn't start here — using the classic character cards instead.");
    if (state.phase === "main") syncMainViewMode();
  }
}

function renderMainScreen() {
  state.phase = "main";
  sound.playSelection();
  renderHud();
  renderHoverCard(null);
  const grid = el("girls-grid");
  grid.innerHTML = "";

  for (const girl of GIRLS) {
    const pScore = state.affection.player[girl.id];
    const rScore = state.affection.rival[girl.id];
    const locked = state.lockedBy[girl.id];
    const mood = getMood(pScore);
    const rivalAhead = !locked && rScore - pScore >= RIVAL_AHEAD_THRESHOLD;

    const card = document.createElement("article");
    card.className = `girl-card${locked ? " locked" : ""}`;

    const top = document.createElement("div");
    top.className = "girl-card-top";

    const avatar = document.createElement("div");
    avatar.className = "card-avatar";
    avatar.style.background = girl.avatarBg;
    avatar.innerHTML = `<span>${girl.emoji}</span><span class="card-avatar-mood">${girl.moodEmoji[mood]}</span>`;

    const info = document.createElement("div");
    info.className = "girl-card-info";
    info.innerHTML = `
      <h3>${girl.name}</h3>
      <div class="role-sub">${girl.role} · ${girl.major}</div>
      <span class="mood-badge mood-${mood}">${getMoodLabel(mood)}</span>
    `;
    top.append(avatar, info);

    const traits = document.createElement("div");
    traits.className = "girl-traits";
    traits.innerHTML = `<strong>Likes:</strong> ${girl.likes}<br><strong>Dislikes:</strong> ${girl.dislikes}`;

    const bars = document.createElement("div");
    bars.className = "girl-bars";
    bars.innerHTML = `
      <div class="mini-bar-row">
        <span>You</span>
        <div class="bar-track"><div class="bar-fill bar-player" style="width:${pScore}%"></div></div>
        <strong>${pScore}</strong>
      </div>
      <div class="mini-bar-row">
        <span>${RIVAL.name}</span>
        <div class="bar-track"><div class="bar-fill bar-rival" style="width:${rScore}%"></div></div>
        <strong>${rScore}</strong>
      </div>
    `;

    const footer = document.createElement("div");
    footer.className = "girl-card-footer";

    if (locked === "player") {
      footer.innerHTML = `<span class="status-tag tag-player">💖 Dating You</span>`;
    } else if (locked === "rival") {
      footer.innerHTML = `<span class="status-tag tag-rival">😎 Dating ${RIVAL.name}</span>`;
    } else {
      const btn = document.createElement("button");
      btn.className = pScore >= 80 ? "btn btn-heart card-btn" : "btn btn-primary card-btn";
      btn.textContent = pScore >= 80 ? `Talk / Ask out ${girl.name}` : `Say hi to ${girl.name}`;
      btn.dataset.soundSkip = "true";
      btn.addEventListener("click", () => startConversation(girl.id));
      footer.appendChild(btn);

      if (rivalAhead) {
        const aheadTag = document.createElement("span");
        aheadTag.className = "tag-ahead";
        aheadTag.textContent = `${RIVAL.name} +${rScore - pScore}`;
        info.appendChild(document.createTextNode(" "));
        info.appendChild(aheadTag);
      }
    }

    card.append(top, traits, bars, footer);
    grid.appendChild(card);
  }

  syncMainViewMode();
  showScreen("main");
  if (scene3DState === "idle") {
    ensureCampus3D();
  }
}

function updateVnBars(girlId) {
  const girl = GIRL_MAP[girlId];
  const pScore = state.affection.player[girlId];
  const rScore = state.affection.rival[girlId];
  const mood = getMood(pScore);

  el("vn-bar-player").style.width = `${pScore}%`;
  el("vn-val-player").textContent = pScore;
  el("vn-bar-rival").style.width = `${rScore}%`;
  el("vn-val-rival").textContent = rScore;
  el("vn-nervous-value").textContent = `${state.nervous} (${getNervousLabel(state.nervous)})`;
  el("vn-avatar-mood").textContent = girl.moodEmoji[mood];

  const badge = el("vn-mood-badge");
  badge.className = `mood-badge mood-${mood}`;
  badge.textContent = getMoodLabel(mood);
}

function startConversation(girlId) {
  sound.playGirlSelectClick();
  sound.playGirlTheme(girlId);
  const scene = pickSceneForGirl(state, girlId, "player");
  state.activeScene = scene;
  state.breathTakenThisScene = false;
  state.phase = "conversation";

  const girl = GIRL_MAP[girlId];
  el("vn-round-chip").textContent = `Round ${state.round} / ${state.maxRounds}`;
  const vnStage = el("vn-stage");
  if (girl.bgImage) {
    vnStage.style.backgroundImage = `linear-gradient(135deg, rgba(255, 250, 243, 0.28) 0%, rgba(255, 248, 240, 0.22) 100%), url("${girl.bgImage}"), ${girl.bgGradient}`;
  } else {
    vnStage.style.backgroundImage = girl.bgGradient;
  }
  el("vn-avatar").style.background = girl.avatarBg;
  el("vn-avatar-emoji").textContent = girl.emoji;
  el("vn-name").textContent = girl.name;
  el("vn-role").textContent = `${girl.role} · ${girl.location || girl.major}`;
  el("vn-prompt").textContent = scene.prompt;

  const mentionEl = el("vn-rival-mention");
  if (scene.rivalMention) {
    mentionEl.textContent = `${girl.name} casually mentions ${RIVAL.name}: ${scene.rivalMention}`;
    mentionEl.classList.remove("hidden");
  } else {
    mentionEl.classList.add("hidden");
  }

  el("btn-back-to-hub").classList.remove("hidden");
  el("vn-choices-wrap").classList.remove("hidden");
  el("vn-reply-wrap").classList.add("hidden");
  el("vn-askout-wrap").classList.toggle("hidden", !scene.canAskOut);

  updateVnBars(girlId);
  renderChoicesList();
  showScreen("conversation");

  // Reuse the single 3D renderer/scene for conversation portrait when available
  const vn3DSlot = el("vn-3d-slot");
  const vnAvatar = el("vn-avatar");
  if (scene3DState === "ready" && campus3D && campus3D.hasGirlModel(girlId)) {
    vnAvatar.classList.add("hidden");
    vn3DSlot.classList.remove("hidden");
    campus3D.clearReaction(girlId);
    campus3D.setPlayerNervous(state.nervous);
    campus3D.setGirlMood(girlId, scene.mood);
    campus3D.setMode("conversation", girlId);
    campus3D.mount(vn3DSlot);
  } else {
    vn3DSlot.classList.add("hidden");
    vnAvatar.classList.remove("hidden");
  }
}

function renderChoicesList() {
  const list = el("vn-choices-list");
  list.innerHTML = "";
  const scene = state.activeScene;
  const hideGreat =
    state.nervous >= NERVOUS_HIGH_THRESHOLD && !state.breathTakenThisScene;

  for (const choice of scene.choices) {
    if (hideGreat && choice.quality === "great") {
      const breathBox = document.createElement("div");
      breathBox.className = "breath-card";
      breathBox.innerHTML = `<p><strong>Nerves are high!</strong> Your best line is slipping away.</p>`;
      const breathBtn = document.createElement("button");
      breathBtn.className = "breath-btn";
      breathBtn.textContent = "🫁 Take a breath (free)";
      breathBtn.addEventListener("click", () => {
        takeBreath(state);
        if (campus3D) campus3D.setPlayerNervous(state.nervous);
        el("vn-nervous-value").textContent = `${state.nervous} (${getNervousLabel(state.nervous)})`;
        renderChoicesList(true);
      });
      breathBox.appendChild(breathBtn);
      list.appendChild(breathBox);
      continue;
    }

    const btn = document.createElement("button");
    btn.className = "choice-btn";
    if (state.breathTakenThisScene && choice.quality === "great") {
      btn.classList.add("choice-revealed");
    }
    btn.textContent = choice.text;
    btn.addEventListener("click", () => onPlayerChoose(choice));
    list.appendChild(btn);
  }
}

function showPlayerReply(summary) {
  el("btn-back-to-hub").classList.add("hidden");
  el("vn-choices-wrap").classList.add("hidden");
  el("vn-reply-wrap").classList.remove("hidden");

  el("vn-reply-speaker").textContent = summary.girlName;
  el("vn-reply-text").textContent = summary.reply;

  const chips = el("vn-delta-chips");
  chips.innerHTML = "";
  chips.appendChild(renderDeltaChip("You", summary.actorDelta));
  if (summary.otherDelta !== 0) {
    chips.appendChild(renderDeltaChip(RIVAL.name, summary.otherDelta, "delta-rival"));
  }
  if (summary.nervousDelta) {
    const nCls = summary.nervousDelta < 0 ? "delta-pos" : "delta-neg";
    chips.appendChild(renderDeltaChip("Nerves", summary.nervousDelta, nCls));
  }

  updateVnBars(summary.girlId);

  const btn = el("btn-trigger-rival");
  if (getAvailableGirls(state).length === 0) {
    btn.textContent = "See Final Results →";
  } else {
    btn.textContent = `End Turn → ${RIVAL.name}’s Move`;
  }
}

function onPlayerChoose(choice) {
  const summary = applyTalkChoice(state, "player", state.activeScene.girlId, choice);
  sound.playDialogueSfx(summary.quality);
  if (campus3D && campus3D.hasGirlModel(summary.girlId)) {
    campus3D.setPlayerNervous(state.nervous);
    campus3D.setGirlMood(summary.girlId, summary.newMood);
    campus3D.triggerReaction(summary.girlId, summary.quality);
  }
  showPlayerReply(summary);
}

function onPlayerAskOut() {
  const girlId = state.activeScene.girlId;
  const summary = applyAskOut(state, "player", girlId);
  sound.playDialogueSfx("ask_out");
  if (campus3D && campus3D.hasGirlModel(girlId)) {
    campus3D.setPlayerNervous(state.nervous);
    campus3D.setGirlMood(girlId, "crush");
    campus3D.triggerReaction(girlId, "ask_out");
  }
  el("vn-prompt").textContent = GIRL_MAP[girlId].askOutLine.prompt;
  el("vn-rival-mention").classList.add("hidden");
  showPlayerReply(summary);
}

async function fetchRivalMove(payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RIVAL_API_TIMEOUT_MS);

  try {
    const res = await fetch("/api/rival", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.fallback) return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runRivalTurn() {
  if (getAvailableGirls(state).length === 0) {
    finishGameOrContinue();
    return;
  }

  const modal = el("rival-modal");
  const thinkingView = el("rival-thinking-view");
  const resultView = el("rival-result-view");

  modal.classList.remove("hidden");
  thinkingView.classList.remove("hidden");
  resultView.classList.add("hidden");

  // If Rohan has 80+ with any available girl, he asks her out WITHOUT calling the AI
  const autoGirl = getRivalAutoAskOutGirl(state);
  if (autoGirl) {
    await new Promise((r) => setTimeout(r, 650));
    const summary = applyAskOut(state, "rival", autoGirl.id);
    showRivalResultModal({
      title: `${RIVAL.name} asked out ${autoGirl.name}!`,
      detail: `${autoGirl.name} said yes — she’s now locked in as ${RIVAL.name}’s girlfriend.`,
      taunt: "“No hesitation when it hits 80! Your turn to catch up.”",
      source: "Auto 80+",
      actorDelta: summary.actorDelta,
      otherDelta: 0,
      girlName: autoGirl.name,
    });
    lastRivalBannerText = `Last turn: ${RIVAL.name} asked out ${autoGirl.name} and locked her in!`;
    return;
  }

  const { optionsByGirl, payload } = prepareRivalOptions(state);
  const startTime = Date.now();
  const apiMove = await fetchRivalMove(payload);

  // Brief natural pause so "Rohan is thinking..." feels readable
  const elapsed = Date.now() - startTime;
  if (elapsed < 600) {
    await new Promise((r) => setTimeout(r, 600 - elapsed));
  }

  let validated = validateRivalResponse(apiMove, optionsByGirl);
  let usedFallback = false;

  if (!validated) {
    validated = computeRivalFallback(state, optionsByGirl);
    usedFallback = true;
  }

  const chosenGirlOpts = optionsByGirl[validated.girlId];
  const chosenOption = chosenGirlOpts.choices[validated.choice];
  markRivalSceneUsed(state, validated.girlId, chosenGirlOpts.mood, chosenGirlOpts.sceneIndex);

  const summary = applyTalkChoice(state, "rival", validated.girlId, chosenOption);
  const qualityTag =
    chosenOption.quality === "great"
      ? "nailed it"
      : chosenOption.quality === "okay"
      ? "played it safe"
      : "fumbled it";

  showRivalResultModal({
    title: `${RIVAL.name} talked to ${summary.girlName}`,
    detail: `He ${qualityTag}: “${chosenOption.text}”`,
    taunt: `“${validated.taunt}”`,
    source: usedFallback ? "Smart Fallback" : "AI Move",
    actorDelta: summary.actorDelta,
    otherDelta: summary.otherDelta,
    girlName: summary.girlName,
  });

  lastRivalBannerText = `Last turn: ${RIVAL.name} talked to ${summary.girlName} (${formatDelta(summary.actorDelta)} for him, ${formatDelta(summary.otherDelta)} for you) — “${validated.taunt}”`;
}

function showRivalResultModal({ title, detail, taunt, source, actorDelta, otherDelta }) {
  el("rival-thinking-view").classList.add("hidden");
  el("rival-result-view").classList.remove("hidden");

  el("rival-source-tag").textContent = source;
  el("rival-action-title").textContent = title;
  el("rival-action-detail").textContent = detail;
  el("rival-taunt").textContent = taunt;

  const chips = el("rival-deltas");
  chips.innerHTML = "";
  chips.appendChild(renderDeltaChip(RIVAL.name, actorDelta, "delta-rival"));
  if (otherDelta !== 0) {
    chips.appendChild(renderDeltaChip("You", otherDelta, "delta-neg"));
  }

  el("btn-next-round").textContent = shouldEndGame(state)
    ? "See Final Results"
    : `Start Round ${state.round + 1}`;
}

function finishGameOrContinue() {
  el("rival-modal").classList.add("hidden");
  const finishedRound = state.round;
  const result = advanceRound(state);
  if (result) {
    renderEndScreen(result);
  } else {
    renderMainScreen();
    // Play midtime chime right after Round 8 is over
    if (finishedRound === 8) {
      sound.playMidtimeOnce();
    }
  }
}

function renderEndScreen(result) {
  sound.playEndResult(result.winner);
  const titleMap = {
    player: "You Won! 🎉",
    rival: `${RIVAL.name} Won This Time`,
    tie: "It’s a Tie! 🤝",
  };
  const trophyMap = {
    player: "🏆",
    rival: "🌱",
    tie: "🤝",
  };

  el("end-trophy").textContent = trophyMap[result.winner];
  el("end-title").textContent = titleMap[result.winner];
  el("end-reason").textContent = result.reason;
  el("end-gf-player").textContent = `${result.girlfriends.player}`;
  el("end-gf-rival").textContent = `${result.girlfriends.rival}`;
  el("end-aff-player").textContent = `${result.totals.player} total affection`;
  el("end-aff-rival").textContent = `${result.totals.rival} total affection`;
  el("end-takeaway").textContent = result.takeaway;

  const grid = el("end-girls-summary");
  grid.innerHTML = "";
  for (const g of GIRLS) {
    const locked = state.lockedBy[g.id];
    const statusText =
      locked === "player"
        ? "💖 You"
        : locked === "rival"
        ? `😎 ${RIVAL.name}`
        : `You ${state.affection.player[g.id]} · ${RIVAL.name} ${state.affection.rival[g.id]}`;
    const tile = document.createElement("div");
    tile.className = "end-girl-tile";
    tile.innerHTML = `<div class="emoji">${g.emoji}</div><strong>${g.name}</strong><div>${statusText}</div>`;
    grid.appendChild(tile);
  }

  showScreen("end");
}

function restartGame() {
  sound.resetMidtime();
  state = createInitialState();
  lastRivalBannerText = "";
  state.phase = "main";
  renderMainScreen();
}

// Wire events
el("btn-start").addEventListener("click", () => {
  showIntroSlide(0);
});

el("btn-intro-skip").addEventListener("click", () => {
  clearIntroTimer();
  state.phase = "main";
  renderMainScreen();
});

el("btn-back-to-hub").addEventListener("click", () => {
  state.activeScene = null;
  renderMainScreen();
});

el("btn-ask-out").addEventListener("click", onPlayerAskOut);
el("btn-trigger-rival").addEventListener("click", runRivalTurn);
el("btn-next-round").addEventListener("click", finishGameOrContinue);
el("btn-restart").addEventListener("click", restartGame);

el("hc-action-btn").addEventListener("click", () => {
  if (hoverCardGirlId && !state.lockedBy[hoverCardGirlId]) {
    startConversation(hoverCardGirlId);
  }
});

el("btn-toggle-view").addEventListener("click", () => {
  preferCardsView = !preferCardsView;
  syncMainViewMode();
});

// Sound On/Off toggle button
function updateSoundToggleUI() {
  const btn = el("btn-sound-toggle");
  const icon = el("sound-toggle-icon");
  const label = el("sound-toggle-label");
  if (!btn) return;
  const on = sound.isEnabled();
  btn.classList.toggle("muted", !on);
  btn.setAttribute("aria-pressed", String(on));
  if (icon) icon.textContent = on ? "🔊" : "🔇";
  if (label) label.textContent = on ? "Sound On" : "Sound Off";
}

const soundToggleBtn = el("btn-sound-toggle");
if (soundToggleBtn) {
  soundToggleBtn.dataset.soundSkip = "true";
  soundToggleBtn.addEventListener("click", () => {
    sound.toggle();
    updateSoundToggleUI();
    if (sound.isEnabled()) sound.playUiClick();
  });
}
updateSoundToggleUI();

// Mark the 3D hover card action button so it plays the girl-select click instead of generic UI click
const hcActionBtn = el("hc-action-btn");
if (hcActionBtn) hcActionBtn.dataset.soundSkip = "true";

// Global UI button click sound for every button in the app
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || btn.disabled) return;
  if (btn.dataset.soundSkip === "true") return;
  sound.playUiClick();
});

// Start overlapped home ambience & boot 3D scene on landing page
sound.playHome();
ensureCampus3D();

