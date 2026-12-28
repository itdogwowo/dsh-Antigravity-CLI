"""Qwen-Image-2.1-Turbo image-edit runner for a live Colab T4 session.

Adapted from the ComfyUI API workflow in
salman02-12/Qwen-Image-2.1-in-Google-Colab (Qwen_Image_2_1_CoinNoin.ipynb):
  * Turbo int8_convrot UNET + Qwen3-VL 8B int8_convrot text encoder + bf16 VAE
  * official 8-step Turbo ManualSigmas schedule, CFG = 1.0, euler
  * TextEncodeQwenImage21 with VAE reference latents (image editing)
  * QwenImage21Cache for prefix KV caching

Adds: headless batch execution, per-job JSON spec, output naming, timing and
manifest recording. All ComfyUI output paths are derived from the API history.
"""
import datetime
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request

COMFY_DIR = "/content/ComfyUI"
COMFY_INPUT = os.path.join(COMFY_DIR, "input")
COMFY_OUTPUT = os.path.join(COMFY_DIR, "output")
BASE_URL = "http://127.0.0.1:8188"
CONTENT_DIR = "/content"
LOG_DIR = os.path.join(CONTENT_DIR, "logs")
RESULT_DIR = os.path.join(CONTENT_DIR, "results")
MANIFEST_PATH = os.path.join(RESULT_DIR, "manifest.json")
RUNNER_LOG = os.path.join(LOG_DIR, "runner.log")
COMFY_LOG = os.path.join(LOG_DIR, "comfyui.log")

UNET_NAME = "qwen_image_2.1_turbo_int8_convrot.safetensors"
CLIP_NAME = "qwen3vl_8b_int8_convrot.safetensors"
VAE_NAME = "qwen_image_2.1_vae_bf16.safetensors"

# Official 8-step schedule shipped with Qwen-Image-2.1-Turbo (values from the
# ComfyUI workflow; the model's recommended schedule is fixed).
TURBO_SIGMAS = "1.0, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534, 0.414568, 0"

# Tunable from environment without editing the file (used only if the T4 is
# memory-starved). Defaults follow the tested Colab notebook.
CACHE_DEVICE = os.environ.get("QWEN_CACHE_DEVICE", "auto")
CACHE_DTYPE = os.environ.get("QWEN_CACHE_DTYPE", "default")
COMFY_EXTRA_ARGS = [a for a in os.environ.get("QWEN_COMFY_ARGS", "--lowvram").split() if a]


def now_iso():
    return datetime.datetime.now().astimezone().isoformat(timespec="seconds")


