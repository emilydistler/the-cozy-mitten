/* =========================================================
   game.js — how the game WORKS
   (Who's at the Beach?: made from The Cozy Mitten's game.js.
    The mitten became a sandcastle and a red bucket, five beach animals
    were added, and the ending is new. Everything else works the same way, so some
    names in the code still say "mitten" or "tree": here "mitten" is the sandcastle
    and bucket, and "tree" is the rock.)

   You normally don't need to edit this file.
   All the words, animals, and answers live in content.json.

   The file is in sections:
     1. Settings and helpers
     2. Drawings (pictures made with SVG code)
     3. Sounds (footsteps, pops, the song) and the voices
     4. Showing things on screen (speech bubbles, buttons)
     5. The story itself (intro, each round, the ending)
     6. Starting the game
   ========================================================= */

/* ---------------------------------------------------------
   1. SETTINGS AND HELPERS
   --------------------------------------------------------- */

// The story text, loaded from content.json when the page opens.
let content = null;

// Is the voice turned on? (The 🗣️ button in the corner switches this.)
let soundOn = true;

// The last thing said before the buttons appeared, so 🔊 can repeat it.
let lastLines = [];
let currentAnimal = null;
let isSpeaking = false;
let softVoice = false; // true at bedtime: Pip talks more quietly and slowly

// For testing only: adding ?fast to the web address makes all the pauses short.
const SPEED = new URLSearchParams(location.search).has("fast") ? 0.1 : 1;
// For testing only: "showWhatMicHeard": true in content.json settings (or ?heard in the
// web address) shows what the microphone heard (all of Chrome's guesses) in a white box
// at the top of the screen.
const HEARD_IN_ADDRESS = new URLSearchParams(location.search).has("heard");
const heardLog = []; // every turn this game: which animal, and everything Chrome heard
function showHeard(heard) {
  if (!HEARD_IN_ADDRESS && !(content && content.settings && content.settings.showWhatMicHeard)) return;
  let box = document.getElementById("heard-box");
  if (!box) {
    box = document.createElement("div");
    box.id = "heard-box";
    box.title = "Click to copy everything the microphone heard this game";
    box.style.cssText = "position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;cursor:pointer;" +
      "background:#fff;border:2px solid #333;border-radius:8px;padding:6px 12px;font:18px sans-serif;max-width:90vw";
    // Click the box: copy the whole list of turns, so it can be pasted into a chat.
    box.addEventListener("click", async () => {
      const text = heardLog.join("\n") || "(nothing heard yet)";
      try { await navigator.clipboard.writeText(text); box.textContent = "Copied! (" + heardLog.length + " turns)"; }
      catch (e) { box.textContent = "Couldn't copy. Try again."; }
    });
    document.body.appendChild(box);
  }
  if (heard === null) { box.textContent = "Listening..."; return; }
  const who = currentAnimal ? currentAnimal.name : "Pip";
  const nothing = voiceHeard() ? "(a voice, but no words)" : "(nothing)";
  heardLog.push(who + ": " + (heard.length ? heard.join(" | ") : nothing));
  box.textContent = "Heard: " + (heard.length ? heard.join("  |  ") : nothing) + "   (click to copy all)";
}

// Grab the parts of the page we will change.
const el = {
  scene: document.getElementById("scene"),
  snow: document.getElementById("snow"),
  backdrop: document.getElementById("backdrop"),
  pip: document.getElementById("pip"),
  pipBubble: document.getElementById("pip-bubble"),
  animalBubble: document.getElementById("animal-bubble"),
  mittenArea: document.getElementById("mitten-area"),
  mitten: document.getElementById("mitten"),
  inside: document.getElementById("inside-animals"),
  onTop: document.getElementById("on-top"),
  visitor: document.getElementById("visitor"),
  bigTree: document.getElementById("big-tree"),
  peekClip: document.getElementById("peek-clip"),
  gnStars: document.getElementById("goodnight-stars"),
  theEnd: document.getElementById("the-end"),
  popped: document.getElementById("popped-animals"),
  campfire: document.getElementById("campfire"),
  choices: document.getElementById("choices"),
  startScreen: document.getElementById("start-screen"),
  startButton: document.getElementById("start-button"),
  loadMessage: document.getElementById("load-message"),
  repeatButton: document.getElementById("repeat-button"),
  soundButton: document.getElementById("sound-button"),
};

// Wait a number of milliseconds (1000 ms = 1 second).
// The grown-up's pause button stops the clock: waits don't count down while paused.
let paused = false;
function wait(ms) {
  return new Promise((resolve) => {
    let left = ms * SPEED;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      if (!paused) left -= now - last;
      last = now;
      if (left <= 0) resolve(); else setTimeout(tick, Math.min(50, Math.max(5, left)));
    };
    setTimeout(tick, Math.min(50, Math.max(5, left)));
  });
}

// Pick a random item from a list.
function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Mix up the order of a list (so the right answer isn't always first).
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A button in content.json can be "Text" or { "text": "...", "picture": "..." }.
// This turns both kinds into the same shape.
function toChoice(item, isCorrect) {
  if (typeof item === "string") return { text: item, picture: null, correct: isCorrect };
  return { text: item.text, say: item.say || null, picture: item.picture || null, prompt: item.prompt || null, correct: isCorrect };
}

/* ---------------------------------------------------------
   2. DRAWINGS
   Each drawing is a small piece of SVG code (a way to draw shapes).
   All animals are drawn on a 200 x 200 square.
   --------------------------------------------------------- */

const ART = {
  // Pip, the friendly sparrow
  pip: () => `
    <svg viewBox="0 0 200 200" aria-label="Pip the sparrow">
      <path d="M48 128 L8 150 L14 138 L4 132 L46 116 Z" fill="#7a5638"/>
      <ellipse cx="100" cy="128" rx="60" ry="50" fill="#b98a5e"/>
      <ellipse cx="114" cy="146" rx="36" ry="26" fill="#efe3cf"/>
      <g class="pip-head">
      <g class="pip-side">
      <circle cx="120" cy="80" r="38" fill="#a57148"/>
      <path d="M86 70 Q120 40 156 74 Q140 66 120 66 Q100 66 86 70 Z" fill="#7a5638"/>
      <ellipse cx="128" cy="94" rx="24" ry="17" fill="#d9d2c6"/>
      <path class="pip-side-mouth" d="M150 91 L168 92 L150 97 Z" fill="#c9574f"/>
      <path class="pip-side-jaw" d="M150 91 L174 92 L150 100 Z" fill="#4a3a30"/>
      <path d="M150 84 L174 92 L150 93 Z" fill="#4a3a30"/>
      <path d="M140 102 Q150 112 144 120 Q132 112 140 102 Z" fill="#3d3034"/>
      <g class="eye"><circle cx="136" cy="80" r="6" fill="#2b2b2b"/><circle cx="138" cy="78" r="2" fill="#fff"/></g>
      <path d="M118 76 Q132 72 146 78" stroke="#efe3cf" stroke-width="3" fill="none" stroke-linecap="round"/>
      </g>
      <g class="pip-front">
        <circle cx="118" cy="80" r="39" fill="#a57148"/>
        <path d="M80 73 Q84 41 118 41 Q152 41 156 73 Q138 60 118 63 Q98 60 80 73 Z" fill="#7a5638"/>
        <ellipse cx="97" cy="95" rx="16" ry="14" fill="#d9d2c6"/><ellipse cx="139" cy="95" rx="16" ry="14" fill="#d9d2c6"/>
        <path d="M109 113 Q118 109 127 113 Q126 122 118 124 Q110 122 109 113 Z" fill="#3d3034"/>
        <path d="M91 68 Q100 60 109 66 M127 66 Q136 60 145 68" stroke="#efe3cf" stroke-width="3" fill="none" stroke-linecap="round"/>
        <g class="eye"><circle cx="101" cy="79" r="6.5" fill="#2b2b2b"/><circle cx="103" cy="77" r="2.2" fill="#fff"/></g>
        <g class="eye"><circle cx="135" cy="79" r="6.5" fill="#2b2b2b"/><circle cx="137" cy="77" r="2.2" fill="#fff"/></g>
        <path class="pip-jaw" d="M107 90 L129 90 Q126 97 118 99 Q110 97 107 90 Z" fill="#5b473a"/>
        <ellipse class="pip-mouth" cx="118" cy="99" rx="11" ry="9" fill="#c9484f"/>
        <path d="M102 92 Q110 82 118 81 Q126 82 134 92 Q126 95 118 101 Q110 95 102 92 Z" fill="#4a3a30"/>
      </g>
      </g>
      <g class="pip-wing"><ellipse cx="82" cy="128" rx="36" ry="23" fill="#8a5f3c" transform="rotate(-18 82 128)"/>
        <path d="M58 124 Q80 116 104 120 M62 136 Q84 128 106 132" stroke="#5a3d26" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M66 118 L76 116 M82 114 L92 113" stroke="#efe3cf" stroke-width="3" stroke-linecap="round"/></g>
      <path d="M95 175 L92 192 M112 175 L115 192" stroke="#c98a5a" stroke-width="5" stroke-linecap="round"/>
    </svg>`,

  // The beach: a sandcastle on the left (animals go ON it) and a little red bucket on
  // the right (animals go IN it). flat = true after Dog squishes the castle flat.
  // The front of the bucket is drawn separately (windowBars), in front of the animals inside.
  castleAndBucket: (flat = false) => `
    <svg viewBox="0 0 340 240" aria-label="sandcastle and bucket">
      <ellipse cx="170" cy="222" rx="168" ry="14" fill="#e3c487"/>
      ${flat ? `
      <path d="M2 224 Q6 196 34 190 Q48 170 76 176 Q96 160 124 170 Q150 162 170 178 Q198 180 212 200 Q222 214 220 224 Z" fill="#eccf8f" stroke="#d9b36e" stroke-width="3"/>
      <path d="M24 212 Q60 198 110 196 Q160 198 200 212" stroke="#d9b36e" stroke-width="3" fill="none"/>
      <g fill="#eccf8f" stroke="#d9b36e" stroke-width="3" stroke-linejoin="round">
        <path d="M14 200 v-22 h7 v6 h7 v-6 h7 v6 h6 v16 Z" transform="rotate(-14 28 190)"/>
        <path d="M176 196 v-20 h7 v6 h7 v-6 h7 v20 Z" transform="rotate(18 186 186)"/>
        <rect x="88" y="208" width="44" height="14" rx="3"/>
        <path d="M232 222 v-14 h6 v4 h6 v-4 h6 v14 Z" transform="rotate(-8 240 214)"/>
        <rect x="58" y="160" width="20" height="16" rx="3" transform="rotate(20 68 168)"/>
        <rect x="150" y="160" width="18" height="16" rx="3" transform="rotate(-24 159 168)"/>
      </g>
      <path d="M96 222 V214 Q110 204 124 214 V222 Z" fill="#c9a060"/>
      <g fill="#e3c487"><ellipse cx="226" cy="224" rx="10" ry="4"/><ellipse cx="0" cy="224" rx="8" ry="4"/><circle cx="44" cy="214" r="4"/><circle cx="196" cy="214" r="5"/><circle cx="120" cy="186" r="4"/></g>
      <path d="M196 206 L214 170" stroke="#8a6a50" stroke-width="3"/><path d="M214 170 L238 172 L220 186 Z" fill="#e04848"/>
      <g fill="#f7b7c8"><path d="M30 218 q6 -10 12 0 z"/><path d="M160 214 q5 -8 10 0 z"/></g>
      <g fill="#fff3e0"><circle cx="70" cy="210" r="5"/><circle cx="146" cy="218" r="4"/></g>` : `
      <g fill="#eccf8f" stroke="#d9b36e" stroke-width="3" stroke-linejoin="round">
        <rect x="30" y="146" width="160" height="72" rx="4"/>
        <rect x="64" y="104" width="92" height="44"/>
        <rect x="26" y="102" width="38" height="116" rx="3"/>
        <rect x="156" y="102" width="38" height="116" rx="3"/>
        <rect x="88" y="58" width="44" height="48" rx="3"/>
        <path d="M26 102 v-10 h9 v10 h10 v-10 h9 v10 h10 v-10 h0"/>
        <path d="M156 102 v-10 h9 v10 h10 v-10 h9 v10 h10 v-10"/>
        <path d="M88 58 v-9 h9 v9 h8 v-9 h10 v9 h8 v-9 h9 v9"/>
      </g>
      <path d="M45 92 V50" stroke="#8a6a50" stroke-width="3"/><path d="M45 50 L72 58 L45 66 Z" fill="#e04848"/>
      <path d="M92 218 V190 Q110 168 128 190 V218 Z" fill="#c9a060"/>
      <g fill="#d9b36e"><rect x="38" y="120" width="12" height="16" rx="6"/><rect x="170" y="120" width="12" height="16" rx="6"/><rect x="104" y="72" width="12" height="16" rx="6"/></g>
      <path d="M30 170 H190" stroke="#d9b36e" stroke-width="3"/>
      <g fill="#f7b7c8"><path d="M54 214 q6 -10 12 0 z"/><path d="M150 200 q5 -8 10 0 z"/></g>
      <g fill="#fff3e0"><circle cx="70" cy="190" r="5"/><circle cx="160" cy="214" r="5"/></g>`}
      <path d="M232 132 Q272 70 312 132" stroke="#9e9e9e" stroke-width="4" fill="none"/>
      <ellipse cx="272" cy="132" rx="46" ry="11" fill="#9e2626"/>
      <path d="M318 220 L332 150" stroke="#2f80c0" stroke-width="6" stroke-linecap="round"/>
      <path d="M326 152 Q320 128 336 120 Q348 132 338 154 Z" fill="#3a95d6"/>
    </svg>`,

  // Drawn IN FRONT of the animals inside: the front of the little red bucket.
  windowBars: () => `
    <svg viewBox="0 0 340 240" aria-hidden="true">
      <path d="M226 132 L238 214 Q272 222 306 214 L318 132 Q272 146 226 132 Z" fill="#e04848"/>
      <path d="M229 152 Q272 166 315 152 L313 166 Q272 180 231 166 Z" fill="#c43636"/>
      <path d="M226 132 Q272 146 318 132" stroke="#f47c7c" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M272 184 l5 10 l11 1 l-8 7 l3 11 l-11 -6 l-11 6 l3 -11 l-8 -7 l11 -1 z" fill="#ffd95a"/>
      <path class="door-open" d="M0 0" style="display: none"/>
    </svg>`,

  // ----- Beach animals -----

  // Crab: red-orange, with eyes on stalks and two big claws
  crab: () => `
    <svg viewBox="0 0 200 200" aria-label="crab">
      <g stroke="#c43f28" stroke-width="7" stroke-linecap="round" fill="none">
        <path d="M52 150 Q28 160 22 180"/><path d="M56 162 Q38 176 36 192"/><path d="M148 150 Q172 160 178 180"/><path d="M144 162 Q162 176 164 192"/>
        <path d="M60 128 Q40 118 38 100"/><path d="M140 128 Q160 118 162 100"/>
      </g>
      <path d="M38 100 m-22 -6 a24 24 0 1 1 44 4 l-16 -2 l12 -14 a24 24 0 0 0 -40 12 z" fill="#e8553a"/>
      <path d="M162 100 m22 -6 a24 24 0 1 0 -44 4 l16 -2 l-12 -14 a24 24 0 0 1 40 12 z" fill="#e8553a"/>
      <ellipse cx="100" cy="142" rx="62" ry="38" fill="#e8553a"/>
      <ellipse cx="100" cy="132" rx="40" ry="16" fill="#f07b5f" opacity="0.6"/>
      <path d="M86 110 L80 76 M114 110 L120 76" stroke="#e8553a" stroke-width="8" stroke-linecap="round"/>
      <g class="eye"><circle cx="80" cy="70" r="13" fill="#fff"/><circle cx="82" cy="71" r="6" fill="#2b2b2b"/><circle cx="84" cy="68" r="2" fill="#fff"/></g>
      <g class="eye"><circle cx="120" cy="70" r="13" fill="#fff"/><circle cx="118" cy="71" r="6" fill="#2b2b2b"/><circle cx="120" cy="68" r="2" fill="#fff"/></g>
      <path class="nose" d="M84 146 Q100 160 116 146" stroke="#8e2a1a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="70" cy="142" r="7" fill="#f6a5a0" opacity="0.7"/><circle cx="130" cy="142" r="7" fill="#f6a5a0" opacity="0.7"/>
      <ellipse class="foot-a" cx="70" cy="182" rx="10" ry="5" fill="#c43f28"/>
      <ellipse class="foot-b" cx="130" cy="182" rx="10" ry="5" fill="#c43f28"/>
    </svg>`,

  // Starfish: a soft, chubby orange star with a happy face
  starfish: () => `
    <svg viewBox="0 0 200 200" aria-label="starfish">
      <path d="M87.7 49.0 Q100.0 20.0 112.3 49.0 Q124.7 78.0 156.1 80.8 Q187.5 83.6 163.7 104.3 Q139.9 125.0 147.0 155.7 Q154.1 186.4 127.0 170.2 Q100.0 154.0 73.0 170.2 Q45.9 186.4 53.0 155.7 Q60.1 125.0 36.3 104.3 Q12.5 83.6 43.9 80.8 Q75.3 78.0 87.7 49.0 Z" fill="#f2994a" stroke="#d77a2c" stroke-width="4" stroke-linejoin="round"/>
      <g fill="#ffc48a"><circle cx="100" cy="52" r="4"/><circle cx="150" cy="92" r="4"/><circle cx="136" cy="160" r="4"/><circle cx="64" cy="160" r="4"/><circle cx="50" cy="92" r="4"/><circle cx="100" cy="68" r="3"/><circle cx="134" cy="98" r="3"/><circle cx="66" cy="98" r="3"/></g>
      <g class="eye"><circle cx="86" cy="104" r="8" fill="#2b2b2b"/><circle cx="88" cy="101" r="2.5" fill="#fff"/></g>
      <g class="eye"><circle cx="114" cy="104" r="8" fill="#2b2b2b"/><circle cx="116" cy="101" r="2.5" fill="#fff"/></g>
      <path class="nose" d="M88 122 Q100 134 112 122" stroke="#9a4a14" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <circle cx="74" cy="120" r="7" fill="#f47a7a" opacity="0.55"/><circle cx="126" cy="120" r="7" fill="#f47a7a" opacity="0.55"/>
      <ellipse class="foot-a" cx="60" cy="176" rx="1" ry="1" fill="none"/><ellipse class="foot-b" cx="140" cy="176" rx="1" ry="1" fill="none"/>
    </svg>`,

  // Turtle: a green shell with a friendly head peeking up over the front
  turtle: () => `
    <svg viewBox="0 0 200 200" aria-label="turtle">
      <ellipse class="foot-a" cx="46" cy="184" rx="20" ry="11" fill="#9ccc65"/>
      <ellipse class="foot-b" cx="154" cy="184" rx="20" ry="11" fill="#9ccc65"/>
      <path d="M18 176 Q22 92 100 88 Q178 92 182 176 Z" fill="#4f8f4a"/>
      <g fill="#6aab5c" stroke="#3f7a3b" stroke-width="3"><path d="M78 118 L100 106 L122 118 L122 142 L100 154 L78 142 Z"/><path d="M38 150 L52 124 L74 130 L74 154 L58 170 L36 168 Z"/><path d="M162 150 L148 124 L126 130 L126 154 L142 170 L164 168 Z"/><path d="M80 160 L100 158 L120 160 L118 176 L82 176 Z"/></g>
      <rect x="14" y="170" width="172" height="12" rx="6" fill="#3f7a3b"/>
      <path d="M78 104 Q76 66 100 58 Q124 66 122 104 Z" fill="#9ccc65"/>
      <circle cx="100" cy="56" r="32" fill="#9ccc65"/>
      <g class="eye"><circle cx="88" cy="50" r="7" fill="#2b2b2b"/><circle cx="90" cy="48" r="2.2" fill="#fff"/></g>
      <g class="eye"><circle cx="112" cy="50" r="7" fill="#2b2b2b"/><circle cx="114" cy="48" r="2.2" fill="#fff"/></g>
      <path class="nose" d="M88 68 Q100 78 112 68" stroke="#3f6e2c" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="78" cy="64" r="6" fill="#f2a5a0" opacity="0.6"/><circle cx="122" cy="64" r="6" fill="#f2a5a0" opacity="0.6"/>
    </svg>`,

  // Turtle from the side, low to the ground, facing left: for crawling out from behind the rock.
  turtleSide: () => `
    <svg viewBox="0 0 200 200" aria-label="turtle">
      <path d="M172 178 L194 186 L172 188 Z" fill="#9ccc65"/>
      <ellipse class="foot-b" cx="150" cy="188" rx="16" ry="9" fill="#8bbd57"/>
      <ellipse class="foot-b" cx="70" cy="189" rx="16" ry="9" fill="#8bbd57"/>
      <path d="M54 176 Q34 172 24 160" stroke="#9ccc65" stroke-width="20" fill="none" stroke-linecap="round"/>
      <circle cx="24" cy="152" r="20" fill="#9ccc65"/>
      <g class="eye"><circle cx="17" cy="147" r="5.5" fill="#2b2b2b"/><circle cx="15.5" cy="145.5" r="1.8" fill="#fff"/></g>
      <path class="nose" d="M8 160 Q14 166 22 162" stroke="#3f6e2c" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="30" cy="160" r="4.5" fill="#f2a5a0" opacity="0.6"/>
      <path d="M44 182 Q50 122 110 120 Q170 122 178 182 Z" fill="#4f8f4a"/>
      <g fill="#6aab5c" stroke="#3f7a3b" stroke-width="3"><path d="M92 134 L110 126 L128 134 L128 154 L110 162 L92 154 Z"/><path d="M60 170 L68 146 L88 150 L88 170 Z"/><path d="M132 150 L152 146 L162 170 L132 170 Z"/></g>
      <rect x="40" y="176" width="142" height="10" rx="5" fill="#3f7a3b"/>
      <ellipse class="foot-a" cx="58" cy="192" rx="17" ry="8" fill="#9ccc65"/>
      <ellipse class="foot-a" cx="160" cy="192" rx="17" ry="8" fill="#9ccc65"/>
    </svg>`,

  // Bird: a white seagull with gray wings and a yellow beak
  bird: () => `
    <svg viewBox="0 0 200 200" aria-label="bird">
      <path d="M88 180 L84 196 M112 180 L116 196" stroke="#f2994a" stroke-width="6" stroke-linecap="round"/>
      <path d="M76 196 H92 M108 196 H124" stroke="#f2994a" stroke-width="6" stroke-linecap="round"/>
      <path d="M150 150 L186 166 L152 170 Z" fill="#b0bec5" stroke="#8a9aa4" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="100" cy="138" rx="54" ry="44" fill="#ffffff" stroke="#9aa5ad" stroke-width="3"/>
      <path class="wing wing-l" d="M46 126 Q30 150 52 172 Q72 162 74 132 Z" fill="#b0bec5" stroke="#8a9aa4" stroke-width="3"/>
      <path class="wing wing-r" d="M154 126 Q170 150 148 172 Q128 162 126 132 Z" fill="#b0bec5" stroke="#8a9aa4" stroke-width="3"/>
      <circle cx="100" cy="74" r="36" fill="#ffffff" stroke="#9aa5ad" stroke-width="3"/>
      <g class="eye"><circle cx="86" cy="68" r="6.5" fill="#2b2b2b"/><circle cx="88" cy="66" r="2" fill="#fff"/></g>
      <g class="eye"><circle cx="114" cy="68" r="6.5" fill="#2b2b2b"/><circle cx="116" cy="66" r="2" fill="#fff"/></g>
      <path class="bird-jaw" d="M91 84 L109 84 L100 102 Z" fill="#f0b02c" stroke="#e0a21c" stroke-width="2.5" stroke-linejoin="round"/>
      <ellipse class="bird-mouth" cx="100" cy="95" rx="7.5" ry="10" fill="#c9484f"/>
      <g class="bird-beak"><path class="nose" d="M88 82 L100 80 L112 82 L100 104 Z" fill="#ffc83d" stroke="#e0a21c" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="100" cy="98" r="2.5" fill="#e0592c"/></g>
      <ellipse class="foot-a" cx="84" cy="196" rx="1" ry="1" fill="none"/><ellipse class="foot-b" cx="116" cy="196" rx="1" ry="1" fill="none"/>
    </svg>`,

  // Dog: a big, golden, happy dog with floppy ears and a pink tongue
  dog: () => `
    <svg viewBox="0 0 200 200" aria-label="dog">
      <path d="M148 168 Q190 150 182 112" stroke="#e6b26a" stroke-width="14" fill="none" stroke-linecap="round"/>
      <ellipse cx="100" cy="160" rx="56" ry="38" fill="#e6b26a"/>
      <ellipse cx="100" cy="166" rx="28" ry="26" fill="#f6dcae"/>
      <ellipse cx="52" cy="92" rx="18" ry="38" fill="#b97a3a" transform="rotate(18 52 92)"/>
      <ellipse cx="148" cy="92" rx="18" ry="38" fill="#b97a3a" transform="rotate(-18 148 92)"/>
      <circle cx="100" cy="80" r="48" fill="#e6b26a"/>
      <ellipse cx="100" cy="104" rx="28" ry="20" fill="#f6dcae"/>
      <g class="eye"><circle cx="82" cy="74" r="7" fill="#2b2b2b"/><circle cx="84" cy="72" r="2.2" fill="#fff"/></g>
      <g class="eye"><circle cx="118" cy="74" r="7" fill="#2b2b2b"/><circle cx="120" cy="72" r="2.2" fill="#fff"/></g>
      <ellipse class="nose" cx="100" cy="94" rx="10" ry="7" fill="#3a2a22"/>
      <path d="M90 106 Q100 114 110 106" stroke="#7a4e2e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M94 110 Q94 128 100 128 Q106 128 106 110 Z" fill="#f47a8a"/>
      <path d="M62 120 Q100 142 138 120" stroke="#e04848" stroke-width="9" fill="none" stroke-linecap="round"/>
      <circle cx="100" cy="137" r="6" fill="#ffd95a" stroke="#d9a520" stroke-width="2"/>
      <path d="M100 140 Q118 176 150 186 Q176 194 190 190" stroke="#2f80c0" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="192" cy="184" rx="7" ry="10" fill="none" stroke="#2f80c0" stroke-width="5" transform="rotate(30 192 184)"/>
      <ellipse class="foot-a" cx="74" cy="194" rx="17" ry="7" fill="#c9924e"/>
      <ellipse class="foot-b" cx="126" cy="194" rx="17" ry="7" fill="#c9924e"/>
    </svg>`,

  // Dog after his big jump: SPLAT! Belly down, legs and paws sticking out to the sides.
  dogSplat: () => `
    <svg viewBox="0 0 200 200" aria-label="dog, splat">
      <path d="M150 150 Q182 128 176 98" stroke="#e6b26a" stroke-width="13" fill="none" stroke-linecap="round"/>
      <g fill="#e6b26a">
        <rect x="6" y="160" width="70" height="20" rx="10" transform="rotate(12 40 170)"/>
        <rect x="124" y="160" width="70" height="20" rx="10" transform="rotate(-12 160 170)"/>
        <rect x="4" y="136" width="66" height="19" rx="9.5" transform="rotate(-10 37 145)"/>
        <rect x="130" y="136" width="66" height="19" rx="9.5" transform="rotate(10 163 145)"/>
      </g>
      <g fill="#c9924e"><ellipse cx="10" cy="174" rx="12" ry="9"/><ellipse cx="190" cy="174" rx="12" ry="9"/><ellipse cx="8" cy="148" rx="11" ry="8"/><ellipse cx="192" cy="148" rx="11" ry="8"/></g>
      <ellipse cx="100" cy="158" rx="62" ry="28" fill="#e6b26a"/>
      <ellipse cx="40" cy="104" rx="15" ry="32" fill="#b97a3a" transform="rotate(60 40 104)"/>
      <ellipse cx="160" cy="104" rx="15" ry="32" fill="#b97a3a" transform="rotate(-60 160 104)"/>
      <circle cx="100" cy="104" r="44" fill="#e6b26a"/>
      <ellipse cx="100" cy="126" rx="26" ry="18" fill="#f6dcae"/>
      <path d="M72 90 L90 83 M128 90 L110 83" stroke="#7a4e2e" stroke-width="4" stroke-linecap="round"/>
      <g class="eye"><circle cx="82" cy="98" r="7" fill="#2b2b2b"/><circle cx="84" cy="96" r="2.2" fill="#fff"/></g>
      <g class="eye"><circle cx="118" cy="98" r="7" fill="#2b2b2b"/><circle cx="120" cy="96" r="2.2" fill="#fff"/></g>
      <ellipse class="nose" cx="100" cy="116" rx="9" ry="6.5" fill="#3a2a22"/>
      <path d="M86 134 Q93 128 100 134 Q107 140 114 134" stroke="#7a4e2e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M66 142 Q100 160 134 142" stroke="#e04848" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M118 152 Q150 182 176 190 Q190 194 198 190" stroke="#2f80c0" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="72" cy="114" r="6" fill="#f2a5a0" opacity="0.6"/><circle cx="128" cy="114" r="6" fill="#f2a5a0" opacity="0.6"/>
    </svg>`,

  // Dog's owner: a kid in a sun hat and a striped shirt, holding nothing (Dog got loose!)
  kid: (worried = false) => `
    <svg viewBox="0 0 200 200" aria-label="kid">
      <rect x="78" y="164" width="16" height="30" rx="7" fill="#8d5a3b"/><rect x="106" y="164" width="16" height="30" rx="7" fill="#8d5a3b"/>
      <ellipse class="foot-a" cx="84" cy="194" rx="14" ry="6" fill="#3a95d6"/><ellipse class="foot-b" cx="116" cy="194" rx="14" ry="6" fill="#3a95d6"/>
      <path d="M70 146 H130 L134 172 H66 Z" fill="#2f80c0"/>
      <path d="M68 104 Q100 92 132 104 L136 150 H64 Z" fill="#ffd95a"/>
      <g fill="#f29b4a"><rect x="66" y="116" width="68" height="7"/><rect x="65" y="132" width="70" height="7"/></g>
      <path d="M68 108 Q50 122 52 150" stroke="#8d5a3b" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M132 108 Q150 122 148 150" stroke="#8d5a3b" stroke-width="13" fill="none" stroke-linecap="round"/>
      <circle cx="100" cy="66" r="34" fill="#8d5a3b"/>
      <g fill="#1f1a17"><circle cx="70" cy="58" r="9"/><circle cx="130" cy="58" r="9"/><circle cx="74" cy="72" r="7"/><circle cx="126" cy="72" r="7"/><circle cx="80" cy="46" r="10"/><circle cx="120" cy="46" r="10"/><circle cx="100" cy="42" r="11"/></g>
      <ellipse cx="100" cy="40" rx="52" ry="10" fill="#f6e3b4"/>
      <path d="M74 40 Q76 14 100 14 Q124 14 126 40 Z" fill="#f6e3b4"/>
      <rect x="75" y="32" width="50" height="7" fill="#e04848"/>
      <g class="eye"><circle cx="88" cy="68" r="4.5" fill="#2b2b2b"/></g>
      <g class="eye"><circle cx="112" cy="68" r="4.5" fill="#2b2b2b"/></g>
      ${worried === "oops" ? `<path d="M80 58 Q86 52 93 56 M120 58 Q114 52 107 56" stroke="#1f1a17" stroke-width="3" fill="none" stroke-linecap="round"/>
      <ellipse class="nose" cx="100" cy="86" rx="5" ry="6" fill="#4a2a1a"/>`
      : worried ? `<path d="M80 61 L92 56 M120 61 L108 56" stroke="#1f1a17" stroke-width="3" stroke-linecap="round"/>
      <path class="nose" d="M90 86 Q95 81 100 86 Q105 91 110 86" stroke="#4a2a1a" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
      : `<path class="nose" d="M90 82 Q100 90 110 82" stroke="#4a2a1a" stroke-width="3.5" fill="none" stroke-linecap="round"/>`}
      <circle cx="80" cy="79" r="5" fill="#c8655a" opacity="0.5"/><circle cx="120" cy="79" r="5" fill="#c8655a" opacity="0.5"/>
    </svg>`,

  // Sam's own little bucket: yellow with a blue handle (the red one is full of animals!)
  kidBucket: () => `
    <svg viewBox="0 0 100 110" aria-label="yellow bucket">
      <path d="M16 34 Q50 -8 84 34" stroke="#2f80c0" stroke-width="5" fill="none"/>
      <path d="M12 34 L22 104 Q50 112 78 104 L88 34 Q50 46 12 34 Z" fill="#ffd95a" stroke="#e0b030" stroke-width="3"/>
      <ellipse cx="50" cy="34" rx="38" ry="9" fill="#e9b93a"/>
      <path d="M15 54 Q50 66 85 54" stroke="#2f80c0" stroke-width="6" fill="none"/>
      <ellipse class="sand-fill" cx="50" cy="36" rx="34" ry="7" fill="#e3c487" opacity="0"/>
    </svg>`,

  // The new sandcastle: the shape of Sam's upside-down bucket, with ridges, shells and a blue flag.
  newCastle: () => `
    <svg viewBox="0 0 100 120" aria-label="new sandcastle">
      <path d="M22 112 L32 42 Q50 36 68 42 L78 112 Q50 120 22 112 Z" fill="#eccf8f" stroke="#d9b36e" stroke-width="3"/>
      <path d="M25 92 Q50 100 75 92" stroke="#d9b36e" stroke-width="3" fill="none"/>
      <path d="M28 66 Q50 74 72 66" stroke="#d9b36e" stroke-width="3" fill="none"/>
      <path d="M44 112 V96 Q50 88 56 96 V112 Z" fill="#c9a060"/>
      <path d="M50 40 V8" stroke="#8a6a50" stroke-width="2.5"/><path d="M50 8 L70 14 L50 20 Z" fill="#2f80c0"/>
      <g fill="#f7b7c8"><path d="M30 84 q5 -9 10 0 z"/><path d="M58 56 q5 -9 10 0 z"/></g>
      <g fill="#fff3e0"><circle cx="64" cy="82" r="4"/><circle cx="38" cy="58" r="3.5"/></g>
    </svg>`,

  // Button pictures for the new castle: ON the rock, or IN the water
  onRock: () => `
    <svg viewBox="0 0 120 100" aria-label="on the rock">
      <path d="M4 96 Q2 56 18 50 Q60 44 102 48 Q118 56 116 96 Z" fill="#9aa3ab"/>
      <path d="M18 50 Q60 44 102 48 Q106 52 104 56 Q60 50 16 56 Z" fill="#b8c0c6"/>
      <path d="M44 46 L50 10 Q60 6 70 10 L76 46 Q60 50 44 46 Z" fill="#eccf8f" stroke="#d9b36e" stroke-width="2.5"/>
      <path d="M60 10 V-4" stroke="#8a6a50" stroke-width="2"/><path d="M60 -4 L72 0 L60 4 Z" fill="#2f80c0"/>
    </svg>`,
  inWater: () => `
    <svg viewBox="0 0 120 100" aria-label="in the water">
      <rect x="0" y="40" width="120" height="60" rx="8" fill="#4fb3d9"/>
      <path d="M44 66 L50 30 Q60 26 70 30 L76 66 Q60 70 44 66 Z" fill="#eccf8f" stroke="#d9b36e" stroke-width="2.5"/>
      <path d="M0 62 q15 -10 30 0 q15 10 30 0 q15 -10 30 0 q15 10 30 0 V100 H0 Z" fill="#4fb3d9" opacity="0.9"/>
      <path d="M0 62 q15 -10 30 0 q15 10 30 0 q15 -10 30 0 q15 10 30 0" stroke="#ffffff" stroke-width="4" fill="none"/>
    </svg>`,

  // A simple round animal, used when content.json names an art we haven't drawn.
  generic: (color) => `
    <svg viewBox="0 0 200 200" aria-label="animal">
      <circle cx="68" cy="62" r="18" fill="${color}"/>
      <circle cx="132" cy="62" r="18" fill="${color}"/>
      <ellipse class="foot-a" cx="72" cy="192" rx="18" ry="8" fill="${color}"/>
      <ellipse class="foot-b" cx="128" cy="192" rx="18" ry="8" fill="${color}"/>
      <ellipse cx="100" cy="155" rx="58" ry="40" fill="${color}"/>
      <circle cx="100" cy="102" r="45" fill="${color}"/>
      <circle class="eye" cx="84" cy="96" r="5.5" fill="#2e2e2e"/>
      <circle class="eye" cx="116" cy="96" r="5.5" fill="#2e2e2e"/>
      <ellipse cx="100" cy="112" rx="7" ry="5" fill="#3a2e2a"/>
      <path d="M92 121 Q100 127 108 121" stroke="#3a2e2a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    </svg>`,

  // The big beach rock the animals hide behind
  bigTree: () => `
    <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMax meet">
      <!-- An invisible "trunk" at the rock's left side: animals peek out from here. -->
      <rect class="trunk" x="14" y="300" width="20" height="100" fill="none"/>
      <ellipse cx="100" cy="392" rx="100" ry="10" fill="#e3c487"/>
      <g class="tier tier-bottom">
        <path d="M2 396 Q0 344 22 334 Q60 326 100 326 Q140 326 178 332 Q200 342 198 396 Z" fill="#9aa3ab"/>
        <path d="M22 334 Q60 326 100 326 Q140 326 178 332 Q182 338 180 342 Q100 334 22 344 Q16 340 22 334 Z" fill="#b8c0c6"/>
        <path d="M40 370 Q70 362 90 374 M120 360 Q150 354 168 366" stroke="#7f8890" stroke-width="4" fill="none" stroke-linecap="round"/>
        <g fill="#7f8890" opacity="0.5"><circle cx="60" cy="356" r="6"/><circle cx="150" cy="382" r="7"/></g>
      </g>
      <g class="tier tier-middle"><path d="M170 396 Q160 360 176 330 M180 396 Q186 366 170 346" stroke="#4f9a5a" stroke-width="7" fill="none" stroke-linecap="round"/></g>
      <g class="tier tier-top"><path d="M150 330 q10 -18 20 0 q-10 5 -20 0 z" fill="#f7b7c8" stroke="#e08aa0" stroke-width="2"/></g>
    </svg>`,

  // The beach: sky, puffy clouds, the blue sea with little waves, foam, and warm sand
  backdrop: () => `
    <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice">
      <g fill="#ffffff" opacity="0.9">
        <ellipse cx="380" cy="120" rx="60" ry="20"/><ellipse cx="410" cy="105" rx="34" ry="22"/>
        <ellipse cx="120" cy="170" rx="56" ry="18"/><ellipse cx="146" cy="156" rx="30" ry="20"/>
        <ellipse cx="640" cy="90" rx="50" ry="16"/><ellipse cx="664" cy="78" rx="28" ry="18"/>
      </g>
      <rect x="0" y="330" width="1000" height="140" fill="#4fb3d9"/>
      <rect x="0" y="330" width="1000" height="10" fill="#7fcbe6"/>
      <g class="waves" stroke="#9fdcf0" stroke-width="4" fill="none" stroke-linecap="round">
        <path d="M60 370 q15 -10 30 0 q15 10 30 0"/><path d="M300 360 q15 -10 30 0 q15 10 30 0"/><path d="M560 380 q15 -10 30 0 q15 10 30 0"/><path d="M820 365 q15 -10 30 0 q15 10 30 0"/>
        <path d="M180 410 q15 -10 30 0 q15 10 30 0"/><path d="M440 420 q15 -10 30 0 q15 10 30 0"/><path d="M700 405 q15 -10 30 0 q15 10 30 0"/><path d="M920 425 q15 -10 30 0 q15 10 30 0"/>
      </g>
      <path d="M0 462 L1000 462 L1000 600 L0 600 Z" fill="#f3dca6"/>
      <path class="wet-sand" d="M0 462 L1000 462 L1000 490 Q500 500 0 490 Z" fill="#e2c486"/>
      <path class="foam" d="M0 452 Q40 438 80 452 Q120 466 160 452 Q200 438 240 452 Q280 466 320 452 Q360 438 400 452 Q440 466 480 452 Q520 438 560 452 Q600 466 640 452 Q680 438 720 452 Q760 466 800 452 Q840 438 880 452 Q920 466 960 452 Q980 445 1000 450 L1000 472 L0 472 Z" fill="#ffffff" opacity="0.9"/>
      <path d="M0 520 Q300 500 600 516 Q820 528 1000 510 L1000 600 L0 600 Z" fill="#efd398"/>
      <g fill="#f7b7c8"><path d="M520 540 q8 -14 16 0 z"/><path d="M880 500 q7 -12 14 0 z"/></g>
      <g fill="#fff3e0"><circle cx="460" cy="500" r="6"/><circle cx="760" cy="550" r="5"/></g>
    </svg>`,
};


