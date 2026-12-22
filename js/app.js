import { GIRLS, GIRL_MAP, RIVAL } from "./data/girls.js";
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

const el = (id) => document.getElementById(id);

const screens = {
  start: el("screen-start"),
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

function renderMainScreen() {
  renderHud();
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

  showScreen("main");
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
  const scene = pickSceneForGirl(state, girlId, "player");
  state.activeScene = scene;
  state.breathTakenThisScene = false;
  state.phase = "conversation";

  const girl = GIRL_MAP[girlId];
  el("vn-round-chip").textContent = `Round ${state.round} / ${state.maxRounds}`;
  el("vn-stage").style.background = girl.bgGradient;
  el("vn-avatar").style.background = girl.avatarBg;
  el("vn-avatar-emoji").textContent = girl.emoji;
  el("vn-name").textContent = girl.name;
  el("vn-role").textContent = `${girl.role} · ${girl.major}`;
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
  showPlayerReply(summary);
}

function onPlayerAskOut() {
  const girlId = state.activeScene.girlId;
  const summary = applyAskOut(state, "player", girlId);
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
  const result = advanceRound(state);
  if (result) {
    renderEndScreen(result);
  } else {
    renderMainScreen();
  }
}

function renderEndScreen(result) {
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
  state = createInitialState();
  lastRivalBannerText = "";
  state.phase = "main";
  renderMainScreen();
}

// Wire events
el("btn-start").addEventListener("click", () => {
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

