import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Film, Pause, Play, RotateCcw } from "lucide-react";
import type {
  CheckCategory,
  MetrologyCase,
  MetrologyMeasurement,
  ToleranceVerdict,
} from "./data";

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

export interface MetrologySceneSpec {
  cameraId: string;
  zone: string;
  at: string;
  elementCode: string;
  elementType: string;
  primaryCheck: CheckCategory;
  cameraDistanceM: number;
  mmPerPx: number;
  lengthPx: number;
  widthPx: number;
  lengthMm: number;
  nominalLengthMm: number;
  widthMm: number;
  nominalWidthMm: number;
  diagonalDeltaMm: number;
  insertOffsetMm: number;
  confidencePct: number;
  verdict: ToleranceVerdict;
  /** Optional relative zoom override for the Distance & Pixel-Scale interactive box test */
  apparentScaleFactor?: number;
}

function drawMetrologyFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: MetrologySceneSpec,
  cameraName: string,
  progress: number,
  compact = false,
) {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#0f1519");
  bg.addColorStop(1, "#172026");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const toneColor =
    spec.verdict === "Fail"
      ? "#e0685a"
      : spec.verdict === "Near limit"
        ? "#d89a3c"
        : "#44c084";

  // Calibrated casting bed metric grid
  ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  ctx.lineWidth = 1;
  const gridStep = compact ? 28 : 48;
  for (let x = gridStep; x < width; x += gridStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = gridStep; y < height; y += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Calibration ChArUco fiducial plate in top-left of casting bed
  const fidX = width * 0.055;
  const fidY = height * 0.16;
  const cell = compact ? 7 : 12;
  ctx.fillStyle = "#e6ece8";
  ctx.fillRect(fidX - 2, fidY - 2, cell * 4 + 4, cell * 3 + 4);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#12181c" : "#f5f8f6";
      ctx.fillRect(fidX + c * cell, fidY + r * cell, cell, cell);
    }
  }
  if (!compact) {
    ctx.fillStyle = "#8fd0c4";
    ctx.font = "600 10px ui-monospace, monospace";
    ctx.fillText(`CALIB TARGET · ${spec.mmPerPx.toFixed(3)} mm/px`, fidX, fidY + cell * 3 + 16);
  }

  // Element / Box geometry scaled proportionally (shrinks as distance Z increases)
  const ratio = Math.min(2.8, Math.max(1.2, spec.nominalLengthMm / Math.max(1, spec.nominalWidthMm)));
  const zoom = spec.apparentScaleFactor ?? 1;
  const jitter = Math.sin(progress * Math.PI * 2) * (compact ? 1 : 2);
  const boxH = Math.min(height * 0.56, Math.max(height * 0.18, height * 0.44 * zoom));
  const boxW = Math.min(width * 0.68, boxH * ratio * 0.92);
  const bx = (width - boxW) * 0.5 + jitter;
  const by = (height - boxH) * 0.53;

  // Cast panel / box body
  ctx.fillStyle = "rgba(42, 57, 65, 0.72)";
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = toneColor;
  ctx.lineWidth = compact ? 2 : 3;
  ctx.strokeRect(bx, by, boxW, boxH);

  // Corner keypoint crosshairs & diagonals (Squareness check D1 / D2)
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle =
    spec.primaryCheck === "Squareness" && spec.verdict === "Fail"
      ? "rgba(224, 104, 90, 0.75)"
      : "rgba(143, 208, 196, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + boxW, by + boxH);
  ctx.moveTo(bx + boxW, by);
  ctx.lineTo(bx, by + boxH);
  ctx.stroke();
  ctx.restore();

  // Corner fiducial ticks
  const cr = compact ? 4 : 6;
  ctx.fillStyle = "#8fd0c4";
  for (const [cx, cy] of [
    [bx, by],
    [bx + boxW, by],
    [bx, by + boxH],
    [bx + boxW, by + boxH],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sleeve / Insert cut-out positions inside element
  const inserts = [
    [bx + boxW * 0.2, by + boxH * 0.25],
    [bx + boxW * 0.8, by + boxH * 0.25],
    [bx + boxW * 0.2, by + boxH * 0.75],
    [bx + boxW * 0.8, by + boxH * 0.75],
  ];
  inserts.forEach(([ix, iy], idx) => {
    const isErr = spec.primaryCheck === "Insert" && spec.verdict === "Fail" && idx === 1;
    const dx = isErr ? (compact ? 4 : 7) : 0;
    const r = compact ? 5 : 8;
    ctx.strokeStyle = isErr ? "#e0685a" : "#8fd0c4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ix + dx, iy, r, 0, Math.PI * 2);
    ctx.stroke();
    // Datum crosshair
    ctx.beginPath();
    ctx.moveTo(ix - r * 1.4, iy);
    ctx.lineTo(ix + r * 1.4, iy);
    ctx.moveTo(ix, iy - r * 1.4);
    ctx.lineTo(ix, iy + r * 1.4);
    ctx.stroke();
  });

  // Top Length dimension callout arrow & label (pixels -> mm)
  const dimY = by - (compact ? 14 : 24);
  ctx.strokeStyle = toneColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx, dimY);
  ctx.lineTo(bx + boxW, dimY);
  ctx.moveTo(bx, dimY - 5);
  ctx.lineTo(bx, dimY + 5);
  ctx.moveTo(bx + boxW, dimY - 5);
  ctx.lineTo(bx + boxW, dimY + 5);
  ctx.stroke();

  const label = `L ${spec.lengthMm.toFixed(1)} mm (${spec.lengthPx} px) · Z ${spec.cameraDistanceM.toFixed(2)} m`;
  ctx.font = `700 ${compact ? 10 : 12}px ui-monospace, monospace`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = toneColor;
  ctx.fillRect(bx + boxW * 0.5 - tw * 0.5 - 8, dimY - (compact ? 18 : 24), tw + 16, compact ? 16 : 20);
  ctx.fillStyle = "#0b1113";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(label, bx + boxW * 0.5, dimY - (compact ? 10 : 14));
  ctx.textAlign = "left";

  // Left Width dimension label
  if (!compact) {
    ctx.fillStyle = "#d9e3df";
    ctx.font = "600 11px ui-monospace, monospace";
    ctx.fillText(`W ${spec.widthMm.toFixed(1)} mm`, bx + 10, by + boxH - 16);
    ctx.fillStyle = "#8ea39f";
    ctx.fillText(`${spec.widthPx} px · ΔD ${spec.diagonalDeltaMm.toFixed(1)} mm`, bx + 10, by + boxH - 34);
  }

  // Camera HUD & Telemetry bar
  ctx.fillStyle = "rgba(0,0,0,0.58)";
  ctx.fillRect(0, 0, width, compact ? 22 : 34);
  ctx.fillStyle = "#dbe4e0";
  ctx.font = `600 ${compact ? 10 : 12}px ui-monospace, monospace`;
  ctx.fillText(
    compact
      ? `${spec.cameraId} · ${spec.elementCode}`
      : `${spec.cameraId} · ${cameraName} (${spec.zone}) · ${spec.elementCode} ${spec.elementType}`,
    12,
    compact ? 11 : 17,
  );

  ctx.fillStyle = toneColor;
  ctx.font = `700 ${compact ? 9 : 11}px ui-monospace, monospace`;
  ctx.textAlign = "right";
  ctx.fillText(
    spec.verdict === "Fail" ? "● FAIL" : spec.verdict === "Near limit" ? "● NEAR LIMIT" : "● PASS",
    width - 12,
    compact ? 11 : 17,
  );
  ctx.textAlign = "left";

  // Bottom bar with Distance Z & IST clock
  if (!compact) {
    ctx.fillStyle = "rgba(0,0,0,0.58)";
    ctx.fillRect(0, height - 28, width, 28);
    ctx.fillStyle = "#d0dad6";
    ctx.font = "500 11px ui-monospace, monospace";
    const sec = Math.round(progress * CLIP_SECONDS);
    ctx.fillText(`${formatIstClock(spec.at, sec)} IST`, 12, height - 14);
    ctx.textAlign = "right";
    ctx.fillText(
      `DIST Z ${spec.cameraDistanceM.toFixed(2)} m · SCALE ${spec.mmPerPx.toFixed(3)} mm/px`,
      width - 12,
      height - 14,
    );
    ctx.textAlign = "left";
  }
}