/* ---------- THE NEW LOOK: painted 3D pictures (in the art folder) replace the drawings above ---------- */
ART.crab = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.037" aria-label="crab"><image class="foot-a" href="art/crab-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/crab-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image href="art/crab.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/crab-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.starfish = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.055" aria-label="starfish"><image href="art/starfish.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/starfish-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.turtle = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.06" aria-label="turtle"><image href="art/turtle.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/turtle-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/turtle-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/turtle-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.turtleSide = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0" aria-label="turtleSide"><image href="art/turtleSide.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/turtleSide-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/turtleSide-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/turtleSide-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.bird = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.149" aria-label="bird"><image href="art/bird.webp" x="-12" y="-12" width="224" height="224"/><image class="wing-a" href="art/bird-wing-a.webp" x="-12" y="-12" width="224" height="224"/><image class="wing-b" href="art/bird-wing-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/bird-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="beak" href="art/bird-beak.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.dog = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.123" aria-label="dog"><image href="art/dog.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/dog-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/dog-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/dog-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.dogSplat = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0" aria-label="dogSplat"><image href="art/dogSplat.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/dogSplat-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.kid = (mood) => mood === "oops" ? `<svg viewBox="0 0 200 200" class="painted" data-gap="0.21" aria-label="kid"><image href="art/kid-oops.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/kid-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/kid-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/kid-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>` : mood ? `<svg viewBox="0 0 200 200" class="painted" data-gap="0.21" aria-label="kid"><image href="art/kid-worried.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/kid-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/kid-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/kid-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>` : `<svg viewBox="0 0 200 200" class="painted" data-gap="0.21" aria-label="kid"><image href="art/kid.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/kid-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/kid-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/kid-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.pip = () => `<svg viewBox="0 0 200 200" class="painted" aria-label="Pip the sparrow"><image href="art/pip-body.webp" x="-12" y="-12" width="224" height="224"/><g class="pip-head"><g class="look look-side"><image href="art/pip.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/pip-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="beak" href="art/pip-beak.webp" x="-12" y="-12" width="224" height="224"/></g><g class="look look-mid" transform="translate(3 -5)"><image href="art/pip-mid.webp" x="-12" y="-12" width="224" height="224"/></g><g class="look look-front" transform="translate(3 -5)"><image href="art/pip-front.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/pip-front-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="beak" href="art/pip-front-beak.webp" x="-12" y="-12" width="224" height="224"/></g></g><image class="pip-wing" href="art/pip-wing.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.castleAndBucket = (flat) => flat ? `<svg viewBox="0 0 340 240" class="painted" aria-label="sandcastle and bucket"><image href="art/flat.webp" x="0" y="0" width="340" height="240"/><image href="art/bucket.webp" x="0" y="0" width="340" height="240"/></svg>` : `<svg viewBox="0 0 340 240" class="painted" aria-label="sandcastle and bucket"><image href="art/castle.webp" x="0" y="0" width="340" height="240"/><image href="art/bucket.webp" x="0" y="0" width="340" height="240"/></svg>`;
ART.windowBars = () => `<svg viewBox="0 0 340 240" class="painted" aria-label=""><image href="art/bucket-front.webp" x="0" y="0" width="340" height="240"/></svg>`;
ART.kidBucket = () => `<svg viewBox="0 0 100 110" class="painted" aria-label="yellow bucket"><image href="art/pail.webp" x="-5" y="0" width="110" height="110"/><image class="sand-fill" href="art/pail-full.webp" x="-5" y="0" width="110" height="110" opacity="0"/></svg>`;
// The castle when it is built IN the water: the sea comes up in front of it. Above the waterline it looks
// as always; below, you only see it faintly through the water. "sink" moves it down (see style.css).
ART.castleInSea = () => {
  const castle = `<g class="sink"><image href="art/newcastle.webp" x="-10" y="0" width="120" height="120"/></g>`;
  const line = "M6 99 Q50 107 94 99"; // where the water meets the sand, in front of the round castle
  return `<svg viewBox="0 0 100 120" class="painted" aria-label="sandcastle in the water"><defs>
    <clipPath id="sea-up"><path d="M-30 -40 H130 V99 H94 Q50 107 6 99 H-30 Z"/></clipPath>
    <linearGradient id="sea-fade" x1="0" y1="96" x2="0" y2="130" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity="0.34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="sea-down" maskUnits="userSpaceOnUse" x="-30" y="90" width="160" height="60"><path d="M-30 99 H6 Q50 107 94 99 H130 V150 H-30 Z" fill="url(#sea-fade)"/></mask></defs>
    <g mask="url(#sea-down)">${castle}</g><g clip-path="url(#sea-up)">${castle}</g>
    <g class="sea-rings" fill="none" stroke="#fff" stroke-linecap="round">
      <path d="${line}" stroke-width="2.2" opacity="0.85"/><path d="M0 104 Q50 113 100 104" stroke-width="1.5" opacity="0.5"/><path d="M16 112 Q50 118 84 112" stroke-width="1.2" opacity="0.35"/></g></svg>`;
};
ART.newCastle = () => `<svg viewBox="0 0 100 120" class="painted" aria-label="new sandcastle"><image href="art/newcastle.webp" x="-10" y="0" width="120" height="120"/></svg>`;
ART.bigTree = () => `<svg viewBox="0 0 200 400" class="painted" preserveAspectRatio="xMidYMax meet">
      <rect class="trunk" x="14" y="300" width="20" height="100" fill="none"/>
      <g class="tier tier-bottom"><path d="M2 396 V326 H198 V396 Z" fill="none"/><image href="art/rock.webp" x="-12" y="294" width="224" height="112"/></g>
    </svg>`;
ART.onRock = () => `<svg viewBox="0 -4 120 104" class="painted" aria-label="on the rock"><image href="art/rock.webp" x="-7" y="33" width="134" height="67"/><image href="art/newcastle.webp" x="32" y="-1" width="58" height="58"/></svg>`;
ART.inWater = () => `<svg viewBox="0 0 120 100" aria-label="in the water"><defs><linearGradient id="iw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f94d6"/><stop offset="1" stop-color="#6fdcd8"/></linearGradient><linearGradient id="iw2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fcadc" stop-opacity=".82"/><stop offset="1" stop-color="#8fe8dc" stop-opacity=".95"/></linearGradient><clipPath id="iwc"><rect y="34" width="120" height="66" rx="9"/></clipPath></defs>
      <rect y="34" width="120" height="66" rx="9" fill="url(#iw)"/><image href="art/newcastle.webp" x="27" y="4" width="70" height="70"/><g clip-path="url(#iwc)"><path d="M0 62 q15 -9 30 0 q15 9 30 0 q15 -9 30 0 q15 9 30 0 V100 H0 Z" fill="url(#iw2)"/><path d="M0 62 q15 -9 30 0 q15 9 30 0 q15 -9 30 0 q15 9 30 0" stroke="#fff" stroke-width="4" fill="none"/><image href="art/foam.webp" x="-20" y="72" width="240" height="18" opacity=".9"/></g></svg>`;
ART.backdrop = () => `<svg viewBox="0 0 1000 600" class="painted" preserveAspectRatio="xMidYMax slice"><image href="art/land.webp" x="0" y="0" width="1000" height="600"/><image class="evening" href="art/land-sunset.webp" x="0" y="0" width="1000" height="600"/><image class="foam" href="art/foam.webp" x="-10" y="434" width="1020" height="76.5"/></svg>`;
ART.frontLayer = () => `<svg viewBox="0 0 1000 600" class="painted" preserveAspectRatio="xMidYMax slice"><image href="art/front.webp" x="0" y="0" width="1000" height="600"/><image class="evening" href="art/front-sunset.webp" x="0" y="0" width="1000" height="600"/></svg>`;
ART.dogRun = () => `<svg viewBox="0 0 200 200" class="painted" aria-label="dog running"><image class="run-frame" href="art/dogrun-0.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.520s"/><image class="run-frame" href="art/dogrun-1.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.455s"/><image class="run-frame" href="art/dogrun-2.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.390s"/><image class="run-frame" href="art/dogrun-3.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.325s"/><image class="run-frame" href="art/dogrun-4.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.260s"/><image class="run-frame" href="art/dogrun-5.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.195s"/><image class="run-frame" href="art/dogrun-6.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.130s"/><image class="run-frame" href="art/dogrun-7.webp" x="-72" y="-12" width="300" height="224" style="animation-delay: -0.065s"/></svg>`;
ART.dogLeap = () => `<svg viewBox="0 0 200 200" class="painted" aria-label="dog leaping"><image href="art/dogrun-leap.webp" x="-72" y="-12" width="300" height="224"/></svg>`;

// Get every picture ready while the start screen shows, so nobody appears late.
const PICTURES = ["bird", "bird-beak", "bird-eyes", "bird-wing-a", "bird-wing-b", "bucket", "bucket-front", "castle", "crab", "crab-eyes", "crab-foot-a", "crab-foot-b", "dog", "dog-eyes", "dog-foot-a", "dog-foot-b", "dogSplat", "dogSplat-eyes", "dogrun-0", "dogrun-1", "dogrun-2", "dogrun-3", "dogrun-4", "dogrun-5", "dogrun-6", "dogrun-7", "dogrun-leap", "flat", "foam", "front", "front-sunset", "kid", "kid-eyes", "kid-foot-a", "kid-foot-b", "kid-oops", "kid-worried", "land", "land-sunset", "newcastle", "pail", "pail-full", "perch", "pip", "pip-beak", "pip-body", "pip-eyes", "pip-front", "pip-front-beak", "pip-front-eyes", "pip-mid", "pip-wing", "rock", "sand", "sky", "sky-sunset", "starfish", "starfish-eyes", "turtle", "turtle-eyes", "turtle-foot-a", "turtle-foot-b", "turtleSide", "turtleSide-eyes", "turtleSide-foot-a", "turtleSide-foot-b"];
const picturesReady = Promise.all(PICTURES.map((name) => new Promise((done) => {
  const picture = new Image();
  picture.onload = picture.onerror = done;
  picture.src = `art/${name}.webp`;
  (window.keepPictures ||= []).push(picture);
})));

function animalArt(animal) {
  const draw = ART[animal.art];
  if (draw && ["crab", "starfish", "turtle", "bird", "dog"].includes(animal.art)) return draw();
  return ART.generic(animal.color || "#c9a27e");
}

// Get a small picture for a button.
function buttonPicture(name) {
  if (name === "in" || name === "on") return inOnPicture(name);
  if (ART[name]) return ART[name]();
  return "";
}

// The "In the mitten!" / "On the mitten!" button pictures: the game's own mitten, lying on
// its side, with the animal we're asking about peeking out of the opening (IN) or sitting
// on top (ON). Without an animal, a yellow ball is used instead.
let pictureCount = 0;
function inOnPicture(kind) {
  const mitten = ART.castleAndBucket().replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const name = currentAnimal && ART[currentAnimal.art] ? currentAnimal.art : null;
  const animalAt = (x, y, size) =>
    name ? ART[name]().replace("<svg ", `<svg x="${x}" y="${y}" width="${size}" height="${size}" `)
         : `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 4}" fill="#f2c14e"/>`;
  const bucketFront = ART.windowBars().replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  if (kind === "in") {
    const eyesAt = name && ANIMAL_SIZES[name] ? ANIMAL_SIZES[name].face : 0.4;
    return `<svg viewBox="208 40 136 186" aria-label="in the bucket">${mitten}${animalAt(232, 135 - eyesAt * 80, 80)}${bucketFront}</svg>`;
  }
  return `<svg viewBox="2 -40 210 266" aria-label="on the sandcastle">${mitten}${animalAt(70, -34, 88)}</svg>`;
}

/* ---------------------------------------------------------
   3. SOUNDS AND VOICE
   Sounds are made by the browser (no sound files needed).
   --------------------------------------------------------- */

let audio = null; // created after the first tap (browsers require a tap first)

// Play one soft musical note. freq = pitch in Hz, start/length in seconds.
function playNote(freq, start, length, type = "triangle", volume = 0.12, output = null) {
  if (!audio || !soundOn) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = audio.currentTime + start;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.03);           // soft start
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);      // gentle fade
  osc.connect(gain).connect(output || audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

// Rustling: soft "shh-shh-shh" noise that gets louder and softer, like dry beach grass.
function rustleSound() {
  if (!audio || !soundOn) return;
  const length = 1.8;
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / audio.sampleRate;
    const shake = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 6.5);   // about 6 shakes a second
    const fade = Math.sin((Math.PI * t) / length);                 // fade in and out
    data[i] = (Math.random() * 2 - 1) * shake * fade;
  }
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 3000;
  filter.Q.value = 0.7;
  const gain = audio.createGain();
  gain.gain.value = 0.35;
  noise.connect(filter).connect(gain).connect(audio.destination);
  noise.start();
}

// A tiny soft "puff" for each hop in the sand.
function popSoftSound() {
  playNote(220 + Math.random() * 40, 0, 0.12, "sine", 0.12);
}

// ---------- ANIMAL NOISES (a clue for "Who is it?") ----------
// Each animal makes its own little noise when it peeks out from behind the rock.
// If you record a real noise, save it as audio/<animal>/noise.mp3 (for example
// audio/owl/noise.mp3) and the game will play your recording instead.

// A short burst of soft "noise" (like breath or a sniff), shaped by a filter.
function noiseBurst(start, length, filterFreq, volume) {
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const fade = Math.sin((Math.PI * i) / data.length); // fade in and out
    data[i] = (Math.random() * 2 - 1) * fade;
  }
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  const gain = audio.createGain();
  gain.gain.value = volume;
  noise.connect(filter).connect(gain).connect(audio.destination);
  noise.start(audio.currentTime + start);
}

// One tone that slides from one pitch to another (for hoots, squeaks and growls).
function slideNote(fromFreq, toFreq, start, length, type, volume, wobble = 0) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  const t = audio.currentTime + start;
  osc.frequency.setValueAtTime(fromFreq, t);
  osc.frequency.exponentialRampToValueAtTime(toFreq, t + length);
  if (wobble) {
    // A slow wobble in loudness, like a rumbly growl
    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();
    lfo.frequency.value = wobble;
    lfoGain.gain.value = volume * 0.5;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start(t);
    lfo.stop(t + length + 0.05);
  }
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.06);
  gain.gain.linearRampToValueAtTime(volume, t + length * 0.7);
  gain.gain.linearRampToValueAtTime(0.0001, t + length);
  let out = gain;
  if (type === "sawtooth") {
    // Soften buzzy sounds so they are gentle, not scary
    const soft = audio.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 500;
    gain.connect(soft);
    out = soft;
  }
  osc.connect(gain);
  out.connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

// The noise each animal makes. The name matches "noise" in content.json.
const ANIMAL_NOISES = {
  softWoof: () => { voice.quietUntil = performance.now() + 450; slideNote(240, 150, 0, 0.14, "sawtooth", 0.05); noiseBurst(0, 0.1, 700, 0.06); },
  click: () => { for (let i = 0; i < 4; i++) noiseBurst(i * 0.12, 0.03, 3500, 0.3); },
  bloop: () => { slideNote(300, 700, 0, 0.18, "sine", 0.18); slideNote(350, 800, 0.25, 0.18, "sine", 0.15); },
  squawk: () => { slideNote(900, 600, 0, 0.25, "sawtooth", 0.08); slideNote(950, 620, 0.32, 0.3, "sawtooth", 0.08); },
  woof: () => { slideNote(260, 150, 0, 0.18, "sawtooth", 0.14); noiseBurst(0, 0.12, 700, 0.15); slideNote(260, 150, 0.32, 0.18, "sawtooth", 0.14); noiseBurst(0.32, 0.12, 700, 0.15); },
};

// Play the animal's noise: a recording if there is one, else the built-in sound.
async function animalNoise(animal) {
  if (!animal.noise || !soundOn) return;
  const played = await playRecording(animal.art || animal.name.toLowerCase(), "noise");
  if (played || !audio) return;
  const make = ANIMAL_NOISES[animal.noise];
  if (make) make();
  await wait(1300);
}

// The closing lullaby: a short, slow, original tune.
// Each pair is [note frequency in Hz, how many beats it lasts].
const SONG = [
  [330, 1], [392, 1], [523, 2], [494, 1], [392, 2],
  [440, 1], [349, 1], [294, 2], [392, 3],
  [330, 1], [392, 1], [523, 2], [494, 1], [440, 2],
  [392, 1], [330, 1], [294, 2], [262, 4],
];
// The lullaby plays over and over, softly, until fadeOutMusic() is called.
let music = null;
// ---------- BACKGROUND MUSIC (optional) ----------
// Put a music file in the audio/music folder and write its name in content.json
// ("backgroundMusic"). It plays softly and loops during the story, then fades
// out when night falls (the lullaby takes over). No file = no music.
let backgroundMusic = null;
function startBackgroundMusic() {
  const file = content.settings.backgroundMusic;
  if (!file || !soundOn || SPEED < 1) return;
  backgroundMusic = new Audio(file);
  backgroundMusic.loop = true;
  backgroundMusic.volume = content.settings.musicVolume ?? 0.2;
  backgroundMusic.play().catch(() => { backgroundMusic = null; }); // missing file: just no music
}
function fadeOutBackgroundMusic(seconds = 3) {
  const track = backgroundMusic;
  if (!track) return;
  backgroundMusic = null;
  const start = track.volume;
  const steps = 30;
  let n = 0;
  const fader = setInterval(() => {
    n++;
    track.volume = Math.max(0, start * (1 - n / steps));
    if (n >= steps) { clearInterval(fader); track.pause(); }
  }, (seconds * 1000) / steps);
}

// The music gets quieter and quieter, then stops.
function fadeOutMusic(seconds) {
  if (!music) return;
  const knob = music.volumeKnob.gain;
  knob.setValueAtTime(knob.value, audio.currentTime);
  knob.linearRampToValueAtTime(0, audio.currentTime + seconds);
  clearInterval(music.repeat);
  const old = music;
  music = null;
  setTimeout(() => old.volumeKnob.disconnect(), seconds * 1000 + 500);
}

// Knock, knock! Two wooden taps on the door.
function knockSound() {
  if (!audio || !soundOn) return;
  for (const t of [0, 0.22]) {
    slideNote(180, 90, t, 0.09, "triangle", 0.5);
    noiseBurst(t, 0.05, 1200, 0.5);
  }
}

// One soft bell note, rung ONCE when an animal gets into (or onto) the mitten.
// The notes climb a step each time: Rabbit do, Hedgehog re, Owl mi, Bear fa, Mouse sol.
const BELL_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99]; // C, D, E, F, G
function bellSound(roundNumber) {
  const freq = BELL_NOTES[roundNumber % BELL_NOTES.length];
  playNote(freq, 0, 1.6, "sine", 0.14);         // the main ring
  playNote(freq * 2, 0, 0.9, "sine", 0.04);     // a little shimmer on top
  playNote(freq * 3.01, 0, 0.5, "sine", 0.015); // bell "ting"
}