def log(message):
    os.makedirs(LOG_DIR, exist_ok=True)
    line = f"[{datetime.datetime.now().strftime('%H:%M:%S')}] {message}"
    print(line, flush=True)
    try:
        with open(RUNNER_LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass


def read_tail(path, lines=40):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return "".join(f.readlines()[-lines:])
    except Exception:
        return "(no log)"


def http_json(path, data=None, timeout=30):
    url = BASE_URL + path
    body = None
    headers = {}
    if data is not None:
        body = json.dumps(data).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read()
        return json.loads(raw.decode("utf-8")) if raw else {}


def comfy_stats():
    try:
        return http_json("/system_stats", timeout=3)
    except Exception:
        return None


def wait_for_server(process=None, timeout=300):
    t0 = time.time()
    last_note = 0
    while time.time() - t0 < timeout:
        st = comfy_stats()
        if st:
            return st
        if process is not None and process.poll() is not None:
            raise RuntimeError(
                f"ComfyUI exited early with code {process.returncode}. Log tail:\n{read_tail(COMFY_LOG)}"
            )
        if time.time() - last_note >= 10:
            log(f"Waiting for ComfyUI server... {time.time() - t0:.0f}s")
            last_note = time.time()
        time.sleep(1)
    raise RuntimeError(f"ComfyUI server did not become ready in {timeout}s. Log tail:\n{read_tail(COMFY_LOG)}")


def ensure_comfy_server():
    """Reuse the server if it is already up, otherwise start it (as a detached process)."""
    st = comfy_stats()
    if st:
        return {"server_started": False, "server_boot_seconds": 0.0, "stats": st}
    os.makedirs(LOG_DIR, exist_ok=True)
    cmd = [sys.executable, "main.py", "--port", "8188", "--listen", "127.0.0.1"] + COMFY_EXTRA_ARGS
    log("Starting ComfyUI: " + " ".join(cmd))
    log_path = COMFY_LOG
    logf = open(log_path, "ab", buffering=0)
    t0 = time.time()
    process = subprocess.Popen(
        cmd,
        cwd=COMFY_DIR,
        stdout=logf,
        stderr=subprocess.STDOUT,
        stdin=subprocess.DEVNULL,
        start_new_session=True,
        close_fds=True,
    )
    st = wait_for_server(process)
    elapsed = time.time() - t0
    log(f"ComfyUI ready in {elapsed:.1f}s (pid={process.pid})")
    return {"server_started": True, "server_boot_seconds": round(elapsed, 2), "stats": st}


def stage_inputs(image_paths):
    os.makedirs(COMFY_INPUT, exist_ok=True)
    for rel in sorted(set(image_paths)):
        src = os.path.join(CONTENT_DIR, rel)
        if not os.path.isfile(src):
            raise FileNotFoundError(f"Missing input image: {src}")
        dst = os.path.join(COMFY_INPUT, os.path.basename(rel))
        if os.path.abspath(src) != os.path.abspath(dst):
            shutil.copyfile(src, dst)
        log(f"Staged input: {rel} -> {dst} ({os.path.getsize(dst)} bytes)")


def _as_list(spec):
    return spec if isinstance(spec, list) else [spec]


def normalize_job(job):
    if "id" not in job:
        raise ValueError("job is missing 'id'")
    if "prompt" not in job or not job["prompt"].strip():
        raise ValueError(f"job {job['id']} is missing prompt")
    images = job.get("images")
    if not images:
        images = [job["image"]]
    if not images or any(not x for x in images):
        raise ValueError(f"job {job['id']} is missing image(s)")
    steps = int(job.get("steps", 8))
    if steps != 8:
        raise ValueError(f"job {job['id']}: Qwen-Image-2.1-Turbo must use its fixed 8-step schedule (got {steps})")
    return {
        "id": str(job["id"]),
        "images": images,
        "prompt": job["prompt"],
        "negative_prompt": job.get("negative_prompt", ""),
        "seed": int(job.get("seed", 42)),
        "steps": steps,
        "cfg": float(job.get("cfg", 1.0)),
        "ref_resolution": int(job.get("ref_resolution", 1024)),
        "extra": {k: v for k, v in job.items() if k not in {
            "id", "image", "images", "prompt", "negative_prompt", "seed", "steps", "cfg", "ref_resolution"
        }},
    }


def build_workflow(job, output_prefix=None):
    """Build a ComfyUI API workflow for single/multi-reference editing."""
    wf = {
        "unet": {
            "class_type": "UNETLoader",
            "inputs": {"unet_name": UNET_NAME, "weight_dtype": "default"},
        },
        "clip": {
            "class_type": "CLIPLoader",
            "inputs": {"clip_name": CLIP_NAME, "type": "qwen_image", "device": "default"},
        },
        "vae": {"class_type": "VAELoader", "inputs": {"vae_name": VAE_NAME}},
        "cache": {
            "class_type": "QwenImage21Cache",
            "inputs": {"model": ["unet", 0], "device": CACHE_DEVICE, "dtype": CACHE_DTYPE},
        },
    }
    encode_inputs = {
        "clip": ["clip", 0],
        "vae": ["vae", 0],
        "prompt": job["prompt"],
        "negative_prompt": job["negative_prompt"],
        "resolution": job["ref_resolution"],
    }
    for idx, rel in enumerate(job["images"], 1):
        node_id = f"load_{idx}"
        wf[node_id] = {"class_type": "LoadImage", "inputs": {"image": os.path.basename(rel)}}
        encode_inputs[f"images.image_{idx}"] = [node_id, 0]
    wf["encode"] = {"class_type": "TextEncodeQwenImage21", "inputs": encode_inputs}
    wf["sigmas"] = {"class_type": "ManualSigmas", "inputs": {"sigmas": TURBO_SIGMAS}}
    wf["sampler_select"] = {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}}
    wf["noise"] = {"class_type": "RandomNoise", "inputs": {"noise_seed": job["seed"]}}
    wf["guider"] = {
        "class_type": "CFGGuider",
        "inputs": {
            "model": ["cache", 0],
            "positive": ["encode", 0],
            "negative": ["encode", 1],
            "cfg": job["cfg"],
        },
    }
    wf["sampler"] = {
        "class_type": "SamplerCustomAdvanced",
        "inputs": {
            "noise": ["noise", 0],
            "guider": ["guider", 0],
            "sampler": ["sampler_select", 0],
            "sigmas": ["sigmas", 0],
            "latent_image": ["encode", 2],
        },
    }
    wf["decode"] = {"class_type": "VAEDecode", "inputs": {"samples": ["sampler", 0], "vae": ["vae", 0]}}
    wf["save"] = {
        "class_type": "SaveImageAdvanced",
        "inputs": {
            "images": ["decode", 0],
            "filename_prefix": output_prefix or f"qwen_edit/{job['id']}",
            "format": "png",
            "format.bit_depth": "8-bit",
            "format.input_color_space": "sRGB",
        },
    }
    return wf


