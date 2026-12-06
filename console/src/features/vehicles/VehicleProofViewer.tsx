import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Film, Pause, Play, RotateCcw } from "lucide-react";
import type { VehicleCase } from "./data";

const CLIP_SECONDS = 12;

function formatIstClock(iso: string, offsetSec = 0) {
  return new Date(Date.parse(iso) + offsetSec * 1000).toLocaleString("en-IN", {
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

function drawVehicleFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: VehicleCase,
  cameraName: string,
  progress: number,
  compact = false,
) {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#10171b");
  bg.addColorStop(0.5, "#182127");
  bg.addColorStop(1, "#202a30");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Yard road perspective
  const horizonY = height * 0.4;
  ctx.fillStyle = "#1b2328";
  ctx.fillRect(0, horizonY, width, height - horizonY);
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const xb = (width / 8) * i;
    const xt = width * 0.5 + (xb - width * 0.5) * 0.45;
    ctx.beginPath();
    ctx.moveTo(xt, horizonY);
    ctx.lineTo(xb, height);
    ctx.stroke();
  }

  // Yellow yard lane markings
  ctx.strokeStyle = "rgba(224, 169, 31, 0.48)";
  ctx.lineWidth = compact ? 2 : 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(width * 0.12, height);
  ctx.lineTo(width * 0.36, horizonY);
  ctx.moveTo(width * 0.88, height);
  ctx.lineTo(width * 0.64, horizonY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Moving vehicle box silhouette
  const vx = width * (0.28 + Math.sin(progress * Math.PI * 2) * 0.05);
  const vy = height * 0.42;
  const vw = width * 0.32;
  const vh = height * 0.34;

  // Vehicle cab + bed
  ctx.fillStyle = "#2b3942";
  ctx.fillRect(vx + vw * 0.08, vy + vh * 0.18, vw * 0.84, vh * 0.68);
  ctx.fillStyle = "#d9a42a";
  ctx.fillRect(vx + vw * 0.12, vy + vh * 0.24, vw * 0.26, vh * 0.44);
  ctx.fillStyle = "#0e1417";
  ctx.beginPath();
  ctx.arc(vx + vw * 0.25, vy + vh * 0.88, height * 0.045, 0, Math.PI * 2);
  ctx.arc(vx + vw * 0.76, vy + vh * 0.88, height * 0.045, 0, Math.PI * 2);
  ctx.fill();

  const color =
    item.type === "Near-miss"
      ? "#e0685a"
      : item.type === "Zone breach"
        ? "#e0a91f"
        : "#35b2bb";

  if (item.type === "Near-miss") {
    // Swept path polygon + worker
    ctx.fillStyle = "rgba(224, 104, 90, 0.2)";
    ctx.strokeStyle = "#e0685a";
    ctx.lineWidth = compact ? 1.5 : 2;
    ctx.strokeRect(vx + vw * 0.86, vy + vh * 0.2, width * 0.2, vh * 0.72);
    ctx.fillRect(vx + vw * 0.86, vy + vh * 0.2, width * 0.2, vh * 0.72);
    const px = vx + vw * 1.02;
    const py = vy + vh * 0.45;
    ctx.fillStyle = "#d9df43";
    ctx.fillRect(px, py, width * 0.04, height * 0.15);
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath();
    ctx.arc(px + width * 0.02, py - height * 0.025, height * 0.022, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.type === "Zone breach") {
    // Restricted zone boundary polygon
    ctx.fillStyle = "rgba(224, 169, 31, 0.18)";
    ctx.strokeStyle = "#e0a91f";
    ctx.lineWidth = compact ? 1.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.18, height * 0.88);
    ctx.lineTo(width * 0.26, height * 0.45);
    ctx.lineTo(width * 0.78, height * 0.45);
    ctx.lineTo(width * 0.84, height * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Detection box + label
  ctx.strokeStyle = color;
  ctx.lineWidth = compact ? 2 : 2.5;
  ctx.strokeRect(vx, vy, vw, vh);
  const tagText =
    item.type === "Overspeed"
      ? `${item.speedKmh ?? 22} KM/H (LIMIT ${item.speedLimitKmh ?? 15})`
      : item.type === "Zone breach"
        ? `ZONE BREACH · ${item.dwellSec ?? 18}S`
        : `SWEPT PATH · ${item.distanceM ?? 1.4}M`;
  ctx.font = `700 ${compact ? 9 : 11}px monospace`;
  const tagW = ctx.measureText(tagText).width + 14;
  ctx.fillStyle = color;
  ctx.fillRect(vx, vy - (compact ? 17 : 22), tagW, compact ? 17 : 22);
  ctx.fillStyle = "#0d1417";
  ctx.fillText(tagText, vx + 7, vy - (compact ? 5 : 7));

  if (!compact) {
    ctx.fillStyle = "rgba(11, 16, 20, 0.72)";
    ctx.fillRect(0, 0, width, 28);
    ctx.fillRect(0, height - 26, width, 26);
    ctx.fillStyle = "#e2ecef";
    ctx.font = "600 11px monospace";
    ctx.fillText(`${item.cameraId} · ${cameraName} (${item.zone})`, 10, 18);
    ctx.fillStyle = "#e0685a";
    ctx.beginPath();
    ctx.arc(width - 56, 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2ecef";
    ctx.fillText("PROOF", width - 47, 18);
    ctx.font = "500 11px monospace";
    ctx.fillText(
      `${formatIstClock(item.at, Math.round(progress * CLIP_SECONDS))} IST`,
      10,
      height - 8,
    );
    const rightTag = "CAMERA FRAME CAPTURE";
    ctx.fillText(rightTag, width - ctx.measureText(rightTag).width - 10, height - 8);
  }
}

export function VehicleProofThumb({
  item,
  cameraName,
}: {
  item: VehicleCase;
  cameraName: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) drawVehicleFrame(ctx, c.width, c.height, item, cameraName, 0.25, true);
  }, [item, cameraName]);

  return (
    <canvas
      ref={ref}
      width={320}
      height={180}
      className="ppe-proof-thumb-canvas"
      aria-label={`Snapshot for ${item.title}`}
    />
  );
}

export function VehicleProofViewer({
  item,
  cameraName,
}: {
  item: VehicleCase;
  cameraName: string;
}) {
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [progress, setProgress] = useState(0.25);
  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState("");
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setMode("photo");
    setProgress(0.25);
    setPlaying(true);
    setNotice("");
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
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) {
      drawVehicleFrame(
        ctx,
        c.width,
        c.height,
        item,
        cameraName,
        mode === "photo" ? 0.25 : progress,
        false,
      );
    }
  }, [mode, progress, item, cameraName]);

  const elapsedSec = useMemo(() => Math.round(progress * CLIP_SECONDS), [progress]);

  const downloadPng = () => {
    const c = ref.current;
    if (!c) return;
    const a = document.createElement("a");
    a.download = `safeact-vehicle-${item.cameraId}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  };

  const downloadClip = () => {
    const c = ref.current;
    if (!c || typeof MediaRecorder === "undefined" || !c.captureStream) {
      setNotice("Direct video export is unsupported in this browser.");
      return;
    }
    setRecording(true);
    setPlaying(true);
    setNotice("Recording 4-second proof clip…");
    try {
      const recorder = new MediaRecorder(c.captureStream(24), { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => ev.data.size > 0 && chunks.push(ev.data);
      recorder.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `safeact-vehicle-${item.cameraId}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setRecording(false);
        setNotice("Clip exported (.webm).");
      };
      recorder.start();
      setTimeout(() => recorder.state === "recording" && recorder.stop(), 4000);
    } catch {
      setRecording(false);
      setNotice("Could not record clip in this browser.");
    }
  };

  return (
    <section className="ppe-proof-box" aria-label="Incident capture proof">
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
          ref={ref}
          width={960}
          height={540}
          className="ppe-proof-canvas"
          aria-label={`Visual proof for ${item.title}`}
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
            {item.vehicleLabel} · {item.type}
          </span>
          <div className="ppe-proof-downloads">
            <button type="button" className="btn ghost" onClick={downloadPng}>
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
        {notice && <p className="ppe-proof-notice" role="status">{notice}</p>}
      </div>
    </section>
  );
}