// A soft, high chime.
function chimeSound() {
  [1319, 1760, 2093].forEach((freq, i) => playNote(freq, i * 0.09, 1.2, "sine", 0.05));
}

// --- Voices ---
// For each line, the game FIRST looks for a recorded sound file, like
//     audio/pip/who-is-it.mp3        (Pip saying "Who is it?")
//     audio/bear/brrr-im-cold-i-want-to-go-in-the-mitten.mp3 (Bear saying "Brrr! I'm cold! I want to go IN the mitten!")
//     audio/child/he-is-cold.mp3     (the child's words, played after a correct tap)
// The file name is the sentence in small letters, with dashes instead of spaces and
// no punctuation. If there is no file, the browser's built-in voice reads the line instead.

// Turns "Let's look! It's a rabbit!" into "lets-look-its-a-rabbit"
function fileNameFor(text) {
  return text
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // "búho" -> "buho"
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const missingFiles = new Set(); // remembers which recordings don't exist, so we only look once

// ---------- DOWNLOAD THE RECORDINGS EARLY ----------
// On the web (GitHub Pages), each recording has to download before it can play, which
// adds a little pause before every line. So while the start screen is showing, the game
// downloads every recording listed in audio/files.json and keeps it ready in memory.
// If you add a new recording, add its path to audio/files.json too. A line that isn't in
// the list uses the computer voice.
let recordingList = null; // the list in audio/files.json, once it has loaded
const readyRecordings = {}; // "audio/pip/hi-im-pip.mp3" -> a copy kept in memory
function downloadRecordingsEarly() {
  fetch("audio/files.json")
    .then((response) => response.json())
    .then((paths) => {
      recordingList = new Set(paths);
      paths.forEach((path) => {
        fetch(path)
          .then((response) => (response.ok ? response.blob() : null))
          .then((blob) => { if (blob) readyRecordings[path] = URL.createObjectURL(blob); })
          .catch(() => {}); // if one fails, it just downloads later when needed
      });
    })
    .catch(() => {}); // no list: recordings download when needed, like before
}

// If the game wants to know when a line starts and how long it lasts (to light up the
// In / On buttons in time with Pip's words), it puts a function here for one line.
let onLineStart = null;
function lineStarted(ms, recorded = false) {
  if (onLineStart) { const f = onLineStart; onLineStart = null; f(ms, recorded); }
}

// Try to play a recording. Gives back true if it played, false if there was no file.
// iPhones and iPads only let a web page play sound that starts right after a tap.
// So when the child taps Start, we "unlock" one sound player (and the computer voice)
// by starting them silently, then use that same player for every recording.
const voicePlayer = new Audio();
// Stops the line that is playing now, because the child has already answered. say() then goes on.
let hushVoice = () => {};
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
function unlockSound() {
  voicePlayer.src = SILENCE;
  voicePlayer.play().catch(() => {});
  if ("speechSynthesis" in window) {
    const hush = new SpeechSynthesisUtterance(" ");
    hush.volume = 0;
    speechSynthesis.speak(hush);
  }
  if (audio && audio.resume) audio.resume();
}

function playRecording(folder, text) {
  return new Promise((resolve) => {
    const path = `audio/${folder}/${fileNameFor(text)}.mp3`;
    if (content.settings.useRecordings === false || missingFiles.has(path)) return resolve(false);
    if (recordingList && !recordingList.has(path)) return resolve(false); // not recorded yet: use the computer voice
    const sound = voicePlayer; // one player for every line (see unlockSound, for iPhones)
    // Safety net: if a phone never starts (or never finishes) the sound, keep the story going.
    let done = false;
    const finish = (played) => { if (!done) { done = true; clearTimeout(timer); if (hushVoice === hush) hushVoice = () => {}; resolve(played); } };
    const hush = () => { if (!done) { sound.pause(); finish(true); } };
    hushVoice = hush;
    let timer = setTimeout(() => { sound.pause(); finish(false); }, 6000); // never started: use the computer voice
    sound.onplaying = () => {
      const ms = (isFinite(sound.duration) && sound.duration ? sound.duration : 5) * 1000;
      clearTimeout(timer);
      // never said "ended"? Go on anyway (but not while the grown-up has the game paused)
      const giveUp = () => { if (paused) timer = setTimeout(giveUp, 1000); else finish(true); };
      timer = setTimeout(giveUp, ms * 2 + 1500);
      lineStarted(ms, true);
    };
    sound.onended = () => finish(true);
    sound.onerror = () => { missingFiles.add(path); finish(false); };
    sound.src = readyRecordings[path] || path; // the early-downloaded copy, if it's ready
    sound.volume = softVoice ? 0.7 : 1;
    sound.play().catch(() => finish(false)); // blocked: use the computer voice this time
  });
}

let chosenVoice = null;
function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const voices = speechSynthesis.getVoices();
  const english = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
  // The most natural voices first. "Premium" and "Enhanced" voices are free extra voices
  // you can download on a Mac (System Settings > Accessibility > Spoken Content).
  const favorites = ["Premium", "Enhanced", "Ava", "Zoe", "Samantha", "Google US English",
    "Microsoft Aria", "Microsoft Jenny", "Karen", "Moira"];
  chosenVoice = null;
  for (const name of favorites) {
    chosenVoice = english.find((v) => v.name.includes(name));
    if (chosenVoice) break;
  }
  chosenVoice = chosenVoice || english.find((v) => v.lang === "en-US") || english[0] || null;
}
// Each animal can have its own computer voice: the first name in its "voiceNames"
// (content.json) that this computer has. If none are found, it uses a different
// English voice from Pip's, so animals never sound exactly like Pip.
function voiceFor(folder) {
  if (!("speechSynthesis" in window) || folder === "pip" || folder === "child") return chosenVoice;
  const animal = content && (content.animals.find((a) => a.name.toLowerCase() === folder) ||
    (content.owner && content.owner.name.toLowerCase() === folder ? content.owner : null));
  if (!animal) return chosenVoice;
  const english = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
  for (const name of animal.voiceNames || []) {
    const found = english.find((v) => v.name.includes(name));
    if (found) return found;
  }
  const others = english.filter((v) => v !== chosenVoice);
  return others.length ? others[content.animals.indexOf(animal) % others.length] : chosenVoice;
}

if ("speechSynthesis" in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice; // some browsers load voices late
}