def submit_prompt(workflow, client_id="qwen-colab-cli"):
    payload = {"prompt": workflow, "client_id": client_id}
    try:
        resp = http_json("/prompt", data=payload, timeout=120)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")
        raise RuntimeError(f"ComfyUI /prompt HTTP {e.code}: {detail}") from e
    if "prompt_id" not in resp:
        raise RuntimeError(f"Unexpected /prompt response: {resp}")
    return resp["prompt_id"]


def wait_for_history(prompt_id, timeout=2400, label="job"):
    t0 = time.time()
    last_note = 0.0
    while time.time() - t0 < timeout:
        try:
            hist = http_json("/history/" + prompt_id, timeout=30)
        except Exception:
            hist = {}
        if prompt_id in hist:
            entry = hist[prompt_id]
            status = entry.get("status") or {}
            if status.get("status_str") == "error":
                raise RuntimeError(f"ComfyUI execution failed: {json.dumps(status, ensure_ascii=False)[:2000]}")
            return entry, time.time() - t0
        if time.time() - last_note >= 5:
            log(f"{label}: waiting for ComfyUI result ({time.time() - t0:.0f}s)...")
            last_note = time.time()
        time.sleep(1)
    raise TimeoutError(f"{label}: no ComfyUI result after {timeout}s (prompt_id={prompt_id})")


def collect_saved_images(entry, job, dest_dir):
    from PIL import Image

    saved = []
    for node_id, node_out in (entry.get("outputs") or {}).items():
        for item in node_out.get("images", []):
            subfolder = item.get("subfolder", "") or ""
            filename = item.get("filename")
            if not filename:
                continue
            src = os.path.join(COMFY_OUTPUT, subfolder, filename)
            if os.path.isfile(src):
                saved.append(src)
    if not saved:
        raise RuntimeError(f"job {job['id']}: ComfyUI history has no saved image. outputs={entry.get('outputs')}")
    results = []
    os.makedirs(dest_dir, exist_ok=True)
    for i, src in enumerate(saved):
        suffix = "" if len(saved) == 1 else f"_{i + 1}"
        dst = os.path.join(dest_dir, f"{job['id']}{suffix}.png")
        shutil.copyfile(src, dst)
        with Image.open(dst) as im:
            w, h = im.size
            mode = im.mode
        results.append({"path": dst, "source_path": src, "width": w, "height": h, "mode": mode})
    return results


