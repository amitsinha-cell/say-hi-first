import { GIRLS, GIRL_MAP, RIVAL } from "./data/girls.js";
import { SCENES } from "./data/scenes.js";

export const MAX_ROUNDS = 15;
export const START_AFFECTION = 30;
export const ASK_OUT_THRESHOLD = 80;
export const RIVAL_AHEAD_THRESHOLD = 15;
export const NERVOUS_HIGH_THRESHOLD = 60;
export const CROSS_PENALTY = 4;

export const QUALITY_DELTAS = {
  great: 18,
  okay: 8,
  bad: -10,
};

export const NERVOUS_DELTAS = {
  great: -30,
  okay: -5,
  bad: 35,
};

export function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function getMood(affection) {
  if (affection >= 80) return "crush";
  if (affection >= 40) return "friendly";
  return "cold";
}

export function getMoodLabel(mood) {
  if (mood === "crush") return "Crush";
  if (mood === "friendly") return "Friendly";
  return "Cold";
}

export function shuffleArray(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialState() {
  const affection = { player: {}, rival: {} };
  const lockedBy = {};
  const usedScenes = { player: {}, rival: {} };

  for (const g of GIRLS) {
    affection.player[g.id] = START_AFFECTION;
    affection.rival[g.id] = START_AFFECTION;
    lockedBy[g.id] = null; // null | "player" | "rival"
    usedScenes.player[g.id] = { cold: [], friendly: [], crush: [] };
    usedScenes.rival[g.id] = { cold: [], friendly: [], crush: [] };
  }

  return {
    round: 1,
    maxRounds: MAX_ROUNDS,
    phase: "start", // start | main | conversation | rival_thinking | rival_result | end
    affection,
    lockedBy,
    usedScenes,
    nervous: 25,
    breathTakenThisScene: false,
    activeScene: null,
    lastPlayerSummary: null,
    lastRivalSummary: null,
    history: [],
    result: null,
  };
}

export function getAvailableGirls(state) {
  return GIRLS.filter((g) => !state.lockedBy[g.id]);
}

export function getGirlfriendCounts(state) {
  let player = 0;
  let rival = 0;
  for (const g of GIRLS) {
    if (state.lockedBy[g.id] === "player") player++;
    if (state.lockedBy[g.id] === "rival") rival++;
  }
  return { player, rival };
}

export function getTotalAffection(state) {
  let player = 0;
  let rival = 0;
  for (const g of GIRLS) {
    player += state.affection.player[g.id];
    rival += state.affection.rival[g.id];
  }
  return { player, rival };
}

export function pickSceneForGirl(state, girlId, actor = "player", rng = Math.random) {
  const mood = getMood(state.affection[actor][girlId]);
  const pool = SCENES[girlId][mood];
  const used = state.usedScenes[actor][girlId][mood];

  if (used.length >= pool.length) {
    used.length = 0;
  }

  const availableIndices = pool
    .map((_, idx) => idx)
    .filter((idx) => !used.includes(idx));

  const pickedIdx = availableIndices[Math.floor(rng() * availableIndices.length)];
  used.push(pickedIdx);

  const rawScene = pool[pickedIdx];
  const shuffledChoices = shuffleArray(rawScene.choices, rng).map((c, idx) => ({
    index: idx,
    quality: c.quality,
    text: c.text,
    reply: c.reply,
    delta: QUALITY_DELTAS[c.quality],
  }));

  const rivalDiff = state.affection.rival[girlId] - state.affection.player[girlId];
  let rivalMention = null;
  if (actor === "player" && rivalDiff >= RIVAL_AHEAD_THRESHOLD) {
    const lines = GIRL_MAP[girlId].rivalAheadLines;
    rivalMention = lines[Math.floor(rng() * lines.length)];
  }

  return {
    girlId,
    mood,
    prompt: rawScene.prompt,
    choices: shuffledChoices,
    rivalMention,
    canAskOut: actor === "player" && state.affection.player[girlId] >= ASK_OUT_THRESHOLD,
  };
}

export function applyTalkChoice(state, actor, girlId, choiceObj) {
  const other = actor === "player" ? "rival" : "player";
  const prevActorScore = state.affection[actor][girlId];
  const prevOtherScore = state.affection[other][girlId];

  const delta = QUALITY_DELTAS[choiceObj.quality];
  const newActorScore = clamp(prevActorScore + delta);
  const newOtherScore = clamp(prevOtherScore - CROSS_PENALTY);

  state.affection[actor][girlId] = newActorScore;
  state.affection[other][girlId] = newOtherScore;

  let nervousDelta = 0;
  if (actor === "player") {
    const prevNervous = state.nervous;
    nervousDelta = NERVOUS_DELTAS[choiceObj.quality];
    state.nervous = clamp(prevNervous + nervousDelta);
  }

  const summary = {
    type: "talk",
    actor,
    girlId,
    girlName: GIRL_MAP[girlId].name,
    choiceText: choiceObj.text,
    quality: choiceObj.quality,
    reply: choiceObj.reply,
    actorDelta: newActorScore - prevActorScore,
    otherDelta: newOtherScore - prevOtherScore,
    newActorScore,
    newOtherScore,
    nervousDelta,
    newMood: getMood(newActorScore),
  };

  state.history.push({ round: state.round, ...summary });
  if (actor === "player") state.lastPlayerSummary = summary;
  else state.lastRivalSummary = summary;

  return summary;
}

export function applyAskOut(state, actor, girlId) {
  if (state.lockedBy[girlId]) {
    throw new Error(`${girlId} is already dating someone.`);
  }
  const girl = GIRL_MAP[girlId];
  state.lockedBy[girlId] = actor;

  // Give a small celebratory bump to the winner, keep the other locked out.
  state.affection[actor][girlId] = clamp(state.affection[actor][girlId] + 10);

  const summary = {
    type: "ask_out",
    actor,
    girlId,
    girlName: girl.name,
    reply: actor === "player" ? girl.askOutLine.accept : girl.askOutLine.rivalAccept,
    actorDelta: 10,
    otherDelta: 0,
    newActorScore: state.affection[actor][girlId],
    newOtherScore: state.affection[actor === "player" ? "rival" : "player"][girlId],
  };

  if (actor === "player") {
    state.nervous = clamp(state.nervous - 25);
    state.lastPlayerSummary = summary;
  } else {
    state.lastRivalSummary = summary;
  }

  state.history.push({ round: state.round, ...summary });
  return summary;
}

export function takeBreath(state) {
  state.breathTakenThisScene = true;
  const prev = state.nervous;
  state.nervous = clamp(state.nervous - 20);
  return state.nervous - prev;
}

export function getRivalAutoAskOutGirl(state) {
  const available = getAvailableGirls(state);
  const ready = available.filter((g) => state.affection.rival[g.id] >= ASK_OUT_THRESHOLD);
  if (ready.length === 0) return null;
  ready.sort((a, b) => state.affection.rival[b.id] - state.affection.rival[a.id]);
  return ready[0];
}

export function prepareRivalOptions(state, rng = Math.random) {
  const available = getAvailableGirls(state);
  const optionsByGirl = {};
  const payloadGirls = [];

  for (const g of available) {
    const mood = getMood(state.affection.rival[g.id]);
    const pool = SCENES[g.id][mood];
    const used = state.usedScenes.rival[g.id][mood];
    if (used.length >= pool.length) used.length = 0;

    const availIdx = pool.map((_, i) => i).filter((i) => !used.includes(i));
    const idx = availIdx[Math.floor(rng() * availIdx.length)];
    const scene = pool[idx];

    const shuffled = shuffleArray(scene.choices, rng).map((c, cIdx) => ({
      index: cIdx,
      quality: c.quality,
      text: c.text,
      reply: c.reply,
      delta: QUALITY_DELTAS[c.quality],
    }));

    optionsByGirl[g.id] = {
      sceneIndex: idx,
      mood,
      prompt: scene.prompt,
      choices: shuffled,
    };

    // Intentionally unlabeled options for the AI
    payloadGirls.push({
      id: g.id,
      name: g.name,
      role: g.role,
      likes: g.likes,
      dislikes: g.dislikes,
      mood,
      rivalAffection: state.affection.rival[g.id],
      playerAffection: state.affection.player[g.id],
      options: shuffled.map((c) => c.text),
    });
  }

  return {
    optionsByGirl,
    payload: {
      round: state.round,
      maxRounds: state.maxRounds,
      rivalName: RIVAL.name,
      scores: {
        player: { ...state.affection.player },
        rival: { ...state.affection.rival },
      },
      availableGirls: payloadGirls,
    },
  };
}

export function markRivalSceneUsed(state, girlId, mood, sceneIndex) {
  const used = state.usedScenes.rival[girlId][mood];
  if (!used.includes(sceneIndex)) used.push(sceneIndex);
}

const FALLBACK_TAUNTS = [
  "Watch closely, I make it look easy!",
  "Hey, don't blink — I'm pulling ahead.",
  "Just saying hi first, my friend. Your move!",
  "No hard feelings, right? May the braver one win.",
  "See? Five seconds of confidence goes a long way.",
];

export function computeRivalFallback(state, optionsByGirl, rng = Math.random) {
  const available = getAvailableGirls(state);
  if (available.length === 0) return null;

  const byRival = [...available].sort(
    (a, b) => state.affection.rival[b.id] - state.affection.rival[a.id]
  );
  const byPlayer = [...available].sort(
    (a, b) => state.affection.player[b.id] - state.affection.player[a.id]
  );

  // 70% his best available girl, 30% player's best available girl
  const pickedGirl = rng() < 0.7 ? byRival[0] : byPlayer[0];
  const girlOpts = optionsByGirl[pickedGirl.id];

  // Great 45%, okay 40%, bad 15%
  const r = rng();
  const targetQuality = r < 0.45 ? "great" : r < 0.85 ? "okay" : "bad";
  const pickedChoice =
    girlOpts.choices.find((c) => c.quality === targetQuality) || girlOpts.choices[0];

  const taunt = FALLBACK_TAUNTS[Math.floor(rng() * FALLBACK_TAUNTS.length)];
  return {
    girlId: pickedGirl.id,
    choice: pickedChoice.index,
    taunt,
    usedFallback: true,
  };
}

export function validateRivalResponse(raw, optionsByGirl) {
  if (!raw || typeof raw !== "object") return null;
  const { girlId, choice, taunt } = raw;
  if (typeof girlId !== "string" || !optionsByGirl[girlId]) return null;
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 2) {
    return null;
  }
  const cleanTaunt =
    typeof taunt === "string" && taunt.trim().length > 0
      ? taunt.trim().slice(0, 140)
      : "Your turn — don't overthink it!";

  return {
    girlId,
    choice,
    taunt: cleanTaunt,
    usedFallback: Boolean(raw.usedFallback),
  };
}