// Say some words out loud: a recording if there is one, otherwise the built-in voice.
// Waits until the words are finished.
let hushed = false; // true when a computer-voice line was stopped partway
async function speak(text, pitch = 1, folder = "pip") {
  hushed = false;
  // Words in CAPITALS are just for emphasis on screen. Say them normally.
  const spoken = text.replace(/\b[A-Z]{2,}(['’]S)?\b/g, (word) => word.toLowerCase());
  // If the voice is off or missing, pause about as long as reading the words would take.
  const readingTime = 700 + spoken.length * 55;

  if (!soundOn || SPEED < 1) { lineStarted(readingTime * SPEED); return wait(readingTime); }
  if (await playRecording(folder, spoken)) return;
  if (!("speechSynthesis" in window)) { lineStarted(readingTime); return wait(readingTime); }
  lineStarted(spoken.length * 80); // a guess at how long the computer voice takes

  // A word in CAPITALS (like "IN the mitten!") is the TARGET word: the computer voice
  // says it a little slower, louder and higher, with a tiny pause after it.
  if (/\b[A-Z]{2,}\b/.test(text)) {
    for (const part of text.split(/(\b[A-Z]{2,}(?:['’]S)?\b)/).filter((p) => p && p.trim())) {
      if (hushed) break;
      const stressed = /^[A-Z]{2,}(['’]S)?$/.test(part);
      await speakPart(stressed ? part.toLowerCase() : part, pitch * (stressed ? 1.15 : 1), stressed, folder);
      if (stressed) await wait(150);
    }
    return;
  }
  const hum = spoken.match(/^\s*(h+m+)[.…,]*\s*/i);
  if (hum) {
    await speakPart("Hmmmm", pitch * 0.9, true, folder);
    await wait(250);
    return speakPart(spoken.slice(hum[0].length), pitch, false, folder);
  }
  return speakPart(spoken, pitch, false, folder);
}

// Say one piece of a line with the computer voice. stressed = slower and louder.
function speakPart(spoken, pitch, stressed, folder = "pip") {
  const readingTime = 700 + spoken.length * 55;

  return new Promise((resolve) => {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spoken);
    const voice = voiceFor(folder);
    if (voice) utterance.voice = voice;
    utterance.lang = "en-US";
    utterance.rate = (content.settings.voiceRate || 0.9) * (softVoice ? 0.9 : 1) * (stressed ? 0.75 : 1);
    utterance.pitch = pitch;
    utterance.volume = softVoice ? 0.7 : 1;

    let done = false;
    const finish = () => { if (!done) { done = true; if (hushVoice === hush) hushVoice = () => {}; resolve(); } };
    const hush = () => { hushed = true; speechSynthesis.cancel(); finish(); };
    hushVoice = hush;
    utterance.onend = finish;
    utterance.onerror = finish;
    // Safety net: if the browser never says "finished", keep the story going anyway.
    wait((readingTime * 3 + 2000) / SPEED).then(finish);
    speechSynthesis.speak(utterance);
  });
}

/* ---------------------------------------------------------
   4. SHOWING THINGS ON SCREEN
   --------------------------------------------------------- */

let pipTurnsBack = null; // the timer that turns Pip's head back after she talks
// Show a speech bubble and say the line out loud.
// who is "pip" or "animal".
// Usually Pip faces the child while she talks. With pipLooksDown on, she looks at what she's sitting on instead.
function pipLooksDown(on) {
  clearTimeout(pipTurnsBack);
  el.pip.classList.toggle("looking", on);
  if (on) el.pip.classList.remove("facing");
}

// When Pip opens (1) and closes (0) her beak in each recording, 70 thousandths of a second at a time.
// A new recording that is not in this list still works: her beak just opens and closes steadily.
const PIP_BEAK = {"you-can-talk-to-me-when-you-see-this-microphone-or-tap-a-picture": "01011010001111111000110100011010011110000000000001111000000111010100110000", "hi-friend": "0000110010110000", "okay-lets-try-it-in-the-water": "01001110000000000100111111100000111111000011011110000", "say-hi-to-me": "0001100110011100000", "i-heard-you": "011011101111000", "you-can-talk-to-me-or-tap-a-picture": "0110101101111101100000011010010101001000", "show-me-tap-a-picture": "001101100000000101010011000", "say-it-with-me-in-the-bucket": "0001110110011100000000011001100010100100", "want-her-to-go-on-the-sandcastle-or-in-the-bucket": "0110011000011000111110000110111010011000000000111000100100001001000", "a-sandcastle": "0110001110011000111000", "and-a-bucket": "01110001101101100000", "bird-is-in-the-bucket": "0001110110001100001110100000101001100000", "bird-is-on-the-sandcastle": "0100111011000110000011100010000001101100110011000", "bye-bye": "001011001110000", "can-you-help-where-is-dog": "001110001110100000000001110101100110001101110000", "crab-is-in-the-bucket": "00011101000111000000000001110110001010011000", "crab-is-on-the-sandcastle": "00010111000000000110000011100011000100110110011000", "everybody-help-put-sand-in-the-bucket": "011010111000111000000000001000011001100001110011011100111000", "great-job-see-you-later": "00110011001110000000000001110101110000", "great-job": "0011001100101110000", "he-looks-like-a-lobster-its-crab": "0011011000110110010001110000000000011000001101011000", "he-looks-like-a-tortoise-its-turtle": "0011101011000110110011101110000000000000110000000000001110011100000", "hi-im-pip": "00111011000001110001100000", "hmmmm-dog-is-not-in-the-bucket-hes-on-the-sandcastle": "00110100110000000110110011100111000000001110001101101100000000000011100000000111000001100110011100111000111000", "hmmmmm-i-wonder-whos-at-the-beach-today": "01110001100000000000110100110000011101000010110101100011010000", "in-the-bucket-or-on-the-sandcastle": "0111001100110100111000000000011100001110011000000100110110011000", "in-the-bucket": "011100011010100110000", "in-the-water-okay-lets-try-it": "011101100110100111000000000110111000000011000011101000", "in-the-water-or-on-the-rock": "011100110000111000111000000000001110110000000000111000110010111000", "in-the-water": "01110111001110100111000", "its-bird": "011000000111001101000", "its-crab": "01100001011100000", "its-dog": "011100011001110110101011000", "its-starfish": "01110000000000001110001110000000", "its-turtle": "0110000011101100000", "lets-put-bird-on-the-sandcastle": "0011100011001110100000000011100011000001100111001100111000", "lets-put-crab-in-the-bucket": "00111000110000110111000000001110011000101001100", "lets-put-starfish-in-the-bucket": "01100011000111001100000000001110110001101001000", "lets-put-turtle-in-the-bucket": "0011000110000110011000000111010000101001100", "lets-say-it-together": "011000111001011101000", "lets-try-on-the-rock": "0110001011101000011100001100011101101000", "look-a-new-sandcastle-on-the-rock": "001110000000001110011100111001100111000000001110001100110111000000", "nice-great-job": "001110110000111001101110000", "nice": "00111001110000000", "oh-dear-whos-this": "011101110001101110000000111010000111000000000", "oh-look-whos-in-the-water": "011101001101000000000110111011001110000", "oh-look": "0110111000000", "oh-no-he-jumped-on-the-sandcastle": "011101011001000111011100000000011100111000000000111000011000110011100011100011101000", "oh-no-its-gone": "001110110001110100100001101110111000", "oh-no-where-is-dog-going": "01110110010110110110000000011101011100110011100011101110000", "oh-whos-this": "001110110110011100111000000000", "on-the-rock-good-idea": "011101110011011100000000000111011011100000", "on-the-rock": "01110001100110111000000", "on-the-sandcastle": "0111010111001100110011000", "one-two-three-flip": "001110111000000011011100000011101011000000111000", "say-it-with-me-bye-bye": "000110010011100000000000011011101011101000", "say-it-with-me-its-bird": "000011100110011100000000000111000000000000011001110000", "say-it-with-me-its-crab": "000011100100110000000000111000000000000111011000", "say-it-with-me-its-dog": "000011100110111000000000001100010100001110011100000", "say-it-with-me-its-starfish": "00001100100111000000000000110000000000000001110011000000", "say-it-with-me-its-turtle": "00001110011001110000000000011100000000000000111011000", "say-it-with-me-on-the-sandcastle": "00011101101110000000000011001110000011001100110011000", "see-you-later": "000010111010111000", "she-looks-like-a-duck-its-bird": "0001110100011010011101000000000001100001110111000000", "starfish-is-in-the-bucket": "000011100111000000000110000011001100001011011000", "starfish-is-on-the-sandcastle": "000001110011100000000011101000000000001100101100001001110110001000", "the-bucket-is-getting-full": "0011001100110000110001110110011101000", "the-sun-is-going-down-time-to-go-home": "0110011100001110001011000000000001110010011011000", "turtle-is-in-the-bucket": "0001100110000011100001110110001010010000", "turtle-is-on-the-sandcastle": "0001101011000000001100000110101100001001100110011000", "want-her-to-go-in-the-bucket-or-on-the-sandcastle": "0111000001110110000101100001100110000000011011001100000000001110001110011001101100110011000", "want-him-to-go-in-the-bucket-or-on-the-sandcastle": "011000110101110000001110111000011100011000000000001100001100111000011011100100111000", "where-should-we-build-it-in-the-water-or-on-the-rock": "00110111001101100000000001100111000011100011000000000001110100000001110001000110111000", "who-is-it": "001110100011001100000", "whos-this-behind-the-rock": "0001110011100000011011101110000000", "yes-a-puppy-its-dog": "01100110111010001110000111001110001100000000011100000011001110001101000", "yes-a-sea-star-its-starfish": "01011011100001100111001110110000000000011100000000000001110111000000", "yes-a-seagull-its-bird": "001011101110100000111000111001011100000000000011100000010111001110000", "yes-cangrejo-its-crab": "00001110110000000011100111000111000000000001100001101110000", "yes-dog-is-on-the-sandcastle": "01110111000000000011100110011100000001101000011000001110011101011100011101000", "yes-estrella-its-starfish": "00111011000000001100001110110000000000001110000000001110011000000", "yes-pajaro-its-bird": "01101100000000000011101011100000000000111000000000111010000", "yes-perro-its-dog": "0001110111000000000000111011100000000000011100000000001110101110000", "yes-tortuga-its-turtle": "000111010000000000111000110110000000000011100000000000000000110111000"};
let pipBeak = null;
function startBeak(text) {
  stopBeak();
  const name = fileNameFor(text), beats = PIP_BEAK[name], began = performance.now();
  pipBeak = setInterval(() => {
    const recorded = beats && soundOn && SPEED >= 1 && content.settings.useRecordings !== false && !missingFiles.has(`audio/pip/${name}.mp3`);
    const open = recorded
      ? !voicePlayer.paused && beats[Math.floor(voicePlayer.currentTime / 0.07)] === "1"
      : Math.floor((performance.now() - began) / 130) % 2 === 1;
    el.pip.classList.toggle("beak-open", open);
  }, 35);
}
function stopBeak() {
  clearInterval(pipBeak);
  el.pip.classList.remove("beak-open");
}

async function say(who, text, animal = currentAnimal) {
  isSpeaking = true;
  openBoost(false); // the boosted microphone skips Pip's own words
  const bubble = who === "animal" ? el.animalBubble : el.pipBubble;
  const other = who === "animal" ? el.pipBubble : el.animalBubble;
  other.classList.add("hidden");
  bubble.textContent = text;
  // Words on screen are turned off for little ones who can't read yet (showWordsOnScreen in content.json).
  if (content.settings.showWordsOnScreen !== false) bubble.classList.remove("hidden");
  // Restart the little pop-in animation
  bubble.style.animation = "none";
  void bubble.offsetWidth;
  bubble.style.animation = "";

  const isAnimal = who === "animal" && animal;
  const pitch = isAnimal ? animal.voicePitch || 1 : content.settings.pipVoicePitch || 1.1;
  const folder = isAnimal ? animal.name.toLowerCase() : "pip";
  // Pip turns to face the child and gives a happy little flap while she talks.
  if (!isAnimal) {
    el.pip.classList.remove("talking");
    void el.pip.offsetWidth; // restart the flaps for each new line
    el.pip.classList.add("talking");
    startBeak(text); // her beak moves...
    if (!el.pip.classList.contains("looking")) el.pip.classList.add("facing"); // ...and she turns to face the child
    clearTimeout(pipTurnsBack);
  }
  await speak(text, pitch, folder);
  if (!isAnimal) {
    el.pip.classList.remove("talking");
    stopBeak(); // the beak closes...
    pipTurnsBack = setTimeout(() => el.pip.classList.remove("facing"), 600); // ...and she turns back, unless she has more to say
  }
  isSpeaking = false;
  openBoost(true);
}

function hideBubbles() {
  el.pipBubble.classList.add("hidden");
  el.animalBubble.classList.add("hidden");
}

// Softly light up each button while Pip says its words. For "Should he go IN the mitten
// or ON the mitten?", the In button lights up during "IN the mitten" and the On button
// during "ON the mitten". For a recording, the exact times (in seconds) can be listed in
// content.json under settings > buttonHintTimes. Otherwise the timing is a guess from
// where the words are in the sentence.
function hintButtons(text, ms, recorded) {
  const said = text.toLowerCase();
  const times = recorded && (content.settings.buttonHintTimes || {})[fileNameFor(said)];
  const buttons = [...el.choices.querySelectorAll(".choice")];
  const wordsOf = (b) => (b.dataset.say || b.textContent).toLowerCase().replace(/[!.?]/g, "").trim();
  if (!buttons.some((b) => said.includes(wordsOf(b)))) {
    // Pip doesn't say the buttons' words ("Where's Rabbit?"), so they light up one after the other.
    buttons.forEach((button, i) => {
      setTimeout(() => button.classList.add("hint"), i * 700);
      setTimeout(() => button.classList.remove("hint"), i * 700 + 700);
    });
    return;
  }
  for (const button of buttons) {
    const label = button.textContent.trim();
    // Light up for the whole phrase Pip says ("IN the bucket"), not just "In".
    const words = (button.dataset.say || label).toLowerCase().replace(/[!.?]/g, "").trim();
    let start, end;
    if (times && times[label]) {
      [start, end] = times[label].map((seconds) => seconds * 1000);
    } else {
      const at = said.indexOf(words);
      if (at < 0 || !words) continue;
      start = (ms * at) / said.length;
      end = (ms * (at + words.length)) / said.length + 300;
    }
    setTimeout(() => button.classList.add("hint"), start);
    setTimeout(() => button.classList.remove("hint"), end);
  }
}

// Show big answer buttons and wait for a tap. Returns the choice that was tapped.
function showChoices(step) {
  return new Promise((resolve) => {
    let options = step.choices
      ? step.choices.map((c) => ({ ...toChoice(c, true), goes: c.goes, recast: c.recast, say: c.say })) // where-steps: every choice is fine
      : [toChoice(step.answer, true), ...(step.otherChoices || []).map((c) => toChoice(c, false))];
    if (step.answerLast) options.push(options.shift()); // put the right answer last
    // Buttons with a "prompt" are read aloud in order, so they don't get mixed up.
    const hasPrompts = options.some((o) => o.prompt);
    // In / On questions (needsAChoice) are never mixed up: "In" stays on the left, "On" on the right.
    if (content.settings.shuffleChoices && options.length > 1 && !hasPrompts && !step.needsAChoice && !step.keepOrder) options = shuffle(options);

    el.choices.innerHTML = "";
    const buttons = options.map((option) => {
      const button = document.createElement("button");
      button.className = "choice";
      if (options.length === 1) button.classList.add("say-it"); // "say it with me" button
      if (option.picture) {
        const pic = document.createElement("div");
        pic.className = "picture";
        if (option.picture === "in" || option.picture === "on") pic.classList.add("in-on"); // a bit bigger
        pic.innerHTML = buttonPicture(option.picture);
        button.appendChild(pic);
      }
      if (option.say) button.dataset.say = option.say;
      const words = document.createElement("span");
      words.textContent = option.text;
      button.appendChild(words);
      button.addEventListener("click", () => {
        el.choices.classList.add("locked"); // only one tap counts
        resolve({ option, button, buttons });
      });
      el.choices.appendChild(button);
      return { option, button };
    });

    if (!hasPrompts) {
      el.choices.classList.remove("locked");
      return;
    }
    // Pip reads each choice while its button lights up: "Is he cold? Or is he hungry?"
    (async () => {
      for (let i = 0; i < buttons.length; i++) {
        const { option, button } = buttons[i];
        if (!option.prompt) continue;
        button.classList.add("lit");
        await say("pip", promptText(option.prompt, i));
        button.classList.remove("lit");
        await wait(150);
      }
      el.choices.classList.remove("locked");
    })();
  });
}

// The first choice is read as written. The others start with "Or": "Or is he hungry?"
function promptText(prompt, index) {
  if (index === 0) return prompt;
  return "Or " + prompt.charAt(0).toLowerCase() + prompt.slice(1);
}

function clearChoices() {
  el.choices.innerHTML = "";
}

// Put a picture into a box on the screen.
function place(box, svg) {
  box.innerHTML = svg;
  addLife(box);
}

// Each animal blinks and wiggles its nose at its own random moments,
// so they don't all blink at the same time.
function addLife(box) {
  const blinkDelay = -Math.random() * 5 + "s";
  box.querySelectorAll(".eye").forEach((eye) => (eye.style.animationDelay = blinkDelay));
  const noseDelay = -Math.random() * 3 + "s";
  box.querySelectorAll(".nose").forEach((nose) => (nose.style.animationDelay = noseDelay));
}

// Put twinkly stars in the night sky (they only show at the end).
function makeStars() {
  const night = document.getElementById("night");
  for (let i = 0; i < 30; i++) {
    const star = document.createElement("div");
    star.className = "star";
    star.style.left = Math.random() * 100 + "%";
    star.style.top = Math.random() * 45 + "%";
    star.style.animationDelay = -Math.random() * 3 + "s";
    night.appendChild(star);
  }
}

// Drifting bits in the air (hidden at the beach in style.css).
function makeButterflies() {
  ["#f5a3c7", "#ffd166"].forEach((color, i) => {
    const b = document.createElement("div");
    b.className = "butterfly b" + (i + 1);
    b.innerHTML = `<svg viewBox="0 0 40 30"><g fill="${color}"><ellipse class="wing-l" cx="12" cy="13" rx="11" ry="9"/>
      <ellipse class="wing-r" cx="28" cy="13" rx="11" ry="9"/></g><rect x="18.5" y="6" width="3" height="18" rx="1.5" fill="#5a4636"/></svg>`;
    el.snow.appendChild(b);
  });
}
function makeSnow() {
  makeButterflies();
  for (let i = 0; i < 28; i++) {
    const flake = document.createElement("div");
    flake.className = "flake";
    const size = 4 + Math.random() * 6;
    flake.style.width = flake.style.height = size + "px";
    flake.style.left = Math.random() * 100 + "%";
    flake.style.animationDuration = 9 + Math.random() * 9 + "s";
    flake.style.animationDelay = -Math.random() * 18 + "s";
    el.snow.appendChild(flake);
  }
}

// How big the empty mitten is at the start (1 = the size set in style.css).
// It stretches just enough to fit the animals inside it, so it always stays snug.
// The sandcastle and bucket do NOT stretch: they stay one size.
const MITTEN_START_SIZE = 1.5;

// How big each animal is, measured against the mitten's starting width:
//   size = how big the whole animal is
//   band = how much room its face takes up in the pile inside the mitten
//   face = where its face is in the drawing (0 = top, 1 = bottom)
const ANIMAL_SIZES = {
  kid:      { size: 0.85, band: 0.30, face: 0.35 },
  // (For beach animals, face = the part of the drawing that lines up with the bucket's rim:
  //  everything above it shows when the animal is IN the bucket.)
  crab:     { size: 0.30, band: 0.12, face: 0.53 },   // (only the eyes peek out of the bucket)
  starfish: { size: 0.30, band: 0.13, face: 0.58 },
  turtle:   { size: 0.36, band: 0.16, face: 0.32 },
  bird:     { size: 0.30, band: 0.14, face: 0.40 },
  dog:      { size: 0.90, band: 0.30, face: 0.62 },   // Dog is SO big
  other:    { size: 0.36, band: 0.16, face: 0.50 },
};
function sizeOf(box) {
  return ANIMAL_SIZES[box.dataset.art] || ANIMAL_SIZES.other;
}

// The bucket's opening, in the beach picture's units (the picture is 340 wide and 240 tall).
const BUCKET = { left: 232, right: 312, rim: 132 };
const INSIDE_SCALE = 0.8; // animals inside look a little smaller
let castleFlat = false;   // true after Dog squishes the sandcastle flat

// An animal IN the bucket rises up until its whole head shows over the rim (it moves
// smoothly because of the .peeker transition in style.css).
function riseUp(box) {
  const S = (sizeOf(box).size / MITTEN_START_SIZE) * 340; // full size again, so its mouth is easy to see
  const now = ((parseFloat(box.style.left) + parseFloat(box.style.width) / 2) / 100) * 340;
  box.style.width = (S / 340) * 100 + "%";
  const center = Math.min(BUCKET.right - S * 0.32, Math.max(BUCKET.left + S * 0.32, now)); // not past the sides of the bucket
  box.style.left = ((center - S / 2) / 340) * 100 + "%";
  box.style.top = ((BUCKET.rim - S * 0.68) / 240) * 100 + "%";
  box.style.clipPath = "inset(-60% 12% 0% 12%)";
}

// Work out where each animal sits. Animals IN the bucket stand in a row with their
// heads over the rim. Animals ON the sandcastle sit on the towers (biggest in the middle).
function layoutMitten() {
  const peekers = [...el.inside.children];
  const grow = MITTEN_START_SIZE;
  const W = BUCKET.right - BUCKET.left;
  peekers.forEach((box, j) => {
    const a = sizeOf(box);
    const S = (a.size * INSIDE_SCALE / grow) * 340; // the animal's size, in picture units
    const center = BUCKET.left + (W * (j + 0.5)) / peekers.length;
    const top = BUCKET.rim + 3 - a.face * S;
    box.style.width = (S / 340) * 100 + "%";
    box.style.left = ((center - S / 2) / 340) * 100 + "%";
    box.style.top = (top / 240) * 100 + "%";
    // Nothing pokes out the sides of the bucket: trim anything wider than the opening.
    const L0 = center - S / 2;
    const cutL = Math.max(0, (BUCKET.left + 4 - L0) / S) * 100;
    const cutR = Math.max(0, (L0 + S - (BUCKET.right - 4)) / S) * 100;
    box.style.clipPath = `inset(-60% ${cutR}% 0 ${cutL}%)`;
    box.style.zIndex = 100 - Math.round(a.size * 100) + j; // little ones in front
  });

  const sitters = [...el.onTop.children].sort((x, y) => sizeOf(y).size - sizeOf(x).size);
  const spots = castleFlat ? FLAT_SPOTS : ON_SPOTS;
  sitters.forEach((box, i) => {
    const pos = spots[i % spots.length];
    const S = (sizeOf(box).size / grow) * 340;
    box.style.width = (S / 340) * 100 + "%";
    box.style.left = ((pos.x - S / 2) / 340) * 100 + "%";
    box.style.bottom = ((240 - pos.y) / 240) * 100 + "%";
    // Bigger animals sit BEHIND smaller ones, so big Dog never hides the others.
    box.style.zIndex = 100 - Math.round(sizeOf(box).size * 100);
  });
  return grow;
}

// Spots ON the sandcastle (picture units: x = middle of the animal, y = where its feet are).
const ON_SPOTS = [
  { x: 110, y: 52 },  // the tall middle tower
  { x: 45, y: 94 },   // left tower
  { x: 175, y: 94 },  // right tower
  { x: 80, y: 104 },
  { x: 142, y: 104 },
];
// After the squish: everyone sits on the flat sand pile.
const FLAT_SPOTS = [
  { x: 110, y: 194 },
  { x: 58, y: 200 },
  { x: 162, y: 200 },
  { x: 84, y: 190 },
  { x: 136, y: 190 },
];

/* ---------------------------------------------------------
   5. THE STORY
   --------------------------------------------------------- */

/* ---------------------------------------------------------
   MICROPHONE (speech recognition)
   Chrome can listen to the child and turn speech into words.
   We only check KEY WORDS (like "in", "on", or the animal's name),
   never small grammar endings. The tap buttons always stay as a backup.
   --------------------------------------------------------- */

const Recognizer = window.SpeechRecognition || window.webkitSpeechRecognition;
let micAllowed = true; // becomes false if the grown-up says "Block" to the microphone

// Is the microphone ready to use?
function micReady() {
  return Boolean(Recognizer) && micAllowed && content.settings.useMicrophone !== false;
}

// ---------- THE WORD HELPER (a test, only with ?words in the web address) ----------
// Newer Chrome can listen on the computer itself and be told which words to expect ("in", "on",
// "owl"), which may help it catch one-word answers. The first time, Chrome downloads what it
// needs. If anything goes wrong, the game goes back to listening the usual way.
let wordHelper = "off"; // "off", "getting ready", "on", or why it isn't working
let expecting = [];     // the words this turn is about
async function startWordHelper() {
  if (!new URLSearchParams(location.search).has("words") || wordHelper === "on" || !micReady()) return;
  const options = { langs: ["en-US"], processLocally: true };
  if (!Recognizer.install || !window.SpeechRecognitionPhrase) wordHelper = "this browser doesn't have it";
  else {
    wordHelper = "getting ready";
    try {
      wordHelper = (await Recognizer.install(options)) ? "on" : "Chrome couldn't download it";
    } catch (e) { wordHelper = "Chrome said no: " + e.name; }
  }
  heardLog.push("Word helper: " + wordHelper); // shows up in the ?heard list
}
function useWordHelper(rec) {
  rec.processLocally = true;
  rec.phrases = expecting.map((words) => new SpeechRecognitionPhrase(words, 5));
}

// ---------- ANSWER SOONER ON PHONES (and in Safari) ----------
// Chrome on a computer says quickly when the child has finished talking. Safari sends the words
// right away too, but can take seconds to say "finished", and the child was left waiting.
// So there, the game goes by the words themselves: when they answer the question and haven't
// changed for CLEAR_MS, that's the answer. Words that don't answer it yet ("It's a...") get much
// longer (UNCLEAR_MS), so a child who talks slowly isn't cut off. (Both in thousandths of a second.)
const CLEAR_MS = 700, UNCLEAR_MS = 2500;
let micHiccups = 0; // microphone errors in a row
const slowToFinish = !/Chrome\//.test(navigator.userAgent) || /Mobi|Android/.test(navigator.userAgent);
// Do these words name one of the answers?
function answersStep(step, options, guesses) {
  const match = matchSpeech(step, options, guesses);
  return Boolean(match.named || match.spanish || match.otherName || (!step.choices && match.ok) ||
    options.some((o) => o.listenFor && heardAny(guesses, o.listenFor)));
}

// Listen once. Gives back a list of what Chrome thinks was said (its top guesses),
// in small letters. An empty list means nothing was heard.
let currentListener = null;
let micOpened = Promise.resolve(); // finishes when the microphone is really on (or after 1.5 seconds)
// isClear(guesses) says if the words already answer the question (see ANSWER SOONER ON PHONES).
function listenOnce(onTalking = () => {}, seconds = content.settings.listenSeconds || 7, isClear = () => false) {
  return new Promise((resolve) => {
    let rec = null;
    let heard = [];        // Chrome's finished guesses
    let maybeHeard = [];   // its unfinished guesses, used only if there are no finished ones
    let talking = false;   // is somebody talking right now?
    let done = false;
    let stopping = false;  // time is up (or a button was tapped): don't start listening again
    let timer = null;
    let startedAt = 0;
    let boosted = false;   // is this turn using the boosted voice?
    const listenMs = seconds * 1000;
    let endsAt = performance.now() + listenMs;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearInterval(voiceCheck);
      clearTimeout(settled);
      currentListener = null;
      if (!heard.length) heard = maybeHeard;
      showHeard(heard);           // only with ?heard in the web address
      el.mic && el.mic.classList.remove("listening");
      el.pip.classList.remove("ear");
      quietMusic(false);          // the music comes back up
      resolve(heard);
    };

    // Time is up: stop, but give Chrome a moment to send a late answer.
    const timeIsUp = () => {
      const now = performance.now();
      const late = boosted ? boostHold() : 0; // the boosted voice reaches Chrome a little late
      if (now < endsAt + late) { timer = setTimeout(timeIsUp, endsAt + late - now); return; }
      if (talking && now < endsAt + 3000) { timer = setTimeout(timeIsUp, 250); return; } // let the child finish
      stopping = true;
      try { rec.stop(); } catch (e) {}
      timer = setTimeout(finish, 2500);
    };

    let micIsOpen = () => {};
    micOpened = new Promise((open) => { micIsOpen = open; setTimeout(open, 1500); });

    // The microphone heard a voice, then quiet, and Chrome still has no words for it (this happens
    // with very short words). Stop there, which also pushes Chrome to send its best guess, so the
    // child isn't left waiting for the rest of the turn.
    voice.ms = 0;
    voice.deaf = false;
    voice.noticed = false;
    el.mic && el.mic.classList.remove("heard");
    const voiceCheck = setInterval(() => {
      if (done || stopping || talking || heard.length || maybeHeard.length || !voiceHeard()) return;
      if (performance.now() - voice.last < quietAfterVoice() + (boosted ? boostHold() : 0)) return;
      stopping = true;
      clearTimeout(timer);
      try { rec.stop(); } catch (e) {}
      timer = setTimeout(finish, 1500);
    }, 200);

    // On phones and in Safari: have the words stopped changing? Then don't wait any longer.
    let settled = null, lastWords = "";
    const wordsCame = (words) => {
      if (!slowToFinish || done || stopping || !words || words === lastWords) return;
      lastWords = words;
      clearTimeout(settled);
      const clear = isClear(heard.length ? heard : maybeHeard);
      settled = setTimeout(() => {
        if (done || stopping) return;
        stopping = true;
        clearTimeout(timer);
        // Clear: turn the microphone off now. Not clear: ask for a last, best guess first.
        try { if (clear) rec.abort(); else rec.stop(); } catch (e) {}
        timer = setTimeout(finish, clear ? 300 : 1000);
      }, clear ? CLEAR_MS : UNCLEAR_MS);
    };

    const start = () => {
      rec = new Recognizer();
      rec.onaudiostart = micIsOpen;
      rec.lang = "en-US";
      rec.maxAlternatives = 5;      // Chrome's top 5 guesses
      rec.interimResults = true;    // also send unfinished guesses (helps with soft voices)
      rec.continuous = false;
      rec.onspeechstart = () => { talking = true; onTalking(); };
      rec.onspeechend = () => { talking = false; };
      rec.onresult = (event) => {
        // Chrome on a Mac can send several results while the child talks ("con", "cone",
        // "conejo"). The newest result goes FIRST in the list (it is Chrome's best idea),
        // and the earlier ones stay after it as extra chances to match.
        const newest = event.results[event.results.length - 1];
        const now = [];
        for (let i = 0; i < newest.length; i++) now.push(newest[i].transcript.toLowerCase().trim());
        const add = (list) => [...new Set([...now, ...list])].filter(Boolean);
        if (now.some(Boolean) && !isSpeaking) pipHeardYou();
        if (newest.isFinal === false) maybeHeard = add(maybeHeard);
        else heard = add(heard);
        micHiccups = 0;
        wordsCame(now[0]);
      };
      const helped = wordHelper === "on";
      rec.onerror = (event) => {
        if (helped && !["no-speech", "aborted", "not-allowed"].includes(event.error)) { // go back to the usual way
          wordHelper = "stopped: " + event.error;
          heardLog.push("Word helper: " + wordHelper);
          return;
        }
        if (boosted && !["no-speech", "aborted"].includes(event.error)) { boostFailed = true; return; } // try again without the boost
        // Phones sometimes have one hiccup, when the sound switches over to the microphone: try once more.
        if (slowToFinish && ["network", "audio-capture"].includes(event.error) && ++micHiccups < 2) return;
        // "not-allowed" means the microphone was blocked: use the tap buttons from now on.
        // "network" or "audio-capture" means it can't listen right now (no internet or no microphone).
        if (["not-allowed", "service-not-allowed", "network", "audio-capture"].includes(event.error)) {
          micAllowed = false;
          el.mic && el.mic.classList.add("hidden");
        }
      };
      rec.onend = () => {
        talking = false;
        // Chrome gives up early when it hears nothing. If there is still time left,
        // start listening again, so a child who needs a moment gets the whole turn.
        const timeLeft = endsAt - performance.now();
        if (stopping || !micAllowed || heard.length || maybeHeard.length || timeLeft < 1000) { finish(); return; }
        const pause = performance.now() - startedAt < 400 ? 400 : 0; // never restart in a mad rush
        setTimeout(() => { if (!done && !stopping) start(); else finish(); }, pause);
      };
      startedAt = performance.now();
      boosted = Boolean(boostedVoice());
      try {
        if (helped) useWordHelper(rec);
        if (boosted) rec.start(boostedVoice()); else rec.start();
      } catch (e) {
        if (helped) { wordHelper = "stopped: " + e.name; heardLog.push("Word helper: " + wordHelper); start(); return; }
        if (boosted) { boostFailed = true; start(); return; } // go back to the plain microphone
        micAllowed = false;
        finish();
      }
    };

    currentListener = {
      abort() { stopping = true; try { rec.abort(); } catch (e) {} finish(); },
      moreTime() { endsAt = performance.now() + listenMs; }, // the child tapped the microphone
    };
    showHeard(null);                             // test box says "Listening..." (if turned on)
    el.mic && el.mic.classList.add("listening"); // the mic button glows while listening
    el.pip.classList.add("ear");                // Pip leans in to listen
    quietMusic(true);                            // soft music, so quiet voices are easier to hear
    timer = setTimeout(timeIsUp, listenMs);
    start();
  });
}

// ---------- LISTEN SOONER ("Who is it?") ----------
// Children often name the animal as soon as they see it, before Pip asks. So the pictures and the
// microphone are ready while the animal arrives ("listenEarly" in content.json).
// Until Pip has finished asking, ONLY a clear animal name counts, because the microphone hears Pip
// too (she never says the animal's name in her question). After that, any guess counts, as always.
// The early microphone is for Chrome on a computer. Phones and tablets get the early pictures to tap.
const EARLY_DEAF = 150; // after Pip's last word, wait this long (in thousandths of a second) before noticing voices

// The clear names of this turn's animals, without the sound-alikes ("how" for Owl): Pip's own words
// ("Who is it?") might be misheard as one of those.
function clearNames(animal) {
  // "star" and "star fish" are clear enough for Starfish, and "bears" for Bear.
  const name = animal.name.toLowerCase();
  const own = (animal.steps[0].choices || []).filter((c) => c.picture === animal.art).flatMap((c) => c.listenFor || []);
  const alike = own.map((w) => [w, w.replace(/ /g, "")]).filter(([, w]) => w.startsWith(name) || (w.length > 3 && name.startsWith(w)));
  return [animal.name, ...(animal.names || [animal.art]), ...alike.map(([w]) => w)];
}
function saidAClearName(guesses) {
  const others = (currentAnimal.otherNames || []).flatMap((o) => o.listenFor || []);
  const spanish = ((currentAnimal.spanish || {}).listenFor || []).slice(0, 2);
  return heardAny(guesses, [...content.animals.flatMap(clearNames), ...others, ...spanish]);
}

let earlyTurn = null; // the early turn that is going on now, or null
function startEarlyTurn(step) {
  if (content.settings.listenEarly === false || !step || !step.choices || step.needsAChoice || step.jumpOut) return null;
  lastLines = []; // "Hear it again" has nothing to say yet
  const turn = (earlyTurn = { asked: false, result: null, usedMic: false, stop: () => {}, pipIsDone: () => { turn.asked = true; } });
  turn.tapped = showChoices(step);
  el.choices.classList.remove("locked");
  const canListen = micReady() && content.settings.voiceCounts !== false && micMeter && micMeter.stream;
  const heard = canListen ? listenEarly(step, turn) : Promise.resolve(null);
  // Finishes with the child's answer. If the microphone's part ends without one, the usual turn takes over.
  turn.answer = Promise.race([turn.tapped.then((tap) => ({ tap })), heard]);
  Promise.race([turn.tapped.then((tap) => ({ tap })), heard.then((h) => h || new Promise(() => {}))]).then((result) => {
    turn.result = result;
    turn.stop();
    // Still on the way (like Starfish, drifting in)? Hurry up, so the child isn't left waiting.
    if (turn.arriving) el.visitor.getAnimations().forEach((move) => move.updatePlaybackRate(3));
    if (!turn.asked) hushVoice(); // the child already answered, so Pip doesn't need to finish asking
  });
  // For the story: "wait for this, unless the child answers first".
  turn.unlessAnswered = (promise) => Promise.race([promise, new Promise((go) => {
    const check = setInterval(() => { if (turn.result) { clearInterval(check); go(); } }, 50);
    promise.then(() => clearInterval(check));
  })]);
  return turn;
}

// Listen from the moment the animal is in view. Gives back the child's answer, or null if there was none.
function listenEarly(step, turn) {
  return new Promise((resolve) => {
    const options = step.choices.map((c) => ({ ...toChoice(c, true), goes: c.goes, recast: c.recast, listenFor: c.listenFor || [c.text] }));
    const listenMs = (content.settings.listenSeconds || 7) * 1000;
    let rec = null, done = false, startedAt = 0, endsAt = Infinity, leftover = null, lastCall = false;
    expecting = expectedWords(step, options);
    turn.usedMic = true;
    voice.ms = 0;
    voice.deaf = true;     // Pip and the animals make sounds now: a voice alone doesn't count yet
    voice.noticed = false;

    const finish = (answer) => {
      if (done) return;
      done = true;
      clearInterval(check);
      voice.deaf = false;
      currentListener = null;
      try { rec && rec.abort(); } catch (e) {}
      el.mic && el.mic.classList.remove("listening");
      el.pip.classList.remove("ear");
      quietMusic(false);
      resolve(answer);
    };
    const answerWith = (guesses) => {
      showHeard(guesses);
      pipHeardYou();
      finish(matchSpeech(step, options, guesses));
    };

    const start = () => {
      if (done) return;
      rec = new Recognizer();
      rec.lang = "en-US";
      rec.maxAlternatives = 5;
      rec.interimResults = true;
      rec.continuous = true; // keep listening, right through Pip's question
      const boostTrack = boostedVoice();
      if (wordHelper === "on") useWordHelper(rec);
      rec.onresult = (event) => {
        if (done) return;
        const newest = event.results[event.results.length - 1];
        const guesses = [];
        for (let i = 0; i < newest.length; i++) guesses.push(newest[i].transcript.toLowerCase().trim());
        if (newest.isFinal === false) {
          // Not finished yet, but the right name is already there: no need to wait.
          if (heardAny(guesses, clearNames(currentAnimal)) && matchSpeech(step, options, guesses).named) answerWith(guesses);
          return;
        }
        if (saidAClearName(guesses)) return answerWith(guesses);
        // Not a name. Once Pip is done and a voice was heard, it's the child's guess ("Kitty!").
        // (Kept for a moment first: it could still be Pip's own question, arriving late.)
        const pips = new Set(wordsIn([animalQuestion(step)].join(" ")));
        if (guesses[0] && !wordsIn(guesses[0]).every((word) => pips.has(word))) leftover = { guesses, at: performance.now() };
      };
      rec.onerror = (event) => {
        if (wordHelper === "on" && !["no-speech", "aborted", "not-allowed"].includes(event.error)) { wordHelper = "stopped: " + event.error; return; }
        if (boostTrack && !["no-speech", "aborted"].includes(event.error)) { boostFailed = true; return; }
        if (["not-allowed", "service-not-allowed", "network", "audio-capture"].includes(event.error)) {
          micAllowed = false;
          el.mic && el.mic.classList.add("hidden");
        }
      };
      rec.onend = () => {
        if (done) return;
        if (!micAllowed) return finish(null);
        if (lastCall) return countTheVoice();
        setTimeout(start, performance.now() - startedAt < 400 ? 400 : 0);
      };
      startedAt = performance.now();
      try {
        if (boostTrack) rec.start(boostTrack); else rec.start();
      } catch (e) { finish(null); } // the usual turn tries again
    };

    // The child said something, but not a name we know (or Chrome sent no words): it's still a guess.
    const countTheVoice = () => {
      if (done) return;
      if (leftover) return answerWith(leftover.guesses);
      showHeard([]);
      finish({ gaveUp: true, heard: true, option: options[0] });
    };

    // Pip has finished asking: from now on, any guess counts.
    turn.pipIsDone = () => {
      if (turn.asked) return;
      turn.asked = true;
      endsAt = performance.now() + listenMs;
      if (!done) el.pip.classList.add("ear"); // Pip leans in to listen
      setTimeout(() => { if (!done) { voice.ms = 0; voice.deaf = false; } }, EARLY_DEAF);
    };
    const check = setInterval(() => {
      if (done || !turn.asked || isSpeaking) return;
      const now = performance.now();
      if (voiceHeard()) {
        const quietFor = now - voice.last;
        if (leftover && now - leftover.at > 700 && quietFor > 500) return answerWith(leftover.guesses);
        // A voice, then quiet, and no name yet. Stopping makes Chrome send its best guess now.
        if (!lastCall && quietFor > quietAfterVoice() + (boostedVoice() ? boostHold() : 0)) {
          lastCall = true;
          setTimeout(countTheVoice, 1500);
          try { rec.stop(); } catch (e) {}
        }
        if (lastCall || now < endsAt + 4000) return; // let the child finish
      }
      if (now > endsAt) finish(null);
    }, 100);

    currentListener = {
      abort() { finish(null); },
      moreTime() { endsAt = performance.now() + listenMs; },
    };
    turn.stop = () => finish(null);
    showMicButton().addEventListener("click", () => { if (currentListener) currentListener.moreTime(); });
    el.mic.classList.add("listening");
    showHeard(null);
    quietMusic(true);
    start();
  });
}
// Everything Pip says before "Who is it?" is answered, to tell her words from the child's.
function animalQuestion(step) {
  return [currentAnimal.arrivingLine || "", ...step.lines.map((line) => line.text), "who whose who's is it this that the"].join(" ");
}

// ---------- "I HEARD YOU" ----------
// As soon as the microphone notices the child's voice, Pip gives a happy hop and the microphone
// turns green, so the child knows they were heard, even if Chrome never sends the words.
function pipHeardYou() {
  if (voice.noticed) return;
  voice.noticed = true;
  if (el.mic) el.mic.classList.add("heard");
  el.pip.classList.remove("heard-you");
  void el.pip.offsetWidth; // restart the hop
  el.pip.classList.add("heard-you");
  setTimeout(() => el.pip.classList.remove("heard-you"), 700);
}
// After a voice with no words from Chrome, how long it must be quiet before the story goes on.
function quietAfterVoice() {
  return 1000 * (content.settings.quietAfterVoice ?? 1.2);
}

// Stop listening right away (for example, when the child taps a button instead).
function stopListening() {
  if (currentListener) currentListener.abort();
}

// ---------- THE GROWING MICROPHONE ----------
// While the game listens, the microphone picture grows as the child gets louder, so they can
// SEE when to use a bigger voice. It only measures loudness: nothing is recorded or sent.
// On phones and tablets it stays off (and just glows), because many of them can't
// measure and listen at the same time. Turn it off with "growingMicrophone": false in content.json.
let micMeter = null;

// It also notices a VOICE (a steady hum, like all voices have; not a bump, a clap or a rustle).
// Sometimes Chrome sends no words for a very short answer like "Owl!". Then the voice still
// counts as a guess or a try ("voiceCounts" in content.json), but never as "in" or "on".
// "deaf" = don't count voices now. "noticed" = Pip already showed that she heard this turn.
const voice = { ms: 0, last: 0, floor: null, at: 0, deaf: false, noticed: false, quietUntil: 0 }; // how long the child talked this turn, and when it ended
function voiceHeard() {
  return content.settings.voiceCounts !== false && voice.ms >= 120;
}
// Is this bit of sound a voice? Voices repeat the same little wave 90 to 500 times a second.
function soundsLikeAVoice(samples, sampleRate) {
  const step = Math.max(1, Math.round(sampleRate / 12000)); // fewer samples: quicker, and plenty for this
  const x = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let k = 0; k < step; k++) sum += samples[i + k];
    x.push(sum / step);
  }
  const rate = sampleRate / step;
  const half = Math.floor(x.length / 2);
  let dipped = false; // a rumble never dips between its waves; a voice does
  for (let lag = Math.floor(rate / 1000); lag <= Math.min(half, rate / 90); lag++) {
    let same = 0, a = 0, b = 0;
    for (let i = 0; i < half; i++) { same += x[i] * x[i + lag]; a += x[i] * x[i]; b += x[i + lag] * x[i + lag]; }
    const match = same / (Math.sqrt(a * b) + 1e-12);
    if (match < 0.5) dipped = true;
    if (dipped && match > 0.8 && lag >= rate / 500) return true;
  }
  return false;
}
function noticeVoice(samples, sampleRate, loudness) {
  const now = performance.now();
  const passed = Math.min(50, now - voice.at);
  voice.at = now;
  // How loud the room is when nobody talks: drops fast, climbs slowly.
  if (voice.floor === null) voice.floor = Math.min(loudness, -55);
  voice.floor = loudness < voice.floor ? loudness : voice.floor + passed * 0.001;
  if (loudness < Math.max(voice.floor + 10, content.settings.micQuietLevel ?? -50)) return;
  if (soundsLikeAVoice(samples, sampleRate)) {
    voice.ms += passed;
    voice.last = now;
    if (voiceHeard()) pipHeardYou();
  }
}

// ---------- BOOST FOR QUIET VOICES (a test, off unless it's turned on) ----------
// Makes the child's voice louder before Chrome tries to understand it. It makes room noise
// louder too, so try it first: add ?boost to the web address, or set
// "boostQuietVoices": true in content.json. Up-to-date Chrome on a computer only.
let boostFailed = false;
function boostWanted() {
  return content.settings.boostQuietVoices === true || new URLSearchParams(location.search).has("boost");
}
function boostedVoice() {
  const track = !boostFailed && micMeter && micMeter.boosted;
  return track && track.readyState === "live" ? track : null;
}
// The boosted voice waits about half a second before it goes to Chrome. Chrome needs a moment
// to start listening, and a quick "In!" could be over before it's ready.
function boostHold() {
  return 1000 * (content.settings.boostHoldSeconds ?? 0.6);
}
function openBoost(open) {
  if (micMeter && micMeter.gate) micMeter.gate.gain.value = open ? 1 : 0;
}
function makeBoost(meter) {
  meter.gate = audio.createGain(); // closed while Pip talks
  meter.gate.gain.value = isSpeaking ? 0 : 1;
  const hold = audio.createDelay(2);
  hold.delayTime.value = boostHold() / 1000;
  const louder = audio.createGain();
  louder.gain.value = content.settings.boostAmount ?? 4;
  const limiter = audio.createDynamicsCompressor(); // keeps loud voices from getting fuzzy
  limiter.threshold.value = -12;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  const out = audio.createMediaStreamDestination();
  meter.source.connect(meter.gate).connect(louder).connect(limiter).connect(hold).connect(out);
  meter.boosted = out.stream.getAudioTracks()[0];
}

async function openMicMeter() {
  const computer = /Chrome\//.test(navigator.userAgent) && !/Mobi|Android/.test(navigator.userAgent);
  if (micMeter || !audio || !computer || !micReady() || (content.settings.growingMicrophone === false && content.settings.voiceCounts === false && !boostWanted())) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  const meter = (micMeter = { stream: null, frame: 0, size: 0 });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    if (micMeter !== meter) { stream.getTracks().forEach((t) => t.stop()); return; } // the story already ended
    meter.stream = stream;
    const ears = audio.createAnalyser();
    ears.fftSize = 2048;
    meter.source = audio.createMediaStreamSource(stream);
    meter.source.connect(ears); // not connected to the speakers, so nobody hears it
    if (boostWanted()) makeBoost(meter);
    const growing = content.settings.growingMicrophone !== false;
    if (!growing && content.settings.voiceCounts === false) return;
    const samples = new Float32Array(ears.fftSize);
    const draw = () => {
      meter.frame = requestAnimationFrame(draw);
      if (!el.mic || !el.mic.isConnected) return;
      const listening = el.mic.classList.contains("listening") && !isSpeaking;
      let target = 0;
      if (listening) {
        ears.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const s of samples) sum += s * s;
        const loudness = 20 * Math.log10(Math.sqrt(sum / samples.length) + 1e-6);
        const quiet = content.settings.micQuietLevel ?? -50;
        const loud = content.settings.micLoudLevel ?? -20;
        // (Not while Pip talks or an animal makes a noise: that isn't the child.)
        if (!voice.deaf && !isSpeaking && performance.now() > voice.quietUntil) noticeVoice(samples, audio.sampleRate, loudness);
        target = Math.min(1, Math.max(0, (loudness - quiet) / (loud - quiet)));
      }
      meter.size += (target - meter.size) * (target > meter.size ? 0.5 : 0.08); // grows fast, shrinks slowly
      el.mic.classList.toggle("growing", growing && listening);
      el.mic.style.setProperty("--voice", meter.size.toFixed(3));
    };
    draw();
  } catch (e) {
    if (micMeter === meter) micMeter = null; // no meter: the microphone button just glows, like before
  }
}

function closeMicMeter() {
  const meter = micMeter;
  micMeter = null;
  if (!meter) return;
  cancelAnimationFrame(meter.frame);
  if (meter.source) meter.source.disconnect();
  if (meter.stream) meter.stream.getTracks().forEach((t) => t.stop());
}

// Split what was heard into single words: "It's a Rabbit!" -> ["its", "a", "rabbit"]
function wordsIn(text) {
  // Accents are dropped first, so "ratón" and "raton" match the same way.
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").split(/[^a-z]+/).filter(Boolean);
}

// Does any of Chrome's guesses contain one of the key words?
// A key word can be one word ("in") or a few words ("good night").
function heardAny(guesses, keyWords) {
  return guesses.some((guess) => {
    const words = " " + wordsIn(guess).join(" ") + " ";
    return keyWords.some((key) => words.includes(" " + wordsIn(key.toLowerCase()).join(" ") + " "));
  });
}

// Did Chrome hear ONLY a sound-alike of "in" or "on", like "end" or "own"? (settings.soundAlikes)
// It has to be the whole answer: inside a longer sentence those words mean something else.
function soundsLikeInOrOn(guess, option) {
  const alikes = (content.settings.soundAlikes || {})[option.goes || option.picture] || [];
  return alikes.includes(wordsIn(guess).join(" "));
}

// Decide what the child's words mean for this step.
// Gives back { ok: true, option } or { close: "what Pip says" } or {} (didn't match).
function matchSpeech(step, options, guesses) {
  if (guesses.length === 0 || guesses.every((g) => !g.trim())) return {};
  if (step.choices && !step.needsAChoice && currentAnimal) {
    // ----- "Who is it?" -----
    const right = options.find((o) => o.picture === currentAnimal.art);
    // 1. The animal's name in Spanish ("conejo")? Correct! Pip bridges to English:
    //    "Yes, conejo! It's Rabbit!" (the animal's "spanish" in content.json)
    //    Checked FIRST because Chrome listens in English and often hears Spanish words as
    //    English sound-alikes ("ratón" can come back as "rat on"), so its "listenFor" list
    //    has those sound-alikes too, and they must win over "rat".
    const spanish = currentAnimal.spanish;
    if (spanish && heardAny(guesses, spanish.listenFor || [])) return { ok: true, option: right || options[0], spanish: true };
    // 2. Another good name ("bunny", "bird", "teddy bear") or a close guess ("porcupine", "rat")?
    //    (Checked before step 3, so "teddy bear" isn't taken as just "bear".)
    //    Pip says it back and names the animal (the animal's "otherNames" in content.json).
    for (const other of currentAnimal.otherNames || []) {
      if (heardAny(guesses, other.listenFor || [])) return { ok: true, option: right || options[0], otherName: other };
    }
    // 3. The right animal, in ANY of Chrome's guesses? Correct. (Generous on purpose:
    //    Chrome often mishears little voices, so we never want to miss a right answer.)
    if (right && right.listenFor && heardAny(guesses, right.listenFor)) return { ok: true, option: right, named: true };
    // 4. Anything else ("Bear!" for Mouse, or "Robbie") gets a gentle model later:
    //    "It's Mouse! Say it with me: It's Mouse!"
    return { ok: true, option: right || options[0], wrongAnimal: true };
  }
  if (step.choices) {
    // Which choice did the child say? Chrome's first guess counts most, so check guesses in order.
    let named = null;
    for (const guess of guesses) {
      named = options.find((o) => o.listenFor && heardAny([guess], o.listenFor));
      if (named) break;
    }
    if (!named && step.needsAChoice) {
      for (const guess of guesses) {
        named = options.find((o) => soundsLikeInOrOn(guess, o));
        if (named) break;
      }
    }
    if (named) return { ok: true, option: named, named: true };
    // "In or on?" needs one of the words.
    if (step.needsAChoice) return {};
    return { ok: true, option: options[0] };
  }
  const right = options.find((o) => o.correct);
  const keys = step.listenFor || [right.text];
  if (heardAny(guesses, keys)) {
    // The key word is there. If a small word is missing ("Hedgehog!" without "it's"),
    // it still counts, and Pip expands it: "IT'S Hedgehog!" (We check Chrome's top guess only.)
    if (step.alsoListenFor && !heardAny([guesses[0]], step.alsoListenFor)) return { partial: true, option: right };
    return { ok: true, option: right };
  }
  if (guesses.some((guess) => soundsLikeInOrOn(guess, right))) return { ok: true, option: right };
  // A close word, like "porcupine" for Hedgehog, gets a warm correction.
  for (const [word, reply] of Object.entries(step.closeWords || {})) {
    if (heardAny(guesses, [word])) return { close: reply, option: right };
  }
  return {};
}

// Add the big microphone button next to the answer buttons.
function showMicButton() {
  el.mic = document.createElement("button");
  el.mic.className = "mic-button";
  el.mic.setAttribute("aria-label", "Talk");
  el.mic.textContent = "🎤";
  el.choices.appendChild(el.mic);
  return el.mic;
}

// For a step with a "cueLine": give the child a moment to answer on their own. If they
// haven't started talking (or tapped) after cueAfterSeconds, Pip helps: "Say it with me...
// Bye-bye!" Gives back the answer, or null if Pip gave the cue and it's time to listen again.
async function answerBeforeCue(step, tapped) {
  const pause = (step.cueAfterSeconds ?? 1) * 1000;
  const tap = tapped.then((t) => ({ tap: t }));
  let first;
  if (micReady()) {
    let talking = false;
    showMicButton().addEventListener("click", () => { if (currentListener) currentListener.moreTime(); });
    const answer = [toChoice(step.answer, true)];
    const listening = listenOnce(() => (talking = true), undefined, (g) => answersStep(step, answer, g));
    const heard = listening.then((guesses) => (guesses.length || voiceHeard() ? { heard: true, ...matchSpeech(step, [toChoice(step.answer, true)], guesses) } : null));
    first = await Promise.race([tap, heard, micOpened.then(() => wait(pause)).then(() => "quiet")]);
    if (first === "quiet" && (talking || voiceHeard())) first = await Promise.race([tap, heard, wait(3000).then(() => "quiet")]); // let the child finish
    if (!first || first === "quiet") { stopListening(); await Promise.race([listening, wait(500)]); } // so the microphone doesn't hear Pip
  } else {
    first = await Promise.race([tap, wait(pause).then(() => "quiet")]);
  }
  if (first && first !== "quiet") return first;
  el.choices.classList.add("locked"); // no taps while Pip talks
  if (el.mic) el.mic.remove();        // and nothing is listening now
  if (sayTogether()) { // "Say it with me... Bye-bye!" They say it together, and the story goes on.
    for (const card of el.choices.querySelectorAll(".choice")) card.classList.add("glow");
    await say("pip", step.cueLine);
    await timeToFinish();
    return { gaveUp: true };
  }
  await say("pip", step.cueLine);
  el.choices.classList.remove("locked");
  lastLines = [{ who: "pip", text: step.cueLine }];
  return null;
}

// Ask one question: say the lines, then the child answers by TALKING (microphone)
// or by TAPPING a button. There are no wrong answers.
// early = the turn that began while the animal was arriving (see LISTEN SOONER), or null.
async function askStep(step, early = null) {
  neededHelp = false;
  if (!early) el.choices.classList.add("locked");
  let tapped = early ? early.tapped : null;
  let tappedAlready = null; // the child tapped while Pip was still asking
  for (const [i, line] of step.lines.entries()) {
    if (early && early.result) break; // already answered: no need to ask
    // In / On questions: the buttons come up with the LAST line ("Should he go IN the mitten
    // or ON the mitten?"), and each one softly lights up while Pip says its words.
    if (step.needsAChoice && i === step.lines.length - 1) {
      // The child can tap as soon as they're ready. Then Pip stops asking.
      tapped = showChoices(step);
      el.choices.classList.remove("locked");
      let asking = true;
      tapped.then((tap) => { tappedAlready = tap; if (asking) hushVoice(); });
      onLineStart = (ms, recorded) => hintButtons(line.text, ms, recorded);
      await say(line.who, line.text);
      asking = false;
      onLineStart = null;
    } else {
      await say(line.who, line.text);
    }
  }
  if (step.lines.length) lastLines = step.lines;
  if (early) early.pipIsDone();
  // A step with no buttons (like Pip's "It's Owl!") is just Pip talking: no turn for the child.
  if (!step.choices && !step.answer) return null;
  const promptButtons = step.choices
    ? step.choices.filter((c) => c.prompt)
    : step.answerLast
    ? [...(step.otherChoices || []), step.answer].filter((c) => c && c.prompt)
    : [step.answer, ...(step.otherChoices || [])].filter((c) => c && c.prompt);
  if (promptButtons.length) {
    lastLines = [...step.lines, ...promptButtons.map((c, i) => ({ who: "pip", text: promptText(c.prompt, i) }))];
  }

  // The buttons appear. "tapped" finishes when the child taps one.
  if (!tapped) tapped = showChoices(step);
  let answer = tappedAlready ? { tap: tappedAlready } : null;
  if (!answer && early) answer = early.result || (await early.answer);
  if (!answer && step.cueLine) answer = await answerBeforeCue(step, tapped);
  if (!answer) answer = micReady() ? await talkOrTap(step, tapped, early && early.usedMic ? 1 : 0) : { tap: await waitForATap(step, tapped) };
  stopListening();

  // ----- The child TAPPED a button -----
  if (answer.tap) {
    const { option, button, buttons } = answer.tap;
    // A wrong picture, in a question with a right answer: only the right one works now.
    const isRight = rightAnswerFor(step);
    if (isRight && !isRight(option)) {
      const found = await guideToAnswer(step, answer.tap, isRight);
      clearChoices();
      if (step.choices && !step.oneRightAnswer) { // "Who is it?"
        if (!found) guessedWrongAnimal = true;
        return undefined;
      }
      if (step.oneRightAnswer) return found ? step.rightGoes : undefined;
      if (found && step.answerReply) await say("pip", step.answerReply); // "Yes! Dog is ON the sandcastle!"
      if (step.ifWrongSayWithMe) await sayItWithMe(step.ifWrongSayWithMe);
      return step.goes;
    }
    if (step.choices) {
      // A free choice (like "Who is it?"): every choice is fine.
      button.classList.add("chosen");
      buttons.forEach((b) => { if (b.button !== button) b.button.classList.add("faded"); });
      await speak(option.say || option.text, 1.5, "child");
      clearChoices();
      noteWrongGuess(step, option);
      if (option.recast && !option.say) await say("pip", option.recast); // (a tap already said the whole phrase)
      if (step.reply) await say("pip", step.reply);
      return option.goes;
    }
    if (option.correct) {
      button.classList.add("chosen");
      buttons.forEach((b) => { if (b.button !== button) b.button.classList.add("faded"); });
      await speak(option.say || option.text, 1.5, "child"); // the game says the button's words (the whole phrase)
      if (step.praiseAnyTry) {
        if (step.cueLine) await wait(600); // a small breath between the goodbyes
        await say("pip", randomItem(step.praiseAnyTry));
      } else if (step.answerReply) await say("pip", step.answerReply);
      else if (content.settings.praiseAfterEachTap) await say("pip", randomItem(content.settings.praise));
    } else {
      // Different answer: no X, no buzzer. Say back what the child picked, then model the right one.
      button.classList.add("chosen");
      await speak(option.say || option.text, 1.5, "child"); // "In the bucket!"
      buttons.forEach((b) => {
        if (b.option.correct) b.button.classList.add("glow");
        else b.button.classList.add("faded");
      });
      await say("pip", step.model);
      await wait(700);
      // Speaking practice after a different answer: "Say it with me: On the sandcastle!"
      if (step.ifWrongSayWithMe) { clearChoices(); await sayItWithMe(step.ifWrongSayWithMe); }
    }
    clearChoices();
    return step.goes;
  }

  // ----- The child TALKED (or tried twice) -----
  // The child already said the words, so the game doesn't repeat them.
  clearChoices();
  if (answer.spanish) saidSpanishName = true; // Pip will say "Yes, conejo! It's Rabbit!"
  if (answer.otherName) saidOtherName = answer.otherName; // "Yes, a bunny! It's Rabbit!"
  if (answer.named) noteWrongGuess(step, answer.option);
  if (answer.wrongAnimal) guessedWrongAnimal = true;
  // Pip didn't catch the animal's name: "It's Crab! Say it with me: It's Crab!" (no "Great job!" for
  // something she didn't hear). settings.sayItWhenUnsure turns this on or off.
  if (answer.gaveUp && !step.needsAChoice && step.choices && currentAnimal && content.settings.sayItWhenUnsure !== false) guessedWrongAnimal = true;
  if (answer.close) await say("pip", answer.close); // "Close! He looks like a porcupine. It's Hedgehog!"
  if (step.choices) {
    if (answer.option && answer.option.recast) await say("pip", answer.option.recast); // "ON the mitten!"
    // Pip didn't catch "in" or "on", so she chose. Now the child gets to say it with her.
    if (answer.unsure && answer.option) {
      const practice = (content.settings.sayInOrOnWithMe || {})[answer.option.goes];
      if (practice && content.settings.sayItWhenUnsure !== false && hasRecording(practice.sayWithMe)) await sayItWithMe(practice);
    }
    if (step.reply) await say("pip", step.reply);
    return answer.option ? answer.option.goes : undefined;
  }
  // "Say it with me": ANY try gets praise ("Nice!", "Great job!"), even if the words weren't perfect.
  if (step.praiseAnyTry && (answer.option || answer.heard || answer.partial)) {
    await say("pip", randomItem(step.praiseAnyTry));
  } else if (answer.gaveUp && step.quietLine) await say("pip", step.quietLine);
  else if (answer.option && step.answerReply) await say("pip", step.answerReply);
  return step.goes;
}

// true when the child said the animal's name in Spanish on "Who is it?" this round.
let saidSpanishName = false;

// The "otherNames" entry the child said on "Who is it?" this round ("bunny", "porcupine"), or null.
let saidOtherName = null;

// "Say it with me" is said TOGETHER: Pip says it, the child joins in, and the story goes on. The
// microphone stays off and there is no praise, because the game can't know whether the child spoke.
// (settings.sayItTogether: false = the old way, where the child takes a turn after Pip.)
const sayTogether = () => content.settings.sayItTogether !== false;
async function sayItTogether(w) {
  stopListening();
  clearChoices();
  el.choices.classList.add("locked");
  const answer = toChoice(w.answer, true);
  const picture = answer.picture || (currentAnimal && currentAnimal.art);
  const card = document.createElement("div"); // a glowing picture to look at (not a button)
  card.className = "choice say-it glow";
  if (picture) card.innerHTML = `<div class="picture${picture === "in" || picture === "on" ? " in-on" : ""}">${buttonPicture(picture)}</div>`;
  const words = document.createElement("span");
  words.textContent = answer.text;
  card.appendChild(words);
  el.choices.appendChild(card);
  lastLines = [{ who: "pip", text: w.sayWithMe }];
  await say("pip", w.sayWithMe);
  await timeToFinish();
  clearChoices();
}
// A quiet moment, so slower talkers can finish the words.
const timeToFinish = () => wait((content.settings.sayItTogetherPause ?? 1.5) * 1000);

// The old way: "Say it with me: It's Hedgehog!" One turn for the child to say (or tap) it,
// then praise for ANY try ("Nice!", "Great job!"), and the story goes on.
// A little praise when the child names the right animal (settings.praiseAfterRightName).
async function praiseRightName() {
  const praise = content.settings.praiseAfterRightName;
  if (praise && praise.length) await say("pip", randomItem(praise));
}

async function sayItWithMe(w) {
  if (sayTogether()) return sayItTogether(w);
  await askStep({
    lines: [{ who: "pip", text: w.sayWithMe }],
    answer: w.answer,
    listenFor: w.listenFor,
    model: w.answer,
    tries: 1,
    praiseAnyTry: content.settings.praiseAfterSayItWithMe,
  });
}

// true when the child named a DIFFERENT animal on "Who is it?" this round (said "Bear" for Hedgehog).
// Then Pip says "It's Hedgehog! Say it with me: It's Hedgehog!" (ifWrongGuess in content.json).
let guessedWrongAnimal = false;
function noteWrongGuess(step, option) {
  if (!step.choices || step.needsAChoice || !option || !option.picture || !currentAnimal) return;
  if (option.picture !== currentAnimal.art) guessedWrongAnimal = true;
}

// The words the child is likely to say this turn: "in", "in the mitten", "owl", "it's owl"...
function expectedWords(step, options) {
  const words = options.flatMap((o) => [o.text, o.says, o.say, o.recast]);
  if (step.choices && !step.needsAChoice) words.push(...options.map((o) => "it's " + o.text));
  return [...new Set(words.filter(Boolean).map((w) => w.toLowerCase().replace(/[!.?,]/g, "").trim()))];
}

// ---------- HELPING THE CHILD GET TO THE RIGHT ANSWER ----------
// Some questions have a right answer: "Who is it?", "Where's Rabbit?" and "Where is Dog?". If the child
// taps a wrong picture, the wrong ones fade and stop working, the right one glows, and Pip models the
// answer. Then the child taps the right one. ("IN or ON?" when an animal arrives is the child's own
// choice, so both pictures always work there.) settings.guideToAnswer: false turns this off.
let neededHelp = false; // true when the child found the right picture with Pip's help
function rightAnswerFor(step) { // gives back a test for "is this the right one?", or null if any choice is fine
  if (content.settings.guideToAnswer === false) return null;
  if (step.oneRightAnswer) return step.rightGoes ? (o) => o.goes === step.rightGoes : null;
  if (step.choices) return step.needsAChoice || !currentAnimal || !step.choices.some((c) => c.picture === currentAnimal.art) ? null : (o) => o.picture === currentAnimal.art;
  return (step.otherChoices || []).length ? (o) => o.correct : null;
}
function modelLines(step) {
  if (step.guideLines) return step.guideLines;              // "Here's Rabbit," "In the mitten!"
  if (!step.choices) return [step.model];                   // "Hmmmm... Dog is NOT in the bucket. He's ON the sandcastle!"
  const named = currentAnimal.steps.find((s) => s.jumpOut); // "It's Rabbit!"
  return named ? named.lines.map((l) => l.text) : [];
}
// Gives back true when the child tapped the right picture (false = nobody tapped for a long time).
async function guideToAnswer(step, tap, isRight) {
  const right = tap.buttons.find((b) => isRight(b.option));
  if (el.mic) el.mic.remove(); // this part is for tapping
  tap.buttons.forEach((b) => {
    b.button.classList.remove("tap-me", "hint", "chosen");
    if (b === right) return;
    b.button.disabled = true;
    b.button.classList.add("faded", "off");
  });
  right.button.classList.add("tap-me");
  let found = false;
  const tapped = new Promise((done) => right.button.addEventListener("click", () => { found = true; hushVoice(); done(); }, { once: true }));
  el.choices.classList.remove("locked");
  const lines = modelLines(step);
  lastLines = lines.map((text) => ({ who: "pip", text }));
  for (let time = 0; time < 3 && !found; time++) { // Pip says it again if nobody taps
    for (const text of lines) if (!found) await say("pip", text);
    if (!found) await Promise.race([tapped, wait(10000)]);
  }
  el.choices.classList.add("locked");
  right.button.classList.remove("tap-me");
  if (found) {
    right.button.classList.add("chosen");
    await speak(right.option.says || right.option.say || right.option.text, 1.5, "child");
    neededHelp = true;
  }
  return found;
}

// No microphone (or it's blocked): wait for a tap. If nobody taps for a while, Pip says "Show me! Tap a picture!"
async function waitForATap(step, tapped) {
  const line = content.settings.showMe;
  if (content.settings.showMeWhenQuiet === false || !line || !hasRecording(line) || el.choices.querySelectorAll(".choice").length < 2) return tapped;
  const quick = await Promise.race([tapped, wait(10000)]);
  if (quick) return quick;
  for (const button of el.choices.querySelectorAll(".choice")) button.classList.add("tap-me");
  tapped.then(() => hushVoice());
  await say("pip", line);
  return tapped;
}

// The child said something, but the game couldn't tell if it was "in" or "on" (or, with quiet = true,
// Pip heard nothing at all, on any question with pictures). All the pictures glow, and
// Pip says "Show me! Tap a picture!" (settings.showMe; until it is recorded: "IN the mitten, or ON
// the mitten?"). The child can tap or say it again, as often as they like, for showMeSeconds.
// Only if nothing clear comes by then, Pip chooses, so the story can go on.
async function showMe(step, options, tapped, quiet = false) {
  let tap = null;
  tapped.then((t) => { tap = t; hushVoice(); });
  for (const button of el.choices.querySelectorAll(".choice")) button.classList.add("tap-me");
  const line = content.settings.showMe && hasRecording(content.settings.showMe) ? content.settings.showMe : step.askAgain;
  if (line) {
    if (line === step.askAgain) onLineStart = (ms, recorded) => hintButtons(line, ms, recorded);
    await say("pip", line);
    onLineStart = null;
  }
  const until = performance.now() + (content.settings.showMeSeconds || 12) * 1000;
  while (!tap && micAllowed && performance.now() < until) {
    const result = await Promise.race([
      tapped.then((t) => ({ tap: t })),
      listenOnce(undefined, Math.max(1.5, (until - performance.now()) / 1000), (g) => answersStep(step, options, g)).then((guesses) => ({ guesses })),
    ]);
    if (result.tap) break;
    const match = matchSpeech(step, options, result.guesses);
    if (match.ok) return match;
  }
  if (!tap && !micAllowed) await tapped;
  if (tap) return { tap };
  if (!step.choices) { // "Where is Dog?": Pip explains, then they say it together
    await say("pip", step.model);
    await wait(700);
    if (step.ifWrongSayWithMe) await sayItTogether(step.ifWrongSayWithMe);
    return { gaveUp: true };
  }
  if (!step.needsAChoice || step.oneRightAnswer) return { gaveUp: true, option: options[0] }; // Pip models the answer
  const decided = pipDecides(step, options);
  return { ...decided, unsure: quiet && decided.unsure }; // no "Say it with me: IN" after a voice: they may have said "on"
}

// Nothing clear was said. Pip picks the place the animal likes
// ("likes" in content.json) and says so. The words are in settings.letsPut, or in the step's
// own "ifUnclear". Until that line is recorded, Pip says "IN the mitten!" instead.
function pipDecides(step, options) {
  const goes = step.ifUnclear ? step.ifUnclear.goes : (currentAnimal && currentAnimal.likes) || "in";
  const option = options.find((o) => o.goes === goes) || options[0];
  let line = step.ifUnclear && step.ifUnclear.pipSays;
  if (!line && content.settings.letsPut && currentAnimal && option.recast) {
    line = content.settings.letsPut.replace("{name}", currentAnimal.name).replace("{where}", option.recast.replace("!", ""));
  }
  if (line && !hasRecording(line)) line = null;
  return { unsure: !step.ifUnclear, option: line ? { ...option, recast: line } : option };
}

// Is there a recording of Pip saying this? (Yes for every line when the computer voice is used.)
function hasRecording(line) {
  return content.settings.useRecordings === false || Boolean(readyRecordings[`audio/pip/${fileNameFor(line.toLowerCase())}.mp3`]);
}

// Listen for the child's answer, up to 2 tries. Tapping a button works at any time.
// triesUsed = 1 when the child already had an early turn.
async function talkOrTap(step, tapped, triesUsed = 0) {
  // The same answer list showChoices uses, plus the key words for each choice.
  const options = step.choices
    ? step.choices.map((c) => ({ ...toChoice(c, true), goes: c.goes, recast: c.recast, listenFor: c.listenFor || [c.text] }))
    : [toChoice(step.answer, true), ...(step.otherChoices || []).map((c) => toChoice(c, false))];
  expecting = expectedWords(step, options);
  await waitUntilUnlocked(); // wait until the buttons are ready
  const mic = el.mic && el.mic.isConnected ? el.mic : showMicButton();
  // Tapping the microphone starts the child's turn over, with the whole time to talk.
  mic.addEventListener("click", () => { if (currentListener) currentListener.moreTime(); });

  const tries = step.tries || content.settings.micTries || 2;
  let heardSomething = false; // did the child say anything at all? (for praising a try)
  // When Pip hears nothing at all: "Show me! Tap a picture!"
  const canShowMe = content.settings.showMeWhenQuiet !== false && content.settings.showMe && hasRecording(content.settings.showMe) && options.length > 1;
  if (triesUsed && canShowMe) return showMe(step, options, tapped, true); // (the early turn was quiet)
  for (let attempt = 1 + triesUsed; attempt <= Math.max(tries, 1 + triesUsed); attempt++) {
    const result = await Promise.race([
      tapped.then((tap) => ({ tap })),
      listenOnce(undefined, undefined, (g) => answersStep(step, options, g)).then((guesses) => ({ guesses })),
    ]);
    if (result.tap) return result;
    if (!micAllowed) return { tap: await waitForATap(step, tapped) }; // the microphone can't be used
    const words = result.guesses.some((g) => g.trim());
    if (words || voiceHeard()) heardSomething = true;
    if (!words && voiceHeard()) {
      // The child talked, but Chrome sent no words. "Who is it?": any guess counts, so this one does too.
      if (step.choices && !step.needsAChoice && currentAnimal) return { gaveUp: true, heard: true, option: options[0] };
    }
    if (!words && !heardSomething && canShowMe) return showMe(step, options, tapped, true);
    const match = matchSpeech(step, options, result.guesses);
    if (match.ok || match.close) return match;
    // "In or on?": somebody talked, but the game can't tell which one it was. Pip never picks for
    // them here (they may have said "on"!). In "Where is everybody?", Pip helps with the right words.
    if (step.needsAChoice && heardSomething) return step.oneRightAnswer ? { gaveUp: true } : showMe(step, options, tapped);
    if (match.partial) {
      // Right word, small word missing: Pip expands it, and the child gets one chance to say it again.
      el.choices.classList.add("locked");
      await say("pip", step.expand || step.model);
      el.choices.classList.remove("locked");
      const again = await Promise.race([tapped.then((tap) => ({ tap })), listenOnce(undefined, undefined, (g) => answersStep(step, options, g)).then(() => ({}))]);
      return again.tap ? again : match; // either way, the story goes on
    }
    // Did the child say the opposite word ("on" instead of "in")?
    const opposite = step.oppositeWords && heardAny(result.guesses, step.oppositeWords);
    if (attempt < tries || opposite) {
      // Never "wrong". Pip recasts, stressing the target word: "IN the mitten!"
      el.choices.classList.add("locked");
      if (!step.choices && step.ifWrongSayWithMe && sayTogether()) {
        await say("pip", step.model);
        await wait(700);
        await sayItTogether(step.ifWrongSayWithMe);
        return { gaveUp: true };
      }
      if (!step.choices) {
        if (!opposite) await say("pip", content.settings.sayTogether || "Let's say it together!");
        await say("pip", step.model || options[0].text);
        if (!opposite && sayTogether() && !(step.otherChoices || []).length) { await timeToFinish(); return { gaveUp: true }; } // said together: no second turn
      } else if (step.askAgain) {
        if (step.needsAChoice) onLineStart = (ms, recorded) => hintButtons(step.askAgain, ms, recorded);
        await say("pip", step.askAgain); // "In the mitten, or on the mitten?"
        onLineStart = null;
      }
      el.choices.classList.remove("locked");
    }
  }
  // The child stayed quiet on "in or on?": Pip chooses, and then they say it together.
  if (step.needsAChoice && currentAnimal && !step.oneRightAnswer && !step.ifUnclear && content.settings.sayItWhenUnsure !== false) return pipDecides(step, options);
  // After 2 tries, the story just keeps going, happily.
  return { gaveUp: true, heard: heardSomething, option: step.choices ? options[0] : null };
}

// Wait until the answer buttons can be tapped (Pip may still be reading them).
async function waitUntilUnlocked() {
  while (el.choices.classList.contains("locked")) await wait(100);
}

// Make a new spot for an animal IN or ON the mitten.
function makeSpot(animal, where) {
  const spot = document.createElement("div");
  spot.dataset.name = animal.name;
  spot.dataset.art = ANIMAL_SIZES[animal.art] ? animal.art : "other";
  spot.className = (where === "on" ? "sitter " : "peeker ") + (animal.art || "");
  spot.innerHTML = animalArt(animal);
  addLife(spot);
  (where === "on" ? el.onTop : el.inside).appendChild(spot);
  return spot;
}

// Make a "flying" copy of an animal that hops from one place to another.
// from and to are boxes on the screen. groundHops = little hops along the sand first.
async function hop(art, from, to, groundHops, lift = 70) {
  const sceneBox = el.scene.getBoundingClientRect();
  const flyer = document.createElement("div");
  flyer.className = "flyer hopping";
  flyer.innerHTML = art;
  flyer.style.left = from.left - sceneBox.left + "px";
  flyer.style.top = from.top - sceneBox.top + "px";
  flyer.style.width = from.width + "px";
  el.scene.appendChild(flyer);

  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const scale = to.width / from.width;
  const hops = groundHops + 1;
  const frames = [{ transform: "translate(0px, 0px) scale(1)" }];
  for (let i = 1; i <= hops; i++) {
    const last = i === hops;
    const x = (dx * i) / hops;
    const y = last ? dy : 0;                          // stay on the ground until the last hop
    const size = 1 + ((scale - 1) * i) / hops;
    const peak = Math.min(0, y) - (last ? lift : 50);   // how high this hop goes
    frames.push({ transform: `translate(${x - dx / hops / 2}px, ${peak}px) scale(${size})` });
    frames.push({ transform: `translate(${x}px, ${y}px) scale(${size}, ${last ? size : size * 0.9})` }); // squish on landing
  }
  const duration = 450 * hops * SPEED;
  for (let i = 1; i <= hops; i++) setTimeout(popSoftSound, (duration * i) / hops);
  await flyer.animate(frames, { duration, easing: "ease-in-out", fill: "forwards" }).finished;
  return flyer;
}

// Walk across the sand: the feet step one after the other, and the animal waddles a little.
function sandStep() { if (audio && soundOn) noiseBurst(0, 0.12, 1500, 0.07); }
async function walk(art, from, to) {
  const sceneBox = el.scene.getBoundingClientRect();
  const flyer = document.createElement("div");
  flyer.className = "flyer walking";
  flyer.innerHTML = art;
  flyer.style.left = from.left - sceneBox.left + "px";
  flyer.style.top = from.top - sceneBox.top + "px";
  flyer.style.width = from.width + "px";
  el.scene.appendChild(flyer);
  const dx = to.left - from.left;
  const dy = to.top - from.top;
  // Everyone takes about the same time, but a longer way takes a little longer.
  const duration = Math.min(3000, Math.max(1100, 900 + (Math.abs(dx) / sceneBox.width) * 3600)) * SPEED;
  const steps = setInterval(sandStep, 380 * SPEED);
  await flyer.animate(
    [{ transform: "translate(0px, 0px)" }, { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})` }],
    { duration, easing: "cubic-bezier(0.3, 0.1, 0.7, 0.9)", fill: "forwards" }
  ).finished;
  clearInterval(steps);
  flyer.classList.remove("walking");
  return flyer;
}
// Walk up beside the bucket, then one big jump to where it's going.
async function walkThenJump(art, from, to, size) {
  const home = el.mitten.getBoundingClientRect();
  const beside = { left: home.left + home.width * (338 / 340) - size * 0.1, top: from.bottom - size, width: size };
  let start = from;
  if (from.left > beside.left + size * 0.15) { // (if it's already next to the bucket, it just jumps)
    const walker = await walk(art, from, beside);
    start = walker.getBoundingClientRect();
    walker.remove();
  }
  return hop(art, { left: start.left, top: start.top, width: size }, to, 0);
}

// Fly from one place to another in a high, swooping arc (for Owl), with gentle wing-beat bobs.
async function fly(art, from, to) {
  const sceneBox = el.scene.getBoundingClientRect();
  const flyer = document.createElement("div");
  flyer.className = "flyer flying"; // (Bird's wings flap while she flies: style.css)
  flyer.innerHTML = art;
  flyer.style.left = from.left - sceneBox.left + "px";
  flyer.style.top = from.top - sceneBox.top + "px";
  flyer.style.width = from.width + "px";
  el.scene.appendChild(flyer);
  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const scale = to.width / from.width;
  const frames = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lift = Math.sin(t * Math.PI) * 140 + (i % 2 ? 10 : 0);   // up high in the middle, little bobs
    const tilt = i === 0 || i === steps ? 0 : i % 2 ? -7 : 5;      // rocks side to side as it flaps
    frames.push({ transform: `translate(${dx * t}px, ${dy * t - lift}px) rotate(${tilt}deg) scale(${1 + (scale - 1) * t})` });
  }
  const duration = 1800 * SPEED;
  setTimeout(popSoftSound, duration);
  await flyer.animate(frames, { duration, easing: "ease-in-out", fill: "forwards" }).finished;
  return flyer;
}

// The animal hops from where it is now (fromBox) to IN or ON the mitten.
async function hopTo(fromBox, animal, where) {
  const from = fromBox.getBoundingClientRect();
  const art = animalArt(animal);
  const realSize = (ANIMAL_SIZES[animal.art] || ANIMAL_SIZES.other).size * el.mittenArea.offsetWidth;
  fromBox.style.visibility = "hidden";

  if (where === "on") {
    // Hop, hop, hop... and up onto the top of the mitten. (Owl flies instead.)
    const spot = makeSpot(animal, "on");
    spot.style.visibility = "hidden";
    layoutMitten();
    const to = spot.getBoundingClientRect();
    pipFlyHome(); // if Pip is sitting on the mitten, she flutters back up to her corner now
    const flyer = animal.travel === "fly" ? await fly(art, from, to) : await walkThenJump(art, from, to, realSize);
    flyer.remove();
    spot.style.visibility = "";
    return spot;
  }

  // Hop, hop, hop... up to the top of the bucket, then PLOP! down inside.
  const homeBox = el.mitten.getBoundingClientRect();
  const bucketX = homeBox.left + homeBox.width * (272 / 340);
  const rimY = homeBox.top + homeBox.height * (BUCKET.rim / 240);
  const above = { left: bucketX - realSize * 0.4, top: rimY - realSize * 0.85, width: realSize * 0.8 };
  pipFlyHome(); // if Pip is sitting on the castle, she flutters back up to her corner now
  const flyer = animal.travel === "fly" ? await fly(art, from, above) : await walkThenJump(art, from, above, realSize);
  popSoftSound();
  flyer.style.zIndex = 2;
  await flyer.animate(
    [{ transform: flyer.style.transform || getComputedStyle(flyer).transform, opacity: 1 },
     { transform: `${getComputedStyle(flyer).transform === "none" ? "" : getComputedStyle(flyer).transform} translateY(45%)`, opacity: 0 }],
    { duration: 450 * SPEED, easing: "ease-in", fill: "forwards" }
  ).finished;
  flyer.remove();

  // Now it's inside. Everyone scoots over to make room, and the new animal pops up in the bucket.
  const spot = makeSpot(animal, "in");
  spot.style.visibility = "hidden";
  stretchMitten();
  await wait(800);
  spot.style.visibility = "";
  await spot.animate(
    [{ opacity: 0, transform: "scale(0.85)" }, { opacity: 1, transform: "scale(1.04)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }],
    { duration: 600 * SPEED, easing: "ease-out" }
  ).finished;
  return spot;
}

// How wide an animal is on the screen, in pixels. Everyone keeps the same size
// all the way through, so Bear is always big and Mouse is always tiny.
function animalWidth(animal) {
  return (ANIMAL_SIZES[animal.art] || ANIMAL_SIZES.other).size * el.mittenArea.offsetWidth;
}

// Where the left edge of the rock is, measured from the left of the scene.
function trunkLeft() {
  const trunk = el.bigTree.querySelector(".trunk").getBoundingClientRect();
  return trunk.left - el.scene.getBoundingClientRect().left;
}

// How much of the animal shows when it peeks around the rock (0.45 = a bit less than half).
const PEEK_AMOUNT = 0.65;

// The animal comes up behind the rock (we hear it but can't see it),
// then peeks its head around the rock.
async function peekAroundTree(animal) {
  const visitor = el.visitor;
  const width = animalWidth(animal);
  if (animal.arrival === "sand" || animal.arrival === "wave") return peekFromSand(animal);
  if (animal.arrival === "fly") return flyIn(animal);
  if (animal.arrival === "sea") return floatIn(animal);
  if (animal.arrival === "run") return runIn(animal);
  const peekAmt = animal.art === "turtle" ? 0.36 : PEEK_AMOUNT; // Turtle: just his head and a smidge of shell
  const edge = trunkLeft();
  // Everything to the right of the rock's edge is hidden "behind the rock".
  el.peekClip.style.width = edge + "px";
  el.peekClip.appendChild(visitor);
  visitor.style.width = width + "px";
  visitor.style.left = edge - width * peekAmt + "px";
  visitor.style.transform = `translateX(${width * peekAmt}px)`; // start all the way hidden
  visitor.classList.add("peeking"); // (Rabbit's ear flops out while peeking: see style.css)

  // Turtle crawls out low, seen from the side, so he stays hidden behind the small rock.
  if (animal.art === "turtle" && ART.turtleSide) place(visitor, ART.turtleSide());
  // Someone is behind the rock! The rock wiggles and a little sand falls off it.
  // (At the beach, the rock doesn't move: we just hear a soft scrape.)
  if (animal.scrape) { noiseBurst(0, 0.6, 1400, 0.25); await wait(800); }
  else await shakeTree();
  await wait(400);

  // Peek!
  await visitor.animate(
    [
      { transform: `translateX(${width * peekAmt}px)` },
      { transform: "translateX(-4%)", offset: 0.75 },
      { transform: "translateX(0)" },
    ],
    { duration: 900 * SPEED, easing: "ease-out", fill: "forwards" }
  ).finished;
  visitor.style.transform = "translateX(0)";
}

// Where an animal stands once it's out: on the sand, just left of the rock.
function standingLeft(animal) {
  return trunkLeft() - animalWidth(animal) * 1.08;
}

// The sand wiggles, and the animal pokes up out of it (only the top shows).
// "wave": a wave rolls up the sand first, and when it slides back, there's someone there!
const SAND_PEEK = 50; // how much of the animal is still under the sand while it peeks (in %)
async function peekFromSand(animal) {
  const visitor = el.visitor;
  const width = animalWidth(animal);
  el.scene.appendChild(visitor);
  visitor.dataset.arrival = animal.arrival;
  visitor.style.width = width + "px";
  visitor.style.left = standingLeft(animal) + "px";
  const under = (t) => ({ transform: `translateY(${t}%)`, clipPath: `inset(0 0 ${t}% 0)` });
  Object.assign(visitor.style, under(100));
  if (animal.arrival === "wave") await washUp(visitor);
  else await sandWiggle(visitor, width);
  const peek = animal.arrival === "wave" ? 28 : SAND_PEEK; // the wave leaves Starfish lying in the wet sand
  await visitor.animate([under(100), under(peek - 6), under(peek)], { duration: 700 * SPEED, easing: "ease-out" }).finished;
  Object.assign(visitor.style, under(peek));
}

// Little bumps of sand jiggle and sprinkle where someone is hiding underneath.
async function sandWiggle(visitor, width) {
  const box = visitor.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  const mound = document.createElement("div");
  mound.className = "sand-mound";
  mound.style.width = width * 0.9 + "px";
  mound.style.left = box.left - sceneBox.left + width * 0.05 + "px";
  mound.style.top = sceneBox.height * 0.95 - width * 0.12 + "px";
  el.scene.appendChild(mound);
  rustleSound();
  for (let i = 0; i < 10; i++) {
    const grain = document.createElement("div");
    grain.className = "snow-clump";
    grain.style.background = ["#dcb87c", "#ecca90", "#cda262"][i % 3];
    grain.style.left = box.left - sceneBox.left + width * (0.2 + Math.random() * 0.6) + "px";
    grain.style.top = sceneBox.height * 0.95 - width * 0.1 + "px";
    el.scene.appendChild(grain);
    grain.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 60}px, ${-30 - Math.random() * 30}px)`, opacity: 1, offset: 0.5 }, { transform: `translate(${(Math.random() - 0.5) * 90}px, 0)`, opacity: 0 }],
      { duration: 900 * SPEED, delay: Math.random() * 600 * SPEED, fill: "both" }).finished.then(() => grain.remove());
  }
  await mound.animate([{ transform: "scale(1, 0.6)" }, { transform: "scale(1.05, 1.1) rotate(-3deg)" }, { transform: "scale(0.95, 0.9) rotate(3deg)" }, { transform: "scale(1.05, 1.1) rotate(-2deg)" }, { transform: "scale(1)" }],
    { duration: 1400 * SPEED, easing: "ease-in-out" }).finished;
  mound.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500 * SPEED, delay: 800 * SPEED, fill: "forwards" }).finished.then(() => mound.remove());
}

