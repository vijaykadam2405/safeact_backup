import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Film, Pause, Play, RotateCcw } from "lucide-react";
import type {
  AlarmState,
  ChannelKind,
  InstrumentReadingSample,
  ReadingCase,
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

export interface OpticalSceneItem {
  cameraId: string;
  zone: string;
  at: string;
  meterName: string;
  channelKind: ChannelKind;
  displayValue: string;
  minLimit: number | null;
  maxLimit: number | null;
  confidencePct: number;
  needleAngleDeg: number | null;
  alarmState: AlarmState;
}

function drawOpticalFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: OpticalSceneItem,
  cameraName: string,
  progress: number,
  compact = false,
) {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#10161a");
  bg.addColorStop(1, "#182127");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const alarm = item.alarmState !== "In band";
  const color = alarm ? "#e0685a" : "#44c084";

  // Subtle background panel texture
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  if (item.channelKind === "Analog") {
    // Analog circular dial gauge + angle keypoint geometry
    const cx = width * 0.5;
    const cy = height * 0.52;
    const r = Math.min(width, height) * 0.28;

    ctx.fillStyle = "#1f2930";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#526570";
    ctx.lineWidth = compact ? 3 : 4;
    ctx.stroke();

    // Scale arc + danger arc
    ctx.strokeStyle = "#44c084";
    ctx.lineWidth = compact ? 4 : 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, Math.PI * 0.75, Math.PI * 1.85);
    ctx.stroke();

    ctx.strokeStyle = "#e0685a";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, Math.PI * 1.85, Math.PI * 2.25);
    ctx.stroke();

    // Needle tip keypoint vector
    const baseAngle = item.needleAngleDeg ?? 145;
    const jitter = Math.sin(progress * Math.PI * 2) * 3;
    const rad = ((135 + baseAngle + jitter) * Math.PI) / 180;
    const tipX = cx + Math.cos(rad) * r * 0.72;
    const tipY = cy + Math.sin(rad) * r * 0.72;

    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 2.5 : 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tipX, tipY, compact ? 4 : 6, 0, Math.PI * 2);
    ctx.arc(cx, cy, compact ? 4 : 6, 0, Math.PI * 2);
    ctx.fill();

    // Bounding ROI box
    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 1.5 : 2;
    ctx.strokeRect(cx - r * 1.1, cy - r * 1.1, r * 2.2, r * 2.2);

    const tag = `${item.displayValue} · ANGLE ${baseAngle}° · ${item.confidencePct}%`;
    ctx.font = `700 ${compact ? 9 : 11}px monospace`;
    const tw = ctx.measureText(tag).width + 14;
    ctx.fillStyle = color;
    ctx.fillRect(cx - r * 1.1, cy - r * 1.1 - (compact ? 17 : 22), tw, compact ? 17 : 22);
    ctx.fillStyle = "#0b1214";
    ctx.fillText(tag, cx - r * 1.1 + 7, cy - r * 1.1 - (compact ? 5 : 7));
  } else if (item.channelKind === "QR / Barcode") {
    // 2D DataMatrix / QR square finder pattern + link badge
    const bx = width * 0.34;
    const by = height * 0.24;
    const size = Math.min(width, height) * 0.52;
    ctx.fillStyle = "#e6edf0";
    ctx.fillRect(bx, by, size, size);
    ctx.fillStyle = "#11181c";
    const cell = size / 7;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if ((r === 0 || c === 0 || (r + c) % 2 === 0) && !(r === 3 && c === 3)) {
          ctx.fillRect(bx + c * cell + 2, by + r * cell + 2, cell - 4, cell - 4);
        }
      }
    }
    ctx.strokeStyle = "#35b2bb";
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(bx - 10, by - 10, size + 20, size + 20);
    const tag = `DECODED ${item.displayValue} · ${item.confidencePct}%`;
    ctx.font = `700 ${compact ? 9 : 11}px monospace`;
    ctx.fillStyle = "#35b2bb";
    ctx.fillRect(bx - 10, by - (compact ? 26 : 32), ctx.measureText(tag).width + 14, compact ? 16 : 22);
    ctx.fillStyle = "#0b1214";
    ctx.fillText(tag, bx - 3, by - (compact ? 14 : 17));
  } else {
    // Digital 7-seg LCD / Roller counter / Laser-Engraved metal housing
    const pw = width * 0.56;
    const ph = height * 0.38;
    const px = (width - pw) * 0.5;
    const py = (height - ph) * 0.5;

    ctx.fillStyle =
      item.channelKind === "Digital"
        ? "#0d1b18"
        : item.channelKind === "Roller"
          ? "#181e22"
          : "#2b353c";
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle =
      item.channelKind === "Digital"
        ? alarm
          ? "#ff7a6b"
          : "#53f0a4"
        : "#e2ecef";
    ctx.font = `700 ${compact ? 22 : 36}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.displayValue, width * 0.5, height * 0.5);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    const tag =
      item.minLimit !== null && item.maxLimit !== null
        ? `${item.channelKind.toUpperCase()} · BAND ${item.minLimit}–${item.maxLimit} ${item.confidencePct}%`
        : `${item.channelKind.toUpperCase()} OCR · ${item.confidencePct}%`;
    ctx.font = `700 ${compact ? 9 : 11}px monospace`;
    ctx.fillStyle = color;
    ctx.fillRect(px, py - (compact ? 17 : 22), ctx.measureText(tag).width + 14, compact ? 17 : 22);
    ctx.fillStyle = "#0b1214";
    ctx.fillText(tag, px + 7, py - (compact ? 5 : 7));
  }

  if (!compact) {
    ctx.fillStyle = "rgba(10, 15, 19, 0.78)";
    ctx.fillRect(0, 0, width, 28);
    ctx.fillRect(0, height - 26, width, 26);
    ctx.fillStyle = "#e2ecef";
    ctx.font = "600 11px monospace";
    ctx.fillText(`${item.cameraId} · ${cameraName} (${item.zone}) · ${item.meterName}`, 10, 18);
    ctx.fillStyle = alarm ? "#e0685a" : "#44c084";
    ctx.beginPath();
    ctx.arc(width - 62, 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2ecef";
    ctx.fillText(alarm ? "ALARM" : "READ", width - 53, 18);
    ctx.font = "500 11px monospace";
    ctx.fillText(
      `${formatIstClock(item.at, Math.round(progress * CLIP_SECONDS))} IST`,
      10,
      height - 8,
    );
    const rightTag = "OPTICAL METER CAPTURE";
    ctx.fillText(rightTag, width - ctx.measureText(rightTag).width - 10, height - 8);
  }
}

export function fromReadingSample(item: InstrumentReadingSample): OpticalSceneItem {
  return {
    cameraId: item.cameraId,
    zone: item.zone,
    at: item.at,
    meterName: item.meterName,
    channelKind: item.channelKind,
    displayValue: item.displayValue,
    minLimit: item.minLimit,
    maxLimit: item.maxLimit,
    confidencePct: item.confidencePct,
    needleAngleDeg: item.needleAngleDeg,
    alarmState: item.alarmState,
  };
}

export function fromReadingCase(item: ReadingCase): OpticalSceneItem {
  return {
    cameraId: item.cameraId,
    zone: item.zone,
    at: item.at,
    meterName: item.meterName,
    channelKind: item.channelKind,
    displayValue: item.displayValue,
    minLimit: item.minLimit,
    maxLimit: item.maxLimit,
    confidencePct: item.confidencePct,
    needleAngleDeg: item.channelKind === "Analog" ? 195 : null,
    alarmState: item.alarmState,
  };
}

export function ReadingProofThumb({
  item,
  cameraName,
}: {
  item: ReadingCase;
  cameraName: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) {
      drawOpticalFrame(ctx, c.width, c.height, fromReadingCase(item), cameraName, 0.25, true);
    }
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

export function LiveOpticalScene({
  item,
  cameraName,
  tick,
}: {
  item: OpticalSceneItem;
  cameraName: string;
  tick: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) {
      drawOpticalFrame(ctx, c.width, c.height, item, cameraName, (tick % 10) / 10, false);
    }
  }, [item, cameraName, tick]);

  return (
    <canvas
      ref={ref}
      width={960}
      height={540}
      className="ppe-proof-canvas"
      aria-label={`Live optical reading of ${item.meterName}`}
    />
  );
}

export function ReadingProofViewer({
  item,
  cameraName,
}: {
  item: ReadingCase;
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
      drawOpticalFrame(
        ctx,
        c.width,
        c.height,
        fromReadingCase(item),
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
    a.download = `safeact-reading-${item.meterId}.png`;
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
    setNotice("Recording 4-second reading clip…");
    try {
      const recorder = new MediaRecorder(c.captureStream(24), { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => ev.data.size > 0 && chunks.push(ev.data);
      recorder.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `safeact-reading-${item.meterId}.webm`;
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
    <section className="ppe-proof-box" aria-label="Reading alarm proof">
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
          aria-label={`Proof for ${item.title}`}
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
            {item.meterName} · Band {item.minLimit}–{item.maxLimit} {item.unit}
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