export function fromMetrologySample(
  item: MetrologyMeasurement | MetrologyCase,
  apparentScaleFactor?: number,
): MetrologySceneSpec {
  return {
    cameraId: item.cameraId,
    zone: item.zone,
    at: item.at,
    elementCode: item.elementCode,
    elementType: item.elementType,
    primaryCheck: item.primaryCheck,
    cameraDistanceM: item.cameraDistanceM,
    mmPerPx: item.mmPerPx,
    lengthPx: item.lengthPx,
    widthPx: item.widthPx,
    lengthMm: item.lengthMm,
    nominalLengthMm: item.nominalLengthMm,
    widthMm: item.widthMm,
    nominalWidthMm: item.nominalWidthMm,
    diagonalDeltaMm: item.diagonalDeltaMm,
    insertOffsetMm: item.insertOffsetMm,
    confidencePct: "confidencePct" in item ? item.confidencePct : 97,
    verdict: item.verdict,
    apparentScaleFactor,
  };
}

export function MeasurementProofThumb({
  item,
  cameraName,
}: {
  item: MetrologyMeasurement | MetrologyCase;
  cameraName: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const spec = useMemo(() => fromMetrologySample(item), [item]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawMetrologyFrame(ctx, canvas.width, canvas.height, spec, cameraName, 0.35, true);
  }, [spec, cameraName]);

  return (
    <canvas
      ref={ref}
      width={400}
      height={225}
      className="ppe-thumb-canvas"
      aria-label={`Metrology frame for ${item.elementCode}`}
    />
  );
}

