# Running DeepStream on a DGX Spark (GB10)

**It is not impossible. It is running right now.** Verified 2026-10-21 on `spark-3859`
(192.168.6.61) and on the second Spark `CRM-IVPL` (192.168.6.66).

Proof, straight off the box:

```
$ docker exec safeact-gpu-pipeline-1 python3 -c "import pyds; print(pyds.__file__)"
pyds OK /usr/local/lib/python3.12/dist-packages/pyds.so

$ docker exec safeact-gpu-pipeline-1 cat /opt/nvidia/deepstream/deepstream/version
Version: 9.0.0

$ docker ps --filter name=safeact-gpu-pipeline-1
8d7713c27fcc  safeact-gpu-pipeline  "/opt/nvidia/deepstr…"  Up 2 months
```

Host: `Linux spark-3859 6.17.0-1018-nvidia aarch64`, NVIDIA GB10, driver 580.159.03, CUDA 13.0.
That container has been up two months and has driven DeepStream pipelines of up to 128
concurrent 1080p RTSP cameras through `nvurisrcbin → nvstreammux → nvinfer → nvtracker`.

---

## The one thing that decides it

**NVIDIA publishes a DeepStream image built specifically for the DGX Spark.** If you do not
use that exact tag, nothing else you try will work, and you will correctly conclude that
DeepStream does not run on this hardware.

```
nvcr.io/nvidia/deepstream:9.0-triton-sbsa-dgx-spark      # what we build on
nvcr.io/nvidia/deepstream:9.1-triton-sbsa-dgx-spark      # also pulled, also arm64
```

`docker inspect` confirms `Architecture: arm64`, created 2026-03-08.

The tags that **do not** work, and which are what people normally reach for:

| tag | why it fails |
|---|---|
| `deepstream:9.0-triton` (no suffix) | x86_64 only — wrong architecture entirely |
| `deepstream:9.0-samples` / `-devel` | x86_64 |
| `deepstream:9.0-triton-sbsa` | aarch64, but built for Grace-Hopper server SBSA, **not** GB10 (sm_121) |
| any `l4t` / Jetson image | Tegra/L4T userspace; GB10 is not a Jetson |

GB10 is compute capability **sm_121**, which is neither the Jetson target nor the standard
SBSA datacentre target. The `-dgx-spark` suffix is the whole trick. Someone who tried the
plain `sbsa` image, saw CUDA and TensorRT fail to initialise, and concluded "DeepStream
doesn't run on Spark" would be drawing a reasonable conclusion from the wrong image.

---

## The five real blockers, and what each fix is

These are the things that actually cost time once you have the right base image.

### 1. DeepStream 9.0 ships no `pyds` wheel for this platform — build it from source

There is no `pip install pyds`. You build the bindings, and the SBSA flag is mandatory:

```dockerfile
RUN git clone https://github.com/NVIDIA-AI-IOT/deepstream_python_apps /opt/deepstream_python_apps \
 && cd /opt/deepstream_python_apps \
 && git submodule update --init \
 && python3 bindings/3rdparty/git-partial-submodule/git-partial-submodule.py restore-sparse
RUN cd /opt/deepstream_python_apps/bindings/3rdparty/gstreamer/subprojects/gst-python \
 && meson setup build && ninja -C build && ninja -C build install
RUN cd /opt/deepstream_python_apps/bindings \
 && CMAKE_ARGS="-DIS_SBSA=on" CMAKE_BUILD_PARALLEL_LEVEL="$(nproc)" python3 -m build \
 && pip install --force-reinstall --no-deps dist/pyds-*.whl
```

`-DIS_SBSA=on` is not optional. Without it the build targets the wrong platform headers.
`git-partial-submodule.py restore-sparse` is also not optional — the repo uses sparse
submodules and a plain `git submodule update --init` leaves the gst-python tree incomplete.

### 2. Never `import pyds` during the image build

`pyds.so` links GPU and Tegra driver libraries that the NVIDIA container runtime only mounts
at `docker run --gpus`. They are **not** present during `docker build`. A build-time
`import pyds` smoke test therefore fails on a perfectly good image, and sends you off
debugging the bindings instead of the test. Verify at runtime instead.

### 3. Pin the torch cu130 pair

```dockerfile
RUN pip install torch==2.13.0 torchvision==0.28.0 --index-url https://download.pytorch.org/whl/cu130
```

Left unpinned, pip backtracks across versions and dead-locks on conflicting `nvidia-cuda-*`
dependencies. Use a pip cache mount so a failed attempt does not re-download ~2 GB.

### 4. Bake the custom bbox parser into the image

```dockerfile
RUN git clone https://github.com/marcoslucianops/DeepStream-Yolo /opt/DeepStream-Yolo \
 && make -C /opt/DeepStream-Yolo/nvdsinfer_custom_impl_Yolo
```

Built by hand inside a running container, this vanishes the moment the container is
recreated — which looks exactly like an intermittent DeepStream fault.

### 5. Runtime flags that are not obvious

```bash
docker run --rm --gpus all --network host --ipc host \
  --ulimit nofile=65536:65536 \
  -e GIO_USE_PROXY_RESOLVER=dummy \
  -v "$F/models":/models \
  -v "$F/inference/deepstream":/workspace/deepstream \
  -w /workspace/deepstream safeact-gpu-pipeline:latest \
  python3 pipeline_stream.py rtsp://... rtsp://...
```

- `--ipc host` — DeepStream uses shared memory between elements; without it you get
  cryptic allocation failures under load.
- `--ulimit nofile=65536:65536` — each RTSP source eats several file descriptors. At 128
  cameras the default 1024 runs out and the error is
  `GLib-ERROR: Creating pipes for GWakeup: Too many open files`, which looks nothing like
  an FD limit. This cost us an afternoon.
- `GIO_USE_PROXY_RESOLVER=dummy` — GIO's proxy resolver stalls RTSP source setup.
- `--network host` — needed for RTSP and for the pipeline's own HTTP/WS server.

---

## Reproducing from scratch

```bash
docker pull nvcr.io/nvidia/deepstream:9.0-triton-sbsa-dgx-spark
# then build the image from backend/inference/deepstream/Dockerfile.gpu
docker build -f backend/inference/deepstream/Dockerfile.gpu -t safeact-gpu-pipeline .
```

The Dockerfile is at `calua@192.168.6.61:~/safeact_v2/backend/inference/deepstream/Dockerfile.gpu`
(and the identical upstream copy in `~/safeact_new_arch/`). It is ordered so the expensive
layers — torch cu130, the parser build, pyds-from-source — stay cache-valid when the
application layers change.

TensorRT engines are built **inside this same container** (`~/safeact-data/export/build_trt.sh`),
not on another machine, so the engine is produced by the exact TensorRT that will serve it.
Engines are not portable across TensorRT versions or GPU architectures — an engine built on
the Ada's RTX 4500 will not load on GB10 and vice versa.

---

## What is genuinely not proven

To be straight about the limits of the above:

- We have **never built a DeepStream image for x86_64/Ada**. The Ada capacity numbers in
  `SCALING.md` are extrapolated from native PyTorch, and are flagged there as weak evidence.
- DS 9.1-sbsa-dgx-spark is pulled but we build on 9.0.
- 192 cameras in a single pipeline process attach every source but never flow buffers. Shard
  across processes above ~128.