// A big foamy wave rolls up the sand... and slides back out.
async function washUp(visitor) {
  const box = visitor.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  const wave = document.createElement("div");
  wave.className = "wash";
  wave.style.left = box.left - sceneBox.left - box.width * 0.8 + "px";
  wave.style.width = box.width * 2.6 + "px";
  wave.style.top = box.bottom - sceneBox.top - box.width * 0.25 + "px";
  wave.style.height = box.width * 0.35 + "px";
  el.scene.appendChild(wave);
  noiseBurst(0, 1.8, 600, 0.35); // whoosh
  await wave.animate([{ transform: "translateY(-160%) scaleY(0.4)", opacity: 0 }, { transform: "translateY(0) scaleY(1)", opacity: 0.95, offset: 0.45 }, { transform: "translateY(-40%) scaleY(0.6)", opacity: 0.9, offset: 0.7 }, { transform: "translateY(-160%) scaleY(0.3)", opacity: 0 }],
    { duration: 2200 * SPEED, easing: "ease-in-out" }).finished;
  wave.remove();
}

// Where a spot in the beach picture (1000 x 600) is on the screen, measured up from the
// animals' standing line. (The picture is lined up with the bottom of the scene.)
function heightAboveSand(pictureY) {
  const box = el.scene.getBoundingClientRect();
  const scale = Math.max(box.width / 1000, box.height / 600);
  return box.height * 0.95 - (box.height - (600 - pictureY) * scale);
}

