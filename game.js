/* =========================================================
   game.js — how the game WORKS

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
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms * SPEED));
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
  // "says" = the whole phrase the game says when the button is tapped (the button can show just "In").
  return { text: item.text, says: item.says || null, picture: item.picture || null, prompt: item.prompt || null, correct: isCorrect };
}


/* ---------------------------------------------------------
   2. DRAWINGS
   Each drawing is a small piece of SVG code (a way to draw shapes).
   All animals are drawn on a 200 x 200 square.
   --------------------------------------------------------- */

// Makes the spiky outline for the hedgehog's back.
function spikyBack(cx, cy, rx, ry, count, spikeSize) {
  const points = [];
  for (let i = 0; i <= count * 2; i++) {
    const angle = Math.PI + (Math.PI * i) / (count * 2);
    const reach = i % 2 === 0 ? 1 : 1 + spikeSize;
    points.push(`${cx + rx * reach * Math.cos(angle)},${cy + ry * reach * Math.sin(angle)}`);
  }
  points.push(`${cx + rx},${cy + ry * 0.7}`, `${cx - rx},${cy + ry * 0.7}`);
  return points.join(" ");
}

const ART = {
  // Pip, the friendly little brown sparrow (the same Pip as in the beach game)
  pip: () => `
    <svg viewBox="0 0 200 200" aria-label="Pip the sparrow">
      <!-- Body: tail, brown body, cream belly, streaks on the back -->
      <g stroke="#5a4030" stroke-width="3" stroke-linejoin="round">
        <path d="M48 122 L8 150 L14 160 L52 138 Z" fill="#8a5e3f"/>
        <ellipse cx="100" cy="125" rx="60" ry="50" fill="#a9774f"/>
        <ellipse cx="116" cy="142" rx="38" ry="28" fill="#f1e3c8" stroke="none"/>
      </g>
      <path d="M78 96 q6 -4 12 0 M70 108 q6 -4 12 0" stroke="#5e3f2a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M95 173 L92 192 M112 173 L115 192" stroke="#b07a5a" stroke-width="5" stroke-linecap="round"/>
      <!-- Head (class "pip-head" tilts side to side while Pip talks) -->
      <g class="pip-head">
        <circle cx="118" cy="80" r="36" fill="#a9774f" stroke="#5a4030" stroke-width="3"/>
        <path d="M92 58 Q118 40 146 62 Q128 56 112 62 Q100 64 92 58 Z" fill="#7a4e33"/>
        <ellipse cx="130" cy="92" rx="18" ry="14" fill="#efe4d2"/>
        <path d="M150 78 L170 85 L150 93 Z" fill="#6e5a48" stroke="#4a3a2e" stroke-width="2" stroke-linejoin="round"/>
        <g class="eye"><circle cx="134" cy="74" r="6" fill="#2b2b2b"/><circle cx="136" cy="72" r="2" fill="#fff"/></g>
      </g>
      <!-- Wing (class "pip-wing" gives a few small flaps while Pip talks) -->
      <g class="pip-wing">
        <g transform="rotate(-18 82 126)">
          <ellipse cx="82" cy="126" rx="36" ry="23" fill="#8a5e3f" stroke="#5a4030" stroke-width="3"/>
          <path d="M58 120 q10 -6 20 0 M66 132 q10 -6 20 0 M84 118 q10 -6 20 0 M90 132 q8 -5 16 0" stroke="#4f3524" stroke-width="4" fill="none" stroke-linecap="round"/>
        </g>
      </g>
    </svg>`,

  // Rabbit has a soft gray outline (stroke) so she stands out against the white snow.
  rabbit: () => `
    <svg viewBox="0 0 200 200" aria-label="rabbit">
      <!-- The front ear (class "front-ear") flops out sideways while Rabbit peeks, as a clue. -->
      <g class="front-ear">
        <ellipse cx="80" cy="48" rx="15" ry="42" fill="#e2d8cb" stroke="#7d7268" stroke-width="4"/>
        <ellipse cx="80" cy="50" rx="7" ry="31" fill="#eeb3b9"/>
      </g>
      <ellipse cx="120" cy="48" rx="15" ry="42" fill="#e2d8cb" stroke="#7d7268" stroke-width="4"/>
      <ellipse cx="120" cy="50" rx="7" ry="31" fill="#eeb3b9"/>
      <ellipse cx="100" cy="152" rx="55" ry="42" fill="#e2d8cb" stroke="#7d7268" stroke-width="4"/>
      <circle cx="100" cy="102" r="40" fill="#ece4d9" stroke="#7d7268" stroke-width="4"/>
      <circle class="eye" cx="86" cy="96" r="5.5" fill="#2e2e2e"/>
      <circle class="eye" cx="114" cy="96" r="5.5" fill="#2e2e2e"/>
      <circle cx="78" cy="112" r="7" fill="#f2b3b9" opacity="0.8"/>
      <circle cx="122" cy="112" r="7" fill="#f2b3b9" opacity="0.8"/>
      <ellipse class="nose" cx="100" cy="110" rx="6" ry="4.5" fill="#d97f8a"/>
      <path d="M94 118 Q100 123 106 118" stroke="#7d7268" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <ellipse class="foot-a" cx="75" cy="190" rx="20" ry="8" fill="#d3c8ba" stroke="#7d7268" stroke-width="3"/>
      <ellipse class="foot-b" cx="125" cy="190" rx="20" ry="8" fill="#d3c8ba" stroke="#7d7268" stroke-width="3"/>
    </svg>`,

  hedgehog: () => `
    <svg viewBox="0 0 200 200" aria-label="hedgehog">
      <polygon points="${spikyBack(115, 135, 70, 50, 11, 0.28)}" fill="#6e5040"/>
      <ellipse cx="115" cy="140" rx="58" ry="38" fill="#8a6650"/>
      <ellipse cx="62" cy="145" rx="40" ry="32" fill="#e6c9a8"/>
      <ellipse cx="28" cy="152" rx="14" ry="10" fill="#e6c9a8"/>
      <circle class="nose" cx="17" cy="152" r="6" fill="#3a2e2a"/>
      <circle cx="78" cy="118" r="10" fill="#d9b590"/>
      <g class="eye"><circle cx="52" cy="136" r="5" fill="#3a3a3a"/><circle cx="54" cy="134" r="1.6" fill="#fff"/></g>
      <circle cx="56" cy="154" r="6" fill="#f2b9ab" opacity="0.6"/>
      <ellipse class="foot-a" cx="72" cy="182" rx="14" ry="7" fill="#d9b590"/>
      <ellipse class="foot-b" cx="140" cy="182" rx="14" ry="7" fill="#d9b590"/>
    </svg>`,

  owl: () => `
    <svg viewBox="0 0 200 200" aria-label="owl">
      <path d="M55 62 L48 22 L84 48 Z" fill="#85674a"/>
      <path d="M145 62 L152 22 L116 48 Z" fill="#85674a"/>
      <ellipse cx="100" cy="115" rx="60" ry="72" fill="#9b7b5b"/>
      <ellipse cx="44" cy="125" rx="16" ry="40" fill="#85674a"/>
      <ellipse cx="156" cy="125" rx="16" ry="40" fill="#85674a"/>
      <ellipse cx="100" cy="140" rx="38" ry="42" fill="#e3d2bb"/>
      <path d="M85 130 l5 5 l5 -5 M105 130 l5 5 l5 -5 M95 148 l5 5 l5 -5" stroke="#c4ad8f" stroke-width="2.5" fill="none"/>
      <circle cx="78" cy="85" r="22" fill="#85674a"/>
      <circle cx="122" cy="85" r="22" fill="#85674a"/>
      <g class="eye"><circle cx="78" cy="85" r="22" fill="#fbf6ec"/><circle cx="78" cy="86" r="10" fill="#3a2e2a"/><circle cx="81" cy="82" r="3" fill="#fff"/></g>
      <g class="eye"><circle cx="122" cy="85" r="22" fill="#fbf6ec"/><circle cx="122" cy="86" r="10" fill="#3a2e2a"/><circle cx="125" cy="82" r="3" fill="#fff"/></g>
      <path d="M92 102 L108 102 L100 117 Z" fill="#f2a65a"/>
      <path class="foot-a" d="M85 186 v8 M95 186 v8" stroke="#e08a4a" stroke-width="5" stroke-linecap="round"/>
      <path class="foot-b" d="M105 186 v8 M115 186 v8" stroke="#e08a4a" stroke-width="5" stroke-linecap="round"/>
    </svg>`,

  // face can be "normal", "windup" (ah... ah...) or "choo" (puckered lips!)
  bear: (face = "normal") => `
    <svg viewBox="0 0 200 200" aria-label="bear">
      <circle cx="58" cy="52" r="21" fill="#8a5a3c"/>
      <circle cx="142" cy="52" r="21" fill="#8a5a3c"/>
      <circle cx="58" cy="52" r="10" fill="#c49a78"/>
      <circle cx="142" cy="52" r="10" fill="#c49a78"/>
      <ellipse cx="100" cy="160" rx="72" ry="42" fill="#8a5a3c"/>
      <ellipse cx="100" cy="168" rx="40" ry="26" fill="#b98a64"/>
      <ellipse class="foot-a" cx="62" cy="194" rx="22" ry="9" fill="#7a4d33"/>
      <ellipse class="foot-b" cx="138" cy="194" rx="22" ry="9" fill="#7a4d33"/>
      <circle cx="100" cy="96" r="52" fill="#93623f"/>
      <ellipse cx="100" cy="117" rx="25" ry="19" fill="#d8b48f"/>
      <ellipse cx="100" cy="108" rx="10" ry="7" fill="#3a2a22"/>
      ${bearFace(face)}
    </svg>`,

  mouse: () => `
    <svg viewBox="0 0 200 200" aria-label="mouse">
      <path d="M140 172 Q192 168 184 128" stroke="#d9a3a8" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="62" cy="72" r="28" fill="#b8b2ad"/>
      <circle cx="138" cy="72" r="28" fill="#b8b2ad"/>
      <circle cx="62" cy="72" r="17" fill="#f2c4c8"/>
      <circle cx="138" cy="72" r="17" fill="#f2c4c8"/>
      <ellipse cx="100" cy="157" rx="46" ry="36" fill="#b8b2ad"/>
      <ellipse cx="100" cy="112" rx="40" ry="36" fill="#c6c0bb"/>
      <circle class="eye" cx="87" cy="106" r="5" fill="#2e2e2e"/>
      <circle class="eye" cx="113" cy="106" r="5" fill="#2e2e2e"/>
      <circle class="nose" cx="100" cy="124" r="6" fill="#e79aa2"/>
      <path d="M90 124 L64 118 M90 128 L64 132 M110 124 L136 118 M110 128 L136 132" stroke="#8f8984" stroke-width="2" stroke-linecap="round"/>
      <ellipse class="foot-a" cx="80" cy="190" rx="14" ry="6" fill="#d9a3a8"/>
      <ellipse class="foot-b" cx="120" cy="190" rx="14" ry="6" fill="#d9a3a8"/>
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

  // The red mitten, lying in the snow. The thumb leans toward the fingertips, and the cuff (the
  // opening) is on the right, facing the tree. Animals IN the mitten peek out of it.
  mitten: () => `
    <svg viewBox="0 0 340 240" aria-label="red mitten">
      <path d="M216 100 C210 76 188 62 162 64 C142 66 138 86 154 94 C168 100 184 100 216 100 Z" fill="#b83b37"/>
      <path d="M240 96 L128 96 Q62 96 62 150 Q62 204 128 204 L240 204 Z" fill="#c8443f"/>
      <polyline points="86,126 94,117 102,126 110,117 118,126 126,117 134,126 142,117 150,126 158,117 166,126 174,117 182,126 190,117 198,126 206,117 214,126 222,117" stroke="#f6e7e3" stroke-width="5" fill="none" stroke-linejoin="round"/>
      <g stroke="#f6e7e3" stroke-width="4" stroke-linecap="round" fill="none">
        <path d="M160 145 v40 M143 155 l34 20 M143 175 l34 -20"/>
      </g>
      <g fill="#f6e7e3"><circle cx="100" cy="165" r="4"/><circle cx="118" cy="182" r="4"/><circle cx="205" cy="165" r="4"/><circle cx="215" cy="184" r="4"/></g>
      <path d="M220 92 L262 58 Q276 54 278 70 L278 200 Q276 214 262 212 L220 208 Z" fill="#f7f3ee"/>
      <path d="M232 84 v120 M244 74 v134 M256 64 v146" stroke="#e4ddd3" stroke-width="4"/>
      <path d="M222 106 L268 78 M222 194 L268 198" stroke="#c8443f" stroke-width="4"/>
      <ellipse cx="272" cy="132" rx="18" ry="76" fill="#efe8de"/>
      <ellipse cx="274" cy="132" rx="11" ry="69" fill="#6e2a2a"/>
    </svg>`,

  // The magic campfire: stones, logs, and three flickering flames
  campfire: () => `
    <svg viewBox="0 0 200 200" aria-label="campfire">
      <path class="flame flame-1" d="M100 40 C130 80 140 110 125 140 C115 160 85 160 75 140 C60 110 75 80 100 40 Z" fill="#f28c38"/>
      <path class="flame flame-2" d="M100 75 C120 100 125 120 115 142 C108 156 92 156 85 142 C76 120 82 100 100 75 Z" fill="#f9c74f"/>
      <path class="flame flame-3" d="M100 105 C110 118 112 130 107 143 C103 150 97 150 93 143 C88 130 90 118 100 105 Z" fill="#fff3c4"/>
      <rect x="45" y="145" width="110" height="18" rx="9" fill="#8b5a3c" transform="rotate(12 100 154)"/>
      <rect x="45" y="145" width="110" height="18" rx="9" fill="#9c6a48" transform="rotate(-12 100 154)"/>
      <g fill="#9aa5ad"><ellipse cx="38" cy="172" rx="16" ry="11"/><ellipse cx="70" cy="180" rx="16" ry="11"/>
        <ellipse cx="100" cy="183" rx="16" ry="11"/><ellipse cx="130" cy="180" rx="16" ry="11"/><ellipse cx="162" cy="172" rx="16" ry="11"/></g>
    </svg>`,

  // Button pictures for "cold" (a snowflake) and "hungry" (a carrot)
  cold: () => `
    <svg viewBox="0 0 120 120" aria-label="cold">
      <circle cx="60" cy="60" r="54" fill="#d8e9f6"/>
      <g stroke="#5b8fc7" stroke-width="7" stroke-linecap="round" fill="none">
        <path d="M60 22 v76 M27 41 l66 38 M27 79 l66 -38"/>
        <path d="M50 30 l10 10 l10 -10 M50 90 l10 -10 l10 10"/>
      </g>
    </svg>`,
  hungry: () => `
    <svg viewBox="0 0 120 120" aria-label="hungry">
      <circle cx="60" cy="60" r="54" fill="#fdeedd"/>
      <path d="M78 34 L40 96 Q34 104 42 100 L88 52 Q92 40 78 34 Z" fill="#f08a3c"/>
      <path d="M48 76 l8 4 M58 62 l8 4 M68 50 l7 3" stroke="#c96a26" stroke-width="3" stroke-linecap="round"/>
      <path d="M82 38 Q86 18 96 16 M84 40 Q98 28 108 32 M80 36 Q76 20 82 12" stroke="#5e9e4f" stroke-width="6" stroke-linecap="round" fill="none"/>
    </svg>`,

  // The big tree the animals hide behind
  bigTree: () => `
    <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMax meet">
      <rect class="trunk" x="78" y="318" width="44" height="82" rx="4" fill="#8b6b55"/>
      <path d="M90 330 Q94 360 89 392 M108 326 Q104 352 110 386" stroke="#6f5443" stroke-width="3" fill="none"/>
      <!-- The branches come in three layers, so each layer can shake on its own. -->
      <g class="tier tier-bottom">
        <polygon points="100,170 10,340 190,340" fill="#6a8b93"/>
        <path d="M15 334 Q60 322 100 336 Q140 322 185 334 L190 340 L10 340 Z" fill="#fff"/>
      </g>
      <g class="tier tier-middle">
        <polygon points="100,90 25,240 175,240" fill="#7495a0"/>
        <path d="M30 236 Q65 226 100 238 Q135 226 170 236 L175 240 L25 240 Z" fill="#fff"/>
      </g>
      <g class="tier tier-top">
        <polygon points="100,20 40,140 160,140" fill="#7e9fa6"/>
        <path d="M78 64 Q100 52 122 64 L100 20 Z" fill="#fff"/>
        <path d="M45 136 Q70 128 100 138 Q130 128 155 136 L150 140 L50 140 Z" fill="#fff"/>
      </g>
    </svg>`,

  // Snowy hills and faraway trees
  backdrop: () => `
    <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice">
      <g fill="#b9cdd4">
        <polygon points="120,330 90,420 150,420"/><polygon points="200,310 165,420 235,420"/>
        <polygon points="560,320 530,420 590,420"/><polygon points="640,300 600,420 680,420"/>
      </g>
      <path d="M0 420 Q250 360 500 410 Q750 460 1000 390 L1000 600 L0 600 Z" fill="#eef4f9"/>
      <path d="M0 480 Q300 430 600 470 Q820 500 1000 460 L1000 600 L0 600 Z" fill="#ffffff"/>
    </svg>`,
};


/* ---------- THE NEW LOOK: painted 3D pictures (in the art folder) replace the drawings above ---------- */
ART.bear = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.097" aria-label="bear"><image href="art/bear.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/bear-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/bear-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/bear-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/bear-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.rabbit = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.199" aria-label="rabbit"><image class="front-ear" href="art/rabbit-ear.webp" x="-12" y="-12" width="224" height="224"/><image href="art/rabbit.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/rabbit-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/rabbit-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/rabbit-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/rabbit-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.hedgehog = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.058" aria-label="hedgehog"><image href="art/hedgehog.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/hedgehog-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/hedgehog-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/hedgehog-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/hedgehog-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.owl = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.167" aria-label="owl"><image href="art/owl.webp" x="-12" y="-12" width="224" height="224"/><image class="wing-a" href="art/owl-wing-a.webp" x="-12" y="-12" width="224" height="224"/><image class="wing-b" href="art/owl-wing-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/owl-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.mouse = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.129" aria-label="mouse"><image href="art/mouse.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-a" href="art/mouse-foot-a.webp" x="-12" y="-12" width="224" height="224"/><image class="foot-b" href="art/mouse-foot-b.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/mouse-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/mouse-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.pip = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.361" aria-label="Pip the sparrow"><image href="art/pip-body.webp" x="-12" y="-12" width="224" height="224"/><g class="pip-head"><g class="look look-side"><image href="art/pip.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/pip-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="beak" href="art/pip-beak.webp" x="-12" y="-12" width="224" height="224"/></g><g class="look look-mid" transform="translate(3 -5)"><image href="art/pip-mid.webp" x="-12" y="-12" width="224" height="224"/></g><g class="look look-front" transform="translate(3 -5)"><image href="art/pip-front.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/pip-front-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="beak" href="art/pip-front-beak.webp" x="-12" y="-12" width="224" height="224"/></g></g><image class="pip-wing" href="art/pip-wing.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
ART.mitten = () => `<svg viewBox="0 0 340 240" class="painted" aria-label="red mitten"><image href="art/mitten.webp" x="0" y="0" width="340" height="240"/></svg>`;
ART.bigTree = () => `<svg viewBox="0 0 200 400" class="painted" preserveAspectRatio="xMidYMax meet"><rect class="trunk" x="82" y="318" width="36" height="82" fill="none"/><image class="by-day" href="art/tree-trunk.webp" x="0" y="0" width="200" height="400"/><image class="by-night" href="art/tree-trunk-night.webp" x="0" y="0" width="200" height="400"/><g class="tier tier-bottom"><image class="by-day" href="art/tree-bottom.webp" x="0" y="0" width="200" height="400"/><image class="by-night" href="art/tree-bottom-night.webp" x="0" y="0" width="200" height="400"/></g><g class="tier tier-middle"><image class="by-day" href="art/tree-middle.webp" x="0" y="0" width="200" height="400"/><image class="by-night" href="art/tree-middle-night.webp" x="0" y="0" width="200" height="400"/></g><g class="tier tier-top"><image class="by-day" href="art/tree-top.webp" x="0" y="0" width="200" height="400"/><image class="by-night" href="art/tree-top-night.webp" x="0" y="0" width="200" height="400"/></g></svg>`;
ART.backdrop = () => `<div class="woods"></div><div class="woods woods-night"></div>`;
ART.campfire = () => `<svg viewBox="0 0 200 200" class="painted" aria-label="campfire"><defs><radialGradient id="fl1" cx=".5" cy=".85" r=".85"><stop offset="0" stop-color="#ffd35a"/><stop offset=".45" stop-color="#ff9a2e"/><stop offset="1" stop-color="#e8481c"/></radialGradient><radialGradient id="fl2" cx=".5" cy=".85" r=".8"><stop offset="0" stop-color="#fff6c8"/><stop offset=".6" stop-color="#ffd257"/><stop offset="1" stop-color="#ffab33"/></radialGradient><filter id="fsoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter></defs><image href="art/campfire.webp" x="0" y="0" width="200" height="200"/><g filter="url(#fsoft)"><path class="flame flame-1" d="M98 34 C104 62 138 82 134 122 C131 150 114 160 100 160 C84 160 68 148 67 122 C66 100 82 96 82 72 C90 78 96 60 98 34 Z" fill="url(#fl1)"/><path class="flame flame-2" d="M103 76 C106 98 124 106 121 132 C119 150 110 157 100 157 C88 157 79 148 80 130 C81 114 92 112 92 96 C98 100 102 90 103 76 Z" fill="url(#fl2)"/><path class="flame flame-3" d="M100 112 C104 124 111 130 109 142 C107 151 104 154 100 154 C95 154 91 150 91 142 C91 132 98 126 100 112 Z" fill="#fffbe6"/></g></svg>`;

// Animals IN the mitten: the head peeks out, and the rest is dim, deep inside.
const HEAD_ART = {};
const INSIDE_ART = {};
HEAD_ART.bear = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.097" aria-label="bear"><image href="art/bear-head.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/bear-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/bear-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
INSIDE_ART.bear = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.097" aria-label="bear"><image href="art/bear-in.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
HEAD_ART.rabbit = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.199" aria-label="rabbit"><image class="front-ear" href="art/rabbit-ear.webp" x="-12" y="-12" width="224" height="224"/><image href="art/rabbit-head.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/rabbit-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/rabbit-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
INSIDE_ART.rabbit = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.199" aria-label="rabbit"><image href="art/rabbit-in.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
HEAD_ART.hedgehog = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.058" aria-label="hedgehog"><image href="art/hedgehog-head.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/hedgehog-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/hedgehog-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
INSIDE_ART.hedgehog = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.058" aria-label="hedgehog"><image href="art/hedgehog-in.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
HEAD_ART.owl = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.167" aria-label="owl"><image href="art/owl-head.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/owl-eyes.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
INSIDE_ART.owl = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.167" aria-label="owl"><image href="art/owl-in.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
HEAD_ART.mouse = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.129" aria-label="mouse"><image href="art/mouse-head.webp" x="-12" y="-12" width="224" height="224"/><image class="eye" href="art/mouse-eyes.webp" x="-12" y="-12" width="224" height="224"/><image class="nose" href="art/mouse-nose.webp" x="-12" y="-12" width="224" height="224"/></svg>`;
INSIDE_ART.mouse = () => `<svg viewBox="0 0 200 200" class="painted" data-gap="0.129" aria-label="mouse"><image href="art/mouse-in.webp" x="-12" y="-12" width="224" height="224"/></svg>`;

// Get every picture ready while the start screen shows, so nobody appears late.
const PICTURES = ["bear", "bear-eyes", "bear-foot-a", "bear-foot-b", "bear-head", "bear-in", "bear-nose", "bg", "bg-night", "campfire", "drift", "hedgehog", "hedgehog-eyes", "hedgehog-foot-a", "hedgehog-foot-b", "hedgehog-head", "hedgehog-in", "hedgehog-nose", "mitten", "mouse", "mouse-eyes", "mouse-foot-a", "mouse-foot-b", "mouse-head", "mouse-in", "mouse-nose", "owl", "owl-eyes", "owl-head", "owl-in", "owl-wing-a", "owl-wing-b", "perch", "perch-night", "pip", "pip-beak", "pip-body", "pip-eyes", "pip-front", "pip-front-beak", "pip-front-eyes", "pip-mid", "pip-wing", "rabbit", "rabbit-ear", "rabbit-eyes", "rabbit-foot-a", "rabbit-foot-b", "rabbit-head", "rabbit-in", "rabbit-nose", "tree-bottom", "tree-bottom-night", "tree-middle", "tree-middle-night", "tree-top", "tree-top-night", "tree-trunk", "tree-trunk-night"];
const picturesReady = Promise.all(PICTURES.map((name) => new Promise((done) => {
  const picture = new Image();
  picture.onload = picture.onerror = done;
  picture.src = `art/${name}.webp`;
  (window.keepPictures ||= []).push(picture);
})));

// How the heads fit in the mitten's opening. Units: 1 = the mitten box's width when --grow is 1.
const HEADS = {
  rabbit:   { x: 0.50, y: 0.51, r: 0.215, wide: 0.55 },
  hedgehog: { x: 0.66, y: 0.69, r: 0.25,  wide: 0.92 },
  owl:      { x: 0.50, y: 0.45, r: 0.27,  wide: 0.84 },
  bear:     { x: 0.50, y: 0.47, r: 0.27,  wide: 0.84 },
  mouse:    { x: 0.50, y: 0.50, r: 0.33,  wide: 0.75 },
  other:    { x: 0.50, y: 0.50, r: 0.25,  wide: 0.70 },
};
const OPENING = { x: 257, y: 132, rx: 35, ry: 59 }; // in the mitten drawing's units (340 across)

function packHeads(names, smallest) {
  const heads = names.map((name) => { const s = ANIMAL_SIZES[name] || ANIMAL_SIZES.other, h = HEADS[name] || HEADS.other; return { name, r: h.r * s.size }; });
  // Big ones go at the back and higher up, little ones in front and lower down.
  // Rabbit goes near the top so her ears cover nobody, except with Bear: then she sits low, in front of him.
  const rank = (h) => (h.name === "rabbit" ? (names.includes("bear") ? 0.05 : 1) : h.r);
  const order = heads.slice().sort((a, b) => rank(b) - rank(a));
  const ear = 0.108; // how far Rabbit's ears are above her face
  let best = null;
  for (let grow = smallest; grow < 3; grow += 0.04) {
    const rx = (OPENING.rx / 340) * grow, ry = (OPENING.ry / 340) * grow;
    order.forEach((h, i) => { const t = order.length === 1 ? 0.5 : i / (order.length - 1); h.y = (t - 0.5) * 1.3 * ry; h.x = (i % 2 ? 1 : -1) * 0.3 * rx * (order.length > 1) + 0.2 * h.r; });
    const keepIn = (h) => {
      const low = -ry + 0.75 * h.r, high = ry - 0.9 * h.r;
      let bad = Math.max(0, low - high); h.y = low > high ? (low + high) / 2 : Math.min(high, Math.max(low, h.y));
      const half = rx * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(h.y) / ry), 2)));
      const left = -half + 0.8 * h.r, right = half - 0.45 * h.r;
      bad += Math.max(0, left - right); h.x = left > right ? (left + right) / 2 : Math.min(right, Math.max(left, h.x));
      return bad;
    };
    let bad = 0;
    for (let turn = 0; turn < 160; turn++) {
      bad = 0;
      for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
        const a = order[i], b = order[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, need = 0.88 * (a.r + b.r) - d;
        if (need > 0) { bad += need; const share = b.r / (a.r + b.r); a.x -= (dx / d) * need * share * 0.6; a.y -= (dy / d) * need * share * 0.6; b.x += (dx / d) * need * (1 - share) * 0.6; b.y += (dy / d) * need * (1 - share) * 0.6; }
      }
      const rabbit = order.find((h) => h.name === "rabbit");
      if (rabbit) for (const h of order) {
        if (h === rabbit || h.name === "bear") continue;
        const dx = h.x - rabbit.x, dy = h.y - (rabbit.y - ear), d = Math.hypot(dx, dy) || 0.001, need = 0.85 * h.r + 0.045 - d;
        if (need > 0) { bad += need; h.x += (dx / d) * need * 0.4; h.y += (dy / d) * need * 0.4; rabbit.x -= (dx / d) * need * 0.4; rabbit.y -= (dy / d) * need * 0.4; }
      }
      for (const h of order) bad += keepIn(h);
    }
    best = { grow, heads };
    if (bad < 0.012) break;
  }
  return best;
}

