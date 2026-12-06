import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Film, Pause, Play, RotateCcw } from "lucide-react";
import type { DefectCase, InspectedElement } from "./data";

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

export interface SceneItem {
  cameraId: string;
  zone: string;
  at: string;
  elementCode: string;
  material: string;
  category: string;
  defectClass: string;
  defectAreaPct: number;
  tilesFlagged: number;
  tilesTotal: number;
  confidencePct: number;
  verdict: "Pass" | "Rework" | "Reject";
}

function drawInspectionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: SceneItem,
  cameraName: string,
  progress: number,
  compact = false,
) {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#10161a");
  bg.addColorStop(1, "#182026");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Overhead conveyor bed / inspection table
  const px = width * 0.14;
  const py = height * 0.16;
  const pw = width * 0.72;
  const ph = height * 0.68;

  ctx.fillStyle =
    item.category === "Weld" || item.category === "Metal"
      ? "#252e34"
      : item.category === "PCB"
        ? "#143026"
        : "#2c3338";
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = "#415058";
  ctx.lineWidth = compact ? 1.5 : 2;
  ctx.strokeRect(px, py, pw, ph);

  // Physical tile grid overlay (100mm x 100mm tiles)
  const cols = 10;
  const rows = 6;
  const tw = pw / cols;
  const th = ph / rows;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  for (let c = 1; c < cols; c++) {
    ctx.beginPath();
    ctx.moveTo(px + c * tw, py);
    ctx.lineTo(px + c * tw, py + ph);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(px, py + r * th);
    ctx.lineTo(px + pw, py + r * th);
    ctx.stroke();
  }

  // Animated laser / model scan sweep line during video / live scan
  const scanX = px + ((progress * 1.4) % 1) * pw;
  ctx.strokeStyle = "rgba(53, 178, 187, 0.55)";
  ctx.lineWidth = compact ? 1.5 : 2;
  ctx.beginPath();
  ctx.moveTo(scanX, py);
  ctx.lineTo(scanX, py + ph);
  ctx.stroke();

  if (item.verdict === "Pass") {
    // Clean baseline green stamp
    ctx.strokeStyle = "#44c084";
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);
    ctx.fillStyle = "rgba(68, 192, 132, 0.14)";
    ctx.fillRect(px + 4, py + 4, pw - 8, ph - 8);
    const label = `${item.elementCode} · CLEAN SURFACE · ${item.confidencePct}%`;
    ctx.font = `700 ${compact ? 10 : 12}px monospace`;
    const lw = ctx.measureText(label).width + 16;
    ctx.fillStyle = "#44c084";
    ctx.fillRect(px + 12, py + 12, lw, compact ? 20 : 24);
    ctx.fillStyle = "#0b1410";
    ctx.fillText(label, px + 20, py + (compact ? 25 : 28));
  } else {
    const color = item.verdict === "Reject" ? "#e0685a" : "#e0a91f";
    // Flagged tile patch + defect signature
    const dx = px + tw * 3.1;
    const dy = py + th * 1.6;
    const dw = tw * 3.2;
    const dh = th * 2.4;

    ctx.fillStyle =
      item.verdict === "Reject"
        ? "rgba(224, 104, 90, 0.24)"
        : "rgba(224, 169, 31, 0.22)";
    ctx.fillRect(dx, dy, dw, dh);

    if (item.defectClass.toLowerCase().includes("crack")) {
      ctx.strokeStyle = color;
      ctx.lineWidth = compact ? 2 : 3;
      ctx.beginPath();
      ctx.moveTo(dx + 12, dy + dh * 0.8);
      ctx.lineTo(dx + dw * 0.35, dy + dh * 0.45);
      ctx.lineTo(dx + dw * 0.62, dy + dh * 0.56);
      ctx.lineTo(dx + dw - 10, dy + dh * 0.2);
      ctx.stroke();
    } else if (item.category === "Weld") {
      ctx.strokeStyle = "#8ca1ad";
      ctx.lineWidth = compact ? 4 : 6;
      ctx.beginPath();
      ctx.moveTo(px + 20, py + ph * 0.5);
      ctx.lineTo(px + pw - 20, py + ph * 0.5);
      ctx.stroke();
      ctx.fillStyle = color;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(dx + 22 + i * 24, py + ph * 0.5, compact ? 3 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(
          dx + (i + 0.6) * (dw / 5.5),
          dy + dh * (0.35 + ((i * 3) % 4) * 0.12),
          compact ? 3 : 5,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(dx, dy, dw, dh);

    const tag = `${item.defectClass.toUpperCase()} · ${item.defectAreaPct}% AREA · ${item.confidencePct}%`;
    ctx.font = `700 ${compact ? 9 : 11}px monospace`;
    const tagW = ctx.measureText(tag).width + 14;
    ctx.fillStyle = color;
    ctx.fillRect(dx, dy - (compact ? 17 : 22), tagW, compact ? 17 : 22);
    ctx.fillStyle = "#0b1214";
    ctx.fillText(tag, dx + 7, dy - (compact ? 5 : 7));
  }

  if (!compact) {
    ctx.fillStyle = "rgba(10, 15, 19, 0.78)";
    ctx.fillRect(0, 0, width, 28);
    ctx.fillRect(0, height - 26, width, 26);
    ctx.fillStyle = "#e2ecef";
    ctx.font = "600 11px monospace";
    ctx.fillText(
      `${item.cameraId} · ${cameraName} (${item.zone}) · ELEMENT ${item.elementCode}`,
      10,
      18,
    );
    ctx.fillStyle = item.verdict === "Pass" ? "#44c084" : "#e0685a";
    ctx.beginPath();
    ctx.arc(width - 56, 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2ecef";
    ctx.fillText(item.verdict === "Pass" ? "PASS" : "QC", width - 47, 18);
    ctx.font = "500 11px monospace";
    ctx.fillText(
      `${formatIstClock(item.at, Math.round(progress * CLIP_SECONDS))} IST`,
      10,
      height - 8,
    );
    const rightTag = `TILES ${item.tilesFlagged}/${item.tilesTotal} · OVERHEAD VERIFICATION`;
    ctx.fillText(rightTag, width - ctx.measureText(rightTag).width - 10, height - 8);
  }
}

export function fromInspected(item: InspectedElement): SceneItem {
  return {
    cameraId: item.cameraId,
    zone: item.station,
    at: item.at,
    elementCode: item.elementCode,
    material: item.material,
    category: item.category,
    defectClass: item.defectClass,
    defectAreaPct: item.defectAreaPct,
    tilesFlagged: item.tilesFlagged,
    tilesTotal: item.tilesTotal,
    confidencePct: item.confidencePct,
    verdict: item.verdict,
  };
}

export function DefectProofThumb({
  item,
  cameraName,
}: {
  item: DefectCase;
  cameraName: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) drawInspectionFrame(ctx, c.width, c.height, item, cameraName, 0.35, true);
  }, [item, cameraName]);

  return (
    <canvas
      ref={ref}
      width={320}
      height={180}
      className="ppe-proof-thumb-canvas"
      aria-label={`Inspection snapshot for ${item.title}`}
    />
  );
}

export function LiveOverheadScene({
  item,
  cameraName,
  tick,
}: {
  item: SceneItem;
  cameraName: string;
  tick: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) {
      drawInspectionFrame(
        ctx,
        c.width,
        c.height,
        item,
        cameraName,
        ((tick % 10) / 10),
        false,
      );
    }
  }, [item, cameraName, tick]);

  return (
    <canvas
      ref={ref}
      width={960}
      height={540}
      className="ppe-proof-canvas"
      aria-label={`Live overhead QC inspection of ${item.elementCode}`}
    />
  );
}

export function DefectProofViewer({
  item,
  cameraName,
}: {
  item: DefectCase;
  cameraName: string;
}) {
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [progress, setProgress] = useState(0.35);
  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState("");
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setMode("photo");
    setProgress(0.35);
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
      drawInspectionFrame(
        ctx,
        c.width,
        c.height,
        item,
        cameraName,
        mode === "photo" ? 0.35 : progress,
        false,
      );
    }
  }, [mode, progress, item, cameraName]);

  const elapsedSec = useMemo(() => Math.round(progress * CLIP_SECONDS), [progress]);

  const downloadPng = () => {
    const c = ref.current;
    if (!c) return;
    const a = document.createElement("a");
    a.download = `safeact-defect-${item.elementCode}.png`;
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
    setNotice("Recording 4-second inspection clip…");
    try {
      const recorder = new MediaRecorder(c.captureStream(24), { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => ev.data.size > 0 && chunks.push(ev.data);
      recorder.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `safeact-defect-${item.elementCode}.webm`;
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
    <section className="ppe-proof-box" aria-label="Defect capture proof">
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
          aria-label={`Inspection snapshot for ${item.title}`}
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
            {item.elementCode} · {item.material} · {item.tilesFlagged}/{item.tilesTotal} tiles affected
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