// The animal floats in from far out in the ocean, bobbing on the little waves.
async function floatIn(animal) {
  const visitor = el.visitor;
  const width = animalWidth(animal);
  el.scene.appendChild(visitor);
  visitor.dataset.arrival = "sea";
  visitor.style.width = width + "px";
  visitor.style.left = standingLeft(animal) + "px";
  const up = heightAboveSand(410) - width * 0.55;  // in the water, near the shore
  const far = heightAboveSand(350) - width * 0.3;  // far out in the sea
  const near = `translate(${-width * 0.6}px, ${-up}px) scale(0.8)`;
  visitor.style.transform = near;
  visitor.style.clipPath = "inset(0 0 25% 0)"; // the bottom is under the water
  visitor.classList.add("floating");
  await visitor.animate([{ transform: `translate(${-width * 3}px, ${-far}px) scale(0.4)`, opacity: 0 },
    { transform: `translate(${-width * 2.4}px, ${-far}px) scale(0.45)`, opacity: 1, offset: 0.15 },
    { transform: near }], { duration: 4800 * SPEED, easing: "ease-out" }).finished;
}

// The animal runs in from the right, far away by the water: behind the rock, the bucket
// and the sandcastle, all the way to the left, then back to the middle. Woof!
async function runIn(animal) {
  const visitor = el.visitor;
  const width = animalWidth(animal);
  const sceneBox = el.scene.getBoundingClientRect();
  el.scene.appendChild(visitor);
  visitor.dataset.arrival = "run";
  visitor.classList.add("far"); // behind everything (style.css)
  visitor.style.width = width + "px";
  const left = standingLeft(animal);
  visitor.style.left = left + "px";
  const up = heightAboveSand(462);
  const S = 0.5; // smaller, because he's far away
  place(visitor, ART.dogRun()); // from the side, with his legs running
  // He is drawn running to the right, so he is flipped over when he runs to the left.
  const at = (x, way, offset) => ({ transform: `translate(${x - left}px, ${-up}px) scale(${S * way}, ${S})`, offset });
  // First he runs in from the right, all the way to the left...
  const barks = setInterval(() => { if (soundOn && audio && visitor.classList.contains("far")) ANIMAL_NOISES.softWoof(); }, 1300 * SPEED);
  const patter = setInterval(() => { if (visitor.classList.contains("far")) sandStep(); }, 260 * SPEED);
  const a = sceneBox.width * 0.01, b = sceneBox.width * 0.62;
  await visitor.animate([at(sceneBox.width + width * 0.2, -1, 0), at(a, -1, 1)], { duration: 3000 * SPEED, easing: "linear" }).finished;
  // ...then back and forth, back and forth, the whole time the child is guessing.
  visitor.animate([at(a, -1, 0), at(a, 1, 0.03), at(b, 1, 0.5), at(b, -1, 0.53), at(a, -1, 1)], { duration: 6000 * SPEED, iterations: Infinity, id: "zoom" });
  visitor.dataset.barks = barks;
  visitor.dataset.patter = patter;
}

// The animal flies in from the sky and flutters up high, over the sea.
async function flyIn(animal) {
  const visitor = el.visitor;
  const width = animalWidth(animal);
  const sceneBox = el.scene.getBoundingClientRect();
  el.scene.appendChild(visitor);
  visitor.dataset.arrival = "fly";
  visitor.classList.add("flying");
  visitor.style.width = width + "px";
  visitor.style.left = standingLeft(animal) + "px";
  const hover = `translate(${-width * 0.4}px, ${-sceneBox.height * 0.45}px)`;
  visitor.style.transform = hover;
  // Squawk, squawk! (the whole time she's up in the sky)
  softSquawk();
  visitor.dataset.squawks = setInterval(() => { if (soundOn && audio && visitor.classList.contains("flying")) softSquawk(); }, 2200 * SPEED);
  await visitor.animate(
    [{ transform: `translate(${sceneBox.width * 0.4}px, ${-sceneBox.height * 0.8}px) rotate(-10deg)` },
     { transform: `translate(${sceneBox.width * 0.15}px, ${-sceneBox.height * 0.5}px) rotate(8deg)`, offset: 0.5 },
     { transform: hover }],
    { duration: 2000 * SPEED, easing: "ease-out" }
  ).finished;
  visitor.classList.add("hovering"); // gently bobs up and down in the sky (style.css)
}
function softSquawk() { voice.quietUntil = performance.now() + 850; slideNote(900, 620, 0, 0.22, "sawtooth", 0.07); slideNote(950, 640, 0.3, 0.26, "sawtooth", 0.07); }

// Out of the sand, or down from the sky, to stand on the beach.
async function comeOut(animal) {
  const visitor = el.visitor;
  const from = visitor.style.transform;
  const fromClip = visitor.style.clipPath || "inset(0 0 0% 0)";
  visitor.classList.remove("hovering");
  visitor.classList.add("out");
  const landing = () => visitor.classList.remove("flying");
  popSoftSound();
  let stayAt = "";
  if (visitor.dataset.arrival === "fly") {
    // She swoops down and lands ON the rock, still squawking.
    clearInterval(+visitor.dataset.squawks);
    softSquawk();
    setTimeout(softSquawk, 900 * SPEED);
    const sceneBox = el.scene.getBoundingClientRect();
    const rock = el.bigTree.querySelector(".tier-bottom path").getBoundingClientRect();
    const v = visitor.getBoundingClientRect();
    const w = parseFloat(visitor.style.width);
    const baseLeft = parseFloat(visitor.style.left);
    const dx = rock.left - sceneBox.left + rock.width * 0.3 - (baseLeft + w / 2);
    const dy = rock.top + rock.height * 0.06 - (sceneBox.top + sceneBox.height * 0.95);
    stayAt = `translate(${dx}px, ${dy}px)`;
    await visitor.animate([{ transform: from }, { transform: `translate(${dx * 0.5}px, ${dy - 60}px) rotate(-8deg)`, offset: 0.6 }, { transform: stayAt }],
      { duration: 1200 * SPEED, easing: "ease-in-out" }).finished;
    landing();
  } else if (visitor.dataset.arrival === "run" && animal.zoomies) {
    return; // Dog keeps running around by the water until he jumps on the sandcastle!
  } else if (visitor.dataset.arrival === "run") {
    const where = getComputedStyle(visitor).transform; // wherever he is in his running loop
    visitor.getAnimations().forEach((an) => an.cancel());
    clearInterval(+visitor.dataset.barks);
    clearInterval(+visitor.dataset.patter);
    visitor.classList.remove("far", "wagging");
    await visitor.animate([{ transform: where }, { transform: "translate(0, -6%)", offset: 0.5 }, { transform: "translate(0, 0)" }],
      { duration: 1100 * SPEED, easing: "ease-in-out" }).finished;
  } else if (visitor.dataset.arrival === "sea") {
    // A little wave carries Starfish up onto the sand.
    noiseBurst(0, 1.2, 600, 0.2);
    await visitor.animate([{ transform: from, clipPath: fromClip }, { transform: "translate(0, -8%) rotate(20deg)", clipPath: "inset(0 0 0% 0)", offset: 0.7 }, { transform: "translate(0, 0)", clipPath: "inset(0 0 0% 0)" }],
      { duration: 1400 * SPEED, easing: "ease-in-out" }).finished;
    visitor.classList.remove("floating");
  } else {
    await visitor.animate([{ transform: from, clipPath: fromClip }, { transform: "translateY(-30%)", clipPath: "inset(0 0 0% 0)", offset: 0.55 }, { transform: "translateY(0) scale(1.06, 0.92)", clipPath: "inset(0 0 0% 0)", offset: 0.85 }, { transform: "translateY(0)", clipPath: "inset(0 0 0% 0)" }],
      { duration: 800 * SPEED, easing: "ease-out" }).finished;
  }
  visitor.style.transform = stayAt;
  visitor.style.clipPath = "";
  popSoftSound();
}

// The animal jumps all the way out from behind the rock, in front of it.
async function jumpOut(animal) {
  if (el.visitor.dataset.arrival) { pipFlyHome(); return comeOut(animal); }
  pipFlyHome(); // Pip flutters back up to her corner as the animal jumps out (only the first time)
  const visitor = el.visitor;
  const width = animalWidth(animal);
  const startLeft = parseFloat(visitor.style.left);
  const endLeft = trunkLeft() - width * 1.08; // just to the left of the trunk
  const dx = endLeft - startLeft;
  if (animal.art === "turtle") {
    // Crawl, crawl, crawl out from behind the rock (no jumping). He stays behind the rock's
    // edge while he crawls, so more of him shows bit by bit. Then he turns to say hi.
    const steps = [];
    for (let i = 0; i <= 8; i++) steps.push({ transform: `translate(${dx * i / 8}px, ${i % 2 ? -2 : 0}%)` });
    await visitor.animate(steps, { duration: 1800 * SPEED, easing: "linear" }).finished;
    visitor.style.left = endLeft + "px";
    visitor.style.transform = "";
    el.scene.appendChild(visitor); // all the way out now
    visitor.classList.remove("peeking", "behind-bush");
    visitor.classList.add("out");
    await visitor.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0.1)" }], { duration: 160 * SPEED }).finished;
    place(visitor, ART.turtle());
    await visitor.animate([{ transform: "scaleX(0.1)" }, { transform: "scaleX(1)" }], { duration: 160 * SPEED }).finished;
    popSoftSound();
    return;
  }
  el.scene.appendChild(visitor); // out from behind the rock
  visitor.classList.remove("peeking", "behind-bush");
  visitor.classList.add("out");
  const lift = Math.max(60, width * 0.45);
  popSoftSound();
  await visitor.animate(
    [
      { transform: "translate(0, 0)" },
      { transform: `translate(${dx * 0.5}px, ${-lift}px)`, offset: 0.45 },
      { transform: `translate(${dx}px, 0) scale(1.06, 0.92)`, offset: 0.85 },  // squish on landing
      { transform: `translate(${dx}px, 0)` },
    ],
    { duration: 800 * SPEED, easing: "ease-in-out" }
  ).finished;
  visitor.style.left = endLeft + "px";
  visitor.style.transform = "";
  popSoftSound();
}

// The rock wiggles, and a little sand falls off.
// Only the layers near the hiding animal shake: the bottom branches for most
// animals, the bottom and middle for big Bear ("shakeLayers" in content.json).
const TIER_LEVEL = { top: 0.8, middle: 0.86, bottom: 0.93 }; // how far down the rock each layer is
async function shakeTree(animal = currentAnimal) {
  const layers = (animal && animal.shakeLayers) || ["bottom"];
  rustleSound();
  const tree = el.bigTree.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  // Sand falls from the wiggling rock.
  for (let i = 0; i < 16; i++) {
    const clump = document.createElement("div");
    clump.className = "snow-clump";
    clump.style.background = ["#f3dca6", "#e3c487", "#efd398", "#ffffff"][i % 4]; // little sprinkles of sand
    const side = i % 2 ? 0.12 : 0.88;                    // left or right end of a branch
    const level = TIER_LEVEL[layers[i % layers.length]];  // which branch layer
    const spread = 0.2 + level * 0.25;
    clump.style.left = tree.left - sceneBox.left + tree.width * (0.5 + (side - 0.5) * spread * 2 + (Math.random() - 0.5) * 0.1) + "px";
    clump.style.top = tree.top - sceneBox.top + tree.height * level + "px";
    el.scene.appendChild(clump);
    clump.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transform: `translate(${(Math.random() - 0.5) * 30}px, ${tree.height * (0.95 - level)}px) scale(0.6)`, opacity: 0 },
      ],
      { duration: (900 + Math.random() * 500) * SPEED, delay: (100 + Math.random() * 1000) * SPEED, easing: "ease-in", fill: "both" }
    ).finished.then(() => clump.remove());
  }
  // Each shaking layer swishes side to side like a skirt, big at first, then settling.
  // (The trunk and the other layers stay still.)
  const shakes = layers.map((name, n) => {
    const tier = el.bigTree.querySelector(".tier-" + name);
    if (!tier) return Promise.resolve();
    const big = Math.max(1, (content.settings.shakeAmount ?? 12) - n * 3); // the lowest layer shakes the most
    const swish = (deg) => `rotate(${deg}deg) skewX(${-deg * 0.8}deg)`;
    return tier.animate(
      [
        { transform: swish(0) },
        { transform: swish(-big) },
        { transform: swish(big * 0.9) },
        { transform: swish(-big * 0.8) },
        { transform: swish(big * 0.6) },
        { transform: swish(-big * 0.45) },
        { transform: swish(big * 0.3) },
        { transform: swish(-big * 0.15) },
        { transform: swish(0) },
      ],
      { duration: 1800 * SPEED, easing: "ease-in-out", delay: n * 90 * SPEED }
    ).finished;
  });
  await Promise.all(shakes);
}

// Put the animal's speech bubble just above an animal on the screen.
function placeAnimalBubble(box) {
  const b = box.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  el.animalBubble.style.left = Math.max(10, b.left - sceneBox.left - b.width * 0.2) + "px";
  el.animalBubble.style.right = "auto";
  el.animalBubble.style.top = "auto";
  el.animalBubble.style.bottom = Math.min(sceneBox.height * 0.8, sceneBox.bottom - b.top + 8) + "px";
}

// A small frosty puff of breath floats up from the visiting animal's mouth.
function coldBreath() {
  if (content.settings.season !== "winter") return; // it's warm, so no frosty breath
  const box = el.visitor.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  if (!el.visitor.innerHTML || box.width === 0) return;
  for (let i = 0; i < 3; i++) {
    const puff = document.createElement("div");
    puff.className = "breath";
    puff.style.left = box.left - sceneBox.left + box.width * (0.38 + i * 0.04) + "px";
    puff.style.top = box.top - sceneBox.top + box.height * 0.58 + "px";
    el.scene.appendChild(puff);
    puff.animate(
      [
        { transform: "translate(0, 0) scale(0.4)", opacity: 0 },
        { transform: `translate(${-14 - i * 8}px, -10px) scale(1)`, opacity: 0.9, offset: 0.3 },
        { transform: `translate(${-34 - i * 14}px, -36px) scale(1.6)`, opacity: 0 },
      ],
      { duration: 1400 * SPEED, delay: i * 120 * SPEED, easing: "ease-out", fill: "both" }
    ).finished.then(() => puff.remove());
  }
}

// The mitten stretches (or shrinks back) with a "boing" to fit the animals inside snugly.
function stretchMitten() {
  const oldSize = parseFloat(el.mittenArea.style.getPropertyValue("--grow")) || MITTEN_START_SIZE;
  const newSize = layoutMitten();
  el.mittenArea.style.setProperty("--grow", newSize);
  el.mittenArea.animate(
    [
      { transform: `scale(${oldSize})` },
      { transform: `scale(${newSize * 1.05}, ${newSize * 0.95})`, offset: 0.4 },
      { transform: `scale(${newSize * 0.98}, ${newSize * 1.02})`, offset: 0.7 },
      { transform: `scale(${newSize})` },
    ],
    { duration: 800 * SPEED, easing: "ease-out" }
  );
}

// Send the visitor box back off the screen, empty, ready for the next animal.
function resetVisitor() {
  const visitor = el.visitor;
  visitor.getAnimations().forEach((a) => a.cancel());
  visitor.classList.remove("out", "peeking", "hovering", "flying", "floating", "far", "wagging");
  visitor.style.clipPath = "";
  clearInterval(+visitor.dataset.barks);
  clearInterval(+visitor.dataset.patter);
  clearInterval(+visitor.dataset.squawks);
  delete visitor.dataset.arrival;
  visitor.innerHTML = "";
  visitor.style.visibility = "";
  visitor.style.transform = "";
  el.peekClip.appendChild(visitor); // back behind the rock
}

let saidBucketFull = false;
// One animal's round.
async function playRound(animal) {
  currentAnimal = animal;

  // (1) Pip may say something first ("Oh, I hear something!"). Then the rock wiggles,
  //     and the animal peeks its head around it, puffing little frosty breaths: it's cold!
  if (animal.knock) { knockSound(); await wait(800); } // knock, knock!
  if (animal.shakeTreeFirst) await shakeTree(); // the rock wiggles before Pip says anything
  for (const line of animal.beforePeek || []) await say("pip", line);
  place(el.visitor, animalArt(animal)); // the animal appears (still hidden) only now
  // The pictures and the microphone are ready as soon as the animal can be seen (LISTEN SOONER).
  let early = null;
  const firstStep = animal.steps[0];
  const beginEarly = () => {
    if (early || !(early = startEarlyTurn(firstStep))) return;
    early.arriving = !arrived;
  };
  let arrived = false;
  const seenAfter = { sea: 900, run: 700, fly: 1000 }[animal.arrival]; // these can be seen while they arrive
  const seen = seenAfter ? wait(seenAfter).then(beginEarly) : Promise.resolve();
  if (animal.arrivingLine) {
    // Pip talks WHILE the animal arrives: "Oh look! Who's in the water?"
    lastLines = [{ who: "pip", text: animal.arrivingLine }];
    await Promise.all([peekAroundTree(animal), wait(animal.arrivingLineAfterMs ?? 1200).then(async () => {
      if (early && early.result) return; // already answered
      await say("pip", animal.arrivingLine);
      if (early && !firstStep.lines.length) early.pipIsDone(); // that was the question
    })]);
  } else {
    await peekAroundTree(animal);
  }
  arrived = true;
  if (early) early.arriving = false;
  await seen;
  beginEarly();
  // Dog barks quietly while he hides behind the rock (until he comes out).
  const barking = animal.barkWhileHiding ? setInterval(() => {
    if (!el.visitor.classList.contains("out") && soundOn && audio) ANIMAL_NOISES.softWoof();
  }, 2600 * SPEED) : null;
  const breathing = setInterval(coldBreath, 1600 * SPEED);
  coldBreath();
  // A clue: a bloop, a squawk... (Dog is already barking while he runs, and Pip is still talking.)
  const noise = animal.arrival === "run" && animal.arrivingLine ? Promise.resolve() : animalNoise(animal);
  // (If Pip already asked, the child's turn starts right away. If the child already answered, the story goes on.)
  // askAfterMs: Pip asks this soon after the animal comes up, without waiting for its noise to end.
  const readyToAsk = animal.askAfterMs != null ? wait(animal.askAfterMs) : noise.then(() => wait(500));
  if (!animal.arrivingLine) await (early ? early.unlessAnswered(readyToAsk) : readyToAsk);

  // (2)-(3) The questions from content.json, in order.
  // A step with "jumpOut" makes the animal jump out from behind the rock first.
  let chosen = animal.likes || "in";
  saidSpanishName = false;
  saidOtherName = null;
  guessedWrongAnimal = false;
  for (const step of animal.steps) {
    if (step.jumpOut && !el.visitor.classList.contains("out")) {
      await jumpOut(animal);
      placeAnimalBubble(el.visitor);
    }
    // If the child said the Spanish name, Pip says it back, then the English: "Yes, conejo! It's Rabbit!"
    // Another good name: "Yes, a bunny! It's Rabbit!" A close guess also gets "Say it with me":
    // "He looks like a porcupine! It's Hedgehog! Say it with me: It's Hedgehog!"
    if (step.jumpOut && saidOtherName) {
      const practice = saidOtherName.sayItWithMe && step.ifWrongGuess;
      // "puppy" is right too. "Yes, a puppy! It's Dog!" is already praise, so no "Great job!" before it.
      if (!practice && !/^yes\b/i.test(saidOtherName.pipSays)) await praiseRightName();
      await say("pip", saidOtherName.pipSays);
      if (practice) await sayItWithMe(step.ifWrongGuess);
      continue;
    }
    // Spanish counts as correct. Then "Say it with me: It's Rabbit!" so the child tries the English too.
    if (step.jumpOut && saidSpanishName && animal.spanish && animal.spanish.pipSays) {
      await say("pip", animal.spanish.pipSays);
      if (step.ifWrongGuess) await sayItWithMe(step.ifWrongGuess);
      continue;
    }
    // The child found the right picture with Pip's help: "Great job! Say it with me: It's Rabbit!"
    if (step.jumpOut && neededHelp) {
      await praiseRightName();
      if (step.ifWrongGuess) await sayItWithMe(step.ifWrongGuess);
      continue;
    }
    // If the child named a different animal: "It's Hedgehog! Say it with me: It's Hedgehog!"
    // and the child gets one turn to say it (or tap it). Then the story goes on.
    if (step.jumpOut && guessedWrongAnimal && step.ifWrongGuess) {
      for (const line of step.lines) await say(line.who, line.text);
      await sayItWithMe(step.ifWrongGuess);
      continue;
    }
    // The child named the right animal: a little praise first, then the name ("Nice! It's Turtle!").
    if (step.jumpOut) {
      await praiseRightName();
      for (const line of step.lines) await say(line.who, line.text);
      continue;
    }
    // Pip can ask the short way ("IN the mitten, or ON the mitten?") after the first animal, but it is
    // off: "Should he go..." is part of the story (shortQuestionAfterFirst in content.json).
    let question = null;
    if (step.needsAChoice && content.animals.indexOf(animal) > 0) {
      if (step.askAgain && content.settings.shortQuestionAfterFirst === true) question = step.askAgain;
      // An animal with an "askOnFirst" line hears ON first, so repeating Pip's last word isn't always "on".
      if (animal.askOnFirst && hasRecording(animal.askOnFirst)) question = animal.askOnFirst;
    }
    const asked = question ? { ...step, lines: [...step.lines.slice(0, -1), { who: "pip", text: question }] } : step;
    const answer = await askStep(asked, step === animal.steps[0] ? early : null);
    if (answer === "in" || answer === "on") chosen = answer;
  }
  if (!el.visitor.classList.contains("out")) await jumpOut(animal);
  clearInterval(barking);

  // Dog doesn't wait to be asked: he runs around the beach and jumps right ON the sandcastle!
  if (animal.zoomies) {
    clearInterval(breathing);
    hideBubbles();
    await zoomies(animal);
    return;
  }

  // If the rule is "sayNoFirst", the animal says so before it moves.
  // An animal can have its own rule (Bear: "I'm too big! I'll go ON the sandcastle!").
  const ownRule = animal.whenChildPicksTheOtherPlace || content.settings.whenChildPicksTheOtherPlace;
  if (ownRule === "sayNoFirst" && animal.likes && chosen !== animal.likes) {
    placeAnimalBubble(el.visitor);
    await say("animal", animal.changeMind);
    chosen = animal.likes;
  }

  // (4) The animal goes where the child chose, and Pip says the sentence.
  hideBubbles();
  clearInterval(breathing);
  let spot = await hopTo(el.visitor, animal, chosen);
  bellSound(content.animals.indexOf(animal)); // ding! one note, a step higher each animal
  resetVisitor();
  await say("pip", chosen === "on" ? animal.onSentence : animal.inSentence);

  // (5) If that's not where the animal likes to be, it says so and moves.
  const rule = ownRule || "goThenMove";
  const likes = animal.likes || chosen;
  if (rule === "goThenMove" && chosen !== likes && animal.changeMind) {
    // It pops up out of the bucket first, so we can see it talk.
    if (spot.parentElement === el.inside) { riseUp(spot); popSoftSound(); await wait(850); }
    placeAnimalBubble(spot);
    spot.classList.add("talking");
    await say("animal", animal.changeMind);
    spot.classList.remove("talking");
    hideBubbles();
    const oldSpot = spot;
    spot = await hopTo(oldSpot, animal, likes);
    oldSpot.remove();
    stretchMitten(); // the mitten settles to fit whoever is inside now
    if ("afterMoveLine" in animal) {
      if (animal.afterMoveLine) {
      // Bird says it herself: "I'm on the sandcastle!"
      placeAnimalBubble(spot);
      spot.classList.add("talking");
      await say("animal", animal.afterMoveLine, animal);
      spot.classList.remove("talking");
      hideBubbles();
      }
    } else await say("pip", likes === "on" ? animal.onSentence : animal.inSentence);
  }

  // (6) Pip talks about the stretchy mitten: "The mitten is getting bigger!"
  if (spot.parentElement === el.inside && animal.mittenLine) await say("pip", animal.mittenLine);
  // "The bucket is getting full!" once, as soon as there are at least 2 animals in the bucket.
  const fullLine = content.settings.bucketFullLine;
  if (fullLine && !saidBucketFull && el.inside.children.length >= (content.settings.bucketFullAt || 2)) {
    saidBucketFull = true;
    await say("pip", fullLine);
  }
  await wait(500);
}

