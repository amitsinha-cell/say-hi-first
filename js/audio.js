// Central Audio Manager for Say Hi First
// Handles overlapping home ambience, screen themes, dialogue SFX,
// button clicks, midtime chime (after Round 8), and win/lose cues.

const TRACKS = {
  homeMusic: "./soundtrack/home/sergequadrado-bright-electronic-loop-251871.mp3",
  homeBirds: "./soundtrack/home/freesound_community-blackbird-chirping-56516.mp3",
  selectionBg: "./soundtrack/selection/background/tommasomotteran-friendly-app-jingle-dreamy-piano-ringtone-550507.mp3",
  selectionClick: "./soundtrack/selection/click/universfield-interface-124464.mp3",
  uiButton: "./soundtrack/ui/buttons/universfield-interface-click-124476.mp3",
  rohanIntro: "./soundtrack/rohan/alexzavesa-electric-boom-1-463651.mp3",
  midtime: "./soundtrack/midtime/juliush-the-clock-strickes-twelve-o-clock-nature-sounds-7806.mp3",
  win: "./soundtrack/win/floraphonic-violin-win-2-180433.mp3",
  lose: "./soundtrack/lose/floraphonic-violin-lose-5-185126.mp3",
  girls: {
    ananya: "./soundtrack/ananya/sergequadrado-sorcerer-loop-251868.mp3",
    riya: "./soundtrack/riya/sergequadrado-fast-rocky-loop-251869.mp3",
    meera: "./soundtrack/meera/sergequadrado-humorous-loop-251872.mp3",
    kavya: "./soundtrack/kavya/sergequadrado-special-state-loop-251865.mp3",
    sana: "./soundtrack/sana/sergequadrado-funky-and-jazzy-gang-loop-251858.mp3",
  },
  ananyaPaper: "./soundtrack/ananya/floraphonic-handle-paper-foley-2-172689.mp3",
  dialogue: {
    great: "./soundtrack/dialogue/good/universfield-bright-notifications-151766.mp3",
    okay: "./soundtrack/dialogue/generic/soundshelfstudio-mission-complete-chime-534595.mp3",
    bad: "./soundtrack/dialogue/bad/soundshelfstudio-ui-warning-buzz-515667.mp3",
    ask_out: "./soundtrack/dialogue/ask out/emand_edroff-digital-system-alert-pop-576228.mp3",
  },
};

function makeAudio(src, { loop = false, volume = 0.5 } = {}) {
  const a = new Audio(encodeURI(src));
  a.loop = loop;
  a.volume = volume;
  a.preload = "auto";
  return a;
}

class SoundManager {
  constructor() {
    this.enabled = true;
    try {
      const saved = localStorage.getItem("sayHiFirst_sound");
      if (saved === "off") this.enabled = false;
    } catch {
      // ignore storage errors
    }

    this.currentMusicGroup = null; // "home" | "selection" | "girl:<id>" | "end" | null
    this.activeLoops = [];
    this.midtimePlayed = false;

    this.homeMusic = makeAudio(TRACKS.homeMusic, { loop: true, volume: 0.32 });
    this.homeBirds = makeAudio(TRACKS.homeBirds, { loop: true, volume: 0.28 });
    this.selectionBg = makeAudio(TRACKS.selectionBg, { loop: true, volume: 0.3 });

    this.girlThemes = {};
    for (const [id, src] of Object.entries(TRACKS.girls)) {
      this.girlThemes[id] = makeAudio(src, { loop: true, volume: 0.34 });
    }

    this.unlockBound = () => this._unlockOnGesture();
    window.addEventListener("pointerdown", this.unlockBound, { passive: true });
    window.addEventListener("keydown", this.unlockBound, { passive: true });
  }

  _unlockOnGesture() {
    if (!this.enabled) return;
    // Resume current loop group if the browser blocked initial autoplay
    if (this.currentMusicGroup && this.activeLoops.some((a) => a.paused)) {
      for (const a of this.activeLoops) {
        a.play().catch(() => {});
      }
    }
  }

  isEnabled() {
    return this.enabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem("sayHiFirst_sound", this.enabled ? "on" : "off");
    } catch {
      // ignore
    }

    if (!this.enabled) {
      for (const a of this.activeLoops) {
        a.pause();
      }
    } else if (this.currentMusicGroup) {
      for (const a of this.activeLoops) {
        a.play().catch(() => {});
      }
    }
    return this.enabled;
  }

  _stopActiveLoops() {
    for (const a of this.activeLoops) {
      a.pause();
      try {
        a.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.activeLoops = [];
  }

  _startLoops(groupName, audios) {
    if (this.currentMusicGroup === groupName) {
      if (this.enabled) {
        for (const a of this.activeLoops) {
          if (a.paused) a.play().catch(() => {});
        }
      }
      return;
    }

    this._stopActiveLoops();
    this.currentMusicGroup = groupName;
    this.activeLoops = audios;

    if (this.enabled) {
      for (const a of this.activeLoops) {
        a.play().catch(() => {});
      }
    }
  }

  _playOneShot(src, volume = 0.55) {
    if (!this.enabled || !src) return;
    const a = makeAudio(src, { loop: false, volume });
    a.play().catch(() => {});
  }

  playHome() {
    // Overlap both files in /soundtrack/home/
    this._startLoops("home", [this.homeMusic, this.homeBirds]);
  }

  playSelection() {
    this._startLoops("selection", [this.selectionBg]);
  }

  playGirlTheme(girlId) {
    const theme = this.girlThemes[girlId];
    if (!theme) return;
    this._startLoops(`girl:${girlId}`, [theme]);
    if (girlId === "ananya") {
      this._playOneShot(TRACKS.ananyaPaper, 0.45);
    }
  }

  playRohanIntro() {
    this._playOneShot(TRACKS.rohanIntro, 0.5);
  }

  playUiClick() {
    this._playOneShot(TRACKS.uiButton, 0.45);
  }

  playGirlSelectClick() {
    this._playOneShot(TRACKS.selectionClick, 0.52);
  }

  playDialogueSfx(quality) {
    const src = TRACKS.dialogue[quality];
    if (src) this._playOneShot(src, 0.5);
  }

  playMidtimeOnce() {
    if (this.midtimePlayed) return;
    this.midtimePlayed = true;
    this._playOneShot(TRACKS.midtime, 0.55);
  }

  resetMidtime() {
    this.midtimePlayed = false;
  }

  playEndResult(winner) {
    this._stopActiveLoops();
    this.currentMusicGroup = "end";
    if (winner === "player") {
      this._playOneShot(TRACKS.win, 0.6);
    } else if (winner === "rival") {
      this._playOneShot(TRACKS.lose, 0.6);
    } else {
      // Tie: play gentle win cue softly
      this._playOneShot(TRACKS.win, 0.42);
    }
  }
}

export const sound = new SoundManager();