// The shape of the opening, for cutting pictures. (Mitten-drawing units; the peeking box starts at 274, 63.)
//   "heads": the front edge of the cuff hides what is behind it; heads may stick out to the right and the top
//   "dive": the same, but nothing shows above the cuff on the left (for an animal on its way in)
//   "inside": only what is inside the opening shows (used for the bodies)
function openingPoints(kind) {
  const at = (deg, more = 0) => [OPENING.x + (OPENING.rx + more) * Math.cos((deg * Math.PI) / 180), OPENING.y - (OPENING.ry + more) * Math.sin((deg * Math.PI) / 180)];
  const points = [];
  if (kind === "inside") { for (let d = 0; d < 360; d += 12) points.push(at(d)); return points; }
  if (kind === "dive") points.push([at(125)[0], -900]);
  else points.push([-900, -900], [-900, 93], [190, 93], [204, 84], [213, 74], [222, 68], [230, 67], [235, 72], [237, 79]); // ears may show above the cuff
  for (let d = 125; d <= 275; d += 10) points.push(at(d));
  points.push([272, 198], [288, 207], [302, 213], [2500, 213], [2500, -900]);
  return points;
}
function openingShape(kind, unitX, unitY = unitX, moveY = 0, px = "px") {
  return `polygon(${openingPoints(kind).map(([x, y]) => `${((x - 274) * unitX).toFixed(2)}${px} ${((y - 63) * unitY + moveY).toFixed(2)}${px}`).join(", ")})`;
}

