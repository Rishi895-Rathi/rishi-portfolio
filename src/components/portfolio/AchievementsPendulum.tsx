import { useEffect, useRef, useState, useCallback } from "react";
import { Github, Code2, ExternalLink } from "lucide-react";
import { links } from "./data";

type AchievementSlide = {
  id: string;
  pill: string;
  headline: string[];
  reveal: string[];
  sub: string;
  badgeText: string;
  href: string;
  dotColor: string;
  icon: "shark" | "medal" | "repos" | "solved";
};

const ACHIEVEMENTS: AchievementSlide[] = [
  {
    id: "pull-shark",
    pill: "Pull Shark",
    headline: ["PULL SHARK"],
    reveal: ["GITHUB", "ACHIEVEMENT"],
    sub: "GitHub Achievement · Pull Requests",
    badgeText: "🦈",
    href: links.github,
    dotColor: "#F2EFE8",
    icon: "shark",
  },
  {
    id: "leetcode-badges",
    pill: "6 LeetCode Badges",
    headline: ["6 LEETCODE", "BADGES"],
    reveal: ["_BAKI_HANMA_", "ON LEETCODE"],
    sub: "_BAKI_HANMA_ · LeetCode Profile",
    badgeText: "06",
    href: links.leetcode,
    dotColor: "#FCD34D",
    icon: "medal",
  },
  {
    id: "public-repos",
    pill: "16 Public Repos",
    headline: ["16 PUBLIC", "REPOS"],
    reveal: ["GITHUB", "REPOSITORIES"],
    sub: "github.com/Rishi895-Rathi",
    badgeText: "16",
    href: links.github,
    dotColor: "#93C5FD",
    icon: "repos",
  },
  {
    id: "problems-solved",
    pill: "400+ Solved",
    headline: ["400+ PROBLEMS", "SOLVED"],
    reveal: ["LEETCODE", "DSA PRACTICE"],
    sub: "LeetCode · Problem Solving",
    badgeText: "400+",
    href: links.leetcode,
    dotColor: "#6EE7B7",
    icon: "solved",
  },
];

type Point = { x: number; y: number };

/**
 * Clips a rectangle [0,0]..[w,h] against the half-plane
 * (p.x - px) * nx + (p.y - py) * ny >= 0 (or <= 0 when flip is true).
 */
function clipHalfPlane(
  w: number,
  h: number,
  px: number,
  py: number,
  nx: number,
  ny: number,
  flip: boolean,
): string {
  const sign = flip ? -1 : 1;
  const evalPt = (p: Point) => ((p.x - px) * nx + (p.y - py) * ny) * sign;

  let poly: Point[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];

  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i]!;
    const nxt = poly[(i + 1) % poly.length]!;
    const dCur = evalPt(cur);
    const dNxt = evalPt(nxt);

    if (dCur >= 0) out.push(cur);
    if ((dCur >= 0 && dNxt < 0) || (dCur < 0 && dNxt >= 0)) {
      const t = dCur / (dCur - dNxt);
      out.push({
        x: cur.x + t * (nxt.x - cur.x),
        y: cur.y + t * (nxt.y - cur.y),
      });
    }
  }

  if (out.length < 3) return "polygon(0 0, 0 0, 0 0)";
  return `polygon(${out.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(", ")})`;
}

type StageGeometry = {
  w: number;
  h: number;
  px: number;
  py: number;
  cordLen: number;
  maxSwing: number;
  tileSize: number;
};

function computeStageGeometry(
  stage: HTMLDivElement,
  headlineBox: HTMLDivElement | null,
  revealBox: HTMLDivElement | null,
): StageGeometry {
  const rect = stage.getBoundingClientRect();
  const w = rect.width || 900;
  const h = rect.height || 660;
  const isMobile = w < 640;
  const px = w / 2;
  const py = isMobile ? -h * 0.65 : -h * 1.05;
  const charmTargetY = isMobile ? h * 0.68 : h * 0.72;
  const cordLen = charmTargetY - py;
  const tileSize = isMobile ? 74 : 96;

  // Measure full text width so the pendulum cord sweeps well past the entire headline
  const textW = Math.max(headlineBox?.offsetWidth ?? 0, revealBox?.offsetWidth ?? 0);
  const yTop = h * 0.34;
  const requiredHalfX = textW / 2 + (isMobile ? 48 : 96);
  const desiredAngle = Math.atan2(requiredHalfX, yTop - py);
  const maxAngleInsideStage = Math.asin(
    Math.min(0.96, Math.max(0.28, (w / 2 - tileSize / 2 - 8) / cordLen)),
  );
  const targetSwing = Math.max(desiredAngle, isMobile ? 0.32 : 0.44);
  const maxSwing = Math.max(0.3, Math.min(0.78, targetSwing, maxAngleInsideStage));

  return { w, h, px, py, cordLen, maxSwing, tileSize };
}

