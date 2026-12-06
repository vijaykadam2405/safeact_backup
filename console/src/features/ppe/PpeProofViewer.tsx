import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { GEAR, type GearId, type SafetyCase } from "./data";

const CLIP_SECONDS = 12;

function hashCode(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function formatIstClock(iso: string, offsetSec = 0) {
  const dt = new Date(Date.parse(iso) + offsetSec * 1000);
  return dt.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function drawCctvFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: SafetyCase,
  cameraName: string,
  progress: number,
  compact = false,
) {
  const seed = hashCode(item.id);
  const missingSet = new Set<GearId>(item.missing);
  const obsGear = item.observation?.gear;
  const hasGear = (id: GearId) =>
    obsGear ? obsGear[id] === "worn" : !missingSet.has(id);

  // Industrial CCTV backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#11181c");
  bg.addColorStop(0.52, "#192228");
  bg.addColorStop(1, "#222b30");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Perspective bay floor & safety walkway
  const horizonY = height * 0.44;
  ctx.fillStyle = "#1d252a";
  ctx.fillRect(0, horizonY, width, height - horizonY);

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const xBottom = (width / 8) * i;
    const xTop = width * 0.5 + (xBottom - width * 0.5) * 0.42;
    ctx.beginPath();
    ctx.moveTo(xTop, horizonY);
    ctx.lineTo(xBottom, height);
    ctx.stroke();
  }
  for (let r = 1; r <= 4; r++) {
    const y = horizonY + ((height - horizonY) * (r * r)) / 18;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Yellow safety walkway line
  ctx.strokeStyle = "rgba(224, 169, 31, 0.45)";
  ctx.lineWidth = compact ? 2 : 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(width * 0.16, horizonY + 12);
  ctx.lineTo(width * 0.06, height);
  ctx.moveTo(width * 0.84, horizonY + 12);
  ctx.lineTo(width * 0.94, height);
  ctx.stroke();
  ctx.setLineDash([]);

  // Plant bay structures / precast moulds in background
  ctx.fillStyle = "#141b1f";
  ctx.fillRect(width * 0.05, height * 0.16, width * 0.2, height * 0.34);
  ctx.fillRect(width * 0.74, height * 0.19, width * 0.21, height * 0.31);
  ctx.strokeStyle = "#2b373e";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(width * 0.05, height * 0.16, width * 0.2, height * 0.34);
  ctx.strokeRect(width * 0.74, height * 0.19, width * 0.21, height * 0.31);

  if (item.type === "Fire / smoke") {
    // Smoke / flame plume in bay
    const cx = width * (0.48 + Math.sin(progress * Math.PI * 2) * 0.03);
    const cy = height * 0.48;
    for (let i = 0; i < 6; i++) {
      const r = (height * 0.08) + i * (height * 0.025);
      ctx.fillStyle =
        i < 2
          ? "rgba(224, 104, 90, 0.42)"
          : `rgba(170, 178, 184, ${0.26 - i * 0.03})`;
      ctx.beginPath();
      ctx.arc(
        cx + Math.sin(progress * 6 + i) * 10,
        cy - i * (height * 0.055),
        r,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    const bx = cx - width * 0.13;
    const by = height * 0.18;
    const bw = width * 0.26;
    const bh = height * 0.44;
    ctx.strokeStyle = "#e0685a";
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#ae382a";
    ctx.fillRect(bx, by - (compact ? 16 : 22), compact ? 116 : 165, compact ? 16 : 22);
    ctx.fillStyle = "#fff";
    ctx.font = `600 ${compact ? 9 : 11}px monospace`;
    ctx.fillText("SMOKE / FLAME · 0.92", bx + 6, by - (compact ? 4 : 7));
  } else if (item.type === "Spill") {
    // Reflective walkway spill puddle
    const sx = width * 0.5;
    const sy = height * 0.72;
    ctx.fillStyle = "rgba(53, 178, 187, 0.32)";
    ctx.beginPath();
    ctx.ellipse(sx, sy, width * 0.16, height * 0.07, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d9a42a";
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(sx - width * 0.18, sy - height * 0.1, width * 0.36, height * 0.2);
    ctx.fillStyle = "#af7905";
    ctx.fillRect(
      sx - width * 0.18,
      sy - height * 0.1 - (compact ? 16 : 22),
      compact ? 118 : 160,
      compact ? 16 : 22,
    );
    ctx.fillStyle = "#fff";
    ctx.font = `600 ${compact ? 9 : 11}px monospace`;
    ctx.fillText(
      "WALKWAY SPILL · 0.89",
      sx - width * 0.18 + 6,
      sy - height * 0.1 - (compact ? 4 : 7),
    );
  } else {
    // Worker silhouette moving smoothly across camera field of view
    const baseRatio = 0.36 + ((seed % 28) / 100);
    const walkOffset = Math.sin(progress * Math.PI * 2) * 0.09;
    const px = width * (baseRatio + walkOffset);
    const scale = height / 360;
    const topY = height * 0.27;
    const stride = Math.sin(progress * Math.PI * 6) * 8 * scale;

    // Shadow on floor
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(px, topY + 216 * scale, 26 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs & trousers
    ctx.strokeStyle = "#2b3b47";
    ctx.lineWidth = 13 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px - 8 * scale, topY + 124 * scale);
    ctx.lineTo(px - 10 * scale - stride * 0.5, topY + 198 * scale);
    ctx.moveTo(px + 8 * scale, topY + 124 * scale);
    ctx.lineTo(px + 10 * scale + stride * 0.5, topY + 198 * scale);
    ctx.stroke();

    // Safety shoes vs missing shoes
    const hasShoes = hasGear("safety_shoes");
    ctx.fillStyle = hasShoes ? "#d9a42a" : "#8e7b74";
    ctx.fillRect(px - 18 * scale - stride * 0.5, topY + 197 * scale, 16 * scale, 9 * scale);
    ctx.fillRect(px + 3 * scale + stride * 0.5, topY + 197 * scale, 16 * scale, 9 * scale);

    // Torso (Plain shirt vs High-vis vest)
    const hasVest = hasGear("safety_vest");
    ctx.fillStyle = hasVest ? "#c8dc28" : "#51616b";
    ctx.beginPath();
    ctx.roundRect(px - 22 * scale, topY + 48 * scale, 44 * scale, 80 * scale, 8 * scale);
    ctx.fill();
    if (hasVest) {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillRect(px - 20 * scale, topY + 86 * scale, 40 * scale, 5 * scale);
      ctx.fillRect(px - 20 * scale, topY + 104 * scale, 40 * scale, 5 * scale);
    }

    // Arms & hands (gloves vs bare)
    const hasGloves = hasGear("gloves");
    ctx.strokeStyle = hasVest ? "#4a5a64" : "#51616b";
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    ctx.moveTo(px - 22 * scale, topY + 56 * scale);
    ctx.lineTo(px - 34 * scale + stride * 0.4, topY + 114 * scale);
    ctx.moveTo(px + 22 * scale, topY + 56 * scale);
    ctx.lineTo(px + 34 * scale - stride * 0.4, topY + 114 * scale);
    ctx.stroke();

    ctx.fillStyle = hasGloves ? "#2c7a4e" : "#d8a484";
    ctx.beginPath();
    ctx.arc(px - 34 * scale + stride * 0.4, topY + 118 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.arc(px + 34 * scale - stride * 0.4, topY + 118 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Head + Helmet / Mask / Shield
    ctx.fillStyle = "#d8a484";
    ctx.beginPath();
    ctx.arc(px, topY + 25 * scale, 15 * scale, 0, Math.PI * 2);
    ctx.fill();

    if (hasGear("helmet")) {
      ctx.fillStyle = "#e0a91f";
      ctx.beginPath();
      ctx.arc(px, topY + 20 * scale, 17 * scale, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 20 * scale, topY + 18 * scale, 40 * scale, 4 * scale);
    } else {
      // Bare hair clearly visible
      ctx.fillStyle = "#1c1f22";
      ctx.beginPath();
      ctx.arc(px, topY + 19 * scale, 15 * scale, Math.PI * 1.05, -0.05);
      ctx.fill();
    }

    if (hasGear("face_mask")) {
      ctx.fillStyle = "#dceaea";
      ctx.fillRect(px - 8 * scale, topY + 27 * scale, 16 * scale, 9 * scale);
    }

    // Outer person detection bounding box
    const boxX = px - 46 * scale;
    const boxY = topY - 4 * scale;
    const boxW = 92 * scale;
    const boxH = 220 * scale;
    ctx.strokeStyle = "#e0685a";
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Highlight missing sub-regions in dashed red
    ctx.strokeStyle = "#ff796b";
    ctx.lineWidth = compact ? 1.5 : 2;
    ctx.setLineDash([4, 3]);
    if (missingSet.has("helmet") || missingSet.has("face_shield") || missingSet.has("face_mask")) {
      ctx.strokeRect(px - 20 * scale, topY + 2 * scale, 40 * scale, 38 * scale);
    }
    if (missingSet.has("safety_vest")) {
      ctx.strokeRect(px - 25 * scale, topY + 46 * scale, 50 * scale, 84 * scale);
    }
    if (missingSet.has("gloves")) {
      ctx.strokeRect(px - 42 * scale, topY + 106 * scale, 84 * scale, 24 * scale);
    }
    if (missingSet.has("safety_shoes")) {
      ctx.strokeRect(px - 26 * scale, topY + 190 * scale, 52 * scale, 22 * scale);
    }
    ctx.setLineDash([]);

    // Primary violation label pill above box
    const missingLabels = item.missing
      .map((g) => `NO ${GEAR.find((x) => x.id === g)?.short.toUpperCase() ?? g}`)
      .slice(0, 2)
      .join(" · ");
    const tagText = `${missingLabels || "PPE EXCEPTION"} · ${89 + (seed % 9)}%`;
    ctx.font = `600 ${compact ? 9 : 11}px monospace`;
    const tagWidth = Math.min(width - 16, ctx.measureText(tagText).width + 12);
    const tagX = Math.max(8, Math.min(width - tagWidth - 8, boxX));
    ctx.fillStyle = "#ae382a";
    ctx.fillRect(tagX, boxY - (compact ? 17 : 22), tagWidth, compact ? 17 : 22);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(tagText, tagX + 6, boxY - (compact ? 5 : 7));

    // Green compliant badge on right if any gear worn
    if (!compact && hasVest) {
      ctx.fillStyle = "rgba(44, 122, 78, 0.9)";
      ctx.fillRect(boxX + boxW + 6, boxY + 28 * scale, 74, 18);
      ctx.fillStyle = "#fff";
      ctx.font = "600 10px monospace";
      ctx.fillText("VEST OK", boxX + boxW + 12, boxY + 41 * scale);
    }
  }

  // Subtle CCTV scanlines
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }

  // Top & Bottom OSD bars
  ctx.fillStyle = "rgba(11, 16, 19, 0.78)";
  ctx.fillRect(0, 0, width, compact ? 22 : 28);
  ctx.fillRect(0, height - (compact ? 20 : 26), width, compact ? 20 : 26);

  ctx.fillStyle = "#ecedeb";
  ctx.font = `600 ${compact ? 9 : 11}px monospace`;
  ctx.fillText(
    `${item.cameraId} · ${compact ? item.zone : `${cameraName} (${item.zone})`}`,
    8,
    compact ? 14 : 18,
  );

  // REC dot (bottom-right in compact thumbnails so top-right stays clear for severity badge)
  if (!compact) {
    ctx.fillStyle = "#e0685a";
    ctx.beginPath();
    ctx.arc(width - 54, 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecedeb";
    ctx.fillText("PROOF", width - 45, 18);
  } else {
    ctx.fillStyle = "#e0685a";
    ctx.beginPath();
    ctx.arc(width - 12, 11, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const timeStr = formatIstClock(item.at, Math.round(progress * CLIP_SECONDS));
  ctx.fillStyle = "#cbd2d6";
  ctx.font = `500 ${compact ? 9 : 10.5}px monospace`;
  ctx.fillText(`${timeStr} IST`, 8, height - (compact ? 6 : 8));
  if (!compact) {
    const rightTag = "CAMERA FRAME CAPTURE";
    const rw = ctx.measureText(rightTag).width;
    ctx.fillText(rightTag, width - rw - 10, height - 8);
  }
}

export function PpeProofThumb({
  item,
  cameraName,
}: {
  item: SafetyCase;
  cameraName: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawCctvFrame(ctx, canvas.width, canvas.height, item, cameraName, 0.25, true);
  }, [item, cameraName]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={180}
      className="ppe-proof-thumb-canvas"
      aria-label={`Capture snapshot for ${item.title}`}
    />
  );
}

export function PpeProofViewer({
  item,
  cameraName,
}: {
  item: SafetyCase;
  cameraName: string;
}) {
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [progress, setProgress] = useState(0.25);
  const [recording, setRecording] = useState(false);
  const [clipNotice, setClipNotice] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setMode("photo");
    setProgress(0.25);
    setPlaying(true);
    setClipNotice("");
  }, [item.id]);

  useEffect(() => {
    if (mode !== "video" || !playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((prev) => (prev + (dt * speed) / CLIP_SECONDS) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, playing, speed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawCctvFrame(
      ctx,
      canvas.width,
      canvas.height,
      item,
      cameraName,
      mode === "photo" ? 0.25 : progress,
      false,
    );
  }, [mode, progress, item, cameraName]);

  const elapsedSec = useMemo(
    () => Math.round(progress * CLIP_SECONDS),
    [progress],
  );

  const downloadSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `safeact-proof-${item.cameraId}-${item.id.replace(/[^a-z0-9_-]/gi, "_")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const downloadClip = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setClipNotice("Direct video export is unsupported in this browser; use snapshot export or upload an MP4/WebM.");
      return;
    }
    setRecording(true);
    setPlaying(true);
    setClipNotice("Recording 4-second proof clip…");
    try {
      const stream = canvas.captureStream(24);
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `safeact-clip-${item.cameraId}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setRecording(false);
        setClipNotice("Clip exported (.webm).");
      };
      recorder.start();
      setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 4000);
    } catch {
      setRecording(false);
      setClipNotice("Could not record video clip in this browser.");
    }
  };

  return (
    <section className="ppe-proof-box" aria-label="Violation capture proof">
      <div className="ppe-proof-tabs" role="tablist" aria-label="Capture proof mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "photo"}
          className={mode === "photo" ? "active" : ""}
          onClick={() => setMode("photo")}
        >
          <Camera size={14} aria-hidden="true" /> Photo snapshot
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "video"}
          className={mode === "video" ? "active" : ""}
          onClick={() => setMode("video")}
        >
          <Film size={14} aria-hidden="true" /> Video clip ({CLIP_SECONDS}s)
        </button>
      </div>

      <div className="ppe-proof-stage">
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          className="ppe-proof-canvas"
          aria-label={
            mode === "photo"
              ? `Snapshot proof for ${item.title}`
              : `Video clip proof for ${item.title}`
          }
        />
        {mode === "video" && (
          <div className="ppe-video-controls">
            <button
              type="button"
              className="ppe-icon-button"
              aria-label={playing ? "Pause clip" : "Play clip"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button
              type="button"
              className="ppe-icon-button"
              aria-label="Restart clip"
              onClick={() => {
                setProgress(0);
                setPlaying(true);
              }}
            >
              <RotateCcw size={14} />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(progress * 100)}
              aria-label="Clip timeline"
              onChange={(e) => {
                setPlaying(false);
                setProgress(Number(e.target.value) / 100);
              }}
            />
            <span className="ppe-mono">
              00:{String(elapsedSec).padStart(2, "0")} / 00:{CLIP_SECONDS}
            </span>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value) as 0.5 | 1 | 2)}
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1x</option>
              <option value={2}>2x</option>
            </select>
          </div>
        )}
        <div className="ppe-proof-footer">
          <span>
            {item.type === "PPE"
              ? `Flagged missing: ${item.missing.map((g) => GEAR.find((x) => x.id === g)?.label ?? g).join(", ")}`
              : item.title}
          </span>
          <div className="ppe-proof-downloads">
            <button type="button" className="btn ghost" onClick={downloadSnapshot}>
              <Download size={13} /> Save PNG
            </button>
            {mode === "video" && (
              <button
                type="button"
                className="btn ghost"
                disabled={recording}
                onClick={downloadClip}
              >
                <Film size={13} /> {recording ? "Recording…" : "Save WebM"}
              </button>
            )}
          </div>
        </div>
        {clipNotice && <p className="ppe-proof-notice" role="status">{clipNotice}</p>}
      </div>
    </section>
  );
}
