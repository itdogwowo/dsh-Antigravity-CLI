"""Install the ComfyUI runtime and download the Qwen-Image-2.1-Turbo T4 models.

Designed to be run once on a fresh /content, and safe to re-run (cached files
are skipped). Uses the T4-friendly int8_convrot checkpoints from Comfy-Org:
  * diffusion_models/qwen_image_2.1_turbo_int8_convrot.safetensors  (7.26 GB)
  * text_encoders/qwen3vl_8b_int8_convrot.safetensors               (9.35 GB)
  * vae/qwen_image_2.1_vae_bf16.safetensors                         (0.68 GB)
Total about 17.3 GB. xformers is intentionally not installed: the runtime
already has PyTorch 2.14.1+cu130, and the notebook's cu121 xformers pin is not
compatible with it; ComfyUI falls back to PyTorch SDPA attention.
"""
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request

WORKSPACE = "/content/ComfyUI"
MODELS = {
    "diffusion_models": [
        (
            "qwen_image_2.1_turbo_int8_convrot.safetensors",
            "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/diffusion_models/qwen_image_2.1_turbo_int8_convrot.safetensors",
            7256787829,
        )
    ],
    "text_encoders": [
        (
            "qwen3vl_8b_int8_convrot.safetensors",
            "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors",
            9350798360,
        )
    ],
    "vae": [
        (
            "qwen_image_2.1_vae_bf16.safetensors",
            "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/vae/qwen_image_2.1_vae_bf16.safetensors",
            675509688,
        )
    ],
}


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def run(cmd, **kwargs):
    log("+ " + " ".join(map(str, cmd))[:300])
    return subprocess.run(cmd, check=True, **kwargs)


def stream_requests(url, dest):
    """Fallback downloader with resume support (used only if aria2 fails)."""
    pos = os.path.getsize(dest) if os.path.exists(dest) else 0
    headers = {"User-Agent": "curl/8.0"}
    if pos:
        headers["Range"] = f"bytes={pos}-"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, "ab") as f:
        while True:
            chunk = r.read(4 * 1024 * 1024)
            if not chunk:
                break
            f.write(chunk)


def download(url, target_dir, filename, expected_size):
    os.makedirs(target_dir, exist_ok=True)
    dest = os.path.join(target_dir, filename)
    if os.path.isfile(dest) and os.path.getsize(dest) == expected_size:
        log(f"CACHED {filename} ({expected_size / 1e9:.2f} GB)")
        return {"filename": filename, "seconds": 0.0, "cached": True, "bytes": expected_size}
    if os.path.isfile(dest) and os.path.getsize(dest) > 0:
        log(f"Partial file found for {filename}: {os.path.getsize(dest)} bytes; aria2 will resume")
    t0 = time.time()
    ok = False
    if shutil.which("aria2c"):
        try:
            cmd = [
                "aria2c", "--console-log-level=warn", "--summary-interval=10",
                "-c", "-x", "16", "-s", "16", "-k", "1M",
                "-o", filename, url, "-d", target_dir,
            ]
            run(cmd)
            ok = os.path.isfile(dest) and os.path.getsize(dest) == expected_size
        except subprocess.CalledProcessError as e:
            log(f"aria2c failed ({e.returncode}); falling back to urllib")
    if not ok:
        log(f"Downloading with urllib fallback: {filename}")
        stream_requests(url, dest)
    dt = time.time() - t0
    size = os.path.getsize(dest) if os.path.isfile(dest) else 0
    if size != expected_size:
        raise RuntimeError(f"{filename}: expected {expected_size} bytes, got {size}")
    log(f"DOWNLOADED {filename}: {size / 1e9:.2f} GB in {dt:.1f}s ({size / 1e6 / max(dt, 0.01):.1f} MB/s)")
    return {"filename": filename, "seconds": round(dt, 2), "cached": False, "bytes": size}


def main():
    t_start = time.time()
    print("python", sys.version)
    out = subprocess.run(
        ["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv,noheader"],
        capture_output=True, text=True,
    )
    print("gpu:", out.stdout.strip())
    import torch
    print("torch:", torch.__version__, "cuda:", torch.version.cuda, "available:", torch.cuda.is_available())

    # 1. ComfyUI source
    if not os.path.isdir(WORKSPACE):
        run(["git", "clone", "--depth", "1", "https://github.com/comfyanonymous/ComfyUI.git", WORKSPACE])
    commit = subprocess.run(["git", "-C", WORKSPACE, "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    log(f"ComfyUI commit {commit}")

    # 2. aria2
    if not shutil.which("aria2c"):
        log("Installing aria2...")
        run(["apt-get", "-y", "install", "-qq", "aria2"], stdout=subprocess.DEVNULL)
    else:
        log("aria2c already installed")

    # 3. ComfyUI Python dependencies (keep the preinstalled CUDA torch)
    log("Installing ComfyUI requirements (PyTorch stays at the preinstalled CUDA build; no xformers)...")
    t0 = time.time()
    run([sys.executable, "-m", "pip", "install", "-q", "-r", os.path.join(WORKSPACE, "requirements.txt")])
    install_s = time.time() - t0
    log(f"pip requirements installed in {install_s:.1f}s")

    # Verify the new Qwen-Image-2.1 nodes are present.
    for name in ["QwenImage21Cache", "TextEncodeQwenImage21", "SaveImageAdvanced", "ManualSigmas"]:
        r = subprocess.run(["grep", "-R", "-q", "class " + name, WORKSPACE])
        if r.returncode != 0:
            raise RuntimeError(f"ComfyUI node {name} not found after install")
    log("Verified Qwen-Image-2.1 ComfyUI nodes exist")

    # 4. Models
    records = []
    for subdir, items in MODELS.items():
        target = os.path.join(WORKSPACE, "models", subdir)
        for filename, url, size in items:
            records.append(download(url, target, filename, size))

    # 5. Summary
    total = time.time() - t_start
    summary = {
        "comfyui_commit": commit,
        "torch": torch.__version__,
        "cuda": torch.version.cuda,
        "gpu": out.stdout.strip(),
        "pip_install_seconds": round(install_s, 2),
        "models": records,
        "total_seconds": round(total, 2),
    }
    os.makedirs("/content/logs", exist_ok=True)
    json.dump(summary, open("/content/logs/setup_summary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    log("SETUP COMPLETE " + json.dumps(summary, ensure_ascii=False))
    print("SETUP_SUMMARY " + json.dumps(summary, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
