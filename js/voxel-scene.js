(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const palettes = [
    "#39442d",
    "#4b5839",
    "#657549",
    "#232a20",
    "#899957",
    "#d9ff43",
    "#ff6138"
  ];

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function colorChannels(hex) {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
  }

  function shade(channels, amount, alpha = 1) {
    const values = channels.map((channel) => Math.round(Math.min(255, channel * amount)));
    return `rgba(${values[0]}, ${values[1]}, ${values[2]}, ${alpha})`;
  }

  class VoxelScene {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.seed = options.seed || 27;
      this.mode = options.mode || "world";
      this.interactive = options.interactive !== false;
      this.animate = options.animate !== false;
      this.gridSize = options.gridSize || 13;
      this.angle = -0.72;
      this.targetAngle = this.angle;
      this.dragging = false;
      this.active = true;
      this.lastFrame = 0;
      this.cubes = [];
      this.pixels = [];
      this.generate(this.seed);
      this.bindEvents();
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
      this.visibilityObserver = new IntersectionObserver((entries) => {
        this.active = entries[0].isIntersecting;
        if (this.active && !reducedMotion.matches) this.requestFrame();
      }, { rootMargin: "100px" });
      this.visibilityObserver.observe(canvas);
      this.resize();
      if (!reducedMotion.matches && this.animate) this.requestFrame();
    }

    generate(seed) {
      const random = seededRandom(seed);
      this.cubes = [];
      this.pixels = [];
      const half = (this.gridSize - 1) / 2;

      for (let x = 0; x < this.gridSize; x += 1) {
        for (let z = 0; z < this.gridSize; z += 1) {
          const gx = x - half;
          const gz = z - half;
          const distance = Math.sqrt(gx * gx + gz * gz);
          const wave = Math.sin(gx * 0.82) + Math.cos(gz * 0.68) + Math.sin((gx + gz) * 0.44);
          let height = Math.floor(1.4 + wave * 0.75 + random() * 2.7 - distance * 0.09);
          if (distance < 2.2) height += 2;
          if (distance > half - 0.5 && random() > 0.42) height = 0;
          height = Math.max(0, Math.min(7, height));
          const colorRoll = random();
          let paletteIndex = Math.floor(random() * 5);
          if (colorRoll > 0.88) paletteIndex = 5;
          if (colorRoll > 0.975) paletteIndex = 6;
          if (this.mode === "pigs" && (x + z) % 5 === 0) paletteIndex = 5;
          if (this.mode === "pigs" && x === 7 && z === 6) paletteIndex = 6;

          for (let y = 0; y < height; y += 1) {
            this.cubes.push({
              x: gx,
              y,
              z: gz,
              size: 0.87,
              color: colorChannels(palettes[y === height - 1 ? paletteIndex : Math.max(0, paletteIndex - 2)]),
              highlight: y === height - 1 && paletteIndex >= 5,
              target: this.mode === "pigs" && x === 7 && z === 6 && y === height - 1
            });
          }
        }
      }

      for (let i = 0; i < 75; i += 1) {
        this.pixels.push({ x: random(), y: random(), size: random() > 0.85 ? 2 : 1, alpha: 0.08 + random() * 0.24 });
      }

      const counter = document.querySelector("#voxel-count");
      if (counter && this.mode === "world") counter.textContent = `${String(this.cubes.length).padStart(3, "0")} VOXELS`;
      this.draw();
    }

    resize() {
      const bounds = this.canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.width = bounds.width;
      this.height = bounds.height;
      this.canvas.width = Math.round(bounds.width * ratio);
      this.canvas.height = Math.round(bounds.height * ratio);
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.context.imageSmoothingEnabled = false;
      this.draw();
    }

    project(x, y, z, size) {
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const rx = x * cos - z * sin;
      const rz = x * sin + z * cos;
      return {
        x: Math.round(this.width * 0.5 + (rx - rz) * size * 0.72),
        y: Math.round(this.height * 0.61 + (rx + rz) * size * 0.39 - y * size),
        depth: rx + rz
      };
    }

    polygon(points, fill, stroke = "rgba(5, 7, 4, .52)") {
      const context = this.context;
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      if (stroke) {
        context.strokeStyle = stroke;
        context.lineWidth = 0.65;
        context.stroke();
      }
    }

    drawCube(cube, size) {
      const half = cube.size / 2;
      const x0 = cube.x - half;
      const x1 = cube.x + half;
      const z0 = cube.z - half;
      const z1 = cube.z + half;
      const y0 = cube.y;
      const y1 = cube.y + 0.91;
      const p000 = this.project(x0, y0, z0, size);
      const p001 = this.project(x0, y0, z1, size);
      const p010 = this.project(x0, y1, z0, size);
      const p011 = this.project(x0, y1, z1, size);
      const p100 = this.project(x1, y0, z0, size);
      const p101 = this.project(x1, y0, z1, size);
      const p110 = this.project(x1, y1, z0, size);
      const p111 = this.project(x1, y1, z1, size);
      const boost = cube.highlight ? 1.04 : 0.9;

      this.polygon([p001, p101, p111, p011], shade(cube.color, 0.48 * boost));
      this.polygon([p101, p100, p110, p111], shade(cube.color, 0.68 * boost));
      this.polygon([p010, p110, p111, p011], shade(cube.color, boost));

      if (cube.highlight) {
        const center = this.project(cube.x, y1 + 0.01, cube.z, size);
        this.context.fillStyle = shade(cube.color, 1.2, 0.75);
        this.context.fillRect(center.x - 1, center.y - 1, 3, 3);
      }

      if (cube.target) this.drawTarget(cube, size);
    }

    drawTarget(cube, size) {
      const bottom = this.project(cube.x, cube.y + 1.3, cube.z, size);
      const top = this.project(cube.x, cube.y + 3.1, cube.z, size);
      const context = this.context;
      context.strokeStyle = "#ff6138";
      context.lineWidth = 1;
      context.setLineDash([3, 4]);
      context.beginPath();
      context.moveTo(bottom.x, bottom.y);
      context.lineTo(top.x, top.y);
      context.stroke();
      context.setLineDash([]);
      context.strokeRect(top.x - 23, top.y - 14, 46, 28);
      context.fillStyle = "#ff6138";
      context.font = "7px 'IBM Plex Mono', monospace";
      context.fillText("ASSET_01", top.x - 20, top.y - 19);
    }

    drawGround(size) {
      const half = this.gridSize / 2 + 0.7;
      const corners = [
        this.project(-half, -0.12, -half, size),
        this.project(half, -0.12, -half, size),
        this.project(half, -0.12, half, size),
        this.project(-half, -0.12, half, size)
      ];
      this.polygon(corners, "rgba(22, 28, 17, .7)", "rgba(155, 179, 91, .22)");

      const context = this.context;
      context.strokeStyle = "rgba(164, 191, 92, .09)";
      context.lineWidth = 0.6;
      for (let i = -this.gridSize / 2; i <= this.gridSize / 2; i += 1) {
        const a = this.project(i, -0.1, -half, size);
        const b = this.project(i, -0.1, half, size);
        const c = this.project(-half, -0.1, i, size);
        const d = this.project(half, -0.1, i, size);
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.moveTo(c.x, c.y);
        context.lineTo(d.x, d.y);
        context.stroke();
      }
    }

    draw() {
      if (!this.width || !this.height) return;
      const context = this.context;
      const size = Math.min(this.width / (this.gridSize * 1.57), this.height / (this.gridSize * 1.3));
      context.clearRect(0, 0, this.width, this.height);

      for (const pixel of this.pixels) {
        context.fillStyle = `rgba(217, 255, 67, ${pixel.alpha})`;
        context.fillRect(Math.round(pixel.x * this.width), Math.round(pixel.y * this.height), pixel.size, pixel.size);
      }

      this.drawGround(size);
      const sorted = this.cubes.map((cube) => {
        const projected = this.project(cube.x, cube.y, cube.z, size);
        return { cube, depth: projected.depth + cube.y * 0.015 };
      }).sort((a, b) => a.depth - b.depth);

      for (const item of sorted) this.drawCube(item.cube, size);

      const vignette = context.createRadialGradient(this.width / 2, this.height / 2, this.width * 0.1, this.width / 2, this.height / 2, this.width * 0.7);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(4,6,3,.38)");
      context.fillStyle = vignette;
      context.fillRect(0, 0, this.width, this.height);
    }

    requestFrame() {
      if (this.frameRequest || !this.animate) return;
      this.frameRequest = requestAnimationFrame((time) => this.tick(time));
    }

    tick(time) {
      this.frameRequest = null;
      if (!this.active || document.hidden || reducedMotion.matches) return;
      if (time - this.lastFrame > 32) {
        if (!this.dragging && this.interactive) this.targetAngle += 0.0013;
        this.angle += (this.targetAngle - this.angle) * 0.09;
        this.draw();
        this.lastFrame = time;
      }
      this.requestFrame();
    }

    bindEvents() {
      if (this.interactive) {
        this.canvas.addEventListener("pointerdown", (event) => {
          this.dragging = true;
          this.dragX = event.clientX;
          this.canvas.setPointerCapture(event.pointerId);
        });
        this.canvas.addEventListener("pointermove", (event) => {
          if (!this.dragging) return;
          const delta = event.clientX - this.dragX;
          this.targetAngle += delta * 0.009;
          this.dragX = event.clientX;
          if (reducedMotion.matches) {
            this.angle = this.targetAngle;
            this.draw();
          }
        });
        const stopDrag = () => { this.dragging = false; };
        this.canvas.addEventListener("pointerup", stopDrag);
        this.canvas.addEventListener("pointercancel", stopDrag);
      }

      reducedMotion.addEventListener("change", () => {
        if (reducedMotion.matches && this.frameRequest) {
          cancelAnimationFrame(this.frameRequest);
          this.frameRequest = null;
        } else if (this.animate) {
          this.requestFrame();
        }
        this.draw();
      });
    }

    regenerate() {
      this.seed += 1;
      this.generate(this.seed);
      this.draw();
      if (!reducedMotion.matches) this.requestFrame();
    }
  }

  const worldCanvas = document.querySelector("#world-canvas");
  const pigsCanvas = document.querySelector("#pigs-canvas");
  const scenes = [];

  if (worldCanvas) scenes.push(new VoxelScene(worldCanvas, { seed: 27, mode: "world" }));
  if (pigsCanvas) scenes.push(new VoxelScene(pigsCanvas, { seed: 627, mode: "pigs", interactive: false, animate: false, gridSize: 12 }));

  document.querySelector("#regenerate-scene")?.addEventListener("click", () => scenes[0]?.regenerate());
  window.voxelScenes = scenes;
})();