// Bodies live in their own box behind the heads. This keeps them matched up.
let insideBodies = null;
function matchBodies() {
  if (!insideBodies) return;
  const heads = [...el.inside.children];
  for (const body of [...insideBodies.children]) if (!heads.includes(body.head)) body.remove();
  for (const head of heads) {
    let body = [...insideBodies.children].find((one) => one.head === head);
    if (!body) {
      body = document.createElement("div");
      body.head = head;
      body.className = "body-inside " + head.dataset.art;
      body.innerHTML = (INSIDE_ART[head.dataset.art] || (() => ""))();
      insideBodies.appendChild(body);
    }
    for (const what of ["width", "left", "top", "zIndex", "visibility"]) body.style[what] = head.style[what];
  }
}

// The bear's eyes and mouth: normal, winding up to sneeze, or the big puckered CHOO!
function bearFace(face) {
  if (face === "windup") {
    return `
      <path d="M72 86 Q80 80 88 86 M112 86 Q120 80 128 86" stroke="#2b2220" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse cx="100" cy="127" rx="9" ry="7" fill="#5a2a22"/>
      <path d="M90 99 l-6 -4 M110 99 l6 -4" stroke="#3a2a22" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  if (face === "choo") {
    return `
      <path d="M72 82 l12 6 l-12 6 M128 82 l-12 6 l12 6" stroke="#2b2220" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="70" cy="112" r="12" fill="#e9a08f" opacity="0.8"/>
      <circle cx="130" cy="112" r="12" fill="#e9a08f" opacity="0.8"/>
      <ellipse cx="100" cy="128" rx="10" ry="8" fill="#d9707a"/>
      <ellipse cx="100" cy="128" rx="4" ry="3.5" fill="#7a2a30"/>
      <path d="M118 128 l22 -4 M118 134 l24 4 M82 128 l-22 -4 M82 134 l-24 4" stroke="#bfe0f2" stroke-width="4" stroke-linecap="round"/>`;
  }
  return `
      <path d="M92 124 Q100 130 108 124" stroke="#3a2a22" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g class="eye"><circle cx="80" cy="88" r="6" fill="#2b2220"/><circle cx="82" cy="86" r="2" fill="#fff"/></g>
      <g class="eye"><circle cx="120" cy="88" r="6" fill="#2b2220"/><circle cx="122" cy="86" r="2" fill="#fff"/></g>`;
}

// Get the drawing for an animal from content.json.
function animalArt(animal) {
  const draw = ART[animal.art];
  if (draw && ["rabbit", "hedgehog", "owl", "bear", "mouse"].includes(animal.art)) return draw();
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
  const mitten = ART.mitten().replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const name = currentAnimal && ART[currentAnimal.art] ? currentAnimal.art : null;
  const animalAt = (x, y, size) =>
    name ? ART[name]().replace("<svg ", `<svg x="${x}" y="${y}" width="${size}" height="${size}" `)
         : `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 4}" fill="#f2c14e"/>`;
  // The head fills the opening nicely, whoever it is.
  const peekAt = (arts) => {
    if (!name || !arts[name]) return animalAt(222, 72, 120);
    const h = HEADS[name], size = Math.min(34 / h.r, 170);
    const turned = name === "hedgehog"; // he turns around to look out
    const x = 264 - h.x * size, y = 134 - h.y * size;
    const drawing = arts[name]().replace("<svg ", `<svg x="${turned ? -x - size : x}" y="${y}" width="${size}" height="${size}" `);
    return turned ? `<g transform="scale(-1 1)">${drawing}</g>` : drawing;
  };
  if (kind === "in") {
    // Only the part of the animal to the right of the opening shows, so it looks like it's inside.
    const id = "peek-clip-" + pictureCount++;
    return `<svg viewBox="50 20 320 220" aria-label="in the mitten">${mitten}
      <clipPath id="${id}"><polygon points="${openingPoints("heads").join(" ")}"/></clipPath>
      <clipPath id="${id}-in"><polygon points="${openingPoints("inside").join(" ")}"/></clipPath>
      <g clip-path="url(#${id}-in)">${peekAt(INSIDE_ART)}</g><g clip-path="url(#${id})">${peekAt(HEAD_ART)}</g></svg>`;
  }
  return `<svg viewBox="40 -45 300 265" aria-label="on the mitten">${mitten}${animalAt(92, -42, 150)}</svg>`;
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

// Soft footsteps crunching in the snow: an animal is coming!
function footstepSound() {
  if (!audio || !soundOn) return;
  for (let step = 0; step < 4; step++) {
    // Each crunch is a tiny burst of soft "noise", like shoes in snow.
    const length = 0.16;
    const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1100 + Math.random() * 500;
    const gain = audio.createGain();
    gain.gain.value = 0.5;
    noise.connect(filter).connect(gain).connect(audio.destination);
    noise.start(audio.currentTime + step * 0.38);
  }
}

// Branches rustling: soft "shh-shh-shh" noise that gets louder and softer, like a shaking tree.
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

// A little "boop" that rises, for hops and pops.
function popSound() {
  if (!audio || !soundOn) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  const t = audio.currentTime;
  osc.frequency.setValueAtTime(300, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.15);
  gain.gain.setValueAtTime(0.15, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}

// A tiny soft "puff" for each hop in the snow.
function popSoftSound() {
  playNote(220 + Math.random() * 40, 0, 0.12, "sine", 0.12);
}

// ---------- ANIMAL NOISES (a clue for "Who is it?") ----------
// Each animal makes its own little noise when it peeks out from behind the tree.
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

// Bear's "rawr": a buzzy tone shaped by two filters so it sounds like an open-mouth "aah",
// sliding up and then down in pitch, with a little breath mixed in.
function bearRawr() {
  const t = audio.currentTime;
  const length = 0.9;
  const osc = audio.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.linearRampToValueAtTime(210, t + 0.25);   // up...
  osc.frequency.linearRampToValueAtTime(130, t + length); // ...and down
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.25, t + 0.08);
  gain.gain.linearRampToValueAtTime(0.2, t + length * 0.6);
  gain.gain.linearRampToValueAtTime(0.0001, t + length);
  // Two "mouth shape" filters make it sound like "aah" instead of a buzz.
  const mix = audio.createGain();
  for (const [freq, level] of [[750, 1], [1200, 0.6]]) {
    const mouth = audio.createBiquadFilter();
    mouth.type = "bandpass";
    mouth.frequency.value = freq;
    mouth.Q.value = 5;
    const lvl = audio.createGain();
    lvl.gain.value = level * 3;
    gain.connect(mouth).connect(lvl).connect(mix);
  }
  osc.connect(gain);
  mix.connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
  noiseBurst(0, 0.5, 900, 0.25); // a breathy start
}

// The noise each animal makes. The name matches "noise" in content.json.
const ANIMAL_NOISES = {
  // Rabbit: thump, thump with a back foot, then a quick sniff-sniff
  thump: () => {
    slideNote(120, 55, 0, 0.18, "sine", 0.5);
    slideNote(120, 55, 0.35, 0.18, "sine", 0.5);
    noiseBurst(0.8, 0.08, 2500, 0.5);
    noiseBurst(0.95, 0.08, 2500, 0.5);
  },
  // Hedgehog: snuffly little snorts
  snuffle: () => {
    for (let i = 0; i < 5; i++) noiseBurst(i * 0.16, 0.1, 900 + (i % 2) * 300, 0.8);
  },
  // Owl: "Hoo... hoo-hoo"
  hoot: () => {
    slideNote(420, 380, 0, 0.45, "sine", 0.22);
    slideNote(400, 360, 0.7, 0.22, "sine", 0.2);
    slideNote(400, 340, 1.0, 0.5, "sine", 0.2);
  },
  // Bear: a soft, friendly "rawr" (a voice-like sound, not a low rumble)
  growl: () => bearRawr(),
  // Mouse: tiny squeak-squeaks
  squeak: () => {
    slideNote(2400, 3300, 0, 0.09, "sine", 0.08);
    slideNote(2500, 3500, 0.16, 0.09, "sine", 0.08);
    slideNote(2400, 3200, 0.45, 0.12, "sine", 0.08);
  },
};

// Play the animal's noise: a recording if there is one, else the built-in sound.
async function animalNoise(animal) {
  if (!animal.noise || !soundOn) return;
  const played = await playRecording(animal.art || animal.name.toLowerCase(), "noise");
  if (played || !audio) return;
  const make = ANIMAL_NOISES[animal.noise];
  if (make) make();
  await wait({ thump: 1050, snuffle: 800, hoot: 1500, squeak: 600 }[animal.noise] || 1300); // how long each one lasts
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
function startLullaby() {
  if (!audio) return;
  const beat = 0.55; // seconds per beat (bigger = slower)
  const volumeKnob = audio.createGain();
  volumeKnob.connect(audio.destination);
  let songLength = 0;
  SONG.forEach(([, beats]) => (songLength += beats * beat));
  const playOnce = () => {
    let time = 0;
    for (const [freq, beats] of SONG) {
      playNote(freq, time, beats * beat * 0.98, "sine", 0.08, volumeKnob);
      time += beats * beat;
    }
  };
  playOnce();
  music = { volumeKnob, repeat: setInterval(playOnce, songLength * 1000) };
}

// ---------- BACKGROUND MUSIC ----------
// Soft, cozy music that loops during the story, made by the browser
// (no music file needed). A music box plays gentle chords, and a low
// bass note starts each bar. A very soft "hush of snow" plays under everything.
// It fades out when night falls (the lullaby takes over).
// Loudness: "musicVolume" in content.json (0 = silent, 1 = loudest).
// (If you ever want to use a real music file instead, write its name
// in content.json under "backgroundMusic".)
let backgroundMusic = null; // a music file, if one is used
let synthMusic = null;      // the browser-made music, while it plays

// It uses the same key, speed and soft tone as the good-night lullaby,
// so the story music flows right into the lullaby at night.
const BEAT = 0.55;          // seconds per beat (same as the lullaby)
const BAR = BEAT * 4;       // 4 beats in a bar
// The 4 chords: C, F, G, C (the lullaby's chords). Numbers are piano keys (60 = middle C).
const MUSIC_BARS = [
  { bass: 36, chord: [48, 52, 55, 60] }, // C
  { bass: 41, chord: [53, 57, 60, 65] }, // F
  { bass: 43, chord: [55, 59, 62, 67] }, // G
  { bass: 36, chord: [48, 55, 60, 64] }  // C
];
const keyToHz = (key) => 440 * Math.pow(2, (key - 69) / 12);

function musicVolume() {
  return content.settings.musicVolume ?? 0.15;
}

function startBackgroundMusic() {
  if (SPEED < 1) return; // no music in quick test runs
  const file = content.settings.backgroundMusic;
  if (file) {
    backgroundMusic = new Audio(file);
    backgroundMusic.loop = true;
    backgroundMusic.volume = soundOn ? musicVolume() : 0;
    backgroundMusic.play().catch(() => { backgroundMusic = null; }); // missing file: just no music
    return;
  }
  startSynthMusic();
}

function startSynthMusic() {
  if (!audio || synthMusic) return;
  // One volume knob for all the music, so the voices stay easy to hear.
  const knob = audio.createGain();
  knob.gain.value = 0;
  knob.connect(audio.destination);
  synthMusic = { knob, nextLoop: audio.currentTime + 0.3, timer: null, hush: null };
  setMusicLoudness(1.5); // gentle fade in
  startSnowHush(knob);
  // Every quarter second, check if the next loop needs to be lined up.
  synthMusic.timer = setInterval(scheduleMusic, 250);
  scheduleMusic();
}

// Line up the next 4-bar loop a little before it is needed.
function scheduleMusic() {
  if (!synthMusic) return;
  while (synthMusic.nextLoop < audio.currentTime + 2) {
    const loopStart = synthMusic.nextLoop;
    MUSIC_BARS.forEach((bar, i) => {
      const barStart = loopStart + i * BAR;
      bassNote(keyToHz(bar.bass), barStart, synthMusic.knob);
      bar.chord.forEach((key, beat) => musicBoxNote(keyToHz(key), barStart + beat * BEAT, synthMusic.knob));
    });
    synthMusic.nextLoop += BAR * MUSIC_BARS.length;
  }
}

// Turn the music up to the right loudness (or down to 0 when sound is off
// or the game is hidden), smoothly over "seconds".
function setMusicLoudness(seconds = 0.5) {
  if (backgroundMusic) backgroundMusic.volume = soundOn && !document.hidden ? musicVolume() * musicShare() : 0;
  if (!synthMusic) return;
  const target = soundOn && !document.hidden ? musicVolume() * musicShare() : 0;
  const knob = synthMusic.knob.gain;
  knob.cancelScheduledValues(audio.currentTime);
  knob.setValueAtTime(knob.value, audio.currentTime);
  knob.linearRampToValueAtTime(target, audio.currentTime + seconds);
}

// A low, soft bass note at the start of each bar.
function bassNote(freq, time, output) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.22, time + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, time + BAR * 0.95);
  osc.connect(gain).connect(output);
  osc.start(time);
  osc.stop(time + BAR);
}

