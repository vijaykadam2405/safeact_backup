# Emulated RTSP cameras for integration testing

Eight emulated cameras are **running now** and readable from anywhere on the LAN:

```
rtsp://192.168.6.61:8654/cam0
rtsp://192.168.6.61:8654/cam1
rtsp://192.168.6.61:8654/cam2
rtsp://192.168.6.61:8654/cam3
rtsp://192.168.6.61:8654/cam4
rtsp://192.168.6.61:8654/cam5
rtsp://192.168.6.61:8654/cam6
rtsp://192.168.6.61:8654/cam7
```

- **1920x1080, HEVC (H.265), 25 fps, ~2.8 Mbps** each — these are real recordings from the
  four office cameras (192.168.12.12-15), not synthetic video, so they contain real people,
  real lighting and real PPE violations.
- Streams **loop forever**. Four source clips cycle across however many endpoints you ask
  for, so cam0/cam4 show the same scene at different playback offsets.
- **No authentication.** Use `rtsp://host:8654/camN` as-is.
- **Use TCP transport.** UDP works but drops under load; every test here used TCP.
- Verified readable from a different machine on the LAN, not just locally.

## Running your own instance

Two dependencies: `ffmpeg` and the `mediamtx` binary (single static Go binary,
https://github.com/bluenviron/mediamtx/releases). Then:

```bash
./camsim.sh start 16     # serve 16 emulated cameras
./camsim.sh urls 16      # print the URL list
./camsim.sh status       # server state + how many are publishing
./camsim.sh stop
```

The script lives at `calua@192.168.6.61:~/camsim/camsim.sh` together with the four source
clips. Copy that directory anywhere and it runs standalone.

To serve a different number, pass it to `start`. 64 emulated cameras cost about 15% of one
CPU core in total, because the publishers copy the encoded stream rather than re-encoding it.

## How it works

```
office_camN.mp4  --ffmpeg -re -stream_loop -1 -c copy-->  mediamtx  --RTSP-->  your client
```

- **mediamtx** is the RTSP server. One process serves every endpoint.
- **One ffmpeg per camera** reads a clip and republishes it as an RTSP stream, looping
  forever and paced at real time (`-re`), so a client sees the same timing a real camera
  would produce.
- `-c copy` means no re-encoding. This is what keeps the CPU cost near zero at high camera
  counts, and it also guarantees the bitstream is byte-identical to what the real camera
  emitted -- same codec profile, same GOP structure, same bitrate.

### Three things that will waste your afternoon if you rebuild this yourself

1. **`paths: all_others:` is required in `mediamtx.yml`.** Without it the server starts
   happily and listens on the port, but refuses every publish with `400 Bad Request`.
2. **HEVC needs `-bsf:v hevc_mp4toannexb`.** MP4 stores HEVC length-prefixed; RTSP wants
   Annex-B start codes. Without the filter every publisher exits instantly, again with
   `400 Bad Request`. Use `h264_mp4toannexb` for H.264 sources.
3. **mediamtx's UDP ports do not follow the RTSP port.** RTP/RTCP default to 8000/8001
   whatever you set `rtspAddress` to, so a second instance dies with
   `listen udp :8000: bind: address already in use` -- and the only visible symptom is
   publishers failing with `Connection refused`. `camsim.sh` derives every port from the
   base port so instances can coexist.

## Making clips from your own cameras

```bash
ffmpeg -rtsp_transport tcp -i "rtsp://user:pass@CAMERA_IP:554/cam/realmonitor?channel=1&subtype=0" \
       -t 90 -c copy -bsf:v hevc_mp4toannexb -f mp4 mycam.mp4
```

`-c copy` is the important part: it records exactly what the camera sends, so the emulated
stream is indistinguishable from the real one to any client. 90 seconds is enough for load
testing; longer clips only matter if you need scene variety.

Drop the resulting files into the `CLIPS=(...)` array at the top of `camsim.sh`.

## Scale limits worth knowing

Measured on a DGX Spark while load-testing our own pipeline:

| cameras | note |
|---|---|
| 64 | ~15% of one CPU core for the publishers; fine |
| 128 | fine for the emulator; the **client** needs its file-descriptor limit raised |
| 192 | emulator fine; our DeepStream client stopped flowing buffers (client-side limit) |

If your client dies around 128 streams with a cryptic error, check `ulimit -n` first --
each RTSP source consumes several file descriptors, and the usual 1024 runs out before
anything else does. We hit exactly that, and the error (`GLib-ERROR: Creating pipes for
GWakeup: Too many open files`) looked nothing like a capacity problem.

Bandwidth: ~3.8 Mbps per camera as actually measured on the wire (the file bitrate of
2.8 Mbps plus RTSP/TCP overhead). A 1 Gbps link carries roughly 180 cameras at a sane
70% utilisation.
