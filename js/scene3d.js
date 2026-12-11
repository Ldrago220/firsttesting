/**
 * ============================================================================
 * 3D SOLAR SYSTEM & DEEP SPACE WEBGL ENGINE (Three.js + GLSL Solar Core)
 * ============================================================================
 * Features:
 * - Animated GLSL Solar Plasma Sun + additive Corona Glow + PointLight
 * - 7 Orbiting 3D Planets (Mercury, Venus, Earth+Moon, Mars, Jupiter, Saturn+Rings, Neptune)
 * - Procedural canvas planet textures (Earth continents, Jupiter bands, Saturn rings)
 * - 3D Asteroid Belt (420 particles) + 2,800 Milky Way starfield particles
 * - Interactive drag-to-orbit + scroll-linked cosmic camera flythrough
 * - Graceful Canvas2D Solar System fallback if WebGL/CDN is unavailable
 */

(function () {
  const canvas = document.getElementById("webgl-canvas");
  if (!canvas) return;

  const state = {
    mouseX: 0,
    mouseY: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    scrollProgress: 0,
    dragRotX: 0.34,
    dragRotY: -0.22,
    velX: 0,
    velY: 0,
    isDragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    pulse: 0
  };

  window.setSceneScrollProgress = function (p) {
    state.scrollProgress = Math.max(0, Math.min(1, p));
  };

  window.triggerScenePulse = function () {
    state.pulse = 1.0;
  };

  window.addEventListener("pointermove", (e) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -(e.clientY / window.innerHeight) * 2 + 1;
    state.targetMouseX = nx;
    state.targetMouseY = ny;

    if (state.isDragging) {
      const dx = e.clientX - state.lastPointerX;
      const dy = e.clientY - state.lastPointerY;
      state.velY = dx * 0.0055;
      state.velX = dy * 0.0055;
      state.dragRotY += state.velY;
      state.dragRotX = Math.max(-1.1, Math.min(1.25, state.dragRotX + state.velX));
      state.lastPointerX = e.clientX;
      state.lastPointerY = e.clientY;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    state.isDragging = true;
    state.lastPointerX = e.clientX;
    state.lastPointerY = e.clientY;
  });

  window.addEventListener("pointerup", () => {
    state.isDragging = false;
  });

  if (typeof THREE === "undefined") {
    initSolarFallback2D(canvas, state);
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
  } catch (err) {
    initSolarFallback2D(canvas, state);
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    46,
    window.innerWidth / window.innerHeight,
    0.1,
    180
  );
  camera.position.set(0, 0.8, 10.6);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  // Cosmic lighting: soft starlight ambient + strong Sun light
  const ambientLight = new THREE.AmbientLight(0x47557a, 0.72);
  scene.add(ambientLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-8, 6, -6);
  scene.add(rimLight);

  // Solar System Master Group
  const solarGroup = new THREE.Group();
  solarGroup.position.set(window.innerWidth > 960 ? 2.75 : 0, 0.1, 0);
  scene.add(solarGroup);

  const sunLight = new THREE.PointLight(0xffd27d, 3.2, 45, 1.3);
  sunLight.position.set(0, 0, 0);
  solarGroup.add(sunLight);

  // ---------- 1. Custom GLSL Animated Sun ----------
  const sunUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 }
  };

  const sunVertex = `
    uniform float uTime;
    uniform float uPulse;
    varying vec3 vNormal;
    varying vec3 vPos;
    varying vec3 vViewDir;

    void main() {
      vPos = position;
      float ripple = sin(position.x * 5.0 + uTime * 2.2) * cos(position.y * 5.0 - uTime * 1.8) * 0.028;
      vec3 displaced = position + normal * (ripple + uPulse * 0.08);
      vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
      vViewDir = normalize(-mvPosition.xyz);
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const sunFragment = `
    uniform float uTime;
    uniform float uPulse;
    varying vec3 vNormal;
    varying vec3 vPos;
    varying vec3 vViewDir;

    float solarNoise(vec3 p) {
      float n = sin(p.x * 4.2 + uTime * 1.3) * cos(p.y * 4.5 - uTime * 1.1) * sin(p.z * 4.0 + uTime * 0.9);
      n += 0.5 * sin(p.y * 8.5 + p.z * 7.2 - uTime * 2.1);
      n += 0.25 * cos(p.x * 13.0 - p.y * 11.0 + uTime * 2.7);
      return n * 0.5 + 0.5;
    }

    void main() {
      float n = solarNoise(vPos);
      float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.1);

      vec3 deepFlare = vec3(0.95, 0.28, 0.05);
      vec3 brightGold = vec3(1.0, 0.74, 0.14);
      vec3 hotCore = vec3(1.0, 0.96, 0.78);

      vec3 color = mix(deepFlare, brightGold, smoothstep(0.2, 0.72, n));
      color = mix(color, hotCore, smoothstep(0.68, 0.98, n) + fresnel * 0.45);
      color += vec3(1.0, 0.82, 0.35) * (fresnel * 0.7 + uPulse * 0.55);

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const sunGeo = new THREE.SphereGeometry(1.08, 48, 48);
  const sunMat = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    vertexShader: sunVertex,
    fragmentShader: sunFragment
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  solarGroup.add(sunMesh);

  // Sun Soft Corona Sprite
  const coronaTex = createGlowTexture("rgba(255, 224, 120, 1)", "rgba(255, 115, 29, 0.45)", "rgba(255, 80, 0, 0)");
  const coronaMat = new THREE.SpriteMaterial({
    map: coronaTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sunCorona = new THREE.Sprite(coronaMat);
  sunCorona.scale.set(4.5, 4.5, 1);
  solarGroup.add(sunCorona);

  // ---------- 2. Procedural Planet Texture Generators ----------
  function createGlowTexture(c1, c2, c3) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.35, c2);
    grad.addColorStop(1, c3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function createEarthTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0b3b75";
    ctx.fillRect(0, 0, 256, 128);

    // Continents
    const patches = [
      [42, 46, 28, 22, "#2f9e66"],
      [115, 36, 36, 28, "#3aa76d"],
      [148, 68, 22, 26, "#42b878"],
      [205, 58, 26, 20, "#2f9e66"],
      [75, 82, 18, 20, "#3aa76d"]
    ];
    patches.forEach(([x, y, rx, ry, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cloud wisps
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.ellipse(
        (i * 37) % 256,
        15 + ((i * 23) % 96),
        18 + (i % 12),
        4,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  function createBandedTexture(palette) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    const step = 128 / palette.length;
    palette.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * step, 256, step + 2);
    });
    // Subtle storm oval
    ctx.fillStyle = "rgba(217, 95, 52, 0.55)";
    ctx.beginPath();
    ctx.ellipse(155, 78, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    return new THREE.CanvasTexture(c);
  }

  // ---------- 3. Orbiting Planets ----------
  const planetDefs = [
    {
      name: "Mercury",
      orbit: 1.72,
      size: 0.11,
      speed: 1.45,
      angle: 0.5,
      color: 0xa8a29e,
      roughness: 0.9
    },
    {
      name: "Venus",
      orbit: 2.25,
      size: 0.17,
      speed: 1.05,
      angle: 2.2,
      color: 0xf59e0b,
      roughness: 0.65,
      emissive: 0x451a03
    },
    {
      name: "Earth",
      orbit: 2.92,
      size: 0.21,
      speed: 0.82,
      angle: 4.0,
      map: createEarthTexture(),
      roughness: 0.55,
      hasMoon: true,
      hasAtmo: true
    },
    {
      name: "Mars",
      orbit: 3.55,
      size: 0.15,
      speed: 0.64,
      angle: 1.1,
      color: 0xe05a36,
      roughness: 0.85,
      emissive: 0x2b0b04
    },
    {
      name: "Jupiter",
      orbit: 4.65,
      size: 0.42,
      speed: 0.38,
      angle: 3.1,
      map: createBandedTexture(["#d6b38c", "#b87f52", "#ead4b4", "#c98e5b", "#9e623a", "#e4c9a8"]),
      roughness: 0.6
    },
    {
      name: "Saturn",
      orbit: 5.85,
      size: 0.35,
      speed: 0.28,
      angle: 5.3,
      map: createBandedTexture(["#f3deab", "#d6b576", "#f8ecc8", "#c8a363", "#e7cd95"]),
      roughness: 0.62,
      hasRings: true
    },
    {
      name: "Neptune",
      orbit: 6.85,
      size: 0.26,
      speed: 0.2,
      angle: 0.85,
      color: 0x38bdf8,
      roughness: 0.45,
      emissive: 0x082f49
    }
  ];

  const planets = [];

  planetDefs.forEach((def) => {
    // Orbit track ring
    const ringPts = [];
    const segs = 128;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * def.orbit, 0, Math.sin(a) * def.orbit));
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const orbitMat = new THREE.LineBasicMaterial({
      color: def.name === "Earth" ? 0x38bdf8 : 0xffffff,
      transparent: true,
      opacity: def.name === "Earth" ? 0.24 : 0.11
    });
    const orbitLine = new THREE.LineLoop(orbitGeo, orbitMat);
    solarGroup.add(orbitLine);

    // Planet Pivot & Mesh
    const pivot = new THREE.Group();
    pivot.rotation.y = def.angle;
    solarGroup.add(pivot);

    const pGeo = new THREE.SphereGeometry(def.size, 32, 32);
    const pMat = new THREE.MeshStandardMaterial({
      color: def.map ? 0xffffff : def.color,
      map: def.map || null,
      roughness: def.roughness,
      metalness: 0.08,
      emissive: def.emissive || 0x000000,
      emissiveIntensity: 0.35
    });
    const pMesh = new THREE.Mesh(pGeo, pMat);
    pMesh.position.set(def.orbit, 0, 0);
    pivot.add(pMesh);

    // Earth atmosphere + Moon
    let moonPivot = null;
    if (def.hasAtmo) {
      const atmoGeo = new THREE.SphereGeometry(def.size * 1.12, 24, 24);
      const atmoMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending
      });
      pMesh.add(new THREE.Mesh(atmoGeo, atmoMat));
    }

    if (def.hasMoon) {
      moonPivot = new THREE.Group();
      const moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
      );
      moonMesh.position.set(0.4, 0.04, 0);
      moonPivot.add(moonMesh);
      pMesh.add(moonPivot);
    }

    // Saturn Rings
    if (def.hasRings) {
      const rGeo = new THREE.RingGeometry(def.size * 1.38, def.size * 2.25, 64);
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.58
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.x = Math.PI * 0.44;
      rMesh.rotation.y = 0.24;
      pMesh.add(rMesh);
    }

    planets.push({ pivot, mesh: pMesh, moonPivot, speed: def.speed });
  });

  // ---------- 4. 3D Asteroid Belt (Between Mars & Jupiter) ----------
  const asteroidCount = 420;
  const astPos = new Float32Array(asteroidCount * 3);
  const astColors = new Float32Array(asteroidCount * 3);
  const cRock1 = new THREE.Color(0x94a3b8);
  const cRock2 = new THREE.Color(0xd97706);

  for (let i = 0; i < asteroidCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.92 + Math.random() * 0.42;
    astPos[i * 3] = Math.cos(a) * r;
    astPos[i * 3 + 1] = (Math.random() - 0.5) * 0.18;
    astPos[i * 3 + 2] = Math.sin(a) * r;

    const c = i % 3 === 0 ? cRock2 : cRock1;
    astColors[i * 3] = c.r;
    astColors[i * 3 + 1] = c.g;
    astColors[i * 3 + 2] = c.b;
  }

  const astGeo = new THREE.BufferGeometry();
  astGeo.setAttribute("position", new THREE.BufferAttribute(astPos, 3));
  astGeo.setAttribute("color", new THREE.BufferAttribute(astColors, 3));
  const astBelt = new THREE.Points(
    astGeo,
    new THREE.PointsMaterial({
      size: 0.042,
      vertexColors: true,
      transparent: true,
      opacity: 0.72
    })
  );
  solarGroup.add(astBelt);

  // ---------- 5. Deep Space Milky Way Starfield (2,800 Stars) ----------
  const starCount = 2800;
  const starPos = new Float32Array(starCount * 3);
  const starCols = new Float32Array(starCount * 3);
  const starPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xfef08a),
    new THREE.Color(0xc4b5fd)
  ];

  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 60;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 44;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 48 - 10;

    const c = starPalette[i % starPalette.length];
    starCols[i * 3] = c.r;
    starCols[i * 3 + 1] = c.g;
    starCols[i * 3 + 2] = c.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starCols, 3));

  const starField = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 0.065,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  scene.add(starField);

  function handleResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }
  window.addEventListener("resize", handleResize);

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    state.mouseX += (state.targetMouseX - state.mouseX) * 0.06;
    state.mouseY += (state.targetMouseY - state.mouseY) * 0.06;
    state.pulse *= 0.93;

    if (!state.isDragging) {
      state.velX *= 0.94;
      state.velY *= 0.94;
      state.dragRotX = Math.max(-1.1, Math.min(1.25, state.dragRotX + state.velX));
      state.dragRotY += state.velY;
    }

    sunUniforms.uTime.value = elapsed;
    sunUniforms.uPulse.value = state.pulse;
    sunMesh.rotation.y += dt * 0.2;

    const coronaScale = 4.5 + Math.sin(elapsed * 2.2) * 0.22 + state.pulse * 1.4;
    sunCorona.scale.set(coronaScale, coronaScale, 1);

    // Orbiting planets
    planets.forEach((p) => {
      p.pivot.rotation.y += dt * p.speed * 0.35;
      p.mesh.rotation.y += dt * 0.7;
      if (p.moonPivot) p.moonPivot.rotation.y += dt * 1.8;
    });

    astBelt.rotation.y += dt * 0.08;

    // Scroll choreography across the Solar System
    const p = state.scrollProgress;
    const isDesktop = window.innerWidth > 960;
    const heroX = isDesktop ? 2.75 : 0;
    const targetX =
      p < 0.25
        ? heroX * (1 - p / 0.25) - (isDesktop ? (p / 0.25) * 1.6 : 0)
        : isDesktop
        ? -1.6 + Math.sin(p * Math.PI * 2) * 1.8
        : 0;

    solarGroup.position.x += (targetX - solarGroup.position.x) * 0.05;
    solarGroup.position.y = Math.sin(elapsed * 0.7) * 0.08 + (0.1 - p * 0.4);

    // Apply user drag tilt + subtle mouse parallax + scroll rotation
    solarGroup.rotation.x = state.dragRotX + state.mouseY * 0.18 + p * 0.35;
    solarGroup.rotation.y = state.dragRotY + state.mouseX * 0.24 + p * 1.4;

    camera.position.x += (state.mouseX * 0.65 - camera.position.x) * 0.05;
    camera.position.y += (0.8 + state.mouseY * 0.45 - camera.position.y) * 0.05;
    camera.position.z = 10.6 - Math.sin(p * Math.PI) * 2.2;
    camera.lookAt(0, 0, 0);

    starField.rotation.y = elapsed * 0.012 + state.mouseX * 0.05;
    starField.rotation.x = state.mouseY * 0.04 + p * 0.28;

    renderer.render(scene, camera);
  }

  animate();
})();