export function AchievementsPendulum() {
  const stageRef = useRef<HTMLDivElement>(null);
  const headlineLayerRef = useRef<HTMLDivElement>(null);
  const revealLayerRef = useRef<HTMLDivElement>(null);
  const headlineBoxRef = useRef<HTMLDivElement>(null);
  const revealBoxRef = useRef<HTMLDivElement>(null);
  const cordLineRef = useRef<SVGLineElement>(null);
  const cordDotRef = useRef<SVGCircleElement>(null);
  const charmRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [sideTag, setSideTag] = useState<"headline" | "reveal">("headline");
  const activeIndexRef = useRef(0);
  const sideTagRef = useRef<"headline" | "reveal">("headline");

  const physRef = useRef({
    phase: Math.PI / 2,
    prevTheta: 0,
    offset: 0,
    vel: 0,
    dragging: false,
    dragAngle: 0,
    samples: [] as { t: number; a: number }[],
    flippedOnce: true,
    inView: true,
    reducedMotion: false,
  });

  const selectAchievement = useCallback((idx: number) => {
    activeIndexRef.current = idx;
    setActiveIndex(idx);
    // Start at the right apex so the selected achievement name is completely uncovered
    physRef.current.phase = Math.PI / 2;
    physRef.current.flippedOnce = true;
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    physRef.current.reducedMotion = mq.matches;
    const onMq = (e: MediaQueryListEvent) => {
      physRef.current.reducedMotion = e.matches;
    };
    mq.addEventListener("change", onMq);

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) physRef.current.inView = entry.isIntersecting;
      },
      { threshold: 0.05 },
    );
    io.observe(stage);

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const p = physRef.current;
      if (!p.inView && !p.dragging) {
        lastTs = now;
        return;
      }

      const dt = Math.min((now - lastTs) / 1000, 0.033);
      lastTs = now;

      const { w, h, px, py, cordLen, maxSwing, tileSize } = computeStageGeometry(
        stage,
        headlineBoxRef.current,
        revealBoxRef.current,
      );

      let theta = 0;
      let omega = 0;

      if (p.reducedMotion) {
        theta = 0;
        omega = 0;
      } else if (p.dragging) {
        theta = p.dragAngle;
        omega = 0;
      } else {
        // 3.8-second period sinusoidal drive + damped spring recovery from drag/flick
        p.phase += (2 * Math.PI * dt) / 3.8;
        const baseTheta = maxSwing * Math.sin(p.phase);

        const acc = -7 * p.offset - 1.1 * p.vel;
        p.vel += acc * dt;
        p.offset += p.vel * dt;
        if (Math.abs(p.offset) < 0.0005 && Math.abs(p.vel) < 0.0005) {
          p.offset = 0;
          p.vel = 0;
        }

        theta = Math.max(-1.05, Math.min(1.05, baseTheta + p.offset));
        omega = dt > 0 ? (theta - p.prevTheta) / dt : 0;

        // Advance to next achievement once per full swing on the right apex
        if (theta > 0.55 * maxSwing && omega < 0 && !p.flippedOnce) {
          p.flippedOnce = true;
          const next = (activeIndexRef.current + 1) % ACHIEVEMENTS.length;
          activeIndexRef.current = next;
          setActiveIndex(next);
        } else if (theta < 0) {
          p.flippedOnce = false;
        }
      }

      p.prevTheta = theta;

      const nextSide: "headline" | "reveal" = theta >= 0 ? "headline" : "reveal";
      if (nextSide !== sideTagRef.current) {
        sideTagRef.current = nextSide;
        setSideTag(nextSide);
      }

      // Charm center & eyelet position along the circular arc around (px, py)
      const cx = px + cordLen * Math.sin(theta);
      const cy = py + cordLen * Math.cos(theta);
      const halfTile = tileSize / 2;
      const eyeletDist = cordLen - halfTile - 4;
      const ex = px + eyeletDist * Math.sin(theta);
      const ey = py + eyeletDist * Math.cos(theta);

      // Update SVG cord
      if (cordLineRef.current) {
        cordLineRef.current.setAttribute("x1", px.toFixed(1));
        cordLineRef.current.setAttribute("y1", py.toFixed(1));
        cordLineRef.current.setAttribute("x2", ex.toFixed(1));
        cordLineRef.current.setAttribute("y2", ey.toFixed(1));
      }
      if (cordDotRef.current) {
        cordDotRef.current.setAttribute("cx", ex.toFixed(1));
        cordDotRef.current.setAttribute("cy", ey.toFixed(1));
      }

      // Diagonal half-plane wipe along the cord vector (ex - px, ey - py)
      const dx = ex - px;
      const dy = ey - py;
      const nx = -dy;
      const ny = dx;

      if (headlineLayerRef.current && revealLayerRef.current) {
        if (p.reducedMotion) {
          headlineLayerRef.current.style.clipPath = "none";
          revealLayerRef.current.style.clipPath = "polygon(0 0, 0 0, 0 0)";
        } else {
          headlineLayerRef.current.style.clipPath = clipHalfPlane(w, h, px, py, nx, ny, false);
          revealLayerRef.current.style.clipPath = clipHalfPlane(w, h, px, py, nx, ny, true);
        }
      }

      // 3D inertia tilt in degrees
      const tiltZ = (-theta * 180) / Math.PI;
      const tiltY = Math.max(-24, Math.min(24, (-theta * 26) + omega * 4.5));
      const tiltX = Math.max(-18, Math.min(18, 6 + omega * 1.8));

      if (charmRef.current) {
        charmRef.current.style.width = `${tileSize}px`;
        charmRef.current.style.height = `${tileSize}px`;
        charmRef.current.style.transform = `translate3d(${(cx - halfTile).toFixed(1)}px, ${(cy - halfTile).toFixed(1)}px, 0) perspective(600px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) rotateZ(${tiltZ.toFixed(2)}deg)`;
      }

      if (sheenRef.current) {
        const glossShift = Math.max(-35, Math.min(35, theta * 90 - omega * 8));
        sheenRef.current.style.transform = `translateX(${glossShift.toFixed(1)}%) rotate(-24deg)`;
      }

      if (shadowRef.current) {
        const shSize = tileSize * 1.08;
        const shHalf = shSize / 2;
        shadowRef.current.style.width = `${shSize}px`;
        shadowRef.current.style.height = `${shSize}px`;
        shadowRef.current.style.transform = `translate3d(${(cx - shHalf + 12).toFixed(1)}px, ${(cy - shHalf + 22).toFixed(1)}px, 0) rotate(${tiltZ.toFixed(2)}deg)`;
      }

      if (grabRef.current) {
        const grabSize = tileSize * 1.35;
        const grabHalf = grabSize / 2;
        grabRef.current.style.width = `${grabSize}px`;
        grabRef.current.style.height = `${grabSize}px`;
        grabRef.current.style.transform = `translate3d(${(cx - grabHalf).toFixed(1)}px, ${(cy - grabHalf).toFixed(1)}px, 0)`;
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      mq.removeEventListener("change", onMq);
    };
  }, []);

  const pointerToAngle = (clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return 0;
    const rect = stage.getBoundingClientRect();
    const { px, py } = computeStageGeometry(stage, headlineBoxRef.current, revealBoxRef.current);
    return Math.max(-1.05, Math.min(1.05, Math.atan2(clientX - (rect.left + px), clientY - (rect.top + py))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const angle = pointerToAngle(e.clientX, e.clientY);

    physRef.current.dragging = true;
    physRef.current.dragAngle = angle;
    physRef.current.samples = [{ t: performance.now(), a: angle }];
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!physRef.current.dragging) return;
    const angle = pointerToAngle(e.clientX, e.clientY);

    physRef.current.dragAngle = angle;
    const now = performance.now();
    const samples = physRef.current.samples;
    samples.push({ t: now, a: angle });
    if (samples.length > 6) samples.shift();
  };

  const handlePointerUp = () => {
    const p = physRef.current;
    if (!p.dragging) return;
    p.dragging = false;

    const stage = stageRef.current;
    const maxSwing = stage
      ? computeStageGeometry(stage, headlineBoxRef.current, revealBoxRef.current).maxSwing
      : 0.5;

    let releaseVel = 0;
    if (p.samples.length >= 2) {
      const first = p.samples[0]!;
      const last = p.samples[p.samples.length - 1]!;
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.005) {
        releaseVel = Math.max(-6, Math.min(6, (last.a - first.a) / dt));
      }
    }

    const baseTheta = maxSwing * Math.sin(p.phase);
    p.offset = p.dragAngle - baseTheta;
    p.vel = releaseVel;
  };

  const active = ACHIEVEMENTS[activeIndex] ?? ACHIEVEMENTS[0]!;

  return (
    <div
      ref={stageRef}
      className="pd-stage relative w-full select-none overflow-hidden"
      style={{ height: "clamp(580px, 84vh, 780px)", background: "var(--vermilion)" }}
    >
      {/* Vignette + subtle grain */}
      <div className="pd-glow pointer-events-none absolute inset-0 z-[1]" />

      {/* Top header row + Pill switcher */}
      <div className="relative z-[7] mx-auto flex max-w-7xl flex-col gap-4 px-6 pt-8 md:flex-row md:items-center md:justify-between md:pt-10">
        <div>
          <p className="label-sm mb-2" style={{ color: "var(--teal)" }}>Proof of work</p>
          <h2
            className="font-display font-bold"
            style={{ fontSize: "clamp(1.75rem, 3.8vw, 2.75rem)", color: "var(--cream-light)", letterSpacing: "-0.03em" }}
          >
            Achievements
          </h2>
        </div>

        {/* Frosted pill switcher */}
        <nav
          aria-label="Achievements switcher"
          className="inline-flex flex-wrap items-center gap-1 rounded-full p-1.5 backdrop-blur-md self-start md:self-auto"
          style={{ background: "rgba(19, 52, 50, 0.88)", border: "1px solid rgba(255,255,255,0.12)" }}
        >
          <span className="hidden sm:inline px-3 font-mono text-[0.7rem] tracking-wider uppercase" style={{ color: "rgba(242,239,232,0.65)" }}>
            Highlights
          </span>
          {ACHIEVEMENTS.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectAchievement(idx)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[0.7rem] font-medium tracking-wide transition-all duration-200 cursor-pointer"
                style={{
                  background: isActive ? "var(--cream-light)" : "transparent",
                  color: isActive ? "var(--teal)" : "rgba(242,239,232,0.85)",
                }}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ background: isActive ? "var(--vermilion)" : item.dotColor }}
                />
                {item.pill}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Stacked Diagonal Wipe Headlines */}
      <div className="pointer-events-none absolute inset-0 z-[2] grid place-items-center px-6">
        {/* Layer A: Dark Teal Headline */}
        <div
          ref={headlineLayerRef}
          className="col-start-1 row-start-1 flex w-full flex-col items-center justify-center text-center"
          style={{ willChange: "clip-path" }}
        >
          <div
            ref={headlineBoxRef}
            className="inline-block font-display font-black uppercase"
            style={{
              fontSize: "clamp(1.9rem, 5.6vw, 4.75rem)",
              lineHeight: 0.94,
              letterSpacing: "-0.04em",
              color: "var(--teal)",
            }}
          >
            {active.headline.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
          <p
            className="mt-4 font-mono text-xs sm:text-sm uppercase tracking-[0.22em]"
            style={{ color: "rgba(19,52,50,0.85)" }}
          >
            {active.sub}
          </p>
        </div>

        {/* Layer B: Cream Light Proof Reveal */}
        <div
          ref={revealLayerRef}
          aria-hidden="true"
          className="col-start-1 row-start-1 flex w-full flex-col items-center justify-center text-center"
          style={{ willChange: "clip-path" }}
        >
          <div
            ref={revealBoxRef}
            className="inline-block font-display font-black uppercase"
            style={{
              fontSize: "clamp(1.9rem, 5.6vw, 4.75rem)",
              lineHeight: 0.94,
              letterSpacing: "-0.04em",
              color: "var(--cream-light)",
            }}
          >
            {active.reveal.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
          <p
            className="mt-4 font-mono text-xs sm:text-sm uppercase tracking-[0.22em]"
            style={{ color: "rgba(242,239,232,0.92)" }}
          >
            {active.sub}
          </p>
        </div>
      </div>

      {/* Center clickable hit link */}
      <a
        href={active.href}
        target="_blank"
        rel="noreferrer"
        aria-label={`${active.pill} – ${active.sub}`}
        className="absolute inset-x-[10%] top-[24%] bottom-[22%] z-[3]"
      />

      {/* Blurred dynamic shadow behind charm */}
      <div
        ref={shadowRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-[2] rounded-[28%]"
        style={{
          background: "rgba(19, 52, 50, 0.42)",
          filter: "blur(20px)",
          willChange: "transform",
        }}
      />

      {/* Swinging cord SVG */}
      <svg
        className="pointer-events-none absolute inset-0 z-[4] h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <line
          ref={cordLineRef}
          x1="0"
          y1="0"
          x2="0"
          y2="0"
          stroke="#133432"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle ref={cordDotRef} cx="0" cy="0" r="3.6" fill="#133432" />
      </svg>

      {/* Glossy 3D Pendulum Charm */}
      <div
        ref={charmRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-[5] flex items-center justify-center rounded-[26%]"
        style={{
          background: "linear-gradient(145deg, #1d4a47 0%, #133432 55%, #0b2220 100%)",
          boxShadow:
            "inset 0 2px 3px rgba(255,255,255,0.22), inset 0 -4px 8px rgba(0,0,0,0.45), 0 12px 24px rgba(19,52,50,0.35)",
          border: "1px solid rgba(255,255,255,0.16)",
          willChange: "transform",
        }}
      >
        {/* Top metallic eyelet loop */}
        <span
          className="absolute -top-2.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full"
          style={{
            border: "2.5px solid #2b635f",
            background: "var(--vermilion)",
            boxShadow: "inset 0 1px 2px rgba(255,255,255,0.3)",
          }}
        />

        {/* Moving clearcoat gloss reflection */}
        <div className="absolute inset-0 overflow-hidden rounded-[26%]">
          <div
            ref={sheenRef}
            className="absolute -top-1/2 -left-1/3 h-[200%] w-2/3"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.16) 50%, transparent 100%)",
            }}
          />
        </div>

        {/* Center Emblem */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {active.icon === "shark" && <span className="text-3xl sm:text-4xl">🦈</span>}
          {active.icon === "medal" && <span className="text-3xl sm:text-4xl">🏅</span>}
          {active.icon === "repos" && (
            <div className="flex flex-col items-center">
              <Github className="h-6 w-6 sm:h-7 sm:w-7 text-[var(--cream-light)]" />
              <span className="mt-0.5 font-mono text-xs font-bold text-[var(--vermilion)]">16</span>
            </div>
          )}
          {active.icon === "solved" && (
            <div className="flex flex-col items-center">
              <Code2 className="h-6 w-6 sm:h-7 sm:w-7 text-[var(--cream-light)]" />
              <span className="mt-0.5 font-mono text-xs font-bold text-[var(--vermilion)]">400+</span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Grab / Flick Hitbox */}
      <div
        ref={grabRef}
        role="slider"
        tabIndex={0}
        aria-label="Drag and flick pendulum charm"
        aria-valuetext={active.pill}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute top-0 left-0 z-[6] cursor-grab rounded-full touch-none active:cursor-grabbing focus:outline-none"
      />

      {/* Footer legend & direct link */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[7] mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-6 text-center sm:flex-row">
        <p className="font-mono text-[0.7rem] tracking-[0.2em] uppercase" style={{ color: "rgba(242,239,232,0.88)" }}>
          Pull Shark · 6 Badges · 16 Repos · 400+ Solved
        </p>
        <a
          href={active.href}
          target="_blank"
          rel="noreferrer"
          className="pointer-events-auto inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest transition hover:opacity-80"
          style={{ color: sideTag === "headline" ? "var(--teal)" : "var(--cream-light)" }}
        >
          Drag charm or view profile <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