export function shouldEndGame(state) {
  return state.round >= state.maxRounds || getAvailableGirls(state).length === 0;
}

export function computeFinalResult(state) {
  const gfs = getGirlfriendCounts(state);
  const totals = getTotalAffection(state);

  let winner = "tie";
  let reason = "";

  if (gfs.player > gfs.rival) {
    winner = "player";
    reason = `You won with more girlfriends (${gfs.player} to ${gfs.rival}).`;
  } else if (gfs.rival > gfs.player) {
    winner = "rival";
    reason = `${RIVAL.name} won with more girlfriends (${gfs.rival} to ${gfs.player}).`;
  } else if (totals.player > totals.rival) {
    winner = "player";
    reason = `Tied on girlfriends (${gfs.player}–${gfs.rival}), so you won on total affection (${totals.player} to ${totals.rival})!`;
  } else if (totals.rival > totals.player) {
    winner = "rival";
    reason = `Tied on girlfriends (${gfs.player}–${gfs.rival}), so ${RIVAL.name} won on total affection (${totals.rival} to ${totals.player}).`;
  } else {
    winner = "tie";
    reason = `An exact dead heat: ${gfs.player}–${gfs.rival} girlfriends and ${totals.player} total affection each!`;
  }

  const takeaways = {
    player: "Real-life takeaway: You didn't need to be the loudest person in the room — listening closely, taking a breath, and saying hi first beat effortless charm.",
    rival: "Real-life takeaway: Confidence gets a head start, not a monopoly. Notice how taking one breath and asking a genuine question closes the gap fast in real life too.",
    tie: "Real-life takeaway: Showing up despite nerves puts you neck and neck with the most confident friend in the room. Next time, just say hi first.",
  };

  return {
    winner,
    reason,
    girlfriends: gfs,
    totals,
    takeaway: takeaways[winner],
  };
}

export function advanceRound(state) {
  if (shouldEndGame(state)) {
    state.result = computeFinalResult(state);
    state.phase = "end";
    return state.result;
  }
  state.round += 1;
  state.phase = "main";
  return null;
}