// A quiet music-box / harp pluck: quick start, slow ring out.
function musicBoxNote(freq, time, output) {
  const osc = audio.createOscillator();
  const shimmer = audio.createOscillator(); // a faint higher "ting"
  const gain = audio.createGain();
  const shimmerGain = audio.createGain();
  osc.type = "sine";         // the same soft tone as the lullaby
  osc.frequency.value = freq;
  shimmer.type = "sine";
  shimmer.frequency.value = freq * 2;
  shimmerGain.gain.value = 0.15;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.09, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 1.6);
  osc.connect(gain);
  shimmer.connect(shimmerGain).connect(gain);
  gain.connect(output);
  osc.start(time); shimmer.start(time);
  osc.stop(time + 1.7); shimmer.stop(time + 1.7);
}

// A very soft "hush of snow" (gentle wind) under the music.
function startSnowHush(output) {
  const hush = audio.createBufferSource();
  hush.buffer = noiseBuffer(3);
  hush.loop = true;
  const soften = audio.createBiquadFilter();
  soften.type = "lowpass";
  soften.frequency.value = 450;
  const gain = audio.createGain();
  gain.gain.value = 0.05;
  // The wind slowly swells and settles.
  const swell = audio.createOscillator();
  const swellSize = audio.createGain();
  swell.frequency.value = 0.08;
  swellSize.gain.value = 0.03;
  swell.connect(swellSize).connect(gain.gain);
  hush.connect(soften).connect(gain).connect(output);
  hush.start(); swell.start();
  synthMusic.hush = [hush, swell];
}

// Random "shhh" sound, made once and reused.
const noiseBuffers = {};
function noiseBuffer(seconds) {
  if (noiseBuffers[seconds]) return noiseBuffers[seconds];
  const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return (noiseBuffers[seconds] = buffer);
}

function fadeOutBackgroundMusic(seconds = 3) {
  const song = synthMusic;
  if (song) {
    synthMusic = null;
    clearInterval(song.timer);
    const knob = song.knob.gain;
    knob.cancelScheduledValues(audio.currentTime);
    knob.setValueAtTime(knob.value, audio.currentTime);
    knob.linearRampToValueAtTime(0, audio.currentTime + seconds);
    setTimeout(() => {
      song.hush.forEach((sound) => sound.stop());
      song.knob.disconnect();
    }, seconds * 1000 + 3000);
  }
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
  setMusicLoudness(seconds);
  if (music) slideKnob(music.volumeKnob.gain, musicShare(), seconds); // the lullaby
}

// Quiet the music while the game is hidden (another tab or app), and
// bring it back when the game comes back.
document.addEventListener("visibilitychange", () => setMusicLoudness(0.4));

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
// If you add a new recording, add its path to audio/files.json too. (A recording that
// isn't in the list still plays; it just downloads when it's needed.)
const readyRecordings = {}; // "audio/pip/hi-im-pip.mp3" -> a copy kept in memory
function downloadRecordingsEarly() {
  fetch("audio/files.json")
    .then((response) => response.json())
    .then((paths) => {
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
      timer = setTimeout(() => finish(true), ms + 1500);                // never said "ended"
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
  const animal = content && content.animals.find((a) => a.name.toLowerCase() === folder);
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
    setTimeout(finish, readingTime * 3 + 2000);
    speechSynthesis.speak(utterance);
  });
}


/* ---------------------------------------------------------
   4. SHOWING THINGS ON SCREEN
   --------------------------------------------------------- */