/**
 * Graceful Canvas2D Solar System Fallback
 */
function initSolarFallback2D(canvas, state) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const stars = Array.from({ length: 220 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.6 + Math.random() * 1.6,
    a: 0.3 + Math.random() * 0.7
  }));

  const planets = [
    { r: 70, size: 4, speed: 1.5, color: "#a8a29e" },
    { r: 105, size: 6, speed: 1.0, color: "#f59e0b" },
    { r: 145, size: 7, speed: 0.75, color: "#38bdf8" },
    { r: 185, size: 5, speed: 0.55, color: "#e05a36" },
    { r: 235, size: 12, speed: 0.35, color: "#d6b38c" },
    { r: 290, size: 10, speed: 0.25, color: "#fde68a" }
  ];

  let t = 0;
  function draw() {
    requestAnimationFrame(draw);
    t += 0.012;
    ctx.clearRect(0, 0, w, h);

    stars.forEach((s) => {
      ctx.fillStyle = `rgba(255,255,255,${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    const cx = (w > 960 ? w * 0.68 : w * 0.5) + state.targetMouseX * 24;
    const cy = h * 0.5 + state.targetMouseY * 18;

    // Sun
    const sunGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
    sunGrad.addColorStop(0, "#fff8d6");
    sunGrad.addColorStop(0.45, "#ffb703");
    sunGrad.addColorStop(1, "transparent");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();

    // Orbits & Planets
    planets.forEach((p, idx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.42);
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.stroke();

      const a = t * p.speed + idx * 1.4;
      const px = Math.cos(a) * p.r;
      const py = Math.sin(a) * p.r;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(px, py, p.size, p.size * 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  draw();
}