export function LiveMetrologyScene({
  item,
  cameraName,
  tick,
  apparentScaleFactor,
}: {
  item: MetrologySceneSpec;
  cameraName: string;
  tick: number;
  apparentScaleFactor?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const spec = useMemo(
    () => (apparentScaleFactor !== undefined ? { ...item, apparentScaleFactor } : item),
    [item, apparentScaleFactor],
  );

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawMetrologyFrame(
      ctx,
      canvas.width,
      canvas.height,
      spec,
      cameraName,
      (tick % 24) / 24,
      false,
    );
  }, [spec, cameraName, tick]);

  return (
    <canvas
      ref={ref}
      width={960}
      height={540}
      className="ppe-proof-canvas"
      aria-label={`Live calibrated frame for ${item.cameraId}`}
    />
  );
}

export function MeasurementProofViewer({
  item,
  cameraName,
}: {
  item: MetrologyCase;
  cameraName: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [exportState, setExportState] = useState("");
  const spec = useMemo(() => fromMetrologySample(item), [item]);

  useEffect(() => {
    setMode("photo");
    setPlaying(true);
    setProgress(0);
    setExportState("");
  }, [item.id]);

  useEffect(() => {
    if (mode !== "video" || !playing) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((prev) => (prev + dt / CLIP_SECONDS) % 1);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [mode, playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawMetrologyFrame(
      ctx,
      canvas.width,
      canvas.height,
      spec,
      cameraName,
      mode === "photo" ? 0.35 : progress,
      false,
    );
  }, [spec, cameraName, mode, progress]);

  const downloadImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${item.elementCode}-${item.cameraId}.png`;
    a.click();
  };

  const downloadClip = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === "undefined") {
      setExportState("Video recording is unsupported in this browser.");
      return;
    }
    try {
      setExportState("Encoding 12s WebM clip...");
      const stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${item.elementCode}-${item.cameraId}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setExportState("");
      };
      recorder.start();
      window.setTimeout(() => recorder.stop(), 1800);
    } catch {
      setExportState("Could not record video in this browser.");
    }
  };

  return (
    <div className="ppe-proof-viewer">
      <div className="ppe-proof-modes" role="tablist" aria-label="Proof media">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "photo"}
          className={mode === "photo" ? "active" : ""}
          onClick={() => setMode("photo")}
        >
          <Camera size={14} /> Photo snapshot
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "video"}
          className={mode === "video" ? "active" : ""}
          onClick={() => setMode("video")}
        >
          <Film size={14} /> Video clip (12s)
        </button>
      </div>

      <div className="ppe-proof-stage">
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          className="ppe-proof-canvas"
          aria-label="Calibrated dimensional inspection frame"
        />
      </div>

      {mode === "video" && (
        <div className="ppe-video-bar">
          <button
            type="button"
            className="btn ghost"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setProgress(0);
              setPlaying(true);
            }}
          >
            <RotateCcw size={14} /> Replay
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={progress}
            aria-label="Playback position"
            onChange={(e) => setProgress(Number(e.target.value))}
          />
          <span className="ppe-mono">
            {Math.round(progress * CLIP_SECONDS)}s / {CLIP_SECONDS}s
          </span>
        </div>
      )}

      <div className="ppe-proof-foot">
        <span>
          {item.elementCode} · {item.cameraDistanceM.toFixed(2)} m · {item.mmPerPx.toFixed(3)} mm/px
        </span>
        <div className="ppe-proof-actions">
          {mode === "photo" ? (
            <button type="button" className="btn ghost" onClick={downloadImage}>
              <Download size={14} /> Save PNG
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={downloadClip}>
              <Download size={14} /> Save WebM
            </button>
          )}
        </div>
      </div>
      {exportState && <p className="ppe-feedback-note">{exportState}</p>}
    </div>
  );
}
