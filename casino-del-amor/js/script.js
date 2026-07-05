/* ================================================================
   ❤️ CASINO DEL AMOR — LÓGICA DE LA APLICACIÓN
   ================================================================
   Índice:
   1.  Configuración y datos de premios
   2.  Estado y almacenamiento local
   3.  Referencias del DOM
   4.  Utilidades generales
   5.  Gestor de sonido (sistema preparado, sin archivos requeridos)
   6.  Bombillos LED
   7.  Partículas — corazones y confeti
   8.  Navegación entre pantallas
   9.  Pantalla 1 — Bienvenida
   10. Pantalla 2 — Reglas
   11. Pantalla 3 — Máquina tragamonedas (rodillos, palanca, giro)
   12. Modal de premio / jackpot
   13. Pantalla 4 — Apagado y carta final
   14. Inicialización
   ================================================================ */

(function () {
  "use strict";

  /* -------------------------------------------------------------
     1. CONFIGURACIÓN Y DATOS DE PREMIOS
     ------------------------------------------------------------- */

  // Cada premio tiene un id único, el ícono SVG que lo representa,
  // el texto que se muestra al ganarlo y un peso relativo que
  // define qué tan probable es que salga.
  const PRIZES = [
    { id: "beso",            icon: "icon-beso",       title: "100 besos virtuales",
      desc: "Cien besos virtuales, uno por cada sonrisa que me sacas.", weight: 30, tag: "Muy común" },
    { id: "llamada",         icon: "icon-telefono",   title: "Llamada mínima de una hora",
      desc: "Una hora entera solo para hablar, sin prisas ni pendientes.", weight: 28, tag: "Muy común" },
    { id: "pelicula",        icon: "icon-claqueta",   title: "Tú eliges la película",
      desc: "Noche de película: la decides tú, yo pongo las palomitas.", weight: 15, tag: "Común" },
    { id: "carta",           icon: "icon-carta",      title: "Carta escrita especialmente para ti",
      desc: "Una carta escrita con calma, con todo lo que a veces no digo en voz alta.", weight: 13, tag: "Común" },
    { id: "videojuego",      icon: "icon-control",    title: "Tú eliges el videojuego",
      desc: "Tú eliges el juego, yo pongo la compañía durante toda la partida.", weight: 7, tag: "Poco frecuente" },
    { id: "fotos",           icon: "icon-camara",     title: "Intercambiar nuestras mejores fotos del día",
      desc: "Nos mostramos la mejor foto de nuestro día, sea cual sea.", weight: 6, tag: "Poco frecuente" },
    { id: "preguntas",       icon: "icon-pregunta",   title: "5 preguntas para conocernos aún más",
      desc: "Cinco preguntas, sin límites, para conocernos un poquito más.", weight: 5, tag: "Poco frecuente" },
    { id: "nota-voz",        icon: "icon-microfono",  title: "Nota de voz exclusiva y larga",
      desc: "Una nota de voz larga, contándote lo que tú quieras escuchar.", weight: 3, tag: "Rara" },
    { id: "dormir-llamada",  icon: "icon-luna",       title: "Dormir en llamada",
      desc: "Nos quedamos hablando hasta quedarnos dormidos, como siempre.", weight: 1.3, tag: "Muy rara" },
    { id: "jackpot",         icon: "icon-estrella",   title: "JACKPOT — Video exclusivo del día",
      desc: "El premio mayor: un video exclusivo, hecho solamente para ti.", weight: 0.7, tag: "Jackpot" }
  ];

  const TOTAL_COINS = 3;
  const STORAGE_KEY = "casinoDelAmor:v1";

  /* -------------------------------------------------------------
     2. ESTADO Y ALMACENAMIENTO LOCAL
     ------------------------------------------------------------- */

  const defaultState = () => ({
    name: "",
    coins: TOTAL_COINS,
    prizesWon: [],       // [{id, icon, title, desc, tag}]
    pendingPrize: null,   // premio ya decidido pero cuyo modal aún no se aceptó
    audio: { muted: false, volume: 0.8 },
    screen: "bienvenida", // bienvenida | reglas | maquina | final
    lastPlayAt: null      // marca de tiempo (ms) de cuando reclamó el 3er (último) regalo
  });

  // Tiempo de espera antes de poder volver a jugar, contado desde el
  // momento exacto en que reclamó el último de los 3 regalos (no
  // desde que se queda sin monedas, y no desde el cambio de día del
  // calendario), para que sean siempre 12 horas reales.
  const COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 horas

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      let s = raw ? Object.assign(defaultState(), JSON.parse(raw)) : defaultState();

      if (s.lastPlayAt && Date.now() - s.lastPlayAt >= COOLDOWN_MS) {
        // Ya pasaron las 12 horas desde que reclamó el último de los
        // 3 regalos: se rellenan las monedas y se vacía la lista de
        // regalos para que la siguiente ronda empiece de cero (así no
        // se van acumulando los de rondas anteriores). Si la máquina
        // se había quedado apagada (pantalla "final"), se regresa a
        // la máquina para que pueda volver a jugar de inmediato.
        s.coins = TOTAL_COINS;
        s.prizesWon = [];
        s.pendingPrize = null;
        if (s.screen === "final") s.screen = "maquina";
        s.lastPlayAt = null;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
        } catch (err) {
          /* seguimos solo en memoria si no se puede guardar */
        }
      }

      return s;
    } catch (err) {
      // localStorage no disponible (modo privado, permisos, etc.)
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // Continuamos solo en memoria si no se puede guardar
    }
  }

  let state = defaultState();

  /* -------------------------------------------------------------
     3. REFERENCIAS DEL DOM
     ------------------------------------------------------------- */

  const dom = {};

  function cacheDom() {
    dom.screens = document.querySelectorAll(".screen");

    // Control de audio
    dom.btnMute = document.getElementById("btn-mute");
    dom.audioIconUse = document.getElementById("audio-icon-use");
    dom.volumeSlider = document.getElementById("volume-slider");

    // Pantalla 1
    dom.teaserMachine = document.getElementById("teaser-machine");
    dom.teaserBulbs = document.getElementById("teaser-bulbs");
    dom.formNombre = document.getElementById("form-nombre");
    dom.inputNombre = document.getElementById("input-nombre");
    dom.welcomeFeedback = document.getElementById("welcome-feedback");

    // Pantalla 2
    dom.btnComenzar = document.getElementById("btn-comenzar");

    // Pantalla 3
    dom.coinsDisplay = document.getElementById("coins-display");
    dom.coinHearts = Array.from(document.querySelectorAll(".coin-heart"));
    dom.slotMachine = document.getElementById("slot-machine");
    dom.machineLedFrame = document.getElementById("machine-led-frame");
    dom.reelStrips = [
      document.getElementById("reel-strip-1"),
      document.getElementById("reel-strip-2"),
      document.getElementById("reel-strip-3")
    ];
    dom.machineLever = document.getElementById("machine-lever");
    dom.leverArm = document.getElementById("lever-arm");
    dom.machineHint = document.getElementById("machine-hint");

    // Modal de premio
    dom.winModal = document.getElementById("win-modal");
    dom.winCard = document.getElementById("win-card");
    dom.winIconUse = document.getElementById("win-icon-use");
    dom.winTitle = document.getElementById("win-title");
    dom.winSubtitle = document.getElementById("win-subtitle");
    dom.winPrizeTitle = document.getElementById("win-prize-title");
    dom.winPrizeDesc = document.getElementById("win-prize-desc");
    dom.btnAceptarPremio = document.getElementById("btn-aceptar-premio");

    // Partículas
    dom.heartsRain = document.getElementById("hearts-rain");
    dom.confettiLayer = document.getElementById("confetti-layer");
    dom.ambientSparkles = document.getElementById("ambient-sparkles");

    // Pantalla 4
    dom.couponsList = document.getElementById("coupons-list");
    dom.claimModal = document.getElementById("claim-modal");
    dom.claimEnvelope = document.getElementById("claim-envelope");
    dom.btnCerrarClaim = document.getElementById("btn-cerrar-claim");
  }

  /* -------------------------------------------------------------
     4. UTILIDADES GENERALES
     ------------------------------------------------------------- */

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const randomBetween = (min, max) => Math.random() * (max - min) + min;
  const pickFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function getReelItemSize() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--reel-item");
    const value = parseFloat(raw);
    return Number.isFinite(value) ? value : 110;
  }

  // Elige un premio al azar respetando los pesos de probabilidad,
  // excluyendo los premios que ya se ganaron en esta sesión para
  // que los tres giros entreguen siempre premios diferentes.
  function pickPrize(excludeIds) {
    const pool = PRIZES.filter((p) => excludeIds.indexOf(p.id) === -1);
    const candidates = pool.length > 0 ? pool : PRIZES;
    const totalWeight = candidates.reduce((sum, p) => sum + p.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const prize of candidates) {
      if (roll < prize.weight) return prize;
      roll -= prize.weight;
    }
    return candidates[candidates.length - 1];
  }

  /* -------------------------------------------------------------
     5. GESTOR DE SONIDO
     ------------------------------------------------------------- */
  // El sistema queda completamente preparado: solo falta colocar
  // los archivos de audio dentro de /assets/sounds con estos nombres.
  // Si un archivo no existe todavía, el error se silencia y el
  // juego continúa funcionando con normalidad.

  const SoundManager = (function () {
    const SOURCES = {
      "machine-start": "assets/sounds/machine-start.mp3",
      "lever-down": "assets/sounds/lever-down.mp3",
      "lever-up": "assets/sounds/lever-up.mp3",
      "reel-stop": "assets/sounds/reel-stop.mp3",
      "win": "assets/sounds/win.mp3",
      "jackpot": "assets/sounds/jackpot.mp3",
      "hearts": "assets/sounds/hearts.mp3"
      // "reels-spin" se maneja aparte con ReelsSpinLoop porque necesita
      // detenerse manualmente en el momento exacto, sin depender de su
      // propia duración (ver sección 5-BIS).
    };
    const cache = {};

    function getAudio(name) {
      if (!SOURCES[name]) return null;
      if (!cache[name]) {
        const audio = new Audio(SOURCES[name]);
        audio.preload = "none";
        cache[name] = audio;
      }
      return cache[name];
    }

    function play(name, { volume = 0.8, allowOverlap = true, rate = 1 } = {}) {
      if (state.audio.muted) return;
      const audio = getAudio(name);
      if (!audio) return;
      try {
        const instance = allowOverlap ? audio.cloneNode(true) : audio;
        instance.volume = Math.min(1, Math.max(0, volume * state.audio.volume));
        if (rate !== 1 && "playbackRate" in instance) instance.playbackRate = rate;
        const p = instance.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            /* Archivo de audio no disponible todavía: se ignora. */
          });
        }
      } catch (err) {
        /* Sistema de audio no disponible: el juego sigue igual. */
      }
    }

    return { play };
  })();

  /* -------------------------------------------------------------
     5-BIS. MÚSICA DE FONDO Y BUCLE DE RODILLOS
     ------------------------------------------------------------- */
  // La música solo puede empezar a sonar tras un gesto del usuario
  // (política de autoplay de los navegadores), así que se arma un
  // listener que la inicia en el primer clic/tecla.

  const MusicManager = (function () {
    let audio = null;

    function ensure() {
      if (!audio) {
        audio = new Audio("assets/sounds/background-music.mp3");
        audio.loop = true;
        audio.preload = "none";
      }
      return audio;
    }

    function applyVolume() {
      if (!audio) return;
      // Volumen inicial aproximado del 20% con el control maestro en su
      // valor por defecto (0.8): 0.8 * 0.25 = 0.2.
      audio.volume = state.audio.muted ? 0 : state.audio.volume * 0.25;
    }

    function start() {
      const el = ensure();
      applyVolume();
      if (!el.paused) return Promise.resolve();
      const p = el.play();
      // Se devuelve la promesa para que quien llame a start() sepa si
      // el navegador realmente dejó sonar la música o la bloqueó, y
      // pueda decidir si debe reintentarlo en el siguiente gesto.
      return p && typeof p.then === "function" ? p : Promise.resolve();
    }

    return { start, applyVolume };
  })();

  // Sonido de rodillos girando: es un bucle que debe cortarse en el
  // instante exacto en que se detiene el último rodillo, sin depender
  // de cuánto dure el archivo. Se usa una sola instancia (no clones)
  // para poder controlarla, y se hace un pequeño fundido de salida en
  // vez de un corte seco.
  const ReelsSpinLoop = (function () {
    let audio = null;
    let fadeTimer = null;

    function ensure() {
      if (!audio) {
        audio = new Audio("assets/sounds/reels-spin.mp3");
        audio.loop = true;
        audio.preload = "none";
      }
      return audio;
    }

    function start() {
      if (state.audio.muted) return;
      clearInterval(fadeTimer);
      const el = ensure();
      el.currentTime = 0;
      el.volume = Math.min(1, 0.55 * state.audio.volume);
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }

    function stop() {
      if (!audio) return;
      clearInterval(fadeTimer);
      const startVolume = audio.volume;
      const steps = 6;
      let step = 0;
      fadeTimer = setInterval(() => {
        step++;
        audio.volume = Math.max(0, startVolume * (1 - step / steps));
        if (step >= steps) {
          clearInterval(fadeTimer);
          audio.pause();
          audio.currentTime = 0;
        }
      }, 22);
    }

    return { start, stop };
  })();

  function armMusicOnFirstGesture() {
    // OJO: antes estos listeners tenían { once: true }, así que se
    // eliminaban tras el PRIMER gesto sin importar si play() tuvo
    // éxito o no. Si ese primer intento fallaba (el navegador lo
    // bloqueaba), no quedaba ningún listener para reintentarlo y la
    // música de fondo se quedaba muda para siempre. Ahora los
    // listeners solo se quitan cuando el audio realmente empieza a
    // sonar; si falla, se sigue intentando con cada gesto siguiente.
    let unlocked = false;
    const events = ["pointerdown", "keydown", "click"];

    const cleanup = () => {
      events.forEach((ev) => document.removeEventListener(ev, tryStart));
    };

    function tryStart() {
      if (unlocked) return;
      MusicManager.start()
        .then(() => {
          unlocked = true;
          cleanup();
        })
        .catch(() => {
          /* Sigue bloqueada: se reintenta en el próximo gesto. */
        });
    }

    events.forEach((ev) => document.addEventListener(ev, tryStart));
  }

  /* -------------------------------------------------------------
     5-TER. CONTROL DE AUDIO (silencio / volumen)
     ------------------------------------------------------------- */

  function renderAudioControl() {
    const muted = state.audio.muted;
    dom.btnMute.classList.toggle("is-muted", muted);
    dom.btnMute.setAttribute("aria-pressed", String(muted));
    dom.btnMute.setAttribute("aria-label", muted ? "Activar sonido" : "Silenciar sonido");
    dom.audioIconUse.setAttribute("href", muted ? "#icon-speaker-off" : "#icon-speaker-on");
    dom.volumeSlider.value = state.audio.volume;
  }

  function initAudioControls() {
    dom.btnMute.addEventListener("click", () => {
      state.audio.muted = !state.audio.muted;
      saveState();
      renderAudioControl();
      MusicManager.applyVolume();
    });

    dom.volumeSlider.addEventListener("input", (e) => {
      const value = parseFloat(e.target.value);
      state.audio.volume = Number.isFinite(value) ? value : state.audio.volume;
      if (state.audio.volume > 0 && state.audio.muted) state.audio.muted = false;
      saveState();
      renderAudioControl();
      MusicManager.applyVolume();
    });

    renderAudioControl();
  }

  /* -------------------------------------------------------------
     6. BOMBILLOS LED
     ------------------------------------------------------------- */

  // Distribuye "count" bombillos alrededor del perímetro de un
  // contenedor rectangular ya posicionado y con tamaño definido.
  function layoutBulbsAroundRect(container, count) {
    container.innerHTML = "";
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return [];

    const perimeter = 2 * (width + height);
    const bulbs = [];
    for (let i = 0; i < count; i++) {
      const d = (perimeter * i) / count;
      let x, y;
      if (d < width) { x = d; y = 0; }
      else if (d < width + height) { x = width; y = d - width; }
      else if (d < 2 * width + height) { x = width - (d - (width + height)); y = height; }
      else { x = 0; y = height - (d - (2 * width + height)); }

      const bulb = document.createElement("span");
      bulb.className = "led-bulb";
      bulb.style.position = "absolute";
      bulb.style.left = x + "px";
      bulb.style.top = y + "px";
      bulb.style.transform = "translate(-50%, -50%)";
      container.appendChild(bulb);
      bulbs.push(bulb);
    }
    return bulbs;
  }

  function buildMachineLedFrame() {
    if (!dom.machineLedFrame) return;
    const bulbs = layoutBulbsAroundRect(dom.machineLedFrame, 46);
    bulbs.forEach((bulb, i) => {
      bulb.classList.add("is-on", "is-blink");
      // Patrón alterno tipo marquesina: primero los bombillos "impares"
      // (1-3-5-7...), luego los "pares" (2-4-6-8...), como en un casino real.
      bulb.style.animationDelay = (i % 2 === 0 ? "0s" : "0.55s");
    });
  }

  let teaserBulbs = [];
  function buildTeaserBulbsOff() {
    if (!dom.teaserBulbs) return;
    teaserBulbs = layoutBulbsAroundRect(dom.teaserBulbs, 14);
  }

  async function powerOnTeaser() {
    if (!teaserBulbs.length) return;
    for (let i = 0; i < teaserBulbs.length; i++) {
      teaserBulbs[i].classList.add("is-on");
      await delay(80);
    }
    SoundManager.play("machine-start", { volume: 0.5 });
    MusicManager.start().catch(() => {});
    await delay(180);
    teaserBulbs.forEach((bulb, i) => {
      bulb.classList.add("is-blink");
      bulb.style.animationDelay = (i % 2 === 0 ? "0s" : "0.55s");
    });
    if (dom.teaserMachine) dom.teaserMachine.classList.add("is-powered");
  }

  function setBulbSpeed(container, seconds) {
    container.querySelectorAll(".led-bulb.is-blink").forEach((bulb) => {
      bulb.style.animationDuration = seconds + "s";
    });
  }
  function resetBulbSpeed(container) {
    container.querySelectorAll(".led-bulb.is-blink").forEach((bulb) => {
      bulb.style.animationDuration = "";
    });
  }

  /* -------------------------------------------------------------
     7. PARTÍCULAS — CORAZONES Y CONFETI
     ------------------------------------------------------------- */

  const HEART_GLYPHS = ["❤", "💕", "💗", "💖"];
  const CONFETTI_COLORS = [
    "var(--color-red-neon)", "var(--color-gold)", "var(--color-gold-bright)", "var(--color-white)"
  ];

  function spawnHeartsRain(count, big) {
    if (!dom.heartsRain) return;
    SoundManager.play("hearts", { volume: big ? 0.85 : 0.7 });
    for (let i = 0; i < count; i++) {
      const heart = document.createElement("span");
      heart.className = "falling-heart";
      heart.textContent = pickFrom(HEART_GLYPHS);
      const spinDir = Math.random() < 0.5 ? 1 : -1;
      heart.style.left = randomBetween(0, 100) + "vw";
      heart.style.setProperty("--size", randomBetween(big ? 20 : 14, big ? 42 : 30) + "px");
      heart.style.setProperty("--dur", randomBetween(big ? 2.6 : 3.4, big ? 4.4 : 6) + "s");
      heart.style.setProperty("--sway", randomBetween(14, 50) + "px");
      heart.style.setProperty("--drift", randomBetween(-60, 60) + "px");
      heart.style.setProperty("--spin", spinDir * randomBetween(120, 320) + "deg");
      heart.style.setProperty("--op", randomBetween(0.55, 1));
      heart.style.animationDelay = randomBetween(0, 0.8) + "s";
      heart.addEventListener("animationend", () => heart.remove());
      dom.heartsRain.appendChild(heart);
    }
  }

  function spawnConfetti(count) {
    if (!dom.confettiLayer) return;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = randomBetween(0, 100) + "vw";
      piece.style.setProperty("--size", randomBetween(6, 11) + "px");
      piece.style.setProperty("--dur", randomBetween(2.2, 3.6) + "s");
      piece.style.setProperty("--drift", randomBetween(-90, 90) + "px");
      piece.style.setProperty("--spin", randomBetween(300, 720) + "deg");
      piece.style.background = pickFrom(CONFETTI_COLORS);
      piece.style.animationDelay = randomBetween(0, 0.5) + "s";
      piece.addEventListener("animationend", () => piece.remove());
      dom.confettiLayer.appendChild(piece);
    }
  }

  function buildAmbientSparkles() {
    if (!dom.ambientSparkles) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 44; i++) {
      const dot = document.createElement("span");
      dot.className = "sparkle-dot";
      dot.style.left = randomBetween(0, 100) + "%";
      dot.style.top = randomBetween(0, 100) + "%";
      dot.style.animationDelay = randomBetween(0, 3.2) + "s";
      dot.style.opacity = randomBetween(0.3, 1);
      frag.appendChild(dot);
    }
    dom.ambientSparkles.appendChild(frag);
  }

  /* -------------------------------------------------------------
     8. NAVEGACIÓN ENTRE PANTALLAS
     ------------------------------------------------------------- */

  function goToScreen(name) {
    dom.screens.forEach((screen) => screen.classList.remove("is-active"));
    const target = document.getElementById("screen-" + name);
    if (target) target.classList.add("is-active");
    state.screen = name;
    saveState();
  }

  /* -------------------------------------------------------------
     9. PANTALLA 1 — BIENVENIDA
     ------------------------------------------------------------- */

  function initWelcomeScreen() {
    dom.formNombre.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = dom.inputNombre.value.trim();
      if (!raw) return;

      // Solo se permite el acceso escribiendo exactamente "Mariana"
      // (M mayúscula, resto en minúscula). Cualquier otro nombre no
      // entra: se muestra un aviso y se puede intentar de nuevo.
      if (raw !== "Mariana") {
        showAccessDenied();
        return;
      }

      state.name = raw;
      saveState();
      showWelcomeFeedback();
    });
  }

  function showAccessDenied() {
    dom.welcomeFeedback.innerHTML = "";
    const card = document.createElement("div");
    card.className = "feedback-card feedback-card--denied";
    card.innerHTML =
      '<span class="fc-welcome">Este casino es solo para Mariana ❤️</span>' +
      '<span class="fc-check">Inténtalo de nuevo con su nombre</span>';
    dom.welcomeFeedback.appendChild(card);

    dom.inputNombre.value = "";
    dom.inputNombre.classList.remove("is-shake");
    void dom.inputNombre.offsetWidth; // permite repetir la animación si vuelve a fallar
    dom.inputNombre.classList.add("is-shake");
    dom.inputNombre.focus();
    setTimeout(() => dom.inputNombre.classList.remove("is-shake"), 450);
  }

  function celebrateTeaserLights() {
    if (!teaserBulbs.length) return;
    teaserBulbs.forEach((bulb) => { bulb.style.animationDuration = "0.3s"; });
    setTimeout(() => {
      teaserBulbs.forEach((bulb) => { bulb.style.animationDuration = ""; });
    }, 950);
  }

  function showWelcomeFeedback() {
    dom.welcomeFeedback.innerHTML = "";
    const card = document.createElement("div");
    card.className = "feedback-card";
    card.innerHTML =
      '<span class="fc-check">✔ Usuario Premium encontrado</span>' +
      '<span class="fc-welcome">Bienvenida Mariana ❤️</span>';

    dom.welcomeFeedback.appendChild(card);
    dom.inputNombre.disabled = true;
    dom.formNombre.querySelector("button").disabled = true;

    // Las luces de la máquina se encienden con más fuerza para celebrar,
    // junto con su propio sonido.
    if (dom.teaserMachine) dom.teaserMachine.classList.add("is-powered");
    celebrateTeaserLights();
    SoundManager.play("machine-start", { volume: 0.7 });

    setTimeout(() => goToScreen("reglas"), 2100);
  }

  async function runTeaserSequence() {
    await delay(300);
    await powerOnTeaser();
  }

  /* -------------------------------------------------------------
     10. PANTALLA 2 — REGLAS
     ------------------------------------------------------------- */

  function initRulesScreen() {
    dom.btnComenzar.addEventListener("click", () => {
      goToScreen("maquina");
      buildIdleReels();
    });
  }

  /* -------------------------------------------------------------
     11. PANTALLA 3 — MÁQUINA TRAGAMONEDAS
     ------------------------------------------------------------- */

  let isSpinning = false;
  let reelsBuilt = false;

  function renderCoins() {
    dom.coinHearts.forEach((heart) => {
      const idx = Number(heart.dataset.coinIndex);
      const spent = idx >= state.coins;
      heart.classList.toggle("is-spent", spent);
      heart.textContent = spent ? "🩶" : "❤️";
    });
  }

  function spendCoin() {
    state.coins = Math.max(0, state.coins - 1);
    const spentIndex = state.coins; // ver nota en el documento de diseño
    const heart = dom.coinHearts[spentIndex];
    if (heart) {
      heart.classList.add("is-spending");
      setTimeout(() => {
        heart.textContent = "🩶";
        heart.classList.remove("is-spending");
        heart.classList.add("is-spent");
      }, 480);
    }
    saveState();
  }

  function renderReelStrip(stripEl, iconIds) {
    const itemSize = getReelItemSize();
    stripEl.innerHTML = "";
    const frag = document.createDocumentFragment();
    iconIds.forEach((iconId) => {
      const item = document.createElement("div");
      item.className = "reel-symbol";
      item.style.height = itemSize + "px";
      item.innerHTML = '<svg><use href="#' + iconId + '"></use></svg>';
      frag.appendChild(item);
    });
    stripEl.appendChild(frag);
  }

  function buildIdleReels() {
    if (reelsBuilt) return;
    const icons = PRIZES.map((p) => p.icon);
    dom.reelStrips.forEach((strip) => {
      const items = [pickFrom(icons), pickFrom(icons), pickFrom(icons)];
      renderReelStrip(strip, items);
      strip.style.transform = "translateY(0px)";
    });
    reelsBuilt = true;
  }

  const REEL_TOTAL_ITEMS = 26;
  const REEL_TARGET_INDEX = 22;

  function spinReel(stripEl, targetIcon, duration) {
    return new Promise((resolve) => {
      const itemSize = getReelItemSize();
      const icons = PRIZES.map((p) => p.icon);
      const items = [];
      for (let i = 0; i < REEL_TOTAL_ITEMS; i++) {
        items.push(i === REEL_TARGET_INDEX ? targetIcon : pickFrom(icons));
      }
      renderReelStrip(stripEl, items);

      stripEl.style.transition = "none";
      stripEl.style.transform = "translateY(0px)";
      stripEl.classList.add("is-spinning");
      // Forzamos reflow para que el navegador aplique la posición inicial
      // antes de animar hacia la posición final.
      void stripEl.offsetHeight;

      const finalY = -((REEL_TARGET_INDEX - 1) * itemSize);

      requestAnimationFrame(() => {
        stripEl.style.transition = "transform " + duration + "ms var(--ease-spin)";
        stripEl.style.transform = "translateY(" + finalY + "px)";
      });

      const onTransitionEnd = (ev) => {
        if (ev.propertyName !== "transform") return;
        stripEl.removeEventListener("transitionend", onTransitionEnd);
        stripEl.classList.remove("is-spinning");
        stripEl.style.setProperty("--bump-from", finalY + "px");
        stripEl.classList.add("is-bumping");

        // Se reutiliza el mismo archivo reel-stop.mp3 para los tres
        // rodillos, pero con un pequeño cambio de volumen y velocidad
        // en cada uno para que no suenen idénticos.
        SoundManager.play("reel-stop", {
          volume: randomBetween(0.55, 0.85),
          rate: randomBetween(0.93, 1.09)
        });

        const onBumpEnd = () => {
          stripEl.removeEventListener("animationend", onBumpEnd);
          stripEl.classList.remove("is-bumping");
        };
        stripEl.addEventListener("animationend", onBumpEnd);
        resolve();
      };
      stripEl.addEventListener("transitionend", onTransitionEnd);
    });
  }

  function updateHint(text) {
    if (dom.machineHint) dom.machineHint.textContent = text;
  }

  function triggerLeverPull() {
    dom.machineLever.classList.add("is-pulled");
    const onEnd = () => {
      dom.leverArm.removeEventListener("animationend", onEnd);
      dom.machineLever.classList.remove("is-pulled");
    };
    dom.leverArm.addEventListener("animationend", onEnd);
  }

  // Duraciones reales de los audios de la palanca (lever-down.mp3 dura
  // ~3.19s, lever-up.mp3 ~1.08s): la animación se ajusta a esos tiempos
  // en vez de forzar el audio a caber en una animación fija.
  const LEVER_DOWN_MS = 3190;
  const LEVER_IMPACT_MS = 140;
  const LEVER_UP_MS = 1290;

  async function spin() {
    if (isSpinning || state.coins <= 0) return;
    isSpinning = true;
    dom.machineLever.classList.add("is-disabled");
    updateHint("Bajando la palanca…");

    // 1) La palanca baja con resistencia (peso real de lever-down.mp3).
    triggerLeverPull();
    SoundManager.play("lever-down");
    await delay(LEVER_DOWN_MS);

    // 2) Golpe metálico al llegar al fondo: aquí se activa el mecanismo.
    dom.leverArm.classList.add("is-impact");
    setTimeout(() => dom.leverArm.classList.remove("is-impact"), 320);
    SoundManager.play("lever-up");

    reelsBuilt = true;
    spendCoin();
    renderCoins();
    updateHint("Girando…");

    const excludeIds = state.prizesWon.map((p) => p.id);
    const prize = pickPrize(excludeIds);
    state.pendingPrize = prize;
    saveState();

    // 3) Los rodillos giran mientras la palanca todavía sube lentamente.
    ReelsSpinLoop.start();
    dom.slotMachine.classList.add("is-rumbling");

    const durations = [1250, 1700, 2150];
    await Promise.all(
      dom.reelStrips.map((strip, i) => spinReel(strip, prize.icon, durations[i]))
    );

    // El sonido de giro se corta exactamente cuando termina el último
    // rodillo, sin depender de la duración propia del archivo.
    ReelsSpinLoop.stop();
    dom.slotMachine.classList.remove("is-rumbling");

    await delay(300);
    revealPrize(prize);
  }

  function initSlotMachine() {
    dom.machineLever.addEventListener("click", spin);
    dom.machineLever.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        spin();
      }
    });
  }

  /* -------------------------------------------------------------
     12. MODAL DE PREMIO / JACKPOT
     ------------------------------------------------------------- */

  let pendingPrize = null;

  function showWinModal(prize, isJackpot) {
    dom.winIconUse.setAttribute("href", "#" + prize.icon);
    dom.winCard.classList.toggle("is-jackpot", isJackpot);

    if (isJackpot) {
      dom.winTitle.textContent = "✨ JACKPOT DEL AMOR ✨";
      dom.winSubtitle.textContent = "Has desbloqueado";
      dom.winPrizeTitle.textContent = "VIDEO EXCLUSIVO DEL DÍA";
    } else {
      dom.winTitle.textContent = "FELICIDADES ❤️";
      dom.winSubtitle.textContent = "Has ganado";
      dom.winPrizeTitle.textContent = prize.title;
    }
    dom.winPrizeDesc.textContent = "Disponible para reclamar cuando quieras.";

    dom.winModal.classList.add("is-active");
    dom.winModal.setAttribute("aria-hidden", "false");
    dom.btnAceptarPremio.focus();
  }

  function hideWinModal() {
    dom.winModal.classList.remove("is-active");
    dom.winModal.setAttribute("aria-hidden", "true");
  }

  function revealPrize(prize) {
    pendingPrize = prize;
    if (prize.id === "jackpot") {
      triggerJackpotSequence(prize);
    } else {
      triggerNormalWin(prize);
    }
  }

  function triggerNormalWin(prize) {
    spawnHeartsRain(28, false);
    spawnConfetti(46);
    SoundManager.play("win");
    showWinModal(prize, false);
  }

  async function triggerJackpotSequence(prize) {
    dom.slotMachine.classList.add("is-shaking");
    setBulbSpeed(dom.machineLedFrame, 0.32);
    SoundManager.play("jackpot");
    spawnHeartsRain(70, true);
    spawnConfetti(90);

    setTimeout(() => dom.slotMachine.classList.remove("is-shaking"), 550);
    await delay(350);
    showWinModal(prize, true);
  }

  function initWinModal() {
    dom.btnAceptarPremio.addEventListener("click", () => {
      if (!pendingPrize) return;
      hideWinModal();
      resetBulbSpeed(dom.machineLedFrame);

      state.prizesWon.push({
        id: pendingPrize.id,
        icon: pendingPrize.icon,
        title: pendingPrize.title,
        desc: pendingPrize.desc,
        tag: pendingPrize.tag,
        claimed: false
      });
      state.pendingPrize = null;
      saveState();
      pendingPrize = null;
      isSpinning = false;

      if (state.coins > 0) {
        dom.machineLever.classList.remove("is-disabled");
        const plural = state.coins === 1 ? "moneda" : "monedas";
        updateHint("Te quedan " + state.coins + " " + plural + " del amor");
      } else {
        updateHint("La máquina se está apagando…");
        setTimeout(beginShutdown, 900);
      }
    });
  }

  /* -------------------------------------------------------------
     13. PANTALLA 4 — APAGADO Y CARTA FINAL
     ------------------------------------------------------------- */

  function buildPowerOffOverlay() {
    let overlay = document.getElementById("power-off-fade");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "power-off-fade";
      overlay.className = "power-off-fade";
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  async function beginShutdown() {
    const overlay = buildPowerOffOverlay();

    if (dom.machineHint) dom.machineHint.classList.add("is-hidden");
    dom.machineLedFrame.querySelectorAll(".led-bulb").forEach((bulb) => {
      bulb.classList.remove("is-blink");
    });
    dom.slotMachine.classList.add("is-shutting-down");

    await delay(1300);
    overlay.classList.add("is-active");
    await delay(1900);

    goToScreen("final");
    renderCoupons();

    await delay(200);
    overlay.classList.remove("is-active");
  }

  function renderCoupons() {
    dom.couponsList.innerHTML = "";
    state.prizesWon.forEach((prize, i) => {
      const li = document.createElement("li");
      li.className = "coupon" + (prize.claimed ? " is-claimed" : "");
      li.style.animationDelay = i * 0.12 + "s";
      li.innerHTML =
        '<div class="coupon-icon-wrap"><svg class="coupon-icon"><use href="#' + prize.icon + '"></use></svg></div>' +
        '<div class="coupon-body">' +
          '<div class="coupon-title">' + prize.title + "</div>" +
          '<div class="coupon-tag">' + prize.tag + "</div>" +
        "</div>" +
        '<button class="coupon-claim" type="button" data-index="' + i + '"' + (prize.claimed ? " disabled" : "") + ">" +
          (prize.claimed ? "Reclamado ✓" : "Reclamar") +
        "</button>";
      dom.couponsList.appendChild(li);
    });
  }

  // Al presionar "Reclamar" se abre un pequeño sobre animado con un
  // mensaje escrito a mano; solo al cerrarlo se marca el cupón como
  // reclamado (el gesto bonito viene primero, el cambio de estado después).
  let claimingIndex = null;

  function openClaimModal(index) {
    claimingIndex = index;
    dom.claimEnvelope.classList.remove("is-open");
    dom.claimModal.classList.add("is-active");
    dom.claimModal.setAttribute("aria-hidden", "false");
    setTimeout(() => dom.claimEnvelope.classList.add("is-open"), 280);
  }

  function closeClaimModal() {
    dom.claimModal.classList.remove("is-active");
    dom.claimModal.setAttribute("aria-hidden", "true");
    if (claimingIndex !== null && state.prizesWon[claimingIndex]) {
      state.prizesWon[claimingIndex].claimed = true;

      // El reinicio de 12 horas arranca justo cuando se reclama el
      // ÚLTIMO de los regalos ganados (los 3), no antes. Mientras
      // falte reclamar alguno, no hay cuenta regresiva.
      const allClaimed =
        state.prizesWon.length >= TOTAL_COINS &&
        state.prizesWon.every((p) => p.claimed);
      if (allClaimed && !state.lastPlayAt) {
        state.lastPlayAt = Date.now();
      }

      saveState();
      renderCoupons();
    }
    claimingIndex = null;
  }

  function initCoupons() {
    dom.couponsList.addEventListener("click", (e) => {
      const btn = e.target.closest(".coupon-claim");
      if (!btn || btn.disabled) return;
      openClaimModal(Number(btn.dataset.index));
    });
    dom.btnCerrarClaim.addEventListener("click", closeClaimModal);
  }

  /* -------------------------------------------------------------
     14. INICIALIZACIÓN
     ------------------------------------------------------------- */

  function restoreScreenFromState() {
    if (state.screen === "final") {
      goToScreen("final");
      renderCoupons();
      return;
    }

    if (state.screen === "maquina") {
      goToScreen("maquina");
      buildIdleReels();
      renderCoins();

      if (state.pendingPrize) {
        // Se recargó la página con el modal de premio abierto: lo
        // volvemos a mostrar para no perder ni la moneda ni el premio.
        isSpinning = true;
        dom.machineLever.classList.add("is-disabled");
        pendingPrize = state.pendingPrize;
        showWinModal(pendingPrize, pendingPrize.id === "jackpot");
        return;
      }

      if (state.coins <= 0) {
        // Se recargó la página justo después del último giro:
        // completamos la secuencia de apagado con normalidad.
        setTimeout(beginShutdown, 700);
        return;
      }

      const plural = state.coins === 1 ? "moneda" : "monedas";
      updateHint("Te quedan " + state.coins + " " + plural + " del amor");
      return;
    }

    if (state.screen === "reglas") {
      goToScreen("reglas");
      return;
    }

    // Caso por defecto: primera visita, pantalla de bienvenida.
    runTeaserSequence();
  }

  function init() {
    cacheDom();
    state = loadState();

    buildAmbientSparkles();
    buildTeaserBulbsOff();
    buildMachineLedFrame();

    initWelcomeScreen();
    initRulesScreen();
    initSlotMachine();
    initWinModal();
    initCoupons();
    initAudioControls();
    armMusicOnFirstGesture();

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(buildMachineLedFrame, 250);
    });

    restoreScreenFromState();
  }

  init();
})();