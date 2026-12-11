/**
 * ============================================================================
 * MOTION, 3D INTERACTIONS & UI ORCHESTRATION
 * ============================================================================
 */

(function () {
  const data = window.PORTFOLIO_DATA;
  if (!data) return;

  // ---------- Subtle Optional WebAudio Synth FX ----------
  let soundEnabled = false;
  let audioCtx = null;

  function playSynthTone(freq = 520, duration = 0.055, vol = 0.03) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  // ---------- Populate Content from PORTFOLIO_DATA ----------
  function populateDOM() {
    // Brand & Profile
    document.querySelectorAll("[data-brand]").forEach((el) => {
      el.textContent = data.profile.brand;
    });

    const statusText = document.getElementById("hero-availability");
    if (statusText) statusText.textContent = data.profile.availability;

    const heroTitleEl = document.getElementById("hero-title");
    if (heroTitleEl) {
      heroTitleEl.innerHTML = data.profile.heroTitleLines
        .map((line, idx) => {
          const innerClass = idx === 1 ? "line-inner gradient-word" : "line-inner";
          return `<span class="line"><span class="${innerClass}">${line}</span></span>`;
        })
        .join("");
    }

    const heroDesc = document.getElementById("hero-desc");
    if (heroDesc) heroDesc.textContent = data.profile.heroSubtitle;

    const locText = document.getElementById("location-text");
    if (locText) locText.textContent = data.profile.location;

    const emailDisplay = document.getElementById("email-display");
    if (emailDisplay) emailDisplay.textContent = data.profile.email;

    // Marquee
    const marqueeTrack = document.getElementById("marquee-track");
    if (marqueeTrack) {
      const items = [...data.marqueeItems, ...data.marqueeItems];
      marqueeTrack.innerHTML = items
        .map(
          (item) =>
            `<span class="marquee-item">${item}<span class="marquee-star">✦</span></span>`
        )
        .join("");
    }

    // Stats
    const statsGrid = document.getElementById("stats-grid");
    if (statsGrid) {
      statsGrid.innerHTML = data.stats
        .map(
          (s) => `
          <div class="stat-item">
            <div class="stat-number" data-count="${s.value}" data-suffix="${s.suffix}">0${s.suffix}</div>
            <div class="stat-label">${s.label}</div>
          </div>`
        )
        .join("");
    }

    // Projects
    const projectsGrid = document.getElementById("projects-grid");
    if (projectsGrid) {
      projectsGrid.innerHTML = data.projects
        .map(
          (proj) => `
          <article class="project-card tilt-3d" data-category="${proj.category}" data-project-id="${proj.id}" data-cursor-label="VIEW">
            <div class="project-visual">
              <canvas class="project-canvas" data-visual="${proj.visualType}" data-accent="${proj.accent}" data-accent2="${proj.accentSecondary}"></canvas>
              <span class="project-cat-badge">${proj.categoryLabel}</span>
              <span class="project-year-badge">${proj.year}</span>
            </div>
            <div class="project-body">
              <div class="project-title-row">
                <h3 class="project-title">${proj.title}</h3>
                <span class="project-arrow" aria-hidden="true">↗</span>
              </div>
              <p class="project-summary">${proj.summary}</p>
              <div class="tech-tags">
                ${proj.tech.map((t) => `<span class="tech-tag">${t}</span>`).join("")}
              </div>
            </div>
          </article>`
        )
        .join("");
    }

    // Capabilities
    const capList = document.getElementById("capabilities-list");
    if (capList) {
      capList.innerHTML = data.capabilities
        .map(
          (cap) => `
          <div class="capability-card tilt-3d">
            <span class="cap-num">${cap.number}</span>
            <div>
              <h4>${cap.title}</h4>
              <p>${cap.desc}</p>
              <div class="tech-tags">
                ${cap.tags.map((t) => `<span class="tech-tag">${t}</span>`).join("")}
              </div>
            </div>
          </div>`
        )
        .join("");
    }

    // Experience
    const timelineItems = document.getElementById("timeline-items");
    if (timelineItems) {
      timelineItems.innerHTML = data.experience
        .map(
          (exp) => `
          <div class="timeline-item tilt-3d">
            <div class="timeline-meta">
              <span class="timeline-period">${exp.period}</span>
              <span class="timeline-company">${exp.company}</span>
            </div>
            <h4>${exp.role}</h4>
            <p>${exp.detail}</p>
          </div>`
        )
        .join("");
    }

    // Socials
    const socialsRow = document.getElementById("socials-row");
    if (socialsRow) {
      socialsRow.innerHTML = data.profile.socials
        .map(
          (s) =>
            `<a class="social-pill" href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label} ↗</a>`
        )
        .join("");
    }
  }

  // ---------- Animated Procedural 3D-Style Project Artworks ----------
  const projectAnimators = [];
  function initProjectCanvases(root = document) {
    const canvases = root.querySelectorAll(".project-canvas");
    canvases.forEach((cvs) => {
      const ctx = cvs.getContext("2d");
      if (!ctx) return;

      function resizeCanvas() {
        const rect = cvs.parentElement.getBoundingClientRect();
        cvs.width = Math.max(300, Math.floor(rect.width));
        cvs.height = Math.max(200, Math.floor(rect.height));
      }
      resizeCanvas();
      window.addEventListener("resize", resizeCanvas);

      let phase = Math.random() * 10;
      let hovered = false;
      cvs.parentElement.addEventListener("mouseenter", () => (hovered = true));
      cvs.parentElement.addEventListener("mouseleave", () => (hovered = false));

      function draw() {
        const type = cvs.dataset.visual || "orbital";
        const accent = cvs.dataset.accent || "#00f0ff";
        const accent2 = cvs.dataset.accent2 || "#8b5cf6";
        const w = cvs.width;
        const h = cvs.height;
        phase += hovered ? 0.045 : 0.018;

        // Deep gradient backdrop
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.75);
        bg.addColorStop(0, "rgba(22, 26, 48, 1)");
        bg.addColorStop(1, "rgba(6, 7, 14, 1)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Subtle perspective grid floor
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1;
        for (let i = -6; i <= 6; i++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * 26, h * 0.55);
          ctx.lineTo(w * 0.5 + i * 75, h);
          ctx.stroke();
        }

        const cx = w * 0.5;
        const cy = h * 0.48;

        if (type === "orbital") {
          for (let r = 1; r <= 4; r++) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(phase * (r % 2 === 0 ? 0.6 : -0.5) + r * 0.6);
            ctx.scale(1, 0.42 + r * 0.1);
            ctx.beginPath();
            ctx.arc(0, 0, 26 + r * 20, 0, Math.PI * 2);
            ctx.strokeStyle = r % 2 === 0 ? accent : accent2;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
          const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
          glow.addColorStop(0, "#ffffff");
          glow.addColorStop(0.35, accent);
          glow.addColorStop(1, "transparent");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 44, 0, Math.PI * 2);
          ctx.fill();
        } else if (type === "waveform") {
          for (let layer = 0; layer < 3; layer++) {
            ctx.beginPath();
            for (let x = 0; x <= w; x += 6) {
              const y =
                cy +
                Math.sin(x * 0.024 + phase + layer * 1.1) * (26 + layer * 10) *
                  Math.cos(x * 0.01 - phase * 0.5);
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = layer === 1 ? accent : accent2;
            ctx.lineWidth = layer === 1 ? 2.6 : 1.4;
            ctx.stroke();
          }
        } else if (type === "grid") {
          ctx.save();
          ctx.translate(cx, cy);
          for (let i = 0; i < 6; i++) {
            const angle = phase * 0.5 + (i * Math.PI) / 3;
            const rx = Math.cos(angle) * 68;
            const ry = Math.sin(angle) * 26;
            ctx.strokeStyle = i % 2 === 0 ? accent : accent2;
            ctx.lineWidth = 1.8;
            ctx.strokeRect(rx - 30, ry - 30, 60, 60);
          }
          ctx.restore();
        } else {
          // Prism 3D rotating polyhedron
          const pts = [];
          const count = 7;
          for (let i = 0; i < count; i++) {
            const a = phase + (i * Math.PI * 2) / count;
            pts.push({
              x: cx + Math.cos(a) * 66,
              y: cy + Math.sin(a * 1.3) * 44
            });
          }
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.8;
          for (let i = 0; i < count; i++) {
            for (let j = i + 1; j < count; j++) {
              ctx.beginPath();
              ctx.moveTo(pts[i].x, pts[i].y);
              ctx.lineTo(pts[j].x, pts[j].y);
              ctx.globalAlpha = 0.35;
              ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
          pts.forEach((p) => {
            ctx.fillStyle = accent2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      projectAnimators.push({ draw, resizeCanvas });
    });
  }

  function animateProjectCanvases() {
    projectAnimators.forEach((item) => item.draw());
    requestAnimationFrame(animateProjectCanvases);
  }

  // ---------- 3D Interactive Fibonacci Skill Sphere ----------
  function initSkillSphere() {
    const stage = document.getElementById("skill-orb-stage");
    if (!stage) return;

    const skills = data.skills3D;
    const nodes = [];
    const radius = Math.min(stage.clientWidth, stage.clientHeight) * 0.36;

    // Fibonacci sphere distribution
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    skills.forEach((label, i) => {
      const y = 1 - (i / (skills.length - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;

      const el = document.createElement("span");
      el.className = "skill-node";
      el.textContent = label;
      stage.appendChild(el);

      nodes.push({
        el,
        x: Math.cos(theta) * r * radius,
        y: y * radius,
        z: Math.sin(theta) * r * radius
      });
    });

    let rotX = 0.004;
    let rotY = 0.008;

    stage.addEventListener("pointermove", (e) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      rotY = nx * 0.045;
      rotX = -ny * 0.045;
    });

    stage.addEventListener("pointerleave", () => {
      rotX = 0.004;
      rotY = 0.008;
    });

    function renderSphere() {
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);

      nodes.forEach((n) => {
        // Rotate Y
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.z * cosY + n.x * sinY;
        // Rotate X
        const y2 = n.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + n.y * sinX;

        n.x = x1;
        n.y = y2;
        n.z = z2;

        const perspective = 340 / (340 - n.z);
        const opacity = Math.max(0.22, Math.min(1, (n.z + radius) / (2 * radius) + 0.25));
        n.el.style.transform = `translate3d(${n.x}px, ${n.y}px, 0) translate(-50%, -50%) scale(${perspective.toFixed(3)})`;
        n.el.style.opacity = opacity.toFixed(2);
        n.el.style.zIndex = Math.round(n.z + radius);
      });

      requestAnimationFrame(renderSphere);
    }

    renderSphere();
  }

  // ---------- 3D Tilt Cards + Cursor Glare ----------
  function initTilt3D() {
    if (window.matchMedia("(hover: none)").matches) return;

    document.querySelectorAll(".tilt-3d").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const px = x / rect.width;
        const py = y / rect.height;

        const rotateY = (px - 0.5) * 14;
        const rotateX = (0.5 - py) * 14;

        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        card.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`;
      });

      card.addEventListener("pointerleave", () => {
        card.style.transform = "rotateX(0deg) rotateY(0deg) translateZ(0px)";
      });
    });
  }

  // ---------- Custom Magnetic Cursor ----------
  function initCursor() {
    const dot = document.querySelector(".cursor-dot");
    const ring = document.querySelector(".cursor-ring");
    const labelEl = document.querySelector(".cursor-label");
    if (!dot || !ring) return;

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;

    window.addEventListener("pointermove", (e) => {
      mx = e.clientX;
      my = e.clientY;
      dot.style.left = `${mx}px`;
      dot.style.top = `${my}px`;
    });

    function follow() {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.left = `${rx}px`;
      ring.style.top = `${ry}px`;
      requestAnimationFrame(follow);
    }
    follow();

    document.querySelectorAll("a, button, .filter-pill, .skill-node").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        document.body.classList.add("cursor-hover");
        playSynthTone(640, 0.04, 0.015);
      });
      el.addEventListener("mouseleave", () => {
        document.body.classList.remove("cursor-hover");
      });
    });

    document.querySelectorAll("[data-cursor-label]").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        if (labelEl) labelEl.textContent = el.dataset.cursorLabel;
        document.body.classList.add("cursor-label-active");
        playSynthTone(540, 0.05, 0.02);
      });
      el.addEventListener("mouseleave", () => {
        document.body.classList.remove("cursor-label-active");
      });
    });

    // Magnetic buttons
    document.querySelectorAll(".magnetic").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.25;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.25;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  // ---------- Filters & Case Study Modal ----------
  function initWorkInteractions() {
    const filterBtns = document.querySelectorAll(".filter-pill");
    const cards = document.querySelectorAll(".project-card");

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        playSynthTone(760, 0.06, 0.025);
        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const filter = btn.dataset.filter;

        cards.forEach((card) => {
          const match = filter === "all" || card.dataset.category === filter;
          card.classList.toggle("is-hidden", !match);
        });
        if (window.triggerScenePulse) window.triggerScenePulse();
      });
    });

    // Modal
    const backdrop = document.getElementById("project-modal");
    const closeBtn = document.getElementById("modal-close");
    if (!backdrop) return;

    function openModal(proj) {
      document.getElementById("modal-cat").textContent = `${proj.categoryLabel} • ${proj.year}`;
      document.getElementById("modal-title").textContent = proj.title;
      document.getElementById("modal-desc").textContent = proj.description;
      document.getElementById("modal-metrics").innerHTML = proj.metrics
        .map((m) => `<span class="modal-metric-pill">${m}</span>`)
        .join("");
      document.getElementById("modal-tech").innerHTML = proj.tech
        .map((t) => `<span class="tech-tag">${t}</span>`)
        .join("");

      const modalCvs = document.getElementById("modal-canvas");
      if (modalCvs) {
        modalCvs.dataset.visual = proj.visualType;
        modalCvs.dataset.accent = proj.accent;
        modalCvs.dataset.accent2 = proj.accentSecondary;
        const parent = modalCvs.parentElement;
        modalCvs.width = parent.clientWidth || 640;
        modalCvs.height = 220;
      }

      backdrop.classList.add("open");
      playSynthTone(880, 0.08, 0.03);
      if (window.triggerScenePulse) window.triggerScenePulse();
    }

    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const proj = data.projects.find((p) => p.id === card.dataset.projectId);
        if (proj) openModal(proj);
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => backdrop.classList.remove("open"));
    }
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") backdrop.classList.remove("open");
    });
  }

  // ---------- Contact, Copy Email, Sound & Mobile Nav ----------
  function initUIControls() {
    // Sound toggle
    const soundBtn = document.getElementById("sound-toggle");
    if (soundBtn) {
      soundBtn.addEventListener("click", () => {
        soundEnabled = !soundEnabled;
        soundBtn.classList.toggle("is-on", soundEnabled);
        soundBtn.setAttribute("aria-pressed", String(soundEnabled));
        if (soundEnabled) playSynthTone(680, 0.08, 0.03);
      });
    }

    // Mobile drawer
    const menuBtn = document.getElementById("mobile-menu-btn");
    const drawer = document.getElementById("mobile-drawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", () => drawer.classList.toggle("open"));
      drawer.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => drawer.classList.remove("open"));
      });
    }

    // Email copy toast
    const copyBtn = document.getElementById("copy-email-btn");
    const toast = document.getElementById("toast");
    function showToast(msg) {
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 2600);
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(data.profile.email).catch(() => {});
        }
        playSynthTone(920, 0.08, 0.03);
        showToast(`Copied: ${data.profile.email}`);
      });
    }

    // Contact form
    const form = document.getElementById("contact-form");
    const feedback = document.getElementById("form-feedback");
    if (form && feedback) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameInput = document.getElementById("contact-name");
        const nameVal = nameInput ? nameInput.value.trim() : "Friend";
        playSynthTone(980, 0.1, 0.035);
        if (window.triggerScenePulse) window.triggerScenePulse();
        feedback.textContent = `✓ Shukriya ${nameVal || "Dost"}! Aapka message receive ho gaya hai — jaldi reply milega.`;
        showToast("Message sent to Aarav.3D!");
        form.reset();
      });
    }
  }

  // ---------- Smooth Scroll (Lenis) + GSAP Choreography ----------
  function initScrollAndMotion() {
    const navbar = document.getElementById("navbar");
    const progressBar = document.getElementById("scroll-progress");

    let lenis = null;
    if (typeof Lenis !== "undefined") {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true
      });

      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }

    // Smooth anchor navigation
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (e) => {
        const targetId = anchor.getAttribute("href");
        if (!targetId || targetId === "#") return;
        const targetEl = document.querySelector(targetId);
        if (!targetEl) return;
        e.preventDefault();
        if (lenis) {
          lenis.scrollTo(targetEl, { offset: -20 });
        } else {
          targetEl.scrollIntoView({ behavior: "smooth" });
        }
      });
    });

    // Global scroll listener for 3D scene & progress bar
    function updateScrollState() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? scrollTop / docHeight : 0;

      if (progressBar) progressBar.style.width = `${(progress * 100).toFixed(2)}%`;
      if (navbar) navbar.classList.toggle("scrolled", scrollTop > 40);
      if (window.setSceneScrollProgress) window.setSceneScrollProgress(progress);
    }

    window.addEventListener("scroll", updateScrollState, { passive: true });
    updateScrollState();

    // GSAP + ScrollTrigger Animations
    if (typeof gsap !== "undefined") {
      if (typeof ScrollTrigger !== "undefined") {
        gsap.registerPlugin(ScrollTrigger);
      }

      // Hero Entrance
      gsap.from(".hero-title .line-inner", {
        y: 110,
        opacity: 0,
        duration: 1.05,
        stagger: 0.12,
        ease: "power4.out",
        delay: 0.55
      });

      gsap.from(".hero-status, .hero-desc, .hero-ctas, .hero-hud .hud-badge", {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.1,
        ease: "power3.out",
        delay: 0.75
      });

      if (typeof ScrollTrigger !== "undefined") {
        // Section reveal cards
        gsap.utils.toArray(".bento-card, .project-card, .capability-card, .timeline-item, .contact-card").forEach((el) => {
          gsap.from(el, {
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              once: true
            },
            y: 36,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out"
          });
        });

        // Timeline vertical progress rail
        const timelineProgress = document.getElementById("timeline-progress");
        if (timelineProgress) {
          gsap.to(timelineProgress, {
            height: "100%",
            ease: "none",
            scrollTrigger: {
              trigger: ".timeline",
              start: "top 75%",
              end: "bottom 65%",
              scrub: 0.6
            }
          });
        }

        // Animated counters
        document.querySelectorAll(".stat-number[data-count]").forEach((numEl) => {
          const target = Number(numEl.dataset.count || 0);
          const suffix = numEl.dataset.suffix || "";
          const counter = { val: 0 };
          gsap.to(counter, {
            val: target,
            duration: 1.6,
            ease: "power2.out",
            scrollTrigger: {
              trigger: numEl,
              start: "top 88%",
              once: true
            },
            onUpdate: () => {
              numEl.textContent = `${Math.round(counter.val)}${suffix}`;
            }
          });
        });
      }
    } else {
      // Fallback IntersectionObserver counters if GSAP CDN isn't loaded
      document.querySelectorAll(".stat-number[data-count]").forEach((numEl) => {
        numEl.textContent = `${numEl.dataset.count}${numEl.dataset.suffix || ""}`;
      });
    }
  }

  // ---------- Preloader Curtain ----------
  function runPreloader() {
    const preloader = document.getElementById("preloader");
    const bar = document.getElementById("preloader-bar");
    const pct = document.getElementById("preloader-pct");
    if (!preloader) return;

    let progress = 0;
    const timer = setInterval(() => {
      progress += Math.floor(Math.random() * 18) + 12;
      if (progress >= 100) {
        progress = 100;
        clearInterval(timer);
        if (bar) bar.style.width = "100%";
        if (pct) pct.textContent = "100%";
        setTimeout(() => {
          preloader.classList.add("is-done");
        }, 240);
      } else {
        if (bar) bar.style.width = `${progress}%`;
        if (pct) pct.textContent = `${progress}%`;
      }
    }, 55);
  }

  // ---------- Boot Sequence ----------
  populateDOM();
  initProjectCanvases();
  animateProjectCanvases();
  initSkillSphere();
  initTilt3D();
  initCursor();
  initWorkInteractions();
  initUIControls();
  initScrollAndMotion();
  runPreloader();
})();