// The beginning: Pip says hello. The mitten is already on the sand.
// "Say hi to me!" A tiny first turn, so the child finds out that Pip can hear them.
// Skipped when there is no microphone, or until Emily has recorded the lines.
async function sayHiTurn(line) {
  if (!micReady() || !hasRecording(line.text)) return;
  await say("pip", line.text);
  if (!micReady()) return;
  expecting = ["hi", "hi pip", "hello", "hello pip"];
  clearChoices();
  el.choices.classList.remove("locked");
  showMicButton();
  const guesses = await listenOnce(undefined, line.seconds || 6, (g) => heardAny(g, expecting));
  const heard = guesses.some((g) => g.trim()) || voiceHeard();
  if (heard) await wait(500); // a moment to see the hop and the green microphone
  clearChoices();
  el.choices.classList.add("locked");
  if (!micAllowed) return; // the microphone is blocked: don't promise that Pip can hear
  if (heard && line.heard) for (const text of [].concat(line.heard)) await say("pip", text); // "Great job!" "I heard you!"
  // Nobody heard (quiet, shy, or not talking): Pip says hi back anyway, so no child feels ignored.
  if (!heard && line.notHeard && hasRecording(line.notHeard)) await say("pip", line.notHeard);
  if (line.how) await showHowToAnswer(line);
}

// "You can talk to me when you see this microphone, or tap a picture!" Pip flies down to a sample
// microphone while she talks about it, then hops over to two sample pictures. Nothing is listening,
// and any tap just makes a soft pop. Then a quiet moment before the story starts.
async function showHowToAnswer(line) {
  // Until the new line is recorded, Pip says the older one.
  const text = hasRecording(line.how) || !line.howUntilRecorded ? line.how : line.howUntilRecorded;
  const hopAt = (text === line.how ? line.picturesAtSeconds : line.picturesAtSecondsUntilRecorded) ?? 2;
  clearChoices();
  const pictures = (line.samplePictures || []).map((name) => content.animals.find((a) => a.name === name)).filter(Boolean).map((animal) => {
    const button = document.createElement("button");
    button.className = "choice sample";
    button.innerHTML = `<div class="picture">${buttonPicture(animal.art)}</div><span></span>`;
    button.lastChild.textContent = animal.name;
    el.choices.appendChild(button);
    return button;
  });
  const mic = showMicButton(); // on the right, like in the real turns
  el.mic = null; // only a sample: the game must not think it is the real microphone
  mic.classList.add("sample");
  [mic, ...pictures].forEach((b) => b.addEventListener("click", popSoftSound));
  el.choices.classList.remove("locked");
  await wait(300); // the buttons pop in first
  await pipFlyToButton(mic, 1300);
  mic.classList.add("tap-me");
  const talking = say("pip", text);
  if (pictures.length) {
    await Promise.race([talking, wait(hopAt * 1000)]);
    mic.classList.remove("tap-me");
    pictures.forEach((b) => b.classList.add("tap-me"));
    await pipFlyToButton(pictures[pictures.length - 1], 600);
  }
  await talking;
  await wait(700); // a moment to look at the pictures
  el.choices.classList.add("locked");
  clearChoices();
  await pipFlyHome();
  await wait((line.pauseAfterSeconds ?? 1) * 1000);
}

// Pip flies to the edge of the scene, right above a button, and sits there.
async function pipFlyToButton(button, ms) {
  const pip = el.pip, scene = el.scene.getBoundingClientRect(), box = button.getBoundingClientRect(), size = 0.7;
  const from = pipPerch || { dx: 0, dy: 0, size: 1 };
  const dx = box.left + box.width / 2 - scene.left - (pip.offsetLeft + pip.offsetWidth / 2);
  const dy = scene.height - pip.offsetHeight * size * 0.47 - (pip.offsetTop + pip.offsetHeight / 2);
  pip.getAnimations().filter((a) => a.id === "perch").forEach((a) => a.cancel());
  pipPerch = { dx, dy, size };
  pip.classList.add("flying"); // flap, flap!
  await pip.animate(
    [{ transform: `translate(${from.dx}px, ${from.dy}px) scale(${from.size})` },
     { transform: `translate(${(from.dx + dx) / 2}px, ${(from.dy + dy) / 2 - 40}px) scale(${(from.size + size) / 2}) rotate(8deg)`, offset: 0.5 },
     { transform: `translate(${dx}px, ${dy}px) scale(${size})` }],
    { duration: ms * SPEED, easing: "ease-in-out", fill: "forwards", id: "perch" }
  ).finished;
  pip.classList.remove("flying");
  popSoftSound();
}

async function playIntro() {
  for (const item of content.intro) {
    // A line can be plain words, or { "text": ..., "action": "flyToMitten" }.
    const line = typeof item === "string" ? { text: item } : item;
    if (line.action === "sayHi") { await sayHiTurn(line); continue; }
    if (line.action === "flyToCastle" || line.action === "flyToBucket") {
      // "Oh look! A sandcastle!" Pip flies down and sits on it. "And a bucket!" Pip hops over to the bucket.
      pipLooksDown(true); // she looks at it the whole time she talks about it
      if (line.before) await say("pip", line.before); // "Oh look!"
      await (line.action === "flyToCastle" ? pipFlyTo(110, 52, 1600) : pipFlyTo(272, BUCKET.rim + 2, 1400));
      await wait(200);
      await say("pip", line.text); // she's sitting on it now: "A sandcastle!" / "And a bucket!"
      await wait(400);
      pipLooksDown(false);
    } else if (line.action === "flyToMitten" || line.action === "dropMitten") {
      // Pip spots the mitten, flies down while talking, and sits on it.
      const landing = pipFlyToMitten();
      await say("pip", line.text);
      await landing;
    } else {
      await say("pip", line.text);
    }
  }
}

// Pip flies down from the corner and perches on top of the mitten.
let pipPerch = null; // where Pip is sitting (null = Pip is home in the corner)
async function pipFlyToMitten() {
  const pip = el.pip.getBoundingClientRect();
  const mitten = el.mittenArea.getBoundingClientRect();
  const size = 0.55;                                   // Pip gets a little smaller, like he's farther away
  const targetX = mitten.left + mitten.width * (110 / 340);
  const targetBottom = mitten.top + mitten.height * (52 / 240);
  const dx = targetX - (pip.left + pip.width / 2);
  const dy = targetBottom - pip.height * size * 0.42 - (pip.top + pip.height / 2);
  pipPerch = { dx, dy, size };
  el.pip.classList.add("flying"); // flap, flap!
  await el.pip.animate(
    [
      { transform: "translate(0, 0) scale(1)" },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.3 - 40}px) scale(${(1 + size) / 2}) rotate(10deg)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${size})` },
    ],
    { duration: 1400 * SPEED, easing: "ease-in-out", fill: "forwards", id: "perch" }
  ).finished;
  el.pip.classList.remove("flying");
  popSoftSound();
}

// Pip flies to a spot in the beach picture (340 x 240 units) and sits there.
async function pipFlyTo(px, py, ms = 1300) {
  const pip = el.pip;
  const home = { left: pip.offsetLeft, top: pip.offsetTop, width: pip.offsetWidth, height: pip.offsetHeight };
  const sceneBox = el.scene.getBoundingClientRect();
  const homeBox = el.mittenArea.getBoundingClientRect();
  const size = 0.55;
  const targetX = homeBox.left - sceneBox.left + homeBox.width * (px / 340);
  const targetBottom = homeBox.top - sceneBox.top + homeBox.height * (py / 240);
  const dx = targetX - (home.left + home.width / 2);
  const dy = targetBottom - home.height * size * 0.42 - (home.top + home.height / 2);
  const start = pipPerch ? `translate(${pipPerch.dx}px, ${pipPerch.dy}px) scale(${pipPerch.size})` : "translate(0, 0) scale(1)";
  const mid = pipPerch ? { x: (pipPerch.dx + dx) / 2, y: Math.min(pipPerch.dy, dy) - 60 } : { x: dx * 0.5, y: dy * 0.3 - 40 };
  pip.getAnimations().filter((a) => a.id === "perch").forEach((a) => a.cancel());
  pipPerch = { dx, dy, size };
  pip.classList.add("flying"); // flap, flap!
  await pip.animate(
    [{ transform: start },
     { transform: `translate(${mid.x}px, ${mid.y}px) scale(${(1 + size) / 2}) rotate(10deg)`, offset: 0.5 },
     { transform: `translate(${dx}px, ${dy}px) scale(${size})` }],
    { duration: ms * SPEED, easing: "ease-in-out", fill: "forwards", id: "perch" }
  ).finished;
  el.pip.classList.remove("flying");
  popSoftSound();
}

// Pip flutters back up to the corner.
async function pipFlyHome() {
  if (!pipPerch) return;
  const { dx, dy, size } = pipPerch;
  pipPerch = null;
  el.pip.classList.add("flying"); // flap, flap!
  await el.pip.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${size})` },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(${(1 + size) / 2}) rotate(-10deg)`, offset: 0.5 },
      { transform: "translate(0, 0) scale(1)" },
    ],
    { duration: 1400 * SPEED, easing: "ease-in-out" }
  ).finished;
  el.pip.classList.remove("flying");
  el.pip.getAnimations().filter((a) => a.id === "perch").forEach((a) => a.cancel());
}

// The ending (new for Who's at the Beach?):
// Dog is ON the sandcastle. It wobbles... SQUISH! Now it's a flat, silly sandcastle,
// and everyone giggles. Then the sun goes down, and the child says "Bye-bye!"
const tumblers = []; // (kept so the old reset code still works)
async function playEnding() {
  const ending = content.ending;
  await wait(600);

  if (!castleFlat) {
  // (1) Uh oh! The sandcastle wobbles under big Dog...
  if (ending.uhOhLine) await say("pip", ending.uhOhLine);
  el.mittenArea.classList.add("wobbling");
  creakSound();
  await wait(1600);
  el.mittenArea.classList.remove("wobbling");

  // (2) Dog jumps up high... and lands SPLAT, legs out to the sides! The castle goes flat,
  //     and everyone on it plops down onto the sand pile.
  const jumper = [...el.onTop.children].find((b) => {
    const a = content.animals.find((x) => x.name === b.dataset.name);
    return a && a.endsInMiddle;
  });
  if (jumper) {
    slideNote(300, 700, 0, 0.4, "sine", 0.12); // whee!
    await jumper.animate(
      [{ transform: "translateY(0)" }, { transform: "translateY(10%) scale(1.05, 0.9)", offset: 0.15 },
       { transform: "translateY(-90%)", offset: 0.6 }, { transform: "translateY(-95%)" }],
      { duration: 900 * SPEED, easing: "ease-out" }
    ).finished;
    const splat = ART[content.ending.splatArt || ""];
    if (splat) { jumper.innerHTML = splat(); addLife(jumper); }
  }
  boingSound();
  sparkle(el.mittenArea, 16);
  castleFlat = true;
  place(el.mitten, ART.castleAndBucket(true));
  el.mitten.animate([{ transform: "scale(1.1, 0.7)" }, { transform: "scale(0.96, 1.04)", offset: 0.6 }, { transform: "scale(1)" }],
    { duration: 600 * SPEED, easing: "ease-out" });
  layoutMitten();
  pipFlyHome();
  await wait(900);
  }

  // (3) Everyone giggles a little.
  const everyone = [...el.inside.children, ...el.onTop.children];
  if (ending.squishLine) await say("pip", ending.squishLine);

  // Speaking practice: "Say it with me: Dog is ON the sandcastle!"
  if (ending.sayItStep) await askStep(ending.sayItStep);
  hideBubbles();

  // Dog's owner comes looking for him: "Where is my dog?" Then everyone builds a new castle.
  if (content.owner) await ownerComes(content.owner);

  // (4) The sun goes down. Time to go home!
  el.scene.classList.add("sunset");
  sunDown();
  await wait(1500); // a moment to look at the new castle and the sunset
  if (ending.sunsetLine) await say("pip", ending.sunsetLine);

  // (5) The child says "Bye-bye!"
  currentAnimal = null;
  await wait(1200);
  if (ending.byeStep) await askStep(ending.byeStep);
  hideBubbles();

  // (6) Everyone waves. (Animals can say it too: ending.echoLines.)
  for (const echo of ending.echoLines || []) {
    const animal = content.animals.find((a) => a.name === echo.who);
    const box = [...everyone, ...document.querySelectorAll(".owner")].find((t) => t.isConnected && t.dataset.name === echo.who);
    const speaker = animal || (content.owner && content.owner.name === echo.who ? content.owner : null);
    if (!speaker || !box) continue;
    placeAnimalBubble(box);
    box.classList.add("talking");
    await say("animal", echo.text, speaker);
    box.classList.remove("talking");
  }
  hideBubbles();
  [...everyone, ...document.querySelectorAll(".owner:not(.new-castle):not(.kid-bucket)")].forEach((b) => b.classList.add("waving"));
  chimeSound();
  stopBeachMusic(4);

  // (7) The picture slowly fades to a quiet evening color, then "The End".
  const fade = document.createElement("div");
  fade.className = "fade-out";
  el.scene.appendChild(fade);
  await fade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 4000 * SPEED, easing: "ease-in-out", fill: "both" }).finished;

  el.theEnd.textContent = ending.theEnd || "The End";
  el.theEnd.classList.remove("hidden");
  await wait(3000);
  showPlayAgain();
}

// Dog runs all around the beach, dragging his leash... then jumps up and lands SPLAT on the castle.
async function zoomies(animal) {
  const visitor = el.visitor;
  const sceneBox = el.scene.getBoundingClientRect();
  const width = animalWidth(animal);
  const startLeft = parseFloat(visitor.style.left);
  const z = content.zoomies || {};
  if (animal.arrival === "run") {
    // He's still running around by the water. "Uh oh! Where is Dog going to go?"
    if (z.runLine) await say("pip", z.runLine);
    hideBubbles();
  } else {
  // Run left, turn around, run right, turn around, run back... with little bounces.
  const xs = [0, -startLeft + sceneBox.width * 0.02, -startLeft + sceneBox.width * 0.5, -startLeft + sceneBox.width * 0.06];
  const frames = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (xs.length - 1);
    const k = Math.min(xs.length - 2, Math.floor(t));
    const f = t - k;
    const x = xs[k] + (xs[k + 1] - xs[k]) * f;
    const facing = xs[k + 1] < xs[k] ? -1 : 1; // the drawing faces the way he runs
    frames.push({ transform: `translate(${x}px, ${i % 2 ? -8 : 0}%) scaleX(${facing}) rotate(${i % 2 ? 4 : -4}deg)` });
  }
  const run = visitor.animate(frames, { duration: 4200 * SPEED, easing: "linear", fill: "forwards" });
  const pattering = setInterval(() => { popSoftSound(); }, 260 * SPEED);
  ANIMAL_NOISES.woof();
  if (z.runLine) await say("pip", z.runLine);
  await run.finished;
  clearInterval(pattering);
  }

  // Leap! Up in a big arc... SPLAT on top of the sandcastle.
  const spot = makeSpot(animal, "on");
  spot.style.visibility = "hidden";
  layoutMitten();
  const to = spot.getBoundingClientRect();
  // From wherever he is, he runs around behind the bucket, comes up the sand at the castle, and leaps!
  const now = new DOMMatrix(getComputedStyle(visitor).transform);
  const box = visitor.getBoundingClientRect();
  visitor.getAnimations().forEach((an) => an.cancel());
  clearInterval(+visitor.dataset.barks);
  clearInterval(+visitor.dataset.patter);
  visitor.style.visibility = "hidden";
  const runner = document.createElement("div");
  runner.className = "flyer";
  runner.innerHTML = ART.dogRun();
  Object.assign(runner.style, { width: to.width + "px", left: "0px", top: "0px", transformOrigin: "50% 100%", zIndex: 2 });
  el.scene.appendChild(runner);
  const tall = runner.offsetHeight;
  // x = the middle of the dog, y = where his feet are, both on the scene
  const pose = (x, y, size, way, tilt = 0) => ({ transform: `translate(${x - to.width / 2}px, ${y - tall}px) rotate(${tilt}deg) scale(${size * way}, ${size})` });
  const home = el.mitten.getBoundingClientRect();
  const start = { x: box.left + box.width / 2 - sceneBox.left, y: box.bottom - sceneBox.top, size: Math.abs(now.a) * width / to.width || 0.5 };
  const turn = { x: Math.max(start.x, sceneBox.width * 0.86), y: start.y };
  const jump = { x: home.right - sceneBox.left + to.width * 0.22, y: sceneBox.height * 0.95 };
  const land = { x: to.left + to.width / 2 - sceneBox.left, y: home.top - sceneBox.top + home.height * (FLAT_SPOTS[0].y / 240) }; // down where the squished pile will be
  const patter = setInterval(sandStep, 200 * SPEED);
  const way = turn.x - start.x;
  if (way > 5) await runner.animate([pose(start.x, start.y, start.size, 1), pose(turn.x, turn.y, 0.55, 1)], { duration: Math.max(300, (way / sceneBox.width) * 2400) * SPEED, easing: "linear", fill: "forwards" }).finished;
  runner.style.zIndex = 9; // now he is in front
  await runner.animate([{ ...pose(turn.x, turn.y, 0.55, 1), offset: 0 }, { ...pose(turn.x, turn.y, 0.55, -1), offset: 0.12 }, { ...pose(jump.x, jump.y, 0.8, -1), offset: 1 }], { duration: 1000 * SPEED, easing: "linear", fill: "forwards" }).finished;
  clearInterval(patter);
  // Leap! Front paws out... up in a big arc, and down on his belly.
  slideNote(300, 700, 0, 0.4, "sine", 0.12); // whee!
  runner.innerHTML = ART.dogLeap();
  const high = Math.max(tall * 0.8, sceneBox.height * 0.5); // as high as he can go and still be seen
  const arc = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, k = 1 - t;
    arc.push(pose(jump.x + (land.x - jump.x) * t, k * k * jump.y + 2 * k * t * (2 * high - (jump.y + land.y) / 2) + t * t * land.y, 0.8 + 0.2 * t, -1, 24 - 34 * t));
  }
  await runner.animate(arc, { duration: 950 * SPEED, easing: "linear", fill: "forwards" }).finished;
  runner.remove();
  spot.innerHTML = ART[z.splatArt || "dogSplat"]();
  addLife(spot);
  spot.style.transition = "none";
  spot.style.bottom = ((240 - FLAT_SPOTS[0].y) / 240) * 100 + "%";
  void spot.offsetHeight;
  spot.style.transition = "";
  spot.style.visibility = "";
  spot.animate([{ transform: "scale(1.12, 0.78)" }, { transform: "scale(0.97, 1.04)", offset: 0.6 }, { transform: "scale(1)" }], { duration: 500 * SPEED, easing: "ease-out" });
  // SQUISH! The castle goes flat, and everyone on it plops down onto the sand pile.
  boingSound();
  sparkle(el.mittenArea, 16);
  castleFlat = true;
  place(el.mitten, ART.castleAndBucket(true));
  el.mitten.animate([{ transform: "scale(1.1, 0.7)" }, { transform: "scale(0.96, 1.04)", offset: 0.6 }, { transform: "scale(1)" }],
    { duration: 600 * SPEED, easing: "ease-out" });
  layoutMitten();
  resetVisitor();
  await wait(900);
  if (z.landLine) await say("pip", z.landLine); // "Oh! He jumped ON the sandcastle!"
}

// Dog's owner runs in from the right, looking for Dog. The child answers "Where is my dog?",
// Dog says sorry, hops down to his owner, and everyone builds the sandcastle again.
let ownerBox = null;
async function ownerComes(owner) {
  const sceneBox = el.scene.getBoundingClientRect();
  const width = (ANIMAL_SIZES.kid.size) * el.mittenArea.offsetWidth;
  ownerBox = document.createElement("div");
  ownerBox.className = "owner";
  ownerBox.dataset.name = owner.name;
  ownerBox.innerHTML = ART[owner.art || "kid"](true); // worried: where is Dog?
  addLife(ownerBox);
  ownerBox.style.width = width + "px";
  const standLeft = sceneBox.width * 0.47;
  ownerBox.style.left = standLeft + "px";
  el.scene.appendChild(ownerBox);
  // Sam carries a little yellow bucket in one hand.
  const pail = document.createElement("div");
  pail.className = "owner kid-bucket";
  pail.innerHTML = ART.kidBucket();
  const pailW = width * 0.3;
  pail.style.width = pailW + "px";
  pail.style.left = standLeft + width * 0.66 + "px";
  pail.style.bottom = `calc(5% + ${width * 0.12}px)`;
  el.scene.appendChild(pail);
  const steps = [];
  for (let i = 0; i <= 10; i++) steps.push({ transform: `translate(${(sceneBox.width - standLeft) * (1 - i / 10)}px, 0)` });
  ownerBox.classList.add("walking");
  const patter = setInterval(sandStep, 280 * SPEED);
  const runMs = 3000;
  pail.animate(steps.map((f, i) => ({ transform: f.transform + ` rotate(${i % 2 ? 4 : -4}deg)` })), { duration: runMs * SPEED, easing: "ease-out" });
  const run = ownerBox.animate(steps, { duration: runMs * SPEED, easing: "ease-out" }).finished;
  // He's already calling "Dog! Dog! Where's my dog?" as he runs in (the bubble follows him).
  const follow = setInterval(() => placeAnimalBubble(ownerBox), 60);
  let calling = Promise.resolve();
  await wait(500);
  if ((owner.lookingLines || []).length) {
    ownerBox.classList.add("talking");
    calling = (async () => { for (const line of owner.lookingLines) await say("animal", line, owner); })();
  }
  await run;
  ownerBox.classList.remove("walking");
  clearInterval(patter);

  const dogBox = [...el.onTop.children].find((b) => b.dataset.name === (owner.dogName || "Dog"));
  const dog = content.animals.find((a) => a.name === (owner.dogName || "Dog"));
  const ownerSays = async (text) => {
    placeAnimalBubble(ownerBox);
    ownerBox.classList.add("talking");
    await say("animal", text, owner);
    ownerBox.classList.remove("talking");
  };
  const dogSays = async (text) => {
    if (!dogBox) return;
    placeAnimalBubble(dogBox);
    dogBox.classList.add("talking");
    await say("animal", text, dog);
    dogBox.classList.remove("talking");
  };

  await calling;
  clearInterval(follow);
  ownerBox.classList.remove("talking");
  hideBubbles();
  // The child answers: "On the sandcastle!" (Dog is in the pictures on the buttons.)
  currentAnimal = dog;
  if (owner.whereStep) await askStep(owner.whereStep);
  hideBubbles();
  // "Oh, Dog! You jumped ON the sandcastle!" (an oh-no face), then "Let's make a new one!" (a smile)
  const lines = owner.foundLines || [];
  for (let i = 0; i < lines.length; i++) {
    const mood = i === lines.length - 1 && lines.length > 1 ? false : "oops";
    ownerBox.innerHTML = ART[owner.art || "kid"](mood);
    addLife(ownerBox);
    await ownerSays(lines[i]);
  }
  ownerBox.innerHTML = ART[owner.art || "kid"](false);
  addLife(ownerBox);
  hideBubbles();

  // Dog hops down and sits by the rock (no more splat).
  if (dogBox) {
    const from = dogBox.getBoundingClientRect();
    const ob = ownerBox.getBoundingClientRect();
    const dw = animalWidth(dog) * 0.6;
    const to = { left: ob.left - dw * 0.75, top: ob.bottom - dw, width: dw }; // right next to Sam
    dogBox.style.visibility = "hidden";
    const flyer = await hop(animalArt(dog), from, to, 0, 20);
    dogBox.remove();
    const sitter = document.createElement("div");
    sitter.className = "owner";
    sitter.dataset.name = dog.name;
    sitter.innerHTML = animalArt(dog);
    addLife(sitter);
    sitter.style.width = dw + "px";
    sitter.style.left = to.left - sceneBox.left + "px";
    el.scene.appendChild(sitter);
    flyer.remove();
  }

  // Sam puts the yellow bucket down on the sand.
  const groundTop = sceneBox.height * 0.95;
  const bucketW = width * 0.45;
  const spotX = sceneBox.width * 0.7; // in front of the rock
  const pb = pail.getBoundingClientRect();
  pail.style.transformOrigin = "0 100%";
  const k = bucketW / pb.width;
  const dx = spotX - bucketW / 2 - (pb.left - sceneBox.left);
  const dy = groundTop - (pb.bottom - sceneBox.top);
  await pail.animate([{ transform: "none" }, { transform: `translate(${dx / 2}px, ${dy / 2 - 40}px) scale(${(1 + k) / 2})` }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }],
    { duration: 800 * SPEED, easing: "ease-in-out" }).finished;
  pail.style.transformOrigin = "50% 50%";
  pail.style.width = bucketW + "px";
  pail.style.left = spotX - bucketW / 2 + "px";
  pail.style.bottom = "5%";

  // Everybody helps! Each animal climbs down, walks over once, puts sand IN the bucket, and then stays still.
  if (owner.helpLine) await say("pip", owner.helpLine); // "Everybody, help! Put sand IN the bucket!"
  const target = pail.getBoundingClientRect();
  const rk = el.bigTree.querySelector(".tier-bottom path").getBoundingClientRect();
  const helpers = [...el.inside.children, ...el.onTop.children];
  // Turtle stands right by the bucket. The others line up beside him and by the rock.
  const others = helpers.filter((box) => box.dataset.name !== "Turtle");
  await Promise.all(helpers.map(async (box, i) => {
    const animal = content.animals.find((a) => a.name === box.dataset.name);
    if (!animal) return;
    await wait(i * 250);
    const from = box.getBoundingClientRect();
    const w = animalWidth(animal) * 0.8;
    const bw = target.width, k = others.indexOf(box);
    const xs = [target.left - bw * 0.25 - w * 1.75, rk.left + rk.width * 0.1, target.left - bw * 0.25 - w * 2.6, Math.min(rk.right - w * 0.45, sceneBox.right - w * 1.05)];
    const left = k < 0 ? target.left - w * 0.95 : xs[k % xs.length];
    const near = { left, top: groundTop + sceneBox.top - w, width: w };
    box.style.visibility = "hidden";
    let walker;
    if (animal.travel === "fly") walker = await fly(animalArt(animal), from, near);
    else {
      // One little hop down to the sand, then walk.
      const down = { left: from.left + from.width * 0.2, top: near.top, width: w };
      const f = await hop(animalArt(animal), from, down, 0, 20);
      f.remove();
      walker = await walk(animalArt(animal), down, near);
    }
    rustleSound();
    sandIntoBucket(near, target, sceneBox);
    await wait(700);
    const stay = document.createElement("div");
    stay.className = "owner helper";
    stay.dataset.name = animal.name;
    stay.innerHTML = animalArt(animal);
    addLife(stay);
    stay.style.width = w + "px";
    stay.style.left = near.left - sceneBox.left + "px";
    el.scene.appendChild(stay);
    walker.remove();
    box.remove();
  }));
  const fill = (full) => { const sand = pail.querySelector(".sand-fill"); if (sand) sand.setAttribute("opacity", full ? "1" : "0"); };
  fill(true); // the bucket is full of sand

  // The child decides: "Where should we build it? IN the water, or ON the rock?"
  currentAnimal = null;
  let where = "on";
  if (owner.rockStep) where = (await askStep(owner.rockStep)) || "on";
  hideBubbles();

  const rock = el.bigTree.querySelector(".tier-bottom path").getBoundingClientRect();
  const rockTop = rock.top - sceneBox.top + rock.height * 0.04; // the flat top of the rock
  const castleW = bucketW * 1.35;
  const groundY = sceneBox.height * 0.95;

  // ---- The bucket: put it where its bottom edge sits at (x, y) on the scene, "size" times as big. ----
  const pailTopNow = pail.offsetTop; // read it BEFORE switching to top, or it jumps up into the sky
  pail.style.bottom = "auto";
  pail.style.left = "0px";
  pail.style.top = "0px";
  pail.style.transformOrigin = "50% 50%";
  const pailH = bucketW * 1.1;
  let pailAt = { x: spotX, y: pailTopNow + pailH, size: 1, turn: 0 };
  const pailPose = (p) => ({ transform: `translate(${p.x - bucketW / 2}px, ${p.y - pailH / 2 - (pailH / 2) * p.size}px) rotate(${p.turn}deg) scale(${p.size})` });
  Object.assign(pail.style, pailPose(pailAt));
  const movePail = async (to, up = 30, ms = 900) => {
    const next = { ...pailAt, ...to };
    const frames = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, mix = (a, b) => a + (b - a) * t;
      frames.push(pailPose({ x: mix(pailAt.x, next.x), y: mix(pailAt.y, next.y) - up * 4 * t * (1 - t), size: mix(pailAt.size, next.size), turn: mix(pailAt.turn, next.turn) }));
    }
    await pail.animate(frames, { duration: ms * SPEED, easing: "ease-in-out" }).finished;
    pailAt = next;
    Object.assign(pail.style, pailPose(pailAt));
  };

  // ---- Turtle, from the side, with the bucket on his back. He crawls on the sand and swims in the sea. ----
  const turtle = document.querySelector('.owner.helper[data-name="Turtle"]');
  const raftW = turtle ? Math.max(turtle.offsetWidth, animalWidth({ art: "turtle" })) * 1.1 : bucketW * 1.6;
  const raft = document.createElement("div");
  raft.className = "raft";
  raft.style.cssText = `left: 0px; top: 0px; width: ${raftW}px;`;
  raft.innerHTML = `<span class="bob"><div class="cargo"></div>${turtle ? ART.turtleSide() : ""}</span><div class="ripple"></div>`;
  addLife(raft);
  const cargo = raft.querySelector(".cargo");
  let raftAt = { x: 0, y: groundY, size: 1, way: 1 }; // way: 1 = looking left, -1 = looking right
  const raftPose = (p) => ({ transform: `translate(${p.x - raftW / 2}px, ${p.y - raftW}px) scale(${p.size * p.way}, ${p.size})` });
  const moveRaft = async (to, ms) => {
    const next = { ...raftAt, ...to };
    await raft.animate([raftPose(raftAt), raftPose(next)], { duration: ms * SPEED, easing: "ease-in-out" }).finished;
    raftAt = next;
    Object.assign(raft.style, raftPose(raftAt));
  };
  const turnRaft = (way) => (raftAt.way === way ? Promise.resolve() : moveRaft({ way }, 250));
  // Where the bucket sits when it is on his back. (The numbers match ".cargo" in style.css.)
  const onHisBack = () => ({ x: raftAt.x + raftW * raftAt.size * raftAt.way * 0.06, y: raftAt.y - raftW * 0.4 * raftAt.size, size: (raftW * 0.58 * raftAt.size) / bucketW, turn: 0 });
  // While he carries it, the bucket is drawn as part of Turtle, so the two always move together.
  const load = async (up = 20) => {
    await movePail(onHisBack(), up, 700);
    cargo.innerHTML = pail.innerHTML;
    pail.style.visibility = "hidden";
    popSoftSound();
  };
  const unload = () => {
    cargo.innerHTML = "";
    pailAt = onHisBack();
    Object.assign(pail.style, pailPose(pailAt));
    pail.style.visibility = "";
  };
  const crawl = async (to, ms) => { raft.classList.add("crawling"); await moveRaft(to, ms); raft.classList.remove("crawling"); };
  // Turtle turns sideways, right where he is standing.
  const turtleGetsReady = () => {
    if (raft.isConnected) return;
    if (turtle) {
      raftAt.x = turtle.offsetLeft + turtle.offsetWidth / 2;
      turtle.style.visibility = "hidden";
    } else raftAt.x = spotX;
    Object.assign(raft.style, raftPose(raftAt));
    el.scene.appendChild(raft);
  };

  // Flip the bucket over at (x, y), lift it up, and there's a castle.
  const flipAndLift = async (x, y, size, before) => {
    if (owner.flipLine) await say("pip", owner.flipLine); // "One, two, three... flip!"
    if (before) before();
    slideNote(400, 200, 0, 0.3, "sine", 0.1);
    await movePail({ x, y, turn: 180, size }, 40 * size, 1100);
    noiseBurst(0, 0.15, 300, 0.3); // thump
    await wait(400);
    const castle = document.createElement("div");
    castle.className = "owner new-castle";
    castle.innerHTML = size < 1 ? ART.castleInSea() : ART.newCastle(); // (smaller = far away, in the sea)
    const w = castleW * size;
    castle.style.width = w + "px";
    castle.style.left = x - w / 2 + "px";
    castle.style.bottom = "auto";
    castle.style.top = y - w * 1.2 * (114 / 120) + "px";
    el.scene.insertBefore(castle, pail);
    if (size < 1) castle.classList.add("at-sea");
    await movePail({ y: y - w * 1.02 }, 0, 700); // lift!
    castle.classList.add("sunk"); // in the sea, it settles down INTO the water
    fill(false);                                 // the sand stayed behind: it's empty now
    sparkle(castle, 10);
    return castle;
  };

  if (where === "in") {
    // "Okay, let's try it IN the water!" (Until it is recorded: "Okay, let's try it!")
    const tryIt = owner.inWaterLineUntilRecorded && !hasRecording(owner.inWaterLine) ? owner.inWaterLineUntilRecorded : owner.inWaterLine;
    if (tryIt) await say("pip", tryIt);
    const seaScale = Math.max(sceneBox.width / 1000, sceneBox.height / 600);
    const seaY = (y) => sceneBox.height - (600 - y) * seaScale; // a height in the beach picture (1000 x 600) on the screen
    const seaX = sceneBox.width * 0.31, far = 0.72;             // out on the left, behind the squished sandcastle
    const shore = { x: Math.min(sceneBox.width * 0.78, spotX + raftW * 0.35), y: seaY(470) };
    const beside = { x: seaX + (castleW * far) / 2 + raftW * far * 0.45, y: seaY(420) };
    // Turtle takes the bucket on his back...
    turtleGetsReady();
    await crawl({ x: spotX, y: groundY + 2 }, 700);
    await load();
    // ...crawls down to the water, and swims slowly out to the left.
    await crawl({ x: shore.x, y: shore.y, size: 0.84 }, 1500);
    raft.classList.add("at-sea");
    noiseBurst(0, 0.7, 700, 0.18); // splash
    const paddle = setInterval(() => { if (audio && soundOn) noiseBurst(0, 0.4, 600, 0.06); }, 900 * SPEED);
    await moveRaft({ x: beside.x, y: beside.y, size: far }, 4200);
    clearInterval(paddle);
    // He tips it over, and there's a castle in the water!
    const wet = await flipAndLift(seaX, seaY(436), far, () => { unload(); pail.style.zIndex = 2; });
    await load(10);
    pail.style.zIndex = "";
    // He swims back with the empty bucket. Everyone else is watching from the sand.
    await turnRaft(-1);
    await moveRaft({ x: shore.x, y: shore.y, size: 0.84 }, 3200);
    raft.classList.remove("at-sea");
    await crawl({ x: spotX, y: groundY + 2, size: 1 }, 1300);
    await wait(300);
    // Whoosh! A big, gentle wave as wide as the whole ocean rolls in over the castle,
    // then slides back out to sea. The castle melts down into the water as it goes.
    const wb = wet.getBoundingClientRect();
    const k = Math.max(sceneBox.width / 1000, sceneBox.height / 600);
    const seaTop = sceneBox.height - (600 - 340) * k;          // the far edge of the sea
    const H = wb.height * 1.5;
    const restTop = wb.bottom - sceneBox.top + wb.height * 0.15 - H; // foam edge just past the castle's bottom
    const wave = document.createElement("div");
    wave.className = "big-wave";
    wave.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" width="100%" height="100%">
      <defs><linearGradient id="bw-g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3fb4dc" stop-opacity="0"/><stop offset="0.35" stop-color="#45bfdd" stop-opacity="0.9"/>
        <stop offset="0.85" stop-color="#8fe3dc" stop-opacity="0.95"/></linearGradient></defs>
      <image href="art/foam.webp" x="0" y="52" width="1000" height="50" preserveAspectRatio="none"/>
      <path d="M0 0 H1000 V84 Q975 96 950 86 Q925 76 900 88 Q875 98 850 86 Q825 76 800 88 Q775 98 750 86 Q725 76 700 88 Q675 98 650 86 Q625 76 600 88 Q575 98 550 86 Q525 76 500 88 Q475 98 450 86 Q425 76 400 88 Q375 98 350 86 Q325 76 300 88 Q275 98 250 86 Q225 76 200 88 Q175 98 150 86 Q125 76 100 88 Q75 98 50 86 Q25 76 0 88 Z" fill="url(#bw-g)"/>
      <path d="M0 88 Q25 76 50 86 Q75 98 100 88 Q125 76 150 86 Q175 98 200 88 Q225 76 250 86 Q275 98 300 88 Q325 76 350 86 Q375 98 400 88 Q425 76 450 86 Q475 98 500 88 Q525 76 550 86 Q575 98 600 88 Q625 76 650 86 Q675 98 700 88 Q725 76 750 86 Q775 98 800 88 Q825 76 850 86 Q875 98 900 88 Q925 76 950 86 Q975 98 1000 84" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.95"/>
    </svg>`;
    // The wave lives only inside the sea and wet sand (it never shows up in the sky):
    // a window from the far edge of the sea down to just past the castle, and the water slides down inside it.
    const winH = restTop + H - seaTop;
    Object.assign(wave.style, { left: "0px", width: sceneBox.width + "px", top: seaTop + "px", height: winH + "px", overflow: "hidden" });
    const inner = wave.querySelector("svg");
    inner.setAttribute("height", winH);
    wet.after(wave);
    noiseBurst(0, 2.6, 500, 0.3);
    slideNote(220, 140, 0, 1.6, "sine", 0.05);
    wet.animate([{ transform: "none", opacity: 1 }, { transform: "none", opacity: 1, offset: 0.35 },
      { transform: "scale(1.25, 0.35)", opacity: 0.7, offset: 0.7 }, { transform: "scale(1.4, 0.05)", opacity: 0 }],
      { duration: 2600 * SPEED, fill: "forwards", easing: "ease-in", transformOrigin: "50% 100%" });
    wet.style.transformOrigin = "50% 100%";
    // Pip says it just as the castle disappears: "Oh no! It's gone!"
    const gone = wait(2000).then(() => owner.washedLine && say("pip", owner.washedLine));
    await inner.animate([
      { transform: `translateY(${-winH}px)`, opacity: 0.6 },
      { transform: `translateY(${-winH * 0.4}px)`, opacity: 0.95, offset: 0.3 },
      { transform: "translateY(0)", opacity: 1, offset: 0.55 },
      { transform: "translateY(0)", opacity: 1, offset: 0.65 },
      { transform: `translateY(${-winH * 0.75}px)`, opacity: 0.4, offset: 0.9 },
      { transform: `translateY(${-winH}px)`, opacity: 0 },
    ], { duration: 3600 * SPEED, easing: "ease-in-out" }).finished;
    wave.remove();
    wet.remove();
    await gone;
    if (owner.tryRockLine) await say("pip", owner.tryRockLine); // "Let's try ON the rock!"
    // Fill it up again, quick!
    const helper = document.querySelector('.owner.helper:not([data-name="Turtle"])');
    if (helper) { rustleSound(); sandIntoBucket(helper.getBoundingClientRect(), cargo.getBoundingClientRect(), sceneBox); }
    await wait(800);
    fill(true);
    cargo.innerHTML = pail.innerHTML;
  } else {
    if (owner.onRockLine) await say("pip", owner.onRockLine); // "ON the rock! Good idea!"
    turtleGetsReady();
    await crawl({ x: spotX, y: groundY + 2 }, 700);
    await load();
  }

  // ON the rock! Turtle carries the bucket to the foot of the rock, and Sam walks over to flip it.
  const rockX = rock.left - sceneBox.left + rock.width / 2;
  await turnRaft(-1);
  const samLeft = Math.max(ownerBox.offsetLeft, rockX - castleW / 2 - width * 0.76);
  await Promise.all([
    crawl({ x: rock.left - sceneBox.left - raftW * 0.1 }, 1300),
    (async () => {
      ownerBox.classList.add("walking");
      await ownerBox.animate([{ transform: "none" }, { transform: `translateX(${samLeft - ownerBox.offsetLeft}px)` }], { duration: 1500 * SPEED, easing: "ease-in-out" }).finished;
      ownerBox.classList.remove("walking");
      ownerBox.style.left = samLeft + "px";
    })(),
  ]);
  // Sam's hand, where the little bucket hangs
  const hand = { x: samLeft + width * 0.66 + (width * 0.3) / 2, y: groundY - width * 0.12, size: (width * 0.3) / bucketW, turn: 0 };
  await flipAndLift(rockX, rockTop, 1, unload);
  // The empty bucket goes back in Sam's hand, and Turtle turns to look at the new castle.
  await movePail(hand, 20, 900);
  if (turtle) {
    // He crawls out of the way, next to Sam.
    await turnRaft(1);
    await crawl({ x: samLeft + width * 0.08 }, 1100);
    turtle.style.left = raftAt.x - turtle.offsetWidth / 2 + "px";
    turtle.style.visibility = "";
  }
  raft.remove();
  chimeSound();
  await wait(500);
  if (owner.newCastleLine) await say("pip", owner.newCastleLine); // "Look! A new sandcastle ON the rock!"
}