// ---------- Pip's face ----------
// When she opens (1) and closes (0) her beak in each recording, 70 thousandths of a second at a time.
// A new recording that is not in this list still works: her beak just opens and closes steadily.
const PIP_BEAK = {"you-can-talk-to-me-when-you-see-this-microphone-or-tap-a-picture": "01011010001111111000110100011010011110000000000001111000000111010100110000", "hi-friend": "0000110010110000", "say-hi-to-me": "0001100110011100000", "i-heard-you": "011011101111000", "you-can-talk-to-me-or-tap-a-picture": "0110101101111101100000011010010101001000", "show-me-tap-a-picture": "001101100000000101010011000", "should-he-go-on-the-mitten-or-in-the-mitten": "0011101001111000001101110011110110000000000100001100000000000000", "say-it-with-me-in-the-mitten": "000001110100100000000011101100000111001101000", "say-it-with-me-on-the-mitten": "00000111011001110000001110011000111000110000", "bear-is-cold-brrrr": "0110111010011100000111011100000110110011011100000", "bear-is-in-the-mitten": "00111010011000111011000011001110000", "bear-is-on-the-mitten": "00011101001110000110111000000111000110000", "good-night-animals-can-you-say-good-night": "001101110001110000000000000000001101001110000011010110000", "good-night": "011010011000000", "great-job": "0011100110000000", "he-looks-like-a-porcupine-its-hedgehog": "001101100011010110101100110000000001100110011100000", "hedgehog-is-cold-brrrr": "00110011000011100100000111011011010000", "hedgehog-is-in-the-mitten": "001001110000111000000111011000011100110000", "hedgehog-is-on-the-mitten": "011001110011100000000111010000011100110000", "heres-bear": "001110001110100000", "heres-hedgehog": "011100110011100000", "heres-mouse": "0111001100110000000", "heres-owl": "0011100110111000", "heres-rabbit": "001110001100111000", "hi-im-pip": "0011011100111001100000", "i-hear-something": "01100000110001100100111000", "in-the-mitten-or-on-the-mitten": "001100110111001100000000011100011100010000011100110000", "in-the-mitten-say-it-with-me-in-the-mitten": "01110011000111001110000000001110110110100000011101100000111000101000", "in-the-mitten": "0011101011001110001110000", "its-bear": "01100001000111000000", "its-cold-in-the-forest-today": "01100100011010010011100011100000", "its-hedgehog": "011100000110011101000", "its-mouse": "0011001100001100000000", "its-owl": "0111000001100111010000", "its-rabbit": "011001110101100000", "lets-put-bear-in-the-mitten": "01100011000001110011100000001110110000101001101000", "lets-put-hedgehog-in-the-mitten": "0110001100001100111000000001110010000011100111000", "lets-put-mouse-in-the-mitten": "000110001100110110000000001110010000110100110100", "lets-put-owl-on-the-mitten": "0110001100000111001100000000110100110000111000111000", "lets-put-rabbit-in-the-mitten": "011001101110110000011001100011100011000", "lets-say-it-together": "00110011001110110000", "mouse-is-cold-brrrr": "001110100110000111011000000110100111011100000", "mouse-is-in-the-mitten": "00111010001100011010011100111010000", "mouse-is-on-the-mitten": "001110001100000110011000000111001110000", "nice-great-job": "001011100001110110011010000", "nice": "001110001110000000", "on-the-mitten-say-it-with-me-on-the-mitten": "0110110100111000111000000000111011001110000001110001000111000111000", "on-the-mitten": "001110001100000111001110000", "oops-somebody-lost-a-mitten": "0011000000000000100110011001010011101110000", "owl-is-in-the-mitten": "0011100011000101110000011000110000", "owl-is-on-the-mitten": "0011100011100000000111011100000011101110000", "owl-likes-to-sit-up-high": "0011100100010011000111000011100000", "rabbit-is-cold-brrrr": "0011101100001110100000011011101110101110000", "rabbit-is-in-the-mitten": "0011101011001110011001110000", "rabbit-is-on-the-mitten": "00111010011000111011000111001110000", "say-it-with-me-its-bear": "000011101101110000000000011100000000000001011100110000", "say-it-with-me-its-hedgehog": "0000111011001110000000001100000000000011000110000", "say-it-with-me-its-mouse": "00001110100110011100000000000011100000000000111011100000000", "say-it-with-me-its-owl": "00011101001100000000001100000000000001110010000", "say-it-with-me-its-rabbit": "0001110110111000000000011000000011100110000000", "she-looks-like-a-rat-its-mouse": "00001101100110010100110000000000110111011100000000", "should-he-go-in-the-mitten-or-on-the-mitten": "0001010011000100110000011100110000000000001100000111001100000111001110", "should-she-go-in-the-mitten-or-on-the-mitten": "00011001101110001101100001110011100000000111001000000011000110000111000110000", "where-is-everybody": "00110011011001010010011000", "wheres-bear": "0011100110011000", "wheres-hedgehog": "0011010011001110000", "wheres-mouse": "00111010000110111000000", "wheres-owl": "011100011001100100", "wheres-rabbit": "011100011001100000", "who-is-it": "001110011011000000", "yes-a-bird-its-owl": "011101110000001101011100000000000000110001011100011000", "yes-a-bunny-its-rabbit": "01110100000110011101100000000000110000110111011000000", "yes-buho-its-owl": "000001110100000000001100110100000000000000001100001100011100000", "yes-conejo-its-rabbit": "00111011000000001110110110000000001100110011000000", "yes-erizo-its-hedgehog": "00111011000000111010111000000001100110011010000", "yes-like-a-teddy-bear-its-bear": "00110111000001101100111010110000000001100100110000000", "yes-oso-its-bear": "00111011100000011100111000000000000111000000001110111010000", "yes-raton-its-mouse": "0011101110000011001110111000000000000111001110111000000000", "yes": "01001101110000000000", "you-found-everybody": "011011001110110000110111001110000"};
let pipWatchesMitten = false; // true while she tells us about the lost mitten
let pipFace = "side", pipTurn = null, pipTurnBack = null, pipBeak = null;
// Turn her head: "front" = to the child, "side" = to the snow, "mitten" = down at the mitten.
function pipLook(where) {
  clearTimeout(pipTurnBack);
  el.pip.classList.toggle("pip-looking-down", where === "mitten");
  const face = where === "front" ? "front" : "side";
  if (face === pipFace) return;
  pipFace = face;
  clearTimeout(pipTurn);
  el.pip.classList.remove("face-front");
  el.pip.classList.add("face-mid"); // halfway, for a moment
  pipTurn = setTimeout(() => {
    el.pip.classList.remove("face-mid");
    el.pip.classList.toggle("face-front", face === "front");
  }, 110);
}
// She keeps looking at the child between lines and while she listens, then looks back at the snow.
function pipLookAwaySoon() {
  clearTimeout(pipTurnBack);
  pipTurnBack = setTimeout(() => (el.pip.classList.contains("ear") ? pipLookAwaySoon() : pipLook("side")), 1500);
}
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

// Show a speech bubble and say the line out loud.
// who is "pip" or "animal".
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

  // Pip tilts her head and gives a few small wing flaps while she talks.
  if (who === "pip") {
    el.pip.classList.remove("pip-talking");
    void el.pip.offsetWidth; // restart the flaps for each new line
    el.pip.classList.add("pip-talking");
    pipLook(pipWatchesMitten ? "mitten" : "front");
    startBeak(text);
  } else pipLook("side"); // she looks over at the animal who talks
  const isAnimal = who === "animal" && animal;
  const pitch = isAnimal ? animal.voicePitch || 1 : content.settings.pipVoicePitch || 1.1;
  const folder = isAnimal ? animal.name.toLowerCase() : "pip";
  await speak(text, pitch, folder);
  el.pip.classList.remove("pip-talking");
  stopBeak();
  if (who === "pip" && !pipWatchesMitten) pipLookAwaySoon();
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
  const wordsOf = (b) => (b.dataset.phrase || b.textContent).toLowerCase().replace(/[!.?]/g, "").trim();
  if (!buttons.some((b) => said.includes(wordsOf(b)))) {
    // Pip doesn't say the buttons' words ("Where's Rabbit?"), so they light up one after the other.
    buttons.forEach((button, i) => {
      setTimeout(() => button.classList.add("hint"), i * 700);
      setTimeout(() => button.classList.remove("hint"), i * 700 + 700);
    });
    return;
  }
  for (const button of buttons) {
    const label = button.dataset.phrase || button.textContent.trim(); // "In the mitten!"
    const words = label.toLowerCase().replace(/[!.?]/g, "").trim();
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
      ? step.choices.map((c) => ({ ...toChoice(c, true), goes: c.goes, recast: c.recast })) // where-steps: every choice is fine
      : [toChoice(step.answer, true), ...(step.otherChoices || []).map((c) => toChoice(c, false))];
    if (step.answerLast) options.push(options.shift()); // put the right answer last
    // Buttons with a "prompt" are read aloud in order, so they don't get mixed up.
    const hasPrompts = options.some((o) => o.prompt);
    // In / On questions (needsAChoice) are never mixed up: "In" stays on the left, "On" on the right.
    if (content.settings.shuffleChoices && options.length > 1 && !hasPrompts && !step.needsAChoice) options = shuffle(options);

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
      const words = document.createElement("span");
      words.textContent = option.text;
      button.dataset.phrase = option.says || option.text; // what the game says for this button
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

// Make gently falling snow.
function makeSnow() {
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
const MITTEN_START_SIZE = 0.55;
const STRETCH_PER_ANIMAL = 1.1; // each animal inside stretches the mitten at least this much

// How big each animal is, measured against the mitten's starting width:
//   size = how big the whole animal is
//   band = how much room its face takes up in the pile inside the mitten
//   face = where its face is in the drawing (0 = top, 1 = bottom)
const ANIMAL_SIZES = {
  rabbit:   { size: 0.40, band: 0.20, face: 0.51 },
  hedgehog: { size: 0.36, band: 0.12, face: 0.72 },
  owl:      { size: 0.34, band: 0.17, face: 0.45 },
  bear:     { size: 0.70, band: 0.30, face: 0.48 },   // Bear is MUCH bigger than everyone
  mouse:    { size: 0.17, band: 0.07, face: 0.55 },   // Mouse is tiny
  other:    { size: 0.36, band: 0.16, face: 0.50 },
};
function sizeOf(box) {
  return ANIMAL_SIZES[box.dataset.art] || ANIMAL_SIZES.other;
}

// The peeking box at the cuff, in the same units (see #inside-animals in style.css).
const PEEK_BOX_WIDTH = 0.5;
const PEEK_BOX_HEIGHT = 0.406;

// Work out how big the mitten must be to fit everyone snugly, and where each
// animal sits. Animals IN the mitten pile up from the bottom. Gives back the size.
function layoutMitten() {
  const peekers = [...el.inside.children];
  // It stretches a little for each animal inside, and enough that every face fits in the opening.
  let grow = MITTEN_START_SIZE * Math.pow(STRETCH_PER_ANIMAL, peekers.length);
  const names = peekers.map((box) => box.dataset.art);
  if (peekers.length) grow = packHeads(names, grow).grow;

  // Animals ON the mitten sit side by side, so it also stretches until there is room for all of them.
  const sitters = [...el.onTop.children];
  // (Tiny Mouse needs no room of its own next to big Bear: she sits right in front of him.)
  const bearOnTop = sitters.find((box) => box.dataset.art === "bear");
  const inRow = sitters.filter((box) => !(bearOnTop && box.dataset.art === "mouse"));
  const room = (box) => sizeOf(box).size * (HEADS[box.dataset.art] || HEADS.other).wide; // how wide the animal really is
  const row = inRow.reduce((sum, box) => sum + room(box), 0);
  if (sitters.length > 1) grow = Math.max(grow, (row * SITTER_SQUEEZE) / (SITTER_ROW_WIDTH / 100));

  if (peekers.length) {
    const packed = packHeads(names, grow).heads;
    peekers.forEach((box, i) => {
      const { size } = sizeOf(box), h = HEADS[box.dataset.art] || HEADS.other, spot = packed[i];
      // Where the picture's corner goes, so that the face lands on its spot. (274 and 63 are where the peeking box starts.)
      const left = ((OPENING.x - 274) / 340) * grow + spot.x - h.x * size;
      const top = ((OPENING.y - 63) / 340) * grow + spot.y - h.y * size;
      // The mitten box gets scaled up by "grow", so divide by it to keep the animals the same size.
      box.style.width = (size / grow / PEEK_BOX_WIDTH) * 100 + "%";
      box.style.top = (top / grow / PEEK_BOX_HEIGHT) * 100 + "%";
      box.style.left = (left / grow / PEEK_BOX_WIDTH) * 100 + "%";
      box.style.zIndex = box.dataset.art === "mouse" ? 90 : 40 + Math.round(spot.y * 100); // lower ones are in front, and tiny Mouse is always in front
    });
  }
  matchBodies();

  if (sitters.length === 1) {
    // Just one animal on top: it sits near the middle (big Bear a little higher).
    const width = (sizeOf(sitters[0]).size / grow) * 100; // in % of the mitten
    const big = width > 50;
    const left = big ? BIG_SITTER_CENTER - width / 2 : ONE_SITTER.left;
    sitters[0].style.width = width + "%";
    sitters[0].style.left = Math.max(0, Math.min(left, 100 - width)) + "%";
    sitters[0].style.bottom = (big ? BIG_SITTER_BOTTOM : ONE_SITTER.bottom) + "%";
    sitters[0].style.zIndex = 50;
  } else if (sitters.length) {
    // Two or more: a row from left to right, with big Bear in the middle.
    const order = inRow.filter((box) => box !== bearOnTop);
    if (bearOnTop) order.splice(2, 0, bearOnTop);
    // How much of its own width each animal gets (they may overlap a little at the sides).
    const squeeze = Math.min(1, ((SITTER_ROW_WIDTH / 100) * grow) / row);
    let left = SITTER_ROW_CENTER - ((row * squeeze) / grow) * 50;
    order.forEach((box) => {
      const width = (sizeOf(box).size / grow) * 100;
      const space = (room(box) / grow) * 100 * squeeze;
      box.style.width = width + "%";
      box.style.left = left + space / 2 - width / 2 + "%";
      // The mitten's top is round at the left end, so an animal there sits a little lower.
      const middle = left + space / 2;
      const lower = 10 * Math.pow(Math.max(0, 37 - middle) / 18, 2);
      box.style.bottom = SITTER_ROW_BOTTOM - lower + "%";
      box.style.zIndex = 100 - Math.round(sizeOf(box).size * 100); // bigger animals sit behind smaller ones
      left += space;
      if (box === bearOnTop) {
        for (const mouse of sitters.filter((other) => !inRow.includes(other))) {
          const mouseWidth = (sizeOf(mouse).size / grow) * 100;
          mouse.style.width = mouseWidth + "%";
          mouse.style.left = middle - mouseWidth / 2 + "%";
          mouse.style.bottom = SITTER_ROW_BOTTOM - 3 + "%";
          mouse.style.zIndex = 99;
        }
      }
    });
  }
  return grow;
}

// Where a big animal (Bear) sits ON the mitten: its middle and how high (in % of the mitten box).
const BIG_SITTER_CENTER = 42;
const BIG_SITTER_BOTTOM = 66;
// Where one smaller animal sits when it's alone on top.
const ONE_SITTER = { left: 34, bottom: 59 };
// The row when two or more animals sit on top (all in % of the mitten box).
const SITTER_ROW_CENTER = 43;
const SITTER_ROW_WIDTH = 54;
const SITTER_ROW_BOTTOM = 58;
const SITTER_SQUEEZE = 0.8; // each animal gets at least this much of its width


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
    // 3. Did the child name a DIFFERENT animal ("It's Hedgie!" for Owl), and not this one?
    //    Then it gets the gentle model, even if Chrome also heard a sound-alike
    //    like "all" for Owl. (Each animal's "names" in content.json.)
    const namesOf = (animal) => animal.names || [animal.art];
    const saidThisAnimal = heardAny(guesses, namesOf(currentAnimal));
    const saidAnotherAnimal = content.animals.some((animal) => animal !== currentAnimal && heardAny(guesses, namesOf(animal)));
    if (saidAnotherAnimal && !saidThisAnimal) return { ok: true, option: right || options[0], wrongAnimal: true };
    // 4. The right animal, in ANY of Chrome's guesses? Correct. (Generous on purpose:
    //    Chrome often mishears little voices, so we never want to miss a right answer.)
    if (right && right.listenFor && heardAny(guesses, right.listenFor)) return { ok: true, option: right, named: true };
    // 5. Anything else ("Bear!" for Mouse, or "Robbie") gets a gentle model later:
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
  lastLines = step.lines;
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
      await speak(option.says || option.text, 1.5, "child");
      clearChoices();
      noteWrongGuess(step, option);
      if (option.recast) await say("pip", option.recast);
      if (step.reply) await say("pip", step.reply);
      return option.goes;
    }
    if (option.correct) {
      button.classList.add("chosen");
      buttons.forEach((b) => { if (b.button !== button) b.button.classList.add("faded"); });
      await speak(option.says || option.text, 1.5, "child"); // the game says the button's words
      if (step.praiseAnyTry) await say("pip", randomItem(step.praiseAnyTry));
      else if (step.answerReply) await say("pip", step.answerReply);
      else if (content.settings.praiseAfterEachTap) await say("pip", randomItem(content.settings.praise));
    } else {
      // Different answer: no X, no buzzer. Point to the right one and model it.
      buttons.forEach((b) => {
        if (b.option.correct) b.button.classList.add("glow");
        else b.button.classList.add("faded");
      });
      await say("pip", step.model);
      await wait(700);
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
  if (answer.gaveUp && step.oneRightAnswer) return undefined; // nothing was heard: don't guess for the child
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
  } else if (answer.option && step.answerReply) await say("pip", step.answerReply);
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
      if (!step.choices) {
        if (!opposite) await say("pip", content.settings.sayTogether || "Let's say it together!");
        await say("pip", step.model || options[0].says || options[0].text);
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
  spot.innerHTML = where === "in" && HEAD_ART[animal.art] ? HEAD_ART[animal.art]() : animalArt(animal);
  addLife(spot);
  (where === "on" ? el.onTop : el.inside).appendChild(spot);
  return spot;
}

// Make a "flying" copy of an animal that hops from one place to another.
// from and to are boxes on the screen. groundHops = little hops along the snow first.
async function hop(art, from, to, groundHops) {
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
    const peak = Math.min(0, y) - (last ? 70 : 50);   // how high this hop goes
    frames.push({ transform: `translate(${x - dx / hops / 2}px, ${peak}px) scale(${size})` });
    frames.push({ transform: `translate(${x}px, ${y}px) scale(${size}, ${last ? size : size * 0.9})` }); // squish on landing
  }
  const duration = 450 * hops * SPEED;
  for (let i = 1; i <= hops; i++) setTimeout(popSoftSound, (duration * i) / hops);
  await flyer.animate(frames, { duration, easing: "ease-in-out", fill: "forwards" }).finished;
  return flyer;
}

