"""Package generated images + inputs + manifest/timings into /content/outputs.zip."""
import hashlib
import json
import os
import shutil
import time
import zipfile

CONTENT = "/content"
RESULT_DIR = os.path.join(CONTENT, "results")
MANIFEST_PATH = os.path.join(RESULT_DIR, "manifest.json")
OUT_ZIP = os.path.join(CONTENT, "outputs.zip")
STAGE_DIR = os.path.join(CONTENT, "package")


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    manifest = json.load(open(MANIFEST_PATH, encoding="utf-8"))
    records = list(manifest.values())
    order = {"test_watercolor": 0, "batch_001_dusk_seaside": 1, "batch_002_neon_night": 2}
    records.sort(key=lambda r: (order.get(r["id"], 99), r["id"]))
    test_records = [r for r in records if r.get("stage") == "test"]
    batch_records = [r for r in records if r.get("stage") == "batch"]
    if len(test_records) != 1:
        raise RuntimeError(f"Expected exactly 1 test record, got {len(test_records)}")
    if len(batch_records) != 2:
        raise RuntimeError(f"Expected exactly 2 batch records, got {len(batch_records)}")

    if os.path.isdir(STAGE_DIR):
        shutil.rmtree(STAGE_DIR)
    for d in ["outputs", "inputs", "jobs", "logs"]:
        os.makedirs(os.path.join(STAGE_DIR, d), exist_ok=True)

    outputs_summary = []
    for rec in records:
        if len(rec["outputs"]) != 1:
            raise RuntimeError(f"{rec['id']}: expected 1 output, got {len(rec['outputs'])}")
        out = rec["outputs"][0]
        src = out["path"]
        if not os.path.isfile(src):
            raise FileNotFoundError(src)
        filename = f"{rec['id']}.png"
        dst = os.path.join(STAGE_DIR, "outputs", filename)
        shutil.copyfile(src, dst)
        outputs_summary.append(
            {
                "id": rec["id"],
                "stage": rec["stage"],
                "file": f"outputs/{filename}",
                "width": out["width"],
                "height": out["height"],
                "mode": out["mode"],
                "bytes": os.path.getsize(dst),
                "sha256": sha256(dst),
                "inference_seconds": rec["inference_seconds"],
                "seed": rec["seed"],
                "input_images": rec["input_images"],
            }
        )

    # Inputs and job specs
    copied_inputs = set()
    for rec in records:
        for rel in rec["input_images"]:
            if rel not in copied_inputs:
                src = os.path.join(CONTENT, rel)
                dst = os.path.join(STAGE_DIR, rel)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.copyfile(src, dst)
                copied_inputs.add(rel)
    for spec_name in ["test.json", "batch.json"]:
        src = os.path.join(CONTENT, "jobs", spec_name)
        if os.path.isfile(src):
            shutil.copyfile(src, os.path.join(STAGE_DIR, "jobs", spec_name))

    # Manifest, timings, logs
    shutil.copyfile(MANIFEST_PATH, os.path.join(STAGE_DIR, "manifest.json"))
    timings = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "note": "inference_seconds = prompt submit -> saved output; warm runs reuse the already-running ComfyUI server and loaded models.",
        "stages": {
            "test": [r["inference_seconds"] for r in test_records],
            "batch": [r["inference_seconds"] for r in batch_records],
        },
        "jobs": {
            r["id"]: {
                "stage": r["stage"],
                "inference_seconds": r["inference_seconds"],
                "wall_seconds": r["wall_seconds"],
                "seed": r["seed"],
                "steps": r["steps"],
                "cfg": r["cfg"],
                "ref_resolution": r["ref_resolution"],
                "cache_device": r["cache_device"],
                "cache_dtype": r["cache_dtype"],
            }
            for r in records
        },
        "outputs": outputs_summary,
    }
    json.dump(timings, open(os.path.join(STAGE_DIR, "timings.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    for src, name in [
        (os.path.join(CONTENT, "logs", "setup_summary.json"), "setup_summary.json"),
        (os.path.join(CONTENT, "logs", "runner.log"), "runner.log"),
    ]:
        if os.path.isfile(src):
            shutil.copyfile(src, os.path.join(STAGE_DIR, "logs", name))
    comfy_log = os.path.join(CONTENT, "logs", "comfyui.log")
    if os.path.isfile(comfy_log):
        with open(comfy_log, "r", encoding="utf-8", errors="replace") as f:
            tail = f.readlines()[-400:]
        open(os.path.join(STAGE_DIR, "logs", "comfyui_tail.log"), "w", encoding="utf-8").writelines(tail)

    # Short README in the package
    lines = [
        "# Qwen-Image-2.1-Turbo 圖生圖／編輯測試輸出",
        "",
        "模型：`qwen_image_2.1_turbo_int8_convrot.safetensors`（Qwen-Image-2.1-Turbo，官方 8 步 schedule，CFG=1.0）",
        "文字編碼器：`qwen3vl_8b_int8_convrot.safetensors`；VAE：`qwen_image_2.1_vae_bf16.safetensors`",
        "推理後端：ComfyUI API，T4 16GB（`--lowvram`）",
        "",
        "## 輸出",
        "",
        "| 階段 | 輸出檔 | 尺寸 | 輸入 | seed | 推理秒數 |",
        "|---|---|---|---|---|---|",
    ]
    for rec in records:
        out = rec["outputs"][0]
        lines.append(
            f"| {rec['stage']} | `outputs/{rec['id']}.png` | {out['width']}×{out['height']} | "
            f"`{rec['input_images'][0]}` | {rec['seed']} | {rec['inference_seconds']:.2f} |"
        )
    lines += [
        "",
        "## 提示詞",
        "",
    ]
    for rec in records:
        lines += [f"### {rec['id']}", "", "```text", rec["prompt"], "```", ""]
    lines += [
        "## 檢查",
        "",
        "- 單張測試：1 張、8 步（`test_watercolor`）。",
        "- 批次：2 筆輸入對應 2 個輸出（`batch_001_dusk_seaside`、`batch_002_neon_night`）。",
        "- 輸出比例沿用參考圖：2:3 → 832×1248；3:2 → 1248×832（約 1MP，32 的倍數）。",
        "- 詳細計時、seed、輸出尺寸與提示詞見 `manifest.json`、`timings.json`。",
        "",
    ]
    open(os.path.join(STAGE_DIR, "README.md"), "w", encoding="utf-8").write("\n".join(lines))

    if os.path.exists(OUT_ZIP):
        os.remove(OUT_ZIP)
    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(STAGE_DIR):
            dirs.sort()
            for name in sorted(files):
                full = os.path.join(root, name)
                arc = os.path.relpath(full, STAGE_DIR).replace(os.sep, "/")
                zf.write(full, arc)
    with zipfile.ZipFile(OUT_ZIP) as zf:
        names = zf.namelist()
        bad = zf.testzip()
    if bad:
        raise RuntimeError(f"zip integrity failure at {bad}")
    zip_sha = sha256(OUT_ZIP)
    log(f"ZIP {OUT_ZIP}: {os.path.getsize(OUT_ZIP)} bytes, {len(names)} entries, sha256={zip_sha}")
    for n in names:
        log("  " + n)
    summary = {
        "zip_path": OUT_ZIP,
        "zip_bytes": os.path.getsize(OUT_ZIP),
        "zip_sha256": zip_sha,
        "entries": names,
        "outputs": outputs_summary,
    }
    json.dump(summary, open("/content/logs/package_summary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("PACKAGE_SUMMARY " + json.dumps(summary, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
