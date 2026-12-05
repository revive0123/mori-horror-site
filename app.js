(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (edge0, edge1, value) => {
    const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  const docEl = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  /* ─────────────────────────── texture ─────────────────────────── */

  function makeNoiseTexture() {
    const size = 180;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = Math.floor(70 + Math.random() * 185);
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = Math.floor(10 + Math.random() * 55);
    }
    ctx.putImageData(image, 0, 0);
    const url = canvas.toDataURL("image/png");
    docEl.style.setProperty("--noise-image", `url("${url}")`);
  }

  makeNoiseTexture();

  /* ─────────────────────────── face clones ─────────────────────────── */

  const faceTemplate = $("#faceTemplate");
  const faceInsert = $("#faceInsert");
  const jumpscareFace = $("#jumpscareFace");

  if (faceTemplate && faceInsert && jumpscareFace) {
    faceInsert.appendChild(faceTemplate.content.cloneNode(true));
    jumpscareFace.appendChild(faceTemplate.content.cloneNode(true));
  }

  /* ─────────────────────────── header / menu ─────────────────────────── */

  const header = $("#siteHeader");
  const menuToggle = $("#menuToggle");
  const nav = $("#mainNav");
  const collectionSection = $("#collection");
  const footerSection = $(".site-footer");

  function setMenu(open) {
    if (!menuToggle || !nav) return;
    menuToggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
    header?.classList.toggle("menu-is-open", open);
    body.style.overflow = open ? "hidden" : "";
  }

  menuToggle?.addEventListener("click", () => {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });

  nav?.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (menuToggle?.getAttribute("aria-expanded") === "true") setMenu(false);
    }
  });

  /* ─────────────────────────── reveal ─────────────────────────── */

  const revealItems = $$("[data-reveal]");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    revealItems.forEach((item, index) => {
      item.style.transitionDelay = `${Math.min(index % 3, 2) * 0.08}s`;
      revealObserver.observe(item);
    });
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  /* ─────────────────────────── hero pointer parallax ─────────────────────────── */

  const hero = $(".hero");
  const roomSvg = $(".room-svg");
  let pointerFrame = 0;

  if (hero && roomSvg && canHover && !reduceMotion) {
    hero.addEventListener("pointermove", (event) => {
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        roomSvg.style.transform = `scale(1.035) translate(${x * -8}px, ${y * -7}px)`;
        pointerFrame = 0;
      });
    });

    hero.addEventListener("pointerleave", () => {
      roomSvg.style.transform = "";
    });
  }

  /* ─────────────────────────── form ─────────────────────────── */

  const visitForm = $("#visitForm");
  const formNote = $("#formNote");
  const emailInput = $("#email");

  visitForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = (emailInput?.value || "").trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

    if (!valid) {
      if (formNote) {
        formNote.textContent = "请留下一个真实的邮箱。它需要知道，去哪里找你。";
        formNote.classList.add("is-creepy");
      }
      emailInput?.focus();
      return;
    }

    const confirmation = document.createElement("div");
    confirmation.className = "form-confirmation";
    confirmation.innerHTML =
      '<span class="confirm-dot" aria-hidden="true"></span>' +
      "<span>预约已记录。<br><em>03:17，我们会来找你。</em></span>";

    visitForm.replaceWith(confirmation);

    if (formNote) {
      formNote.textContent = "请不要换电话号码。灯已经记住这个地址。";
      formNote.classList.add("is-creepy");
    }

    const visitHeading = $(".visit h2");
    if (visitHeading) {
      visitHeading.innerHTML = "请留在<br>家里。";
    }
  });

  /* ─────────────────────────── audio ─────────────────────────── */

  const soundToggle = $("#soundToggle");
  const soundLabel = $(".sound-toggle__label", soundToggle || document);
  const audioPrompt = $("#audioPrompt");
  const audioPromptBtn = $("#audioPromptBtn");
  const audioPromptClose = $("#audioPromptClose");

  const sound = {
    enabled: false,
    ctx: null,
    master: null,
    droneGain: null,
    droneFilter: null,
    noiseGain: null,
    depth: 0,
    promptDismissed: false,
    ambientTimer: null,

    init() {
      if (this.ctx) return true;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;

      const ctx = new AudioContext();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -22;
      compressor.knee.value = 24;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.35;
      compressor.connect(ctx.destination);

      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(compressor);
      this.master = master;

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.075;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = "lowpass";
      droneFilter.frequency.value = 170;
      droneFilter.Q.value = 1.8;
      droneFilter.connect(droneGain);
      droneGain.connect(master);
      this.droneGain = droneGain;
      this.droneFilter = droneFilter;

      const oscA = ctx.createOscillator();
      oscA.type = "sine";
      oscA.frequency.value = 48;
      const oscB = ctx.createOscillator();
      oscB.type = "triangle";
      oscB.frequency.value = 48.47;
      const oscC = ctx.createOscillator();
      oscC.type = "sine";
      oscC.frequency.value = 73.2;
      const oscCGain = ctx.createGain();
      oscCGain.gain.value = 0.18;

      oscA.connect(droneFilter);
      oscB.connect(droneFilter);
      oscC.connect(oscCGain);
      oscCGain.connect(droneFilter);

      const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 2.6;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.value = 410;
      noiseFilter.Q.value = 0.55;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.025;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      this.noiseGain = noiseGain;

      const whine = ctx.createOscillator();
      whine.type = "sine";
      whine.frequency.value = 5860;
      const whineGain = ctx.createGain();
      whineGain.gain.value = 0.0022;
      whine.connect(whineGain);
      whineGain.connect(master);

      oscA.start();
      oscB.start();
      oscC.start();
      noise.start();
      whine.start();

      this.ambientTimer = window.setInterval(() => {
        if (!this.enabled) return;
        if (this.depth > 0.22 && Math.random() > 0.52) this.knock();
      }, 13500);

      return true;
    },

    async enable() {
      if (!this.init()) return;
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      this.enabled = true;
      const now = ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.exponentialRampToValueAtTime(0.36, now + 2.2);
      this.setDepth(this.depth);
      updateSoundUI(true);
    },

    disable() {
      this.enabled = false;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      updateSoundUI(false);
    },

    async toggle() {
      if (this.enabled) {
        this.disable();
      } else {
        await this.enable();
      }
    },

    setDepth(depth) {
      this.depth = clamp(depth, 0, 1);
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(0.055 + this.depth * 0.065, now, 1.6);
      }
      if (this.droneFilter) {
        this.droneFilter.frequency.setTargetAtTime(150 + this.depth * 190, now, 2.2);
      }
      if (this.noiseGain) {
        this.noiseGain.gain.setTargetAtTime(0.018 + this.depth * 0.035, now, 2.4);
      }
    },

    ping() {
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(428, now + 0.3);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.04, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.5);
    },

    knock() {
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(72, now);
      osc.frequency.exponentialRampToValueAtTime(37, now + 0.35);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.7);
    },

    stinger() {
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      if (!this.master) return;
      const now = ctx.currentTime;
      const oldMaster = this.master.gain.value;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(oldMaster, 0.0001), now);
      this.master.gain.exponentialRampToValueAtTime(0.62, now + 0.045);
      this.master.gain.setValueAtTime(0.62, now + 0.7);
      this.master.gain.exponentialRampToValueAtTime(0.36, now + 2.1);

      const duration = 1.65;
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        const t = i / data.length;
        data[i] = (Math.random() * 2 - 1) * (1 - t) * (0.5 + Math.random() * 0.5);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.setValueAtTime(2900, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(140, now + duration);
      noiseFilter.Q.value = 0.9;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.master);
      noise.start(now);
      noise.stop(now + duration);

      const saw = ctx.createOscillator();
      const sawGain = ctx.createGain();
      saw.type = "sawtooth";
      saw.frequency.setValueAtTime(240, now);
      saw.frequency.exponentialRampToValueAtTime(41, now + 1.25);
      sawGain.gain.setValueAtTime(0.0001, now);
      sawGain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
      sawGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      saw.connect(sawGain);
      sawGain.connect(this.master);
      saw.start(now);
      saw.stop(now + 1.5);

      const high = ctx.createOscillator();
      const highGain = ctx.createGain();
      high.type = "square";
      high.frequency.value = 1800;
      highGain.gain.setValueAtTime(0.0001, now);
      highGain.gain.exponentialRampToValueAtTime(0.018, now + 0.01);
      highGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      high.connect(highGain);
      highGain.connect(this.master);
      high.start(now);
      high.stop(now + 0.35);
    },
  };

  function updateSoundUI(on) {
    if (soundToggle) {
      soundToggle.setAttribute("aria-pressed", String(on));
      soundToggle.setAttribute("aria-label", on ? "关闭环境声音" : "开启环境声音");
    }
    if (soundLabel) soundLabel.textContent = on ? "声音 · 开" : "声音 · 关";
    if (on && audioPrompt) {
      audioPrompt.classList.remove("is-visible");
      audioPrompt.classList.add("is-hidden");
      audioPrompt.setAttribute("aria-hidden", "true");
    }
  }

  soundToggle?.addEventListener("click", () => {
    sound.toggle();
  });

  audioPromptBtn?.addEventListener("click", () => {
    sound.enable();
    if (audioPrompt) {
      audioPrompt.classList.remove("is-visible");
      audioPrompt.classList.add("is-hidden");
    }
  });

  audioPromptClose?.addEventListener("click", () => {
    sound.promptDismissed = true;
    audioPrompt?.classList.remove("is-visible");
    audioPrompt?.classList.add("is-hidden");
    audioPrompt?.setAttribute("aria-hidden", "true");
  });

  /* ─────────────────────────── scroll mechanics ─────────────────────────── */

  const underlay = $("#underlay");
  const underlayVoid = $("#underlayVoid");
  const underlayLight = $(".underlay-light");
  const underlayDark = $(".underlay-dark");
  const underlayLightTitle = $("#underlayLightTitle");
  const underlayDarkTitle = $("#underlayDarkTitle");
  const underlayDarkText = $("#underlayDarkText");
  const scrollRailFill = $("#scrollRailFill");
  const audioPromptEl = audioPrompt;
  const descentHud = $("#descentHud");

  const welcome = $("#welcome");
  const feed = $("#feed");
  const messages = $("#messages");
  const corridor = $("#corridor");
  const face = $("#face");
  const aftermath = $("#aftermath");

  const welcomeTitle = $("#welcomeTitle");
  const welcomeSub = $("#welcomeSub");
  const welcomeCopy = $(".chapter-content--welcome");
  const doorPanel = $(".door-panel");
  const doorLight = $(".door-light");
  const doorFigure = $(".door-figure");
  const welcomeShadow = $(".welcome-shadow-figure");
  const welcomeStage = $(".welcome-stage");

  const feedTitle = $("#feedTitle");
  const feedSub = $("#feedSub");
  const feedBody = $("#feedBody");
  const feedCopy = $(".chapter-layout--feed .chapter-copy");
  const feedShell = $(".feed-shell");
  const feedFigure = $(".feed-figure");
  const feedSitting = $(".feed-sitting");
  const feedTime = $("#feedTime");
  const feedMotion = $("#feedMotion");
  const feedScrub = $(".feed-scrub span");
  const feedScene = $(".feed-scene");

  const messagesTitle = $("#messagesTitle");
  const messagesSub = $("#messagesSub");
  const messagesBody = $("#messagesBody");
  const messagesCopy = $(".messages-copy");
  const phone = $("#phone");
  const phoneWrap = $(".phone-wrap");
  const messageNodes = $$(".msg");
  const typing = $("#typing");
  const messagesThought = $("#messagesThought");

  const corridorTitle = $("#corridorTitle");
  const corridorSub = $("#corridorSub");
  const corridorBody = $("#corridorBody");
  const corridorCopy = $(".chapter-content--corridor");
  const corridorFigureSvg = $(".corridor-figure-svg");
  const corridorApproach = $(".corridor-approach");
  const corridorFlicker = $(".corridor-flicker");
  const corridorMeter = $("#corridorMeter");
  const corridorDepth = $("#corridorDepth");
  const sconces = $$(".sconce");

  const faceStage = $(".face-stage");
  const faceCopy = $(".face-copy");
  const faceLine = $("#faceLine");
  const faceBlackout = $("#faceBlackout");
  const jumpscare = $("#jumpscare");

  let marketingEnd = 0;
  let underlayTop = 0;
  let underlayDistance = 1;
  let hasShownAudioPrompt = false;
  let hasChangedFooterLink = false;
  let lastDreadClass = "";
  let glitchTimeout = null;
  let scareTriggered = false;
  let scareTimer = null;

  const copyState = new Map();

  function transitionCopy(container, phase, title, sub, bodyText) {
    if (!container) return;
    const key = container;
    const previous = copyState.get(key);
    if (previous && previous.phase === phase) return;

    clearTimeout(previous?.timer);
    const state = { phase, timer: null };
    copyState.set(key, state);

    container.classList.add("is-changing");
    state.timer = window.setTimeout(() => {
      if (copyState.get(key) !== state) return;
      const heading = container.querySelector("h2");
      if (title && heading) {
        heading.innerHTML = String(title).replace(/\n/g, "<br>");
      }
      if (sub && container.querySelector(".scene-sub")) {
        container.querySelector(".scene-sub").textContent = sub;
      }
      if (bodyText !== undefined && bodyText !== null && container.querySelector(".scene-body")) {
        container.querySelector(".scene-body").textContent = bodyText;
      }
      container.classList.remove("is-changing");
    }, 150);
  }

  function setDreadState(q) {
    let next = "normal";
    if (q > 0.88) next = "deep";
    else if (q > 0.66) next = "dread";
    else if (q > 0.46) next = "mild";
    else if (q > 0.34) next = "faint";

    if (next !== lastDreadClass) {
      body.classList.remove("dread-faint", "dread-mild", "dread-deep");
      if (next === "faint") body.classList.add("dread-faint");
      if (next === "mild") body.classList.add("dread-mild");
      if (next === "dread") body.classList.add("dread-deep");
      if (next === "deep") body.classList.add("dread-deep", "dread-final");
      body.classList.toggle("wrong-text", q > 0.54);
      lastDreadClass = next;
    }

    docEl.style.setProperty("--grain-opacity", (0.085 + q * 0.095).toFixed(3));

    if (q > 0.76 && !hasChangedFooterLink) {
      hasChangedFooterLink = true;
      const lastLink = $(".footer-last-link");
      if (lastLink) lastLink.textContent = "不要回头";
      const soundNav = $('.main-nav a[href="#stories"]');
      if (soundNav) soundNav.textContent = "回声";
    }

    if (q > 0.84 && !glitchTimeout) {
      glitchTimeout = window.setTimeout(() => {
        body.classList.add("micro-glitch");
        window.setTimeout(() => body.classList.remove("micro-glitch"), 130);
        glitchTimeout = null;
      }, 7000);
    }
  }

  function updateUnderlay(p) {
    if (!underlay || !underlayVoid) return;

    const open = smoothstep(0.03, 0.62, p);
    const horizontal = (1 - open) * 49.92;
    const vertical = (1 - open) * 6;
    const clip = `inset(${vertical.toFixed(3)}% ${horizontal.toFixed(3)}% ${vertical.toFixed(3)}% ${horizontal.toFixed(3)}% round ${Math.max(1, 2 * (1 - open)).toFixed(1)}px)`;
    underlayVoid.style.clipPath = clip;
    if (underlayDark) underlayDark.style.clipPath = clip;

    const voidGlow = $(".void-glow", underlayVoid);
    if (voidGlow) voidGlow.style.opacity = String(smoothstep(0.18, 0.6, p) * 0.75);

    if (underlayLight) underlayLight.classList.toggle("is-gone", p > 0.11);
    if (underlayDark) underlayDark.classList.toggle("is-visible", p > 0.38);

    const darkPhase = p > 0.7 ? "open" : p > 0.38 ? "door" : "closed";
    if (underlayDark && underlayDark.dataset.phase !== darkPhase) {
      underlayDark.dataset.phase = darkPhase;
      if (underlayDarkTitle) {
        underlayDarkTitle.textContent = darkPhase === "open" ? "请进。" : "门没有锁。";
      }
      if (underlayDarkText) {
        underlayDarkText.textContent =
          darkPhase === "open" ? "它一直为你开着。" : "它等你，已经等了很久。";
      }
    }

    const inDescent = p > 0.78;
    body.classList.toggle("in-dark", p > 0.12);
    body.classList.toggle("in-descent", inDescent);
    descentHud?.setAttribute("aria-hidden", String(!inDescent));

    if (p > 0.26 && !hasShownAudioPrompt && !sound.enabled && !sound.promptDismissed) {
      hasShownAudioPrompt = true;
      audioPromptEl?.classList.add("is-visible");
      audioPromptEl?.classList.remove("is-hidden");
      audioPromptEl?.setAttribute("aria-hidden", "false");
    }

    if (p > 0.9 && audioPromptEl?.classList.contains("is-visible")) {
      audioPromptEl.classList.remove("is-visible");
      audioPromptEl.classList.add("is-hidden");
      audioPromptEl.setAttribute("aria-hidden", "true");
    }
  }

  function updateWelcome(p) {
    if (!welcome) return;
    welcome.style.setProperty("--p", String(p));

    const doorOpen = smoothstep(0.27, 0.67, p);
    if (doorPanel) doorPanel.style.transform = `rotateY(${-doorOpen * 76}deg)`;
    if (doorLight) doorLight.style.opacity = String(0.16 + doorOpen * 0.84);
    if (doorFigure) {
      doorFigure.style.opacity = String(smoothstep(0.42, 0.68, p));
      doorFigure.style.transform = `translateX(-50%) scale(${(1 + p * 0.16).toFixed(3)})`;
    }
    if (welcomeShadow) {
      welcomeShadow.style.opacity = String(smoothstep(0.72, 0.94, p) * 0.75);
    }
    if (welcomeStage) {
      welcomeStage.style.transform = `scale(${(1 + p * 0.06).toFixed(4)})`;
    }

    if (p < 0.21) {
      transitionCopy(welcomeCopy, 0, "欢迎回家。", "灯还记得你离开时的样子。");
    } else if (p < 0.45) {
      transitionCopy(welcomeCopy, 1, "你比平时晚了 4 分钟。", "它把亮度调回了 72%。");
    } else if (p < 0.7) {
      transitionCopy(welcomeCopy, 2, "不要再往前走了。", "门后没有房间。");
    } else if (p < 0.88) {
      transitionCopy(welcomeCopy, 3, "太迟了。", "它已经听见你的呼吸。");
    } else {
      transitionCopy(welcomeCopy, 4, "它就在门里。", "它从来没有出去过。");
    }
  }

  function updateFeed(p) {
    if (!feed) return;
    feed.style.setProperty("--fp", String(p));
    if (feedScene) {
      feedScene.style.transform = `scale(${(1.02 + p * 0.09).toFixed(4)})`;
    }
    if (feedFigure) {
      feedFigure.style.opacity = String(smoothstep(0.34, 0.5, p) * (1 - smoothstep(0.64, 0.72, p)));
      feedFigure.style.transform = `translateY(${(-6 - p * 20).toFixed(1)}px) scale(${(1 + p * 0.09).toFixed(3)})`;
      feedFigure.style.transformOrigin = "545px 560px";
    }
    if (feedSitting) {
      feedSitting.style.opacity = String(smoothstep(0.64, 0.76, p));
    }
    if (feedTime) {
      const seconds = 4 + Math.floor(p * 55);
      feedTime.textContent = `03:17:${String(seconds).padStart(2, "0")}`;
    }
    if (feedMotion) {
      let motion = "MOTION: NONE";
      if (p > 0.32) motion = "MOTION: DETECTED";
      if (p > 0.56) motion = "MOTION: YOU";
      if (p > 0.78) motion = "MOTION: BEHIND CAMERA";
      feedMotion.textContent = motion;
    }
    if (feedScrub) feedScrub.style.width = `${(18 + p * 78).toFixed(1)}%`;

    if (p > 0.42) {
      feedShell?.classList.remove("is-glitching");
      if (p > 0.44 && p < 0.47) feedShell?.classList.add("is-glitching");
    }
    if (p > 0.73) feedShell?.classList.add("is-glitching");
    if (p > 0.91) feedShell?.classList.add("is-lost");
    else feedShell?.classList.remove("is-lost");

    if (p < 0.2) {
      transitionCopy(feedCopy, 0, "录像\n还在继续。", "这是你离开之后的第六个小时。", "系统记录：无人移动。");
    } else if (p < 0.43) {
      transitionCopy(feedCopy, 1, "03:17，\n灯亮了。", "但没有人碰过开关。", "系统记录：无人移动。");
    } else if (p < 0.66) {
      transitionCopy(feedCopy, 2, "有人\n进来了。", "它站在你平时坐的那把椅子后面。", "系统记录：无人移动。");
    } else if (p < 0.88) {
      transitionCopy(feedCopy, 3, "有人\n坐下了。", "但你没有邀请任何人。", "系统记录：无人移动。");
    } else {
      transitionCopy(feedCopy, 4, "你不在\n录像里。", "那现在看着屏幕的，是谁？", "MOTION: BEHIND CAMERA");
    }
  }

  function updateMessages(p) {
    if (!messages) return;
    messages.style.setProperty("--mp", String(p));
    if (phoneWrap) phoneWrap.style.transform = `translateY(${(-p * 14).toFixed(1)}px) rotate(${(p * 1.2).toFixed(2)}deg)`;

    const thresholds = [0.16, 0.27, 0.38, 0.5, 0.64, 0.79];
    messageNodes.forEach((node, index) => {
      const visible = p >= thresholds[index];
      const wasVisible = node.classList.contains("is-visible");
      node.classList.toggle("is-visible", visible);
      if (visible && !wasVisible) sound.ping();
    });

    if (typing) {
      typing.classList.toggle("is-visible", p > 0.08 && p < thresholds[0]);
    }

    if (phone) phone.classList.toggle("is-camera", p > 0.88);
    messagesThought?.classList.toggle("is-visible", p > 0.9);

    if (p < 0.24) {
      transitionCopy(messagesCopy, 0, "它学会了\n用你的手机。", "你以为是系统故障。", "直到屏幕自己亮了起来。");
    } else if (p < 0.47) {
      transitionCopy(messagesCopy, 1, "它知道你\n到哪里了。", "电梯、门禁、你口袋里的手机。", "都是它的眼睛。");
    } else if (p < 0.7) {
      transitionCopy(messagesCopy, 2, "不要上楼。", "有人在你的门口等了很久。", "它不需要钥匙。");
    } else if (p < 0.86) {
      transitionCopy(messagesCopy, 3, "它就在门口。", "你回头看了吗？", "不要。");
    } else {
      transitionCopy(messagesCopy, 4, "它看见你了。", "现在，它也看见你在看。", "");
    }
  }

  function updateCorridor(p) {
    if (!corridor) return;
    corridor.style.setProperty("--cp", String(p));

    const litCount = Math.floor(clamp((p - 0.08) / 0.46, 0, 1) * sconces.length);
    sconces.forEach((sconce, index) => {
      sconce.classList.toggle("is-on", index < litCount || p > 0.86);
    });

    const figureOpacity = smoothstep(0.22, 0.4, p) * (1 - smoothstep(0.83, 0.91, p));
    if (corridorFigureSvg) {
      corridorFigureSvg.style.opacity = String(figureOpacity);
      const scale =
        0.96 +
        smoothstep(0.24, 0.72, p) * 0.26 +
        smoothstep(0.76, 0.94, p) * 4.6;
      corridorFigureSvg.style.setProperty("--fig-scale", scale.toFixed(3));
    }

    if (corridorApproach) {
      corridorApproach.style.opacity = String(smoothstep(0.82, 0.94, p));
      corridorApproach.style.transform = `translateX(-50%) scale(${(0.7 + smoothstep(0.8, 1, p) * 1.3).toFixed(3)})`;
    }

    corridorFlicker?.classList.toggle("is-flicker", p > 0.8 || (p > 0.48 && p < 0.51));

    if (corridorMeter) corridorMeter.style.width = `${(p * 100).toFixed(1)}%`;
    if (corridorDepth) corridorDepth.textContent = `− ${(1.0 + p * 13.4).toFixed(1)} m`;

    if (p < 0.24) {
      transitionCopy(corridorCopy, 0, "走廊，\n比记忆里长。", "你不记得，尽头有一扇门。", "但门记得你。");
    } else if (p < 0.48) {
      transitionCopy(corridorCopy, 1, "这里的灯，\n一盏一盏亮了。", "不是你开的。", "脚步声从身后传来。");
    } else if (p < 0.7) {
      transitionCopy(corridorCopy, 2, "门后没有\n房间。", "只有你走进去的每一个晚上。", "它们都在等你。");
    } else if (p < 0.88) {
      transitionCopy(corridorCopy, 3, "不要数台阶。", "数到第十三阶时，它就会站在你面前。", "你已经数到十一了。");
    } else {
      transitionCopy(corridorCopy, 4, "你数了。", "它已经到了。", "不要回头。");
    }
  }

  function updateFace(p) {
    if (!face) return;
    const reveal = smoothstep(0.12, 0.68, p);
    const openAmount = smoothstep(0.56, 0.84, p);
    const mouthAmount = smoothstep(0.7, 0.89, p);

    if (faceStage) {
      faceStage.style.setProperty("--face-opacity", (0.025 + reveal * 0.93).toFixed(3));
      faceStage.style.setProperty("--face-blur", `${(5.5 - reveal * 5.3).toFixed(2)}px`);
      faceStage.style.setProperty("--face-scale", `${(0.82 + reveal * 0.24).toFixed(3)}`);
    }
    if (face) {
      face.style.setProperty("--eye-open", openAmount.toFixed(3));
      face.style.setProperty("--mouth-open", mouthAmount.toFixed(3));
    }
    if (faceCopy) faceCopy.style.opacity = String(1 - smoothstep(0.34, 0.53, p) * 0.4);
    if (faceLine) faceLine.style.width = `${(p * 100).toFixed(1)}%`;
    if (faceBlackout) faceBlackout.classList.toggle("is-visible", p > 0.9);

    if (p > 0.8) triggerScare();
  }

  function triggerScare() {
    if (scareTriggered || !jumpscare) return;
    scareTriggered = true;

    audioPromptEl?.classList.remove("is-visible");
    audioPromptEl?.classList.add("is-hidden");
    audioPromptEl?.setAttribute("aria-hidden", "true");
    sound.stinger();
    jumpscare.classList.add("is-active");
    jumpscare.setAttribute("aria-hidden", "false");
    body.classList.add("scare");
    try {
      if (navigator.vibrate && navigator.userActivation?.hasBeenActive) {
        navigator.vibrate([90, 40, 160, 40, 220]);
      }
    } catch {
      /* vibration is optional */
    }

    clearTimeout(scareTimer);
    scareTimer = window.setTimeout(() => {
      jumpscare.classList.remove("is-active");
      jumpscare.setAttribute("aria-hidden", "true");
      body.classList.remove("scare");
      if (faceBlackout) faceBlackout.classList.add("is-visible");
    }, reduceMotion ? 2200 : 1650);
  }

  /* ─────────────────────────── main scroll frame ─────────────────────────── */

  let ticking = false;
  let lastScrollY = -1;

  function updateScroll() {
    ticking = false;
    const y = window.scrollY || window.pageYOffset;
    const viewport = window.innerHeight;

    if (y !== lastScrollY) {
      lastScrollY = y;
    }

    body.classList.toggle("has-scrolled", y > 70);
    header?.classList.toggle("is-scrolled", y > 35);

    const headerProbe = 46;
    const overDarkSection =
      [collectionSection, footerSection].some((section) => {
        if (!section) return false;
        const rect = section.getBoundingClientRect();
        return rect.top <= headerProbe && rect.bottom >= headerProbe;
      });
    body.classList.toggle("header-dark", overDarkSection);

    const totalScroll = Math.max(1, document.documentElement.scrollHeight - viewport);
    const railProgress = clamp(y / totalScroll, 0, 1);
    if (scrollRailFill) scrollRailFill.style.width = `${(railProgress * 100).toFixed(2)}%`;

    marketingEnd = underlayTop || 1;
    const marketingProgress = clamp(y / Math.max(1, marketingEnd - viewport * 0.62), 0, 1);
    setDreadState(marketingProgress);

    if (underlay) {
      const rect = underlay.getBoundingClientRect();
      const rawP = clamp(-rect.top / Math.max(1, underlayDistance), 0, 1);
      updateUnderlay(rawP);
    }

    const chapterData = [
      [welcome, updateWelcome],
      [feed, updateFeed],
      [messages, updateMessages],
      [corridor, updateCorridor],
      [face, updateFace],
    ];

    let depth = 0;
    chapterData.forEach(([section, updater], index) => {
      if (!section) return;
      const rect = section.getBoundingClientRect();
      if (rect.bottom < -viewport * 0.25 || rect.top > viewport * 1.25) {
        return;
      }
      const distance = Math.max(1, section.offsetHeight - viewport);
      const p = clamp(-rect.top / distance, 0, 1);
      updater(p);
      if (rect.top < viewport && rect.bottom > 0) {
        depth = Math.max(depth, (index + 1) / 6 + p / 6);
      }
    });

    sound.setDepth(depth);

    if (aftermath) {
      const rect = aftermath.getBoundingClientRect();
      if (rect.top < viewport && !body.classList.contains("in-descent")) {
        body.classList.add("in-descent");
      }
    }

    if (!scareTriggered && face) {
      const faceRect = face.getBoundingClientRect();
      if (faceRect.bottom < viewport * 0.72) triggerScare();
    }
  }

  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateScroll);
  }

  function measure() {
    underlayTop = underlay ? underlay.offsetTop : document.body.scrollHeight;
    underlayDistance = underlay ? Math.max(1, underlay.offsetHeight - window.innerHeight) : 1;
    requestUpdate();
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) setMenu(false);
    window.clearTimeout(window.__moriResize);
    window.__moriResize = window.setTimeout(measure, 120);
  });
  window.addEventListener("orientationchange", () => {
    window.setTimeout(measure, 260);
  });

  /* ─────────────────────────── exit / restart ─────────────────────────── */

  $("#exitExperience")?.addEventListener("click", () => {
    scareTriggered = false;
    jumpscare?.classList.remove("is-active");
    jumpscare?.setAttribute("aria-hidden", "true");
    body.classList.remove("scare", "in-dark", "in-descent", "wrong-text", "dread-faint", "dread-mild", "dread-deep", "dread-final");
    if (faceBlackout) faceBlackout.classList.remove("is-visible");
    if (sound.enabled) sound.disable();
    setMenu(false);
    docEl.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    window.setTimeout(() => {
      docEl.style.scrollBehavior = "";
    }, 30);
  });

  $("#restart")?.addEventListener("click", () => {
    window.scrollTo(0, 0);
    window.location.reload();
  });

  /* ─────────────────────────── initialise ─────────────────────────── */

  function init() {
    measure();
    requestUpdate();

    window.setTimeout(() => body.classList.add("is-ready"), 60);

    // The sound control only appears once the visitor has begun to move.
    window.setTimeout(() => {
      if (window.scrollY > 40) body.classList.add("has-scrolled");
    }, 900);

    const params = new URLSearchParams(window.location.search);
    const debugScene = params.get("scene");
    const debugProgress = Number.parseFloat(params.get("p") || "0");
    const debugScroll = Number.parseFloat(params.get("scroll") || "");

    if (debugScene) {
      const target = document.getElementById(debugScene);
      if (target) {
        window.setTimeout(() => {
          docEl.style.scrollBehavior = "auto";
          const distance = Math.max(0, target.offsetHeight - window.innerHeight);
          window.scrollTo(0, target.offsetTop + distance * clamp(debugProgress || 0, 0, 1));
          measure();
        }, 160);
        return;
      }
    }

    if (!Number.isNaN(debugScroll)) {
      window.setTimeout(() => {
        docEl.style.scrollBehavior = "auto";
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, max * clamp(debugScroll, 0, 1));
        measure();
      }, 160);
      return;
    }

    const hash = window.location.hash;
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        window.setTimeout(() => {
          target.scrollIntoView({ behavior: "auto", block: "start" });
          measure();
        }, 30);
      }
    } else {
      window.scrollTo(0, 0);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  window.addEventListener("load", () => {
    measure();
    requestUpdate();
  });
})();