// Walk across the snow: the feet step one after the other, and the animal waddles a little.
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
  const duration = Math.min(3400, Math.max(1500, 1200 + (Math.abs(dx) / sceneBox.width) * 3600)) * SPEED;
  footstepSound();
  const crunching = setInterval(footstepSound, 1520 * SPEED);
  await flyer.animate(
    [{ transform: "translate(0px, 0px)" }, { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})` }],
    { duration, easing: "cubic-bezier(0.3, 0.1, 0.7, 0.9)", fill: "forwards" }
  ).finished;
  clearInterval(crunching);
  flyer.classList.remove("walking");
  return flyer;
}

// Fly from one place to another in a high, swooping arc (for Owl), with gentle wing-beat bobs.
async function fly(art, from, to) {
  const sceneBox = el.scene.getBoundingClientRect();
  const flyer = document.createElement("div");
  flyer.className = "flyer flying"; // (the wings flap: see "flying" in style.css)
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
// How much empty space is on the left of an animal's picture (0.1 = a tenth of its width).
function emptySpaceOnLeft(box) {
  const svg = box.querySelector("svg");
  if (svg && svg.dataset.gap) return Number(svg.dataset.gap); // the painted pictures know their own empty space
  try {
    const drawing = svg.getBBox();
    const picture = svg.viewBox.baseVal;
    return Math.max(0, (drawing.x - picture.x) / picture.width);
  } catch (e) {
    return 0;
  }
}

// Where a point of the mitten drawing is on the screen.
function mittenPoint(x, y) {
  const box = el.inside.getBoundingClientRect();
  return { x: box.left + ((x - 274) / 170) * box.width, y: box.top + ((y - 63) / 138) * box.height };
}

async function hopTo(fromBox, animal, where) {
  const from = fromBox.getBoundingClientRect();
  const art = animalArt(animal);
  const realSize = (ANIMAL_SIZES[animal.art] || ANIMAL_SIZES.other).size * el.mittenArea.offsetWidth;
  fromBox.style.visibility = "hidden";
  matchBodies();

  if (where === "on") {
    // Hop, hop, hop... and up onto the top of the mitten. (Owl flies instead.)
    const spot = makeSpot(animal, "on");
    spot.style.visibility = "hidden";
    spot.style.transition = "none";
    pipFlyHome(); // if Pip is sitting on the mitten, she flutters back up to her corner now
    if (el.onTop.children.length > 1) {
      stretchMitten(); // the mitten stretches and the others scoot over to make room
      await wait(850);
    } else {
      layoutMitten();
    }
    const to = spot.getBoundingClientRect();
    let flyer;
    if (animal.travel === "fly") flyer = await fly(art, from, to);
    else {
      // Walk up beside the mitten, then one big jump up on top.
      const beside = { left: mittenPoint(312, 0).x - realSize * emptySpaceOnLeft(fromBox), top: mittenPoint(0, 214).y - realSize * 0.97, width: realSize };
      const walker = await walk(art, from, beside);
      const here = walker.getBoundingClientRect();
      walker.remove();
      flyer = await hop(art, here, to, 0);
    }
    flyer.remove();
    spot.style.visibility = "";
    spot.style.transition = "";
    return spot;
  }

  // Hop, hop, hop... to the opening of the mitten.
  const opening = el.inside.getBoundingClientRect();
  // The animal's picture has some empty space on its left (tiny Mouse has a lot!),
  // so we find where the animal itself starts and land it right AT the opening.
  const door = { left: mittenPoint(272, 0).x - realSize * emptySpaceOnLeft(fromBox), top: mittenPoint(0, 214).y - realSize * 0.97, width: realSize };
  // Owl flies to the opening. Someone who was sitting on top jumps down. Everyone else walks.
  const onTheGround = fromBox === el.visitor;
  const flyer = await (animal.travel === "fly" ? fly(art, from, door) : onTheGround ? walk(art, from, door) : hop(art, from, door, 0));

  // Dive in head first! A box that starts at the mitten's opening hides
  // anything that goes to the left of it, so the animal disappears inside.
  const sceneBox = el.scene.getBoundingClientRect();
  const flyerBox = flyer.getBoundingClientRect();
  flyer.remove();
  const diveBox = document.createElement("div");
  diveBox.className = "dive-box";
  diveBox.style.left = opening.left - sceneBox.left + "px";
  const unit = opening.width / 170;
  diveBox.style.clipPath = openingShape("dive", unit, unit, opening.top - sceneBox.top);
  el.scene.appendChild(diveBox);
  const diver = document.createElement("div");
  diver.className = "diver";
  diver.innerHTML = art;
  diver.style.left = flyerBox.left - opening.left + "px";
  diver.style.top = flyerBox.top - sceneBox.top + "px";
  diver.style.width = flyerBox.width + "px";
  diveBox.appendChild(diver);
  // The hedgehog already faces the mitten. Everyone else tips over, head toward the opening.
  const tip = animal.art === "hedgehog" ? 0 : -75;
  pipFlyHome(); // if Pip is sitting on the mitten, he flutters back up to his corner now
  await diver.animate(
    [
      { transform: "translate(0, 0) rotate(0deg)" },
      { transform: `translate(-5%, 12%) rotate(${tip}deg)`, offset: 0.35 },
      { transform: `translate(-180%, 12%) rotate(${tip}deg)` }, // all the way past the opening
    ],
    { duration: 1100 * SPEED, easing: "ease-in", fill: "forwards" }
  ).finished;
  diveBox.remove();

  // Now it's inside. The mitten stretches to fit, and everyone scoots over.
  const spot = makeSpot(animal, "in");
  spot.style.visibility = "hidden";
  spot.style.transition = "none";
  stretchMitten();
  await wait(900);

  // It turns around inside and peeks out, face first.
  spot.style.visibility = "";
  matchBodies();
  const comeOut = [
    { transform: "translate(-28%, 14%) scale(0.45)", opacity: 0 },
    { transform: "translate(-20%, 10%) scale(0.6)", opacity: 1, offset: 0.2 },
    { transform: "translate(2%, -1%) scale(1.05)", opacity: 1, offset: 0.75 },
    { transform: "translate(0, 0) scale(1)", opacity: 1 },
  ];
  const timing = { duration: 900 * SPEED, easing: "ease-out" };
  const itsBody = [...insideBodies.children].find((one) => one.head === spot);
  if (itsBody) itsBody.animate(comeOut, timing);
  await spot.animate(comeOut, timing
  ).finished;
  spot.style.transition = "";
  return spot;
}

// How wide an animal is on the screen, in pixels. Everyone keeps the same size
// all the way through, so Bear is always big and Mouse is always tiny.
function animalWidth(animal) {
  return (ANIMAL_SIZES[animal.art] || ANIMAL_SIZES.other).size * el.mittenArea.offsetWidth;
}

// Where the left edge of the tree trunk is, measured from the left of the scene.
function trunkLeft() {
  const trunk = el.bigTree.querySelector(".trunk").getBoundingClientRect();
  return trunk.left - el.scene.getBoundingClientRect().left;
}

// How much of the animal shows when it peeks around the tree (0.45 = a bit less than half).
const PEEK_AMOUNT = 0.45;

// The animal comes up behind the tree (we hear it but can't see it),
// then peeks its head around the trunk.
let peekNoise = Promise.resolve(); // finishes when the peeking animal's noise is over
async function peekAroundTree(animal) {
  const visitor = el.visitor;
  const width = animalWidth(animal);
  const edge = trunkLeft();
  // Everything to the right of the trunk's edge is hidden "behind the tree".
  el.peekClip.style.width = edge + "px";
  el.peekClip.appendChild(visitor);
  visitor.style.width = width + "px";
  visitor.style.left = edge - width * PEEK_AMOUNT + "px";
  visitor.style.transform = `translateX(${width * PEEK_AMOUNT}px)`; // start all the way hidden
  visitor.classList.add("peeking"); // (Rabbit's ear flops out while peeking: see style.css)

  // Someone is behind the tree! The tree shakes, rustles, and snow falls off its branches.
  await shakeTree();
  await wait(400);

  // Peek! The noise starts while the animal comes out, so Pip can ask soon after.
  peekNoise = animalNoise(animal);
  await visitor.animate(
    [
      { transform: `translateX(${width * PEEK_AMOUNT}px)` },
      { transform: "translateX(-4%)", offset: 0.75 },
      { transform: "translateX(0)" },
    ],
    { duration: 900 * SPEED, easing: "ease-out", fill: "forwards" }
  ).finished;
  visitor.style.transform = "translateX(0)";
}

// The animal jumps all the way out from behind the tree, in front of it.
async function jumpOut(animal) {
  pipFlyHome(); // Pip flutters back up to her corner as the animal jumps out (only the first time)
  const visitor = el.visitor;
  const width = animalWidth(animal);
  const startLeft = parseFloat(visitor.style.left);
  const endLeft = trunkLeft() - width * 1.08; // just to the left of the trunk
  el.scene.appendChild(visitor); // out from behind the tree
  visitor.classList.remove("peeking");
  visitor.classList.add("out");
  const dx = endLeft - startLeft;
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

// The tree's branches shake and rustle, and little clumps of snow fall off.
// Only the layers near the hiding animal shake: the bottom branches for most
// animals, the bottom and middle for big Bear ("shakeLayers" in content.json).
const TIER_LEVEL = { top: 0.3, middle: 0.52, bottom: 0.76 }; // how far down the tree each layer is
async function shakeTree(animal = currentAnimal) {
  const layers = (animal && animal.shakeLayers) || ["bottom"];
  rustleSound();
  const tree = el.bigTree.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  // Snow falls from the ends of the shaking branches.
  for (let i = 0; i < 16; i++) {
    const clump = document.createElement("div");
    clump.className = "snow-clump";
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
    const big = 12 - n * 3; // the lowest layer shakes the most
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
      { transform: `scale(${newSize * 1.1}, ${newSize * 0.9})`, offset: 0.4 },
      { transform: `scale(${newSize * 0.97}, ${newSize * 1.03})`, offset: 0.7 },
      { transform: `scale(${newSize})` },
    ],
    { duration: 800 * SPEED, easing: "ease-out" }
  );
}

// Send the visitor box back off the screen, empty, ready for the next animal.
function resetVisitor() {
  const visitor = el.visitor;
  visitor.getAnimations().forEach((a) => a.cancel());
  visitor.classList.remove("out", "peeking");
  visitor.innerHTML = "";
  visitor.style.visibility = "";
  visitor.style.transform = "";
  el.peekClip.appendChild(visitor); // back behind the tree
}

// One animal's round.
async function playRound(animal) {
  currentAnimal = animal;

  // (1) Pip may say something first ("Oh, I hear something!"). Then the tree shakes,
  //     and the animal peeks its head around it, puffing little frosty breaths: it's cold!
  if (animal.shakeTreeFirst) await shakeTree(); // the tree shakes before Pip says anything
  for (const line of animal.beforePeek || []) await say("pip", line);
  place(el.visitor, animalArt(animal)); // the animal appears (still hidden behind the tree) only now
  await peekAroundTree(animal);
  const early = startEarlyTurn(animal.steps[0]); // the pictures and the microphone are ready now (LISTEN SOONER)
  const breathing = setInterval(coldBreath, 1600 * SPEED);
  coldBreath();
  // A clue: hoot, growl, squeak... It began while the animal was coming out. Then Pip asks right away.
  const noise = Promise.all([wait(400), peekNoise]);
  await (early ? early.unlessAnswered(noise) : noise); // (if the child already answered, the story goes on)

  // (2)-(3) The questions from content.json, in order.
  // A step with "jumpOut" makes the animal jump out from behind the tree first.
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
      await say("pip", saidOtherName.pipSays);
      if (saidOtherName.sayItWithMe && step.ifWrongGuess) await sayItWithMe(step.ifWrongGuess);
      // "bunny" is right too. "Yes, a bunny!" is already praise, so no "Great job!" after it.
      else if (!/^yes\b/i.test(saidOtherName.pipSays)) await praiseRightName();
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
    // The child named the right animal: "It's Rabbit!" and then a little praise ("Great job!").
    if (step.jumpOut) {
      for (const line of step.lines) await say(line.who, line.text);
      await praiseRightName();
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

  // If the rule is "sayNoFirst", the animal says so before it moves.
  if (content.settings.whenChildPicksTheOtherPlace === "sayNoFirst" && animal.likes && chosen !== animal.likes) {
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
  const rule = content.settings.whenChildPicksTheOtherPlace || "goThenMove";
  const likes = animal.likes || chosen;
  if (rule === "goThenMove" && chosen !== likes && animal.changeMind) {
    placeAnimalBubble(spot);
    await say("animal", animal.changeMind);
    hideBubbles();
    const oldSpot = spot;
    spot = await hopTo(oldSpot, animal, likes);
    oldSpot.remove();
    stretchMitten(); // the mitten settles to fit whoever is inside now
    await say("pip", likes === "on" ? animal.onSentence : animal.inSentence);
  }

  // (6) Pip talks about the stretchy mitten: "The mitten is getting bigger!"
  if (spot.parentElement === el.inside && animal.mittenLine) await say("pip", animal.mittenLine);
  await wait(500);
}

// The beginning: Pip says hello. The mitten is already lying in the snow.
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
  pipPerch = { dx, dy, size };
  await pip.animate(
    [
      { translate: `${from.dx}px ${from.dy}px`, scale: `${from.size}`, rotate: "0deg" },
      { translate: `${(from.dx + dx) / 2}px ${(from.dy + dy) / 2 - 40}px`, scale: `${(from.size + size) / 2}`, rotate: "8deg", offset: 0.5 },
      { translate: `${dx}px ${dy}px`, scale: `${size}`, rotate: "0deg" },
    ],
    { duration: ms * SPEED, easing: "ease-in-out" }
  ).finished;
  pip.style.translate = `${dx}px ${dy}px`; // stay there
  pip.style.scale = `${size}`;
  popSoftSound();
}

async function playIntro() {
  for (const item of content.intro) {
    // A line can be plain words, or { "text": ..., "action": "flyToMitten" }.
    const line = typeof item === "string" ? { text: item } : item;
    if (line.action === "sayHi") { await sayHiTurn(line); continue; }
    if (line.action === "flyToMitten" || line.action === "dropMitten") {
      // Pip spots the mitten, flies down while talking, and sits on it.
      pipWatchesMitten = true; // she looks at the mitten, not at the child
      const landing = pipFlyToMitten();
      await say("pip", line.text);
      await landing;
      pipWatchesMitten = false;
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
  const targetX = mitten.left + mitten.width * 0.42;
  const targetBottom = mitten.top + mitten.height * 0.33;
  const dx = targetX - (pip.left + pip.width / 2);
  const dy = targetBottom - pip.height * size * 0.42 - (pip.top + pip.height / 2);
  pipPerch = { dx, dy, size };
  // Pip moves with "translate" and "scale" (not "transform"), so the gentle bobbing in
  // style.css can't push Pip back to the corner. (iPhones did that before.)
  const flight = el.pip.animate(
    [
      { translate: "0px 0px", scale: "1", rotate: "0deg" },
      { translate: `${dx * 0.5}px ${dy * 0.3 - 40}px`, scale: `${(1 + size) / 2}`, rotate: "10deg", offset: 0.5 },
      { translate: `${dx}px ${dy}px`, scale: `${size}`, rotate: "0deg" },
    ],
    { duration: 1400 * SPEED, easing: "ease-in-out" }
  );
  await flight.finished;
  el.pip.style.translate = `${dx}px ${dy}px`; // stay on the mitten
  el.pip.style.scale = `${size}`;
  popSoftSound();
}

// Pip flutters back up to the corner.
async function pipFlyHome() {
  if (!pipPerch) return;
  const { dx, dy, size } = pipPerch;
  pipPerch = null;
  const flight = el.pip.animate(
    [
      { translate: `${dx}px ${dy}px`, scale: `${size}`, rotate: "0deg" },
      { translate: `${dx * 0.5}px ${dy * 0.5 - 60}px`, scale: `${(1 + size) / 2}`, rotate: "-10deg", offset: 0.5 },
      { translate: "0px 0px", scale: "1", rotate: "0deg" },
    ],
    { duration: 1400 * SPEED, easing: "ease-in-out" }
  );
  el.pip.style.translate = ""; // home again when the flight ends
  el.pip.style.scale = "";
  await flight.finished;
}

// "WHERE IS EVERYBODY?" (after the last animal, before night falls)
// Pip asks where a few of the animals are. This time there IS a right answer: the animal is
// wherever the child put it. If the child misses it (or isn't heard), the animal lights up and
// Pip says "Here's Rabbit, ON the mitten. Say it with me: ON the mitten!" Any try is praised.
// The words are in "whereRound" in content.json ("play": false skips the round).
async function playWhereRound() {
  const round = content.whereRound;
  if (!round || round.play === false) return;
  const spots = pickWhereSpots(round.howMany || 3);
  if (!spots.length) return;
  let praises = []; // what Pip says for right answers, mixed up; every one is used before any repeats
  if (round.intro) await say("pip", round.intro);
  // First Pip shows where the other animals are: each one lights up while she says
  // "Here's Rabbit," "In the mitten!" Then it's the child's turn. (whereRound.showFirst: false = skip this.)
  if (round.showFirst !== false) {
    const others = [...el.inside.children, ...el.onTop.children].filter((spot) => !spots.includes(spot));
    for (const { name } of content.animals) {
      const spot = others.find((s) => s.dataset.name === name);
      if (!spot) continue;
      spot.classList.add("found");
      await say("pip", round.here.replace("{name}", name));
      await say("pip", round[spot.parentElement === el.onTop ? "on" : "in"].answer);
      spot.classList.remove("found");
      await wait(500);
    }
  }
  for (const spot of spots) {
    const animal = content.animals.find((a) => a.name === spot.dataset.name);
    const where = spot.parentElement === el.onTop ? "on" : "in";
    const fill = (text) => text.replace("{name}", animal.name);
    currentAnimal = animal; // the button pictures show this animal
    if (round.lightUpWhenAsking) spot.classList.add("found");
    const answer = await askStep({
      lines: [{ who: "pip", text: fill(round.question) }],
      choices: round.choices,
      needsAChoice: true,
      oneRightAnswer: true,
      rightGoes: where,
      guideLines: [fill(round.here), round[where].answer], // "Here's Rabbit," "In the mitten!"
      askAgain: round.askAgain,
    });
    const helped = neededHelp;
    spot.classList.add("found");
    if (answer === where) {
      if (!praises.length) praises = shuffle([].concat(round.right));
      await say("pip", praises.pop());
      const practice = (content.settings.sayInOrOnWithMe || {})[where];
      if (helped && practice) await sayItWithMe(practice); // "Say it with me: IN the mitten!"
      else await say("pip", where === "on" ? animal.onSentence : animal.inSentence);
    } else {
      const help = round[where]; // the lines for "in" or "on"
      await say("pip", fill(round.here));
      if (sayTogether()) await sayItTogether({ sayWithMe: help.sayWithMe, answer: { text: help.answer, picture: where } });
      else await askStep({
        lines: [{ who: "pip", text: help.sayWithMe }],
        answer: { text: help.answer, picture: where },
        listenFor: help.listenFor,
        model: help.answer,
        tries: 1,
        praiseAnyTry: content.settings.praiseAfterSayItWithMe,
      });
    }
    spot.classList.remove("found");
    await wait(500);
  }
  if (round.done) await say("pip", round.done);
}

// Which animals to ask about: at least one IN and one ON when there are both, in the order they arrived.
// (Starting with the fuller place, so the ones Pip shows first are one of each too, when that's possible.)
function pickWhereSpots(howMany) {
  const spots = [...el.inside.children, ...el.onTop.children];
  const arrived = content.animals.map((a) => spots.find((spot) => spot.dataset.name === a.name)).filter(Boolean);
  const isOn = (spot) => spot.parentElement === el.onTop;
  const on = shuffle(arrived.filter(isOn));
  const inside = shuffle(arrived.filter((spot) => !isOn(spot)));
  const places = on.length > inside.length ? [on, inside] : [inside, on];
  const picked = [];
  while (picked.length < howMany && (on.length || inside.length)) {
    for (const list of places) if (list.length && picked.length < howMany) picked.push(list.pop());
  }
  return arrived.filter((spot) => picked.includes(spot));
}

// The ending: night falls, everyone snuggles in and closes their eyes,
// the child says "Good night!", and stars say good night in other languages.
async function playEnding() {
  const ending = content.ending;

  // Before night falls, the animals sitting ON the mitten get cold. ONE of them says
  // "Brrr! I'm cold! Let's go IN the mitten!" (ending.coldOnTopLine), and they all climb inside.
  // An animal with "wantsToGoOn" (Owl) likes it up high, so he stays on top.
  const findAnimal = (spot) => content.animals.find((a) => a.name === spot.dataset.name);
  const sitters = [...el.onTop.children].filter((spot) => findAnimal(spot) && !findAnimal(spot).wantsToGoOn);
  if (sitters.length) {
    currentAnimal = findAnimal(sitters[0]);
    placeAnimalBubble(sitters[0]);
    sitters.forEach((spot) => spot.classList.add("shivering")); // everyone on top shakes with cold
    sitters[0].classList.add("talking");                       // the one who talks glows and bobs
    await say("animal", ending.coldOnTopLine || "Brrr! It's cold! Let's go IN the mitten!", currentAnimal);
    sitters[0].classList.remove("talking");
    hideBubbles();
  }
  for (const spot of sitters) {
    await hopTo(spot, findAnimal(spot), "in");
    spot.remove();
    stretchMitten();
  }

  // An animal with "wantsToGoOn" (Owl) who is INSIDE the mitten says
  // "I like to sit up high! I'm going ON the mitten!" and flies up on top.
  const highFliers = [...el.inside.children].filter((spot) => findAnimal(spot) && findAnimal(spot).wantsToGoOn);
  for (const spot of highFliers) {
    const animal = findAnimal(spot);
    currentAnimal = animal;
    placeAnimalBubble(spot);
    spot.classList.add("talking"); // Owl pops to the front, glows and bobs, so you can see it's him talking
    await say("animal", animal.wantsToGoOn, animal);
    spot.classList.remove("talking");
    hideBubbles();
    await hopTo(spot, animal, "on");
    spot.remove();
    stretchMitten();
  }
  for (const line of ending.beforeNight || []) await say("pip", line);
  hideBubbles();

  // The sky slowly turns to night, and a soft lullaby starts.
  el.scene.classList.add("night");
  fadeOutBackgroundMusic(3);
  startLullaby();
  await wait(2500);

  // Everyone snuggles in and closes their eyes. Little Zzz's float up.
  for (const line of ending.sleepyLines || []) await say("pip", line);
  hideBubbles();
  el.scene.classList.add("sleeping");
  const snoring = setInterval(floatZ, 1600 * SPEED);
  floatZ();
  softVoice = true; // Pip talks softly now
  await wait(1200);

  // "Good night, friends! Can you say good night?"  "Good night!"  "Good night!"
  if (ending.goodNightStep) await askStep(ending.goodNightStep);
  hideBubbles();

  // A shooting star zooms across the sky, does a loop-the-loop,
  // and whooshes down to light a cozy campfire.
  const star = shootAcrossSky();
  if (ending.starLine) await say("pip", ending.starLine);
  await star.done;
  await loopDownToCampfire(star.element);
  await wait(2500);
  hideBubbles();

  // Then "The End", and the music fades away.
  el.gnStars.classList.add("fading");
  await wait(1500);
  el.theEnd.textContent = ending.theEnd || "The End";
  el.theEnd.classList.remove("hidden");
  fadeOutMusic(5);
  // "The End" is only shown, not spoken. To have Pip say it, set "sayTheEnd": true in content.json.
  if (ending.sayTheEnd) speak(el.theEnd.textContent, content.settings.pipVoicePitch || 1.1, "pip");
  await wait(5000);
  clearInterval(snoring);
  clearInterval(crackling);
  showPlayAgain();
}

// The path the shooting star zooms along: a gentle curve across the night sky,
// from the left side to the right side. The numbers are parts of the scene's
// width and height (0.5 = the middle).
const STAR_PATH = { start: [0.18, 0.16], bend: [0.5, 0.34], end: [0.82, 0.18] };
function pointOnStarPath(t) {
  const sceneBox = el.scene.getBoundingClientRect();
  const { start, bend, end } = STAR_PATH;
  const along = (k) => (1 - t) * (1 - t) * start[k] + 2 * (1 - t) * t * bend[k] + t * t * end[k];
  return { x: along(0) * sceneBox.width, y: along(1) * sceneBox.height };
}

// The shooting star zooms across the sky from left to right, with a sparkly tail
// and a twinkly sound. Gives back the star and a promise that finishes when it arrives.
function shootAcrossSky() {
  const start = pointOnStarPath(0);
  const star = document.createElement("div");
  star.className = "shooting-star";
  star.style.left = start.x + "px";
  star.style.top = start.y + "px";
  el.scene.appendChild(star);
  const frames = [];
  for (let i = 0; i <= 20; i++) {
    const p = pointOnStarPath(i / 20);
    frames.push({ transform: `translate(${p.x - start.x}px, ${p.y - start.y}px)` });
  }
  const tail = setInterval(() => sparkle(star, 2), 30);
  zoomSound();
  const done = star
    .animate(frames, { duration: 1800 * SPEED, easing: "ease-in-out", fill: "forwards" })
    .finished.then(() => clearInterval(tail));
  return { element: star, done };
}

// A twinkly sound that zips up high, for the star zooming across the sky.
function zoomSound() {
  [659, 784, 988, 1175, 1319, 1568, 1760, 2093].forEach((freq, i) => playNote(freq, i * 0.09, 0.4, "sine", 0.05));
}

// A "whoosh": soft noise that swoops from low to high and back down.
function whooshSound() {
  if (!audio || !soundOn) return;
  const length = 1.3;
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  const t = audio.currentTime;
  filter.frequency.setValueAtTime(300, t);
  filter.frequency.exponentialRampToValueAtTime(2400, t + 0.6);
  filter.frequency.exponentialRampToValueAtTime(500, t + length);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.5, t + 0.5);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  noise.connect(filter).connect(gain).connect(audio.destination);
  noise.start(t);
}

// The shooting star does a loop-the-loop, then whooshes down to the snow,
// bursts into sparkles, and a little campfire appears.
let crackling = null;
async function loopDownToCampfire(oldStar) {
  const sceneBox = el.scene.getBoundingClientRect();
  // Where the campfire will be: in the open snow just LEFT of the mitten (the thumb end),
  // so it never covers the animals peeking out of the cuff. (The mitten can get quite big!)
  const fire = el.campfire;
  fire.classList.remove("hidden");
  fire.style.visibility = "hidden";
  const box = el.mittenArea.getBoundingClientRect();
  const mittenLeft = box.left - sceneBox.left + box.width * 0.18; // the drawing starts about 18% in
  const roomOnLeft = mittenLeft - fire.offsetWidth - 10;
  if (roomOnLeft > 10) {
    fire.style.left = roomOnLeft + "px"; // otherwise keep its usual spot
    // The warm glow moves with the fire.
    document.getElementById("fire-glow").style.left = roomOnLeft + fire.offsetWidth / 2 + "px";
  }
  const fireBox = fire.getBoundingClientRect();
  fire.style.visibility = "";
  fire.classList.add("hidden");
  const fireX = fireBox.left - sceneBox.left + fireBox.width / 2;
  const fireY = fireBox.top - sceneBox.top + fireBox.height * 0.6;

  // A fresh star where the old one is waiting
  const b = oldStar.getBoundingClientRect();
  const startX = b.left - sceneBox.left + b.width / 2;
  const startY = b.top - sceneBox.top + b.height / 2;
  oldStar.remove();
  const star = document.createElement("div");
  star.className = "shooting-star";
  star.style.left = startX + "px";
  star.style.top = startY + "px";
  el.scene.appendChild(star);

  // The loop: around a circle above where the star is, then a swoop down to the fire.
  const radius = sceneBox.height * 0.09;
  const frames = [];
  for (let k = 0; k <= 16; k++) {
    const angle = (k / 16) * Math.PI * 2;
    const x = Math.sin(angle) * radius;
    const y = -radius + Math.cos(angle) * radius;
    frames.push({ transform: `translate(${x}px, ${y}px) scale(1)`, offset: (k / 16) * 0.5 });
  }
  for (let k = 1; k <= 10; k++) {
    const t = k / 10;
    const x = (fireX - startX) * t;
    const y = (fireY - startY) * t * t;        // starts gently, then dives faster
    frames.push({ transform: `translate(${x}px, ${y}px) scale(${1 - 0.4 * t})`, offset: 0.5 + t * 0.5 });
  }
  const trail = setInterval(() => sparkle(star, 1), 40);
  const duration = 3000 * SPEED;
  setTimeout(whooshSound, duration * 0.45);
  await star.animate(frames, { duration, easing: "ease-in-out", fill: "forwards" }).finished;
  clearInterval(trail);

  // Poof! Sparkles everywhere, and there's the campfire.
  sparkle(star, 14);
  star.remove();
  fire.classList.remove("hidden");
  fire.animate(
    [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: 0.6 }, { transform: "scale(1)", opacity: 1 }],
    { duration: 900 * SPEED, easing: "ease-out" }
  );
  el.scene.classList.add("firelight");
  crackling = setInterval(crackleSound, 700);
  await wait(900);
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

// A twinkly rising "magic" sound.
function magicSound() {
  [784, 988, 1175, 1568, 1319, 1760].forEach((freq, i) => playNote(freq, i * 0.12, 0.5, "sine", 0.06));
}

// A soft pop now and then, like a crackling fire.
function crackleSound() {
  if (!audio || !soundOn || Math.random() < 0.4) return;
  const length = 0.05;
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const gain = audio.createGain();
  gain.gain.value = 0.08;
  noise.connect(gain).connect(audio.destination);
  noise.start();
}

// A little "z" floats up out of the mitten.
function floatZ() {
  const box = el.inside.getBoundingClientRect();
  const sceneBox = el.scene.getBoundingClientRect();
  const z = document.createElement("div");
  z.className = "zzz";
  z.textContent = "z";
  z.style.left = box.left - sceneBox.left + box.width * 0.15 + "px";
  z.style.top = box.top - sceneBox.top + box.height * 0.2 + "px";
  el.scene.appendChild(z);
  z.animate(
    [
      { transform: "translate(0, 0) scale(0.6)", opacity: 0 },
      { transform: "translate(15px, -30px) scale(1)", opacity: 1, offset: 0.3 },
      { transform: "translate(45px, -110px) scale(1.5)", opacity: 0 },
    ],
    { duration: 3000 * SPEED, easing: "ease-out", fill: "forwards" }
  ).finished.then(() => z.remove());
}

function showPlayAgain() {
  clearChoices();
  const button = document.createElement("button");
  button.className = "choice say-it";
  button.textContent = content.settings.playAgainButton || "Play again";
  button.addEventListener("click", () => { resetScene(); runStory(); });
  // A "More games" button under it (opens games.html).
  const more = document.createElement("a");
  more.className = "end-more";
  more.href = "games.html";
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
  matchBodies();
  el.onTop.innerHTML = "";
  el.popped.innerHTML = "";
  resetVisitor();
  el.scene.classList.remove("night", "sleeping", "firelight");
  el.gnStars.innerHTML = "";
  pipPerch = null;
  pipWatchesMitten = false;
  el.pip.style.translate = ""; // Pip back home in the corner
  el.pip.style.scale = "";
  el.gnStars.classList.remove("fading");
  el.theEnd.classList.add("hidden");
  softVoice = false;
  fadeOutMusic(0.5);
  fadeOutBackgroundMusic(0.5);
  el.campfire.classList.add("hidden");
  el.campfire.style.left = "";
  document.getElementById("fire-glow").style.left = "";
  el.mittenArea.style.setProperty("--grow", MITTEN_START_SIZE);
}

// The whole story, from start to finish.
async function runStory() {
  startWordHelper();
  openMicMeter();
  el.choices.classList.add("locked");
  startBackgroundMusic();
  await playIntro();
  for (const animal of content.animals) {
    await playRound(animal);
  }
  await playWhereRound();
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
insideBodies = document.createElement("div");
insideBodies.id = "inside-bodies";
el.inside.before(insideBodies);
insideBodies.style.clipPath = openingShape("inside", 100 / 170, 100 / 138, 0, "%");
el.inside.style.clipPath = openingShape("heads", 100 / 170, 100 / 138, 0, "%");
el.mittenArea.insertAdjacentHTML("beforeend", '<img class="drift" src="art/drift.webp" alt="">');   // a little snow bank in front
el.scene.insertAdjacentHTML("beforeend", '<div id="perch"><img class="by-day" src="art/perch.webp" alt=""><img class="by-night" src="art/perch-night.webp" alt=""></div><img id="tree-drift" class="drift" src="art/drift.webp" alt="">');
place(el.backdrop, ART.backdrop());
place(el.bigTree, ART.bigTree());
place(el.campfire, ART.campfire());
place(el.pip, ART.pip());
place(el.mitten, ART.mitten());
el.mittenArea.style.setProperty("--grow", MITTEN_START_SIZE); // the mitten is lying in the snow from the start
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
  setMusicLoudness(0.3); // music off with the sound, back on with it
});