// A few little clumps of sand fly from an animal into the bucket.
function sandIntoBucket(near, target, sceneBox) {
  for (let i = 0; i < 6; i++) {
    const g = document.createElement("div");
    g.className = "snow-clump";
    g.style.background = ["#dcb87c", "#ecca90", "#cda262"][i % 3];
    g.style.zIndex = 10;
    const sx = near.left - sceneBox.left + near.width / 2;
    const sy = near.top - sceneBox.top + near.width * 0.8;
    g.style.left = sx + "px";
    g.style.top = sy + "px";
    el.scene.appendChild(g);
    const tx = target.left - sceneBox.left + target.width * (0.3 + Math.random() * 0.4) - sx;
    const ty = target.top - sceneBox.top + target.height * 0.25 - sy;
    g.animate([{ transform: "translate(0,0)" }, { transform: `translate(${tx / 2}px, ${Math.min(0, ty) - 50}px)`, offset: 0.5 }, { transform: `translate(${tx}px, ${ty}px)`, opacity: 0.6 }],
      { duration: 650 * SPEED, delay: i * 70 * SPEED, easing: "ease-in-out" }).finished.then(() => g.remove());
  }
}

// The sun slowly sinks down toward the sea.
function sunDown() {
  const sun = document.getElementById("sun");
  if (!sun) return;
  sun.animate([{ transform: "translateY(0)" }, { transform: "translateY(20vh)" }],
    { duration: 5000 * SPEED, easing: "ease-in-out", fill: "forwards", id: "sundown" });
}

// Beachy music: a happy little ukulele strum with a steel-drum tune on top. It's made
// by the browser (no music file), and loops until the end of the story.
let beachMusic = null;
function startBeachMusic() {
  if (!audio || !soundOn || SPEED < 1 || beachMusic) return;
  const beat = 0.62; // slow and relaxed
  const knob = audio.createGain();
  knob.gain.value = content.settings.musicVolume ?? 0.35;
  knob.connect(audio.destination);
  const C = 261.63, F = 349.23, G = 392.0, E = 329.63, A = 440.0, D = 293.66, B = 246.94;
  const bars = [
    { chord: [C, E, G], bass: 130.81, tune: [[E * 2, 0], [G * 2, 2]] },
    { chord: [F, A, C * 2], bass: 174.61, tune: [[A * 2, 0], [G * 2, 2]] },
    { chord: [A / 2 * 2, C * 2, E * 2], bass: 110.0, tune: [[E * 2, 0], [D * 2, 2]] },
    { chord: [G, B * 2, D * 2], bass: 196.0, tune: [[D * 2, 0], [0, 2]] },
  ];
  let n = 0;
  const playBar = () => {
    const bar = bars[n++ % bars.length];
    // Ukulele: a soft, slow strum on beats 1 and 3, like rolling the fingers across the strings.
    [0, 2].forEach((b) => bar.chord.forEach((f, k) => playNote(f, b * beat + k * 0.05, 1.1, "triangle", 0.025, knob)));
    playNote(bar.bass, 0, beat * 3, "sine", 0.05, knob);
    // Steel drum: a few gentle "pings" with a little shimmer.
    bar.tune.forEach(([f, b]) => {
      if (!f) return;
      playNote(f, b * beat, 0.9, "sine", 0.035, knob);
      playNote(f * 2.76, b * beat, 0.25, "sine", 0.008, knob);
    });
  };
  playBar();
  beachMusic = { knob, repeat: setInterval(playBar, beat * 4 * 1000), waves: startWaveSounds() };
}

// Ocean waves: a soft "shhhhh" that swells and fades, again and again, in time with
// the foam rolling up the sand (WAVE_SECONDS matches the animation in style.css).
const WAVE_SECONDS = 11;
function startWaveSounds() {
  if (!audio) return null;
  const length = 2;
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; data[i] = last * 6; } // soft, deep noise
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 700;
  const swell = audio.createGain();
  swell.gain.value = 0;
  const share = audio.createGain(); // turned down while the game listens
  noise.connect(filter).connect(swell).connect(share).connect(audio.destination);
  noise.start();
  const loud = content.settings.waveVolume ?? 0.35;
  const oneWave = () => {
    const t = audio.currentTime;
    swell.gain.cancelScheduledValues(t);
    swell.gain.setValueAtTime(swell.gain.value, t);
    swell.gain.linearRampToValueAtTime(loud, t + WAVE_SECONDS * 0.45);  // the wave rolls in slowly...
    swell.gain.linearRampToValueAtTime(loud * 0.08, t + WAVE_SECONDS);  // ...and slides back out
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.linearRampToValueAtTime(850, t + WAVE_SECONDS * 0.45);
    filter.frequency.linearRampToValueAtTime(450, t + WAVE_SECONDS);
  };
  oneWave();
  return { noise, swell, share, repeat: setInterval(oneWave, WAVE_SECONDS * 1000) };
}

// The "Can't hear you?" tip on the start screen, for grown-ups. The steps are for a Mac,
// so other devices get a simpler tip. (An iPad says it's a Mac, but it has a touch screen.)
function showMicTip() {
  const tip = document.getElementById("mic-tip");
  if (!tip) return;
  const mac = /Macintosh/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
  tip.textContent = (mac ? content.settings.micTipMac : content.settings.micTipOther) || "";
}

// The music gets very soft while the game listens, so it doesn't cover a quiet voice.
// "musicWhileListening" in content.json: 0 = silent, 1 = no change.
let listeningNow = false;
function musicShare() { return listeningNow ? content.settings.musicWhileListening ?? 0.1 : 1; }
function slideKnob(knob, target, seconds) {
  knob.cancelScheduledValues(audio.currentTime);
  knob.setValueAtTime(knob.value, audio.currentTime);
  knob.linearRampToValueAtTime(target, audio.currentTime + seconds);
}
function quietMusic(listening) {
  if (!audio || listening === listeningNow) return;
  listeningNow = listening;
  const seconds = listening ? 0.15 : 0.8;
  if (!beachMusic) return;
  slideKnob(beachMusic.knob.gain, (content.settings.musicVolume ?? 0.35) * musicShare(), seconds);
  if (beachMusic.waves) slideKnob(beachMusic.waves.share.gain, musicShare(), seconds);
}

function stopBeachMusic(seconds = 2) {
  if (!beachMusic) return;
  const { knob, repeat, waves } = beachMusic;
  beachMusic = null;
  clearInterval(repeat);
  slideKnob(knob.gain, 0, seconds);
  setTimeout(() => knob.disconnect(), seconds * 1000 + 500);
  if (waves) {
    clearInterval(waves.repeat);
    waves.swell.gain.cancelScheduledValues(audio.currentTime);
    waves.swell.gain.setValueAtTime(waves.swell.gain.value, audio.currentTime);
    waves.swell.gain.linearRampToValueAtTime(0, audio.currentTime + seconds + 2);
    setTimeout(() => waves.noise.stop(), (seconds + 2.5) * 1000);
  }
}

// Everyone scoots toward the middle, bobs happily, and hearts float up.
let hearts = null;
// A "creeeak" while the sandcastle wobbles.
function creakSound() {
  if (!audio || !soundOn) return;
  slideNote(140, 220, 0, 0.6, "sawtooth", 0.12);
  slideNote(200, 120, 0.7, 0.7, "sawtooth", 0.12);
}
// A springy "BOING!"
function boingSound() {
  if (!audio || !soundOn) return;
  slideNote(120, 600, 0, 0.35, "sine", 0.3, 18);
  slideNote(600, 300, 0.35, 0.4, "sine", 0.2, 12);
  noiseBurst(0, 0.3, 500, 0.4);
}
// Little twinkly bits that pop out around something and fade away.
function sparkle(fromBox, count) {
  const box = fromBox.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("div");
    bit.className = "sparkle";
    bit.style.left = box.left - sceneBox.left + box.width / 2 + "px";
    bit.style.top = box.top - sceneBox.top + box.height / 2 + "px";
    el.scene.appendChild(bit);
    const angle = Math.random() * Math.PI * 2;
    const reach = count > 1 ? 40 + Math.random() * 50 : 10 + Math.random() * 15;
    bit.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach + 20}px) scale(0.2)`, opacity: 0 },
      ],
      { duration: 900 * SPEED, easing: "ease-out", fill: "forwards" }
    ).finished.then(() => bit.remove());
  }
}

function showPlayAgain() {
  clearChoices();
  const button = document.createElement("button");
  button.className = "choice say-it";
  button.textContent = content.settings.playAgainButton || "Play again";
  button.addEventListener("click", () => { resetScene(); runStory(); });
  // A "More games" button under it (opens the page with both games).
  const more = document.createElement("a");
  more.className = "end-more";
  more.href = "../games.html";
  more.textContent = content.settings.moreGamesButton || "More games";
  // A small "About this game" link at the bottom (opens about.html).
  const about = document.createElement("a");
  about.className = "end-about";
  about.href = "about.html";
  about.textContent = content.settings.aboutLink || "About this game";
  const box = document.createElement("div");
  box.className = "end-buttons";
  const links = document.createElement("div");
  links.className = "end-links";
  links.append(more, about);
  box.append(button, links);
  el.choices.appendChild(box);
  el.choices.classList.remove("locked");
}

// Put everything back the way it was at the start.
function resetScene() {
  clearChoices();
  hideBubbles();
  el.inside.innerHTML = "";
  el.onTop.innerHTML = "";
  el.popped.innerHTML = "";
  resetVisitor();
  el.scene.classList.remove("night", "sleeping", "firelight");
  el.gnStars.innerHTML = "";
  pipPerch = null;
  pipLooksDown(false);
  el.pip.getAnimations().filter((a) => a.id === "perch").forEach((a) => a.cancel());
  el.gnStars.classList.remove("fading");
  el.theEnd.classList.add("hidden");
  softVoice = false;
  fadeOutMusic(0.5);
  fadeOutBackgroundMusic(0.5);
  el.campfire.classList.add("hidden");
  el.campfire.style.left = "";
  document.getElementById("fire-glow").style.left = "";
  el.mittenArea.style.setProperty("--grow", MITTEN_START_SIZE);
  el.mittenArea.getAnimations().forEach((a) => a.cancel()); // the sandcastle is back in one piece
  tumblers.splice(0).forEach((t) => t.remove());
  clearInterval(hearts);
  document.querySelectorAll(".sand-mound, .wash, .owner, .raft, .fade-out").forEach((x) => x.remove());
  // The beach: the sandcastle is back up, the sun is back up in the sky.
  castleFlat = false;
  saidBucketFull = false;
  place(el.mitten, ART.castleAndBucket());
  el.scene.classList.remove("sunset");
  const sun = document.getElementById("sun");
  if (sun) sun.getAnimations().forEach((a) => a.cancel());
  stopBeachMusic(0.3);
}

// The whole story, from start to finish.
async function runStory() {
  startWordHelper();
  openMicMeter();
  el.choices.classList.add("locked");
  startBackgroundMusic();
  startBeachMusic();
  await playIntro();
  for (const animal of content.animals) {
    await playRound(animal);
  }
  await playEnding();
  closeMicMeter();
}

/* ---------------------------------------------------------
   6. STARTING THE GAME
   --------------------------------------------------------- */

// If something goes wrong (for example on a phone), show the error in a small box at the
// bottom of the screen, so it can be copied and fixed.
function showError(message) {
  let box = document.getElementById("error-box");
  if (!box) {
    box = document.createElement("div");
    box.id = "error-box";
    box.style.cssText = "position:fixed;bottom:6px;left:6px;right:6px;z-index:9999;background:#fff3f3;" +
      "border:2px solid #c66;border-radius:8px;padding:6px 10px;font:14px sans-serif;color:#633";
    document.body.appendChild(box);
  }
  box.textContent = "Oops, something went wrong: " + message;
}
window.addEventListener("error", (e) => showError(`${e.message} (line ${e.lineno})`));
window.addEventListener("unhandledrejection", (e) =>
  showError((e.reason && (e.reason.stack || e.reason.message)) || String(e.reason)));

// Draw the scene right away (before the Start button is tapped).
{ // the sun, up in the sky (it sets at the end)
  const glow = document.createElement("div");
  glow.id = "sunset-sky";
  el.scene.insertBefore(glow, el.backdrop);
  const sun = document.createElement("div");
  sun.id = "sun";
  el.scene.insertBefore(sun, el.backdrop);
}
el.scene.insertAdjacentHTML("beforeend", '<img id="perch" src="art/perch.webp" alt="">'); // Pip's driftwood branch
place(el.backdrop, ART.backdrop());
{ // the umbrella and the grass, in front of anyone out by the water
  const front = document.createElement("div");
  front.id = "front-layer";
  front.innerHTML = ART.frontLayer();
  el.mittenArea.before(front);
}
{ // the front of the bucket sits in front of the animals inside it
  const bars = document.createElement("div");
  bars.id = "window-bars";
  bars.innerHTML = ART.windowBars();
  el.mittenArea.appendChild(bars);
}
place(el.bigTree, ART.bigTree());
place(el.pip, ART.pip());
place(el.mitten, ART.castleAndBucket());
el.mittenArea.style.setProperty("--grow", MITTEN_START_SIZE); // the mitten is on the sand from the start
makeSnow();
makeStars();

// The Start button waits until content.json has loaded.
el.startButton.disabled = true;
fetch("content.json")
  .then((response) => response.json())
  .then((data) => {
    content = data;
    showMicTip();
    document.body.classList.toggle("big-pictures", content.settings.bigButtonPictures !== false);
    el.startButton.textContent = "Getting ready...";
    // Wait for the pictures (but never more than 12 seconds).
    Promise.race([picturesReady, new Promise((done) => setTimeout(done, 12000))]).then(() => {
      el.startButton.textContent = content.settings.startButton || "Start";
      el.startButton.disabled = false;
    });
    downloadRecordingsEarly(); // get the recordings ready while the start screen shows
  })
  .catch((error) => {
    console.error(error);
    el.loadMessage.textContent =
      "The game couldn't read content.json. Make sure you opened it with Live Server " +
      "(not by double-clicking index.html). If you just edited content.json, check for a " +
      "missing or extra comma or quote mark.";
  });

el.startButton.addEventListener("click", () => {
  // Sound can only start after a tap, so we set it up here.
  audio = new (window.AudioContext || window.webkitAudioContext)();
  unlockSound(); // lets iPhones play the recordings later
  el.startScreen.classList.add("hidden");
  runStory();
});

// ⏸ Pause / ▶ play (for the grown-up, to stop and talk about what's happening).
{
  const pauseButton = document.getElementById("pause-button");
  let frozen = [];
  pauseButton.addEventListener("click", () => {
    paused = !paused;
    pauseButton.textContent = paused ? "▶" : "⏸";
    pauseButton.title = paused ? "Play" : "Pause";
    el.scene.classList.toggle("paused", paused);
    if (paused) {
      frozen = document.getAnimations().filter((a) => a.playState === "running");
      frozen.forEach((a) => a.pause());
      if ("speechSynthesis" in window) speechSynthesis.pause();
      if (audio) audio.suspend();
      voicePlayer.pause();
    } else {
      frozen.forEach((a) => a.play());
      frozen = [];
      if ("speechSynthesis" in window) speechSynthesis.resume();
      if (audio) audio.resume();
      if (voicePlayer.src && !voicePlayer.ended && voicePlayer.currentTime > 0) voicePlayer.play().catch(() => {});
    }
  });
}

// 🔊 Hear the last question again.
el.repeatButton.addEventListener("click", async () => {
  if (isSpeaking || lastLines.length === 0) return;
  for (const line of lastLines) await say(line.who, line.text);
});

// 🗣️ Turn the voice on or off.
el.soundButton.addEventListener("click", () => {
  soundOn = !soundOn;
  el.soundButton.classList.toggle("off", !soundOn);
  if (!soundOn && "speechSynthesis" in window) speechSynthesis.cancel();
});
