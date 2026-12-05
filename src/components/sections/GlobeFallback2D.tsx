"use client";

import { useEffect, useRef, useState } from "react";
import {
  originCountry as ORIGIN_COUNTRY,
  destinationCountries as DESTINATION_COUNTRIES,
  allPresenceCountries as ALL_COUNTRIES,
  type CountryData,
} from "@/lib/content";

/**
 * The same About-page globe as GlobalGlobe (3D / WebGL), drawn with the plain
 * 2D canvas on the CPU. Used automatically whenever WebGL can't be relied on:
 * no WebGL, blocked or crashed GPU process, software-only rendering, or a
 * device too slow to draw the 3D version. Same world map, country pins and tag
 * chips, route arcs with travelling pulses, atmosphere glow, slow auto-rotation,
 * drag-to-rotate and hover tooltips - so every device shows the same globe.
 */

const DEG = Math.PI / 180;
// The 3D camera sits at (0, 3, 15.5) looking at the origin: ~10.95deg above the equator.
const BASE_TILT = Math.atan2(3, 15.5);
// Sphere silhouette / half-canvas, taken from the 3D camera (fov 45, distance ~15.8, radius 5).
const SPHERE_FRACTION = 0.805;
const TEX_W = 1024;
const TEX_H = 512;
const ARC_POINTS = 120;
const MAX_FPS = 30;

type Vec3 = [number, number, number];

function latLonVec(latDeg: number, lonDeg: number, r: number): Vec3 {
  const la = latDeg * DEG;
  const lo = lonDeg * DEG;
  return [r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo)];
}

type ArcData = {
  pts: Vec3[]; // in the "centre longitude = 0" frame, unit sphere
  headT: number;
  speed: number;
};

function buildArc(dest: CountryData): ArcData {
  const p0 = latLonVec(ORIGIN_COUNTRY.lat, ORIGIN_COUNTRY.lon, 1.006);
  const p2 = latLonVec(dest.lat, dest.lon, 1.006);
  const dist = Math.hypot(p0[0] - p2[0], p0[1] - p2[1], p0[2] - p2[2]) * 5;
  let mid: Vec3 = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2, (p0[2] + p2[2]) / 2];
  const midLen = Math.hypot(mid[0], mid[1], mid[2]);
  if (midLen * 5 < 0.8) {
    mid = [0, (5 + 2.8) / 5, 0];
  } else {
    const k = (5 + Math.max(dist * 0.38, 1.8)) / 5 / midLen;
    mid = [mid[0] * k, mid[1] * k, mid[2] * k];
  }
  const pts: Vec3[] = [];
  for (let i = 0; i < ARC_POINTS; i++) {
    const t = i / (ARC_POINTS - 1);
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    pts.push([
      a * p0[0] + b * mid[0] + c * p2[0],
      a * p0[1] + b * mid[1] + c * p2[1],
      a * p0[2] + b * mid[2] + c * p2[2],
    ]);
  }
  const pulseWidth = 0.16;
  return { pts, headT: -pulseWidth + Math.random() * (1 + 2 * pulseWidth), speed: 0.45 + Math.random() * 0.3 };
}

function makeGlowSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "#f59e0b");
  grad.addColorStop(0.55, "rgba(245,158,11,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export default function GlobeFallback2D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredCountry, setHoveredCountry] = useState<CountryData | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.style.position = "relative";
    mount.dataset.globeMode = "2d";

    const canvas = document.createElement("canvas");
    canvas.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab;";
    mount.appendChild(canvas);
    // willReadFrequently => CPU (software) canvas. A GPU-accelerated 2D canvas needs
    // the browser's GPU channel, which is exactly what hangs on a wedged GPU
    // process; this globe is drawn per-pixel on the CPU anyway.
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const labelsLayer = document.createElement("div");
    labelsLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:visible;";
    mount.appendChild(labelsLayer);

    // ---- country tag chips (same styling as the 3D globe) -----------------
    type Marker = {
      country: CountryData;
      chipEl: HTMLDivElement;
      chipAlpha: number;
      chipX: number;
      chipY: number;
      chipHalfW: number;
      chipHalfH: number;
      scale: number;
      targetScale: number;
      pulse: number;
      sx: number;
      sy: number;
      facing: number;
    };
    const markers: Marker[] = ALL_COUNTRIES.map((country) => {
      const chipEl = document.createElement("div");
      chipEl.style.cssText = [
        "position:absolute",
        "left:0",
        "top:0",
        "display:flex",
        "align-items:center",
        "gap:5px",
        "white-space:nowrap",
        "padding:2px 8px 2px 2px",
        "border-radius:9999px",
        "background:rgba(255,255,255,0.94)",
        `border:1px solid ${country.isOrigin ? "rgba(248,192,40,0.6)" : "rgba(0,87,164,0.2)"}`,
        "box-shadow:0 3px 10px rgba(15,35,60,0.14)",
        "font-family:var(--font-lato, sans-serif)",
        "opacity:0",
        "will-change:transform,opacity",
      ].join(";");
      const badgeEl = document.createElement("span");
      badgeEl.textContent = country.code;
      badgeEl.style.cssText = [
        "display:inline-block",
        "padding:1.5px 5px",
        "border-radius:5px",
        `background:${country.isOrigin ? "#f8c028" : "#0057a4"}`,
        `color:${country.isOrigin ? "#283848" : "#ffffff"}`,
        "font-size:8.5px",
        "font-weight:800",
        "letter-spacing:0.02em",
      ].join(";");
      chipEl.appendChild(badgeEl);
      const nameEl = document.createElement("span");
      nameEl.textContent = `${country.short ?? country.name}${country.isOrigin ? " · HQ" : ""}`;
      nameEl.style.cssText = "font-size:10px;font-weight:700;color:#283848;";
      chipEl.appendChild(nameEl);
      labelsLayer.appendChild(chipEl);
      const label = country.short ?? country.name;
      return {
        country,
        chipEl,
        chipAlpha: 0,
        chipX: 0,
        chipY: 0,
        chipHalfW: (label.length * 5.4 + 34) / 2,
        chipHalfH: 11,
        scale: 1,
        targetScale: 1,
        pulse: Math.random() * Math.PI * 2,
        sx: 0,
        sy: 0,
        facing: -1,
      };
    });

    const arcs = DESTINATION_COUNTRIES.map(buildArc);
    const glowSprite = makeGlowSprite();

    // ---- world map texture (downsampled, CPU-side) -------------------------
    let tex: Uint32Array | null = null;
    const img = new Image();
    img.onload = () => {
      try {
        const off = document.createElement("canvas");
        off.width = TEX_W;
        off.height = TEX_H;
        const og = off.getContext("2d", { willReadFrequently: true })!;
        og.drawImage(img, 0, 0, TEX_W, TEX_H);
        tex = new Uint32Array(og.getImageData(0, 0, TEX_W, TEX_H).data.buffer.slice(0));
      } catch {
        tex = null;
      }
    };
    img.src = "/earth-vector-countries.png";

    // ---- per-size precompute ----------------------------------------------
    let res = 0; // internal pixel size of the (square) canvas
    let cssSize = 0;
    let R = 0; // sphere radius in canvas px
    let pxIdx = new Int32Array(0);
    let pxRow = new Int16Array(0);
    let pxDl = new Float32Array(0); // relative longitude in turns, for the CURRENT tilt
    let pxShade = new Uint8Array(0);
    let pxRim = new Uint8Array(0);
    let pxAlpha = new Uint8Array(0);
    let pxCount = 0;
    let sphereCanvas: HTMLCanvasElement | null = null;
    let sphereCtx: CanvasRenderingContext2D | null = null;
    let sphereImg: ImageData | null = null;
    let out32: Uint32Array | null = null;
    let precomputedTilt = NaN;

    let tilt = BASE_TILT;
    let centerLon = ORIGIN_COUNTRY.lon;

    const LX = 0.62;
    const LY = 0.52;
    const LZ = 0.59;

    function resize() {
      cssSize = mount!.clientWidth || 550;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const next = Math.max(300, Math.min(520, Math.round(cssSize * dpr)));
      if (next !== res) {
        res = next;
        canvas.width = res;
        canvas.height = res;
        sphereCanvas = document.createElement("canvas");
        sphereCanvas.width = res;
        sphereCanvas.height = res;
        sphereCtx = sphereCanvas.getContext("2d", { willReadFrequently: true });
        sphereImg = sphereCtx ? sphereCtx.createImageData(res, res) : null;
        out32 = sphereImg ? new Uint32Array(sphereImg.data.buffer) : null;
        R = (SPHERE_FRACTION * res) / 2;
        const max = res * res;
        pxIdx = new Int32Array(max);
        pxRow = new Int16Array(max);
        pxDl = new Float32Array(max);
        pxShade = new Uint8Array(max);
        pxRim = new Uint8Array(max);
        pxAlpha = new Uint8Array(max);
        precomputedTilt = NaN;
      }
    }

    // Rebuilds the pixel -> (latitude row, relative longitude) tables. Needed
    // only when the tilt changes (drag); rotation just shifts the column.
    function precompute() {
      const c = res / 2;
      const sinE = Math.sin(tilt);
      const cosE = Math.cos(tilt);
      let n = 0;
      for (let py = 0; py < res; py++) {
        const y = (c - (py + 0.5)) / R;
        for (let px = 0; px < res; px++) {
          const x = (px + 0.5 - c) / R;
          const r2 = x * x + y * y;
          if (r2 >= 1.02) continue;
          const r = Math.sqrt(r2);
          const z = Math.sqrt(Math.max(0, 1 - r2));
          const yw = y * cosE + z * sinE;
          const zw = -y * sinE + z * cosE;
          const lat = Math.asin(Math.max(-1, Math.min(1, yw)));
          const row = Math.max(0, Math.min(TEX_H - 1, Math.floor((0.5 - lat / Math.PI) * TEX_H)));
          pxIdx[n] = py * res + px;
          pxRow[n] = row;
          pxDl[n] = Math.atan2(x, zw) / (2 * Math.PI);
          const nl = Math.max(0, x * LX + y * LY + z * LZ);
          let s = 0.7 + 0.28 * Math.pow(nl, 0.85);
          s *= 0.88 + 0.12 * Math.sqrt(z);
          pxShade[n] = Math.max(0, Math.min(255, Math.round(s * 255)));
          pxRim[n] = Math.round(Math.pow(Math.max(0, 1 - z), 3) * 70);
          pxAlpha[n] = Math.max(0, Math.min(255, Math.round((1 - r) * R * 0.9 * 255 / 1.4)));
          n++;
        }
      }
      pxCount = n;
      precomputedTilt = tilt;
    }

    function project(latDeg: number, lonDeg: number, rs: number): Vec3 {
      const la = latDeg * DEG;
      const d = (lonDeg - centerLon) * DEG;
      const cl = Math.cos(la);
      const xw = cl * Math.sin(d);
      const yw = Math.sin(la);
      const zw = cl * Math.cos(d);
      const sinE = Math.sin(tilt);
      const cosE = Math.cos(tilt);
      return [xw * rs, (yw * cosE - zw * sinE) * rs, (yw * sinE + zw * cosE) * rs];
    }

    function drawSphere() {
      if (!sphereCtx || !sphereImg || !out32) return;
      const lcTurns = centerLon / 360 + 0.5;
      if (tex) {
        for (let i = 0; i < pxCount; i++) {
          let u = pxDl[i] + lcTurns;
          u -= Math.floor(u);
          const t = tex[pxRow[i] * TEX_W + ((u * TEX_W) | 0)];
          const s = pxShade[i];
          const rim = pxRim[i];
          let r = (((t & 255) * s) >> 8) + ((rim * 56) >> 8);
          let g = ((((t >> 8) & 255) * s) >> 8) + ((rim * 189) >> 8);
          let b = ((((t >> 16) & 255) * s) >> 8) + ((rim * 248) >> 8);
          if (r > 255) r = 255;
          if (g > 255) g = 255;
          if (b > 255) b = 255;
          out32[pxIdx[i]] = (pxAlpha[i] << 24) | (b << 16) | (g << 8) | r;
        }
      } else {
        for (let i = 0; i < pxCount; i++) {
          const s = pxShade[i];
          const r = (234 * s) >> 8;
          const g = (237 * s) >> 8;
          const b = (242 * s) >> 8;
          out32[pxIdx[i]] = (pxAlpha[i] << 24) | (b << 16) | (g << 8) | r;
        }
      }
      sphereCtx.putImageData(sphereImg, 0, 0);
    }

    function drawFrame(delta: number) {
      if (!ctx || !sphereCanvas) return;
      const c = res / 2;
      const px = res / cssSize; // canvas px per css px
      ctx.clearRect(0, 0, res, res);

      // atmosphere glow
      const glow = ctx.createRadialGradient(c, c, R * 0.98, c, c, R * 1.1);
      glow.addColorStop(0, "rgba(51,153,255,0.17)");
      glow.addColorStop(1, "rgba(51,153,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c, c, R * 1.1, 0, Math.PI * 2);
      ctx.fill();

      drawSphere();
      ctx.drawImage(sphereCanvas, 0, 0);

      // graticule (spherical wireframe grid)
      ctx.strokeStyle = "rgba(133,146,166,0.18)";
      ctx.lineWidth = Math.max(0.6, px * 0.7);
      ctx.beginPath();
      for (let lon = -180; lon < 180; lon += 10) {
        let pen = false;
        for (let lat = -90; lat <= 90; lat += 6) {
          const p = project(lat, lon, 1.002);
          if (p[2] > 0) {
            const sx = c + R * p[0];
            const sy = c - R * p[1];
            if (pen) ctx.lineTo(sx, sy);
            else ctx.moveTo(sx, sy);
            pen = true;
          } else pen = false;
        }
      }
      for (let lat = -80; lat <= 80; lat += 10) {
        let pen = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = project(lat, lon, 1.002);
          if (p[2] > 0) {
            const sx = c + R * p[0];
            const sy = c - R * p[1];
            if (pen) ctx.lineTo(sx, sy);
            else ctx.moveTo(sx, sy);
            pen = true;
          } else pen = false;
        }
      }
      ctx.stroke();

      // route arcs: dim track + travelling comet pulse
      const sinE = Math.sin(tilt);
      const cosE = Math.cos(tilt);
      const sinL = Math.sin(centerLon * DEG);
      const cosL = Math.cos(centerLon * DEG);
      const pulseWidth = 0.16;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const arc of arcs) {
        arc.headT += delta * arc.speed;
        if (arc.headT > 1 + pulseWidth) arc.headT -= 1 + 2 * pulseWidth;
        const sp: Array<[number, number, number] | null> = arc.pts.map((p) => {
          const x = p[0] * cosL - p[2] * sinL;
          const z = p[2] * cosL + p[0] * sinL;
          const yv = p[1] * cosE - z * sinE;
          const zv = p[1] * sinE + z * cosE;
          return zv > 0 ? [c + R * x, c - R * yv, zv] : null;
        });
        ctx.strokeStyle = "rgba(0,87,164,0.34)";
        ctx.lineWidth = Math.max(1, px * 1.1);
        ctx.beginPath();
        let pen = false;
        for (const q of sp) {
          if (q) {
            if (pen) ctx.lineTo(q[0], q[1]);
            else ctx.moveTo(q[0], q[1]);
            pen = true;
          } else pen = false;
        }
        ctx.stroke();
        ctx.lineWidth = Math.max(1.6, px * 2.2);
        for (let i = 1; i < sp.length; i++) {
          const a = sp[i - 1];
          const b = sp[i];
          if (!a || !b) continue;
          const dist = Math.abs(i / ARC_POINTS - arc.headT);
          if (dist >= pulseWidth) continue;
          const intensity = 1 - Math.pow(dist / pulseWidth, 2);
          const blueMix = Math.min(1, intensity * 1.3);
          const flash = Math.max(0, (intensity - 0.75) / 0.25);
          const gr = 0.03 * (1 - blueMix);
          const gg = 0.08 + (0.341 - 0.08) * blueMix;
          const gb = 0.15 + (0.643 - 0.15) * blueMix;
          const r = (gr + (1 - gr) * flash) * 255;
          const g = (gg + (1 - gg) * flash) * 255;
          const bl = (gb + (1 - gb) * flash) * 255;
          ctx.strokeStyle = `rgb(${r | 0},${g | 0},${bl | 0})`;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.stroke();
        }
      }

      // pins: halo + dot + pulsing ring
      const unit = R / 5; // canvas px per scene unit (radius 5)
      for (const m of markers) {
        const p = project(m.country.lat, m.country.lon, 1.006);
        m.facing = project(m.country.lat, m.country.lon, 1)[2];
        m.sx = c + R * p[0];
        m.sy = c - R * p[1];
        m.scale += (m.targetScale - m.scale) * 0.15;
        m.pulse += delta * 3;
        if (p[2] <= 0.02) continue;
        const fade = Math.min(1, (p[2] - 0.02) / 0.12);
        const dotR = (m.country.isOrigin ? 0.12 : 0.09) * unit * m.scale;
        ctx.globalAlpha = 0.75 * fade;
        const hs = 0.45 * unit * m.scale * 0.95;
        ctx.drawImage(glowSprite, m.sx - hs, m.sy - hs, hs * 2, hs * 2);
        const phase = (m.pulse % (Math.PI * 2)) / (Math.PI * 2);
        ctx.globalAlpha = (1 - phase) * 0.8 * fade;
        ctx.strokeStyle = "#ffea00";
        ctx.lineWidth = Math.max(1, unit * 0.04);
        ctx.beginPath();
        ctx.arc(m.sx, m.sy, 0.18 * unit * (1 + phase * 1.4) * m.scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#ffea00";
        ctx.beginPath();
        ctx.arc(m.sx, m.sy, Math.max(2, dotR), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // tag chips: fade by how directly the pin faces us, then de-overlap
      for (const m of markers) {
        const target = Math.max(0, Math.min(1, (m.facing - 0.35) / 0.35));
        m.chipAlpha += (target - m.chipAlpha) * 0.15;
        if (m.chipAlpha > 0.02) {
          m.chipX = (m.sx / res) * cssSize;
          m.chipY = (m.sy / res) * cssSize;
        }
      }
      const visible = markers.filter((m) => m.chipAlpha > 0.05);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < visible.length; i++) {
          for (let j = i + 1; j < visible.length; j++) {
            const a = visible[i];
            const b = visible[j];
            const dx = b.chipX - a.chipX;
            const dy = b.chipY - a.chipY;
            const ox = a.chipHalfW + b.chipHalfW - Math.abs(dx);
            const oy = a.chipHalfH + b.chipHalfH - Math.abs(dy);
            if (ox > 0 && oy > 0) {
              const push = oy / 2 + 1;
              if (dy >= 0) {
                a.chipY -= push;
                b.chipY += push;
              } else {
                a.chipY += push;
                b.chipY -= push;
              }
            }
          }
        }
      }
      for (const m of markers) {
        m.chipEl.style.opacity = String(m.chipAlpha);
        if (m.chipAlpha > 0.02) {
          m.chipEl.style.transform = `translate(-50%, -150%) translate(${m.chipX}px, ${m.chipY}px)`;
        }
      }
    }

    // ---- interaction: drag to rotate, hover tooltip -----------------------
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let resumeAt = 0;
    let hoverId: string | null = null;

    const toCss = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width || cssSize };
    };
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = "grabbing";
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* not fatal */
      }
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const rect = canvas.getBoundingClientRect();
        const rCss = (SPHERE_FRACTION * (rect.width || cssSize)) / 2;
        centerLon -= ((e.clientX - lastX) / rCss) * 65;
        if (e.pointerType === "mouse") {
          tilt = Math.max(-0.9, Math.min(0.9, tilt + ((e.clientY - lastY) / rCss) * 0.9));
        }
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }
      const { x, y, w } = toCss(e);
      const k = cssSize / (w || cssSize);
      let best: Marker | null = null;
      let bestD = 14 * 14;
      for (const m of markers) {
        if (m.facing <= 0.05) continue;
        const mx = (m.sx / res) * cssSize;
        const my = (m.sy / res) * cssSize;
        const d = (mx - x * k) ** 2 + (my - y * k) ** 2;
        if (d < bestD) {
          bestD = d;
          best = m;
        }
      }
      const id = best ? best.country.id : null;
      if (id !== hoverId) {
        hoverId = id;
        for (const m of markers) m.targetScale = m.country.id === id ? 1.8 : 1;
        canvas.style.cursor = id ? "pointer" : "grab";
        if (best) {
          setHoveredCountry(best.country);
          setTooltipPos({ x: (best.sx / res) * cssSize, y: (best.sy / res) * cssSize });
        } else {
          setHoveredCountry(null);
        }
      }
    };
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      resumeAt = performance.now() + 2500;
      canvas.style.cursor = hoverId ? "pointer" : "grab";
    };
    const onLeave = () => {
      if (hoverId) {
        hoverId = null;
        for (const m of markers) m.targetScale = 1;
        setHoveredCountry(null);
      }
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", onLeave);

    // ---- loop (paused offscreen / hidden tab, capped fps) ------------------
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let tabVisible = !document.hidden;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / MAX_FPS) return;
      const delta = Math.min(0.1, last ? (now - last) / 1000 : 0.033);
      last = now;
      if (!dragging && now > resumeAt) centerLon -= delta * 3.6; // ~100s per turn, like the 3D globe
      if (!res) return;
      if (precomputedTilt !== tilt) precompute();
      drawFrame(delta);
    };
    const sync = () => {
      const run = onScreen && tabVisible;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { rootMargin: "100px" },
    );
    io.observe(mount);
    const onVis = () => {
      tabVisible = !document.hidden;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => {
      resize();
      precomputedTilt = NaN;
    });
    ro.observe(mount);
    resize();
    sync();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("pointerleave", onLeave);
      img.onload = null;
      if (mount.contains(canvas)) mount.removeChild(canvas);
      if (mount.contains(labelsLayer)) mount.removeChild(labelsLayer);
    };
  }, []);

  return (
    <div className="relative h-full w-full select-none overflow-visible">
      <div ref={mountRef} className="h-full w-full" />

      {hoveredCountry && (
        <div
          className="pointer-events-none absolute z-50 -translate-x-1/2 -translate-y-[130%] rounded-2xl border border-white/60 bg-white/30 px-4 py-3 text-xs text-slate-900 shadow-[0_16px_40px_rgba(0,0,0,0.15)] backdrop-blur-2xl transition-all duration-150 whitespace-nowrap"
          style={{ left: `${tooltipPos.x}px`, top: `${tooltipPos.y}px` }}
        >
          <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
            <span>{hoveredCountry.flag}</span>
            <span>{hoveredCountry.name}</span>
            {hoveredCountry.isOrigin && (
              <span className="rounded-full bg-vblue/20 px-2 py-0.5 text-[0.6rem] font-bold text-vblue shadow-xs">
                HQ ORIGIN
              </span>
            )}
          </div>
          <div className="text-[0.72rem] font-bold text-vblue mt-1">
            Capital: {hoveredCountry.capital}
          </div>
        </div>
      )}
    </div>
  );
}