def update_manifest(records):
    os.makedirs(RESULT_DIR, exist_ok=True)
    manifest = {}
    if os.path.isfile(MANIFEST_PATH):
        try:
            old = json.load(open(MANIFEST_PATH, encoding="utf-8"))
            manifest = {x.get("id"): x for x in old} if isinstance(old, list) else old
            if not isinstance(manifest, dict):
                manifest = {}
        except Exception:
            manifest = {}
    for record in records:
        manifest[record["id"]] = record
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    return manifest


def run_stage(spec_path, stage="run", out_name=None):
    """Execute one JSON job (object) or a batch (array) on the live Colab session."""
    run_start = time.time()
    os.makedirs(RESULT_DIR, exist_ok=True)
    os.makedirs(LOG_DIR, exist_ok=True)
    spec = json.load(open(spec_path, encoding="utf-8"))
    raw_jobs = _as_list(spec)
    jobs = [normalize_job(j) for j in raw_jobs]
    log(f"===== stage={stage} jobs={len(jobs)} spec={spec_path} =====")
    for j in jobs:
        log(f"job={j['id']} images={j['images']} seed={j['seed']} steps={j['steps']} cfg={j['cfg']} ref_resolution={j['ref_resolution']}")

    all_images = [img for j in jobs for img in j["images"]]
    stage_inputs(all_images)

    server = ensure_comfy_server()
    log(f"ComfyUI server: started_now={server['server_started']} boot_seconds={server['server_boot_seconds']}")
    try:
        devices = server.get("stats", {}).get("devices", [])
        log("ComfyUI devices: " + json.dumps(devices, ensure_ascii=False)[:800])
    except Exception:
        pass

    records = []
    for job in jobs:
        workflow = build_workflow(job)
        log(f"{job['id']}: submitting workflow ({len(workflow)} nodes)")
        t_submit = time.time()
        prompt_id = submit_prompt(workflow)
        log(f"{job['id']}: prompt_id={prompt_id}")
        entry, elapsed = wait_for_history(prompt_id, timeout=int(os.environ.get("QWEN_JOB_TIMEOUT", "2400")), label=job["id"])
        outputs = collect_saved_images(entry, job, RESULT_DIR)
        total_elapsed = time.time() - t_submit
        for out in outputs:
            log(
                f"{job['id']}: saved {out['path']} ({out['width']}x{out['height']} {out['mode']}) "
                f"in {elapsed:.2f}s (wall {total_elapsed:.2f}s)"
            )
        rec = {
            "id": job["id"],
            "stage": stage,
            "created_at": now_iso(),
            "input_images": job["images"],
            "prompt": job["prompt"],
            "negative_prompt": job["negative_prompt"],
            "seed": job["seed"],
            "steps": job["steps"],
            "cfg": job["cfg"],
            "ref_resolution": job["ref_resolution"],
            "cache_device": CACHE_DEVICE,
            "cache_dtype": CACHE_DTYPE,
            "server_started_for_this_stage": server["server_started"],
            "server_boot_seconds": server["server_boot_seconds"],
            "prompt_id": prompt_id,
            "inference_seconds": round(elapsed, 2),
            "wall_seconds": round(total_elapsed, 2),
            "outputs": outputs,
            "extra": job["extra"],
        }
        records.append(rec)
        update_manifest(records)
    stage_seconds = time.time() - run_start
    summary = {"stage": stage, "jobs": len(jobs), "seconds": round(stage_seconds, 2), "records": records}
    summary_path = os.path.join(RESULT_DIR, f"{out_name or stage}_summary.json")
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    log(f"===== stage={stage} complete in {stage_seconds:.2f}s; summary={summary_path} =====")
    print("STAGE_SUMMARY " + json.dumps(summary, ensure_ascii=False), flush=True)
    return summary
