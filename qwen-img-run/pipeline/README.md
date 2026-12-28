# 重用這套 Qwen-Image-2.1-Turbo Colab 流程

這裡的腳本已在 2026-12-28 的 T4 session 實測過（詳見上層 [`RUN_REPORT.md`](../RUN_REPORT.md)）。  
工作目錄假設是 `qwen-img-run/`；`pipeline/colab-local.ps1` 會把 Colab CLI 的 session state 放在 `qwen-img-run/.colab-home`（OAuth token 仍在 Windows 憑證管理員，不在這裡）。

## 流程（PowerShell）

```powershell
Set-Location .\qwen-img-run          # 若你已在這個資料夾可省略
$colab = .\pipeline\colab-local.ps1

# 0. 建立 T4 session（名稱固定用 img，方便對照）
& $colab new -s img --gpu T4

# 1. 上傳腳本與資料（先建遠端目錄）
& $colab upload -s img .\pipeline\mkdirs.py /content/mkdirs.py
& $colab exec   -s img -f .\pipeline\mkdirs.py

& $colab upload -s img .\pipeline\setup_env.py       /content/setup_env.py
& $colab upload -s img .\pipeline\qwen_runner.py     /content/qwen_runner.py
& $colab upload -s img .\pipeline\run_test.py        /content/run_test.py
& $colab upload -s img .\pipeline\run_batch.py       /content/run_batch.py
& $colab upload -s img .\pipeline\package_outputs.py /content/package_outputs.py
& $colab upload -s img .\jobs\test.json              /content/jobs/test.json
& $colab upload -s img .\jobs\batch.json             /content/jobs/batch.json
& $colab upload -s img .\inputs\001_portrait.jpg     /content/inputs/001_portrait.jpg
& $colab upload -s img .\inputs\002_street.jpg       /content/inputs/002_street.jpg

# 2. 安裝 ComfyUI 並下載模型（17.28 GB；本次約 2 分 21 秒）
& $colab exec -s img --timeout 0 -f .\pipeline\setup_env.py

# 3. 先用 1 張圖、8 步測試（冷啟動，含模型載入；本次 139.44s）
& $colab exec -s img --timeout 0 -f .\pipeline\run_test.py

# 4. 再跑批次（同一個還開著的 session；第 2、3 張暖啟動約 105–107s/張）
& $colab exec -s img --timeout 0 -f .\pipeline\run_batch.py

# 5. 打包並下載（含 manifest、timings、logs）
& $colab exec -s img --timeout 120 -f .\pipeline\package_outputs.py
& $colab download -s img /content/outputs.zip .\outputs.zip

# 6. 關閉 session（一定要做）
& $colab stop -s img
& $colab sessions
```

## 換成你自己的圖片

1. 把圖片放在 `inputs/`（或在 `jobs/*.json` 寫 `/content/inputs/...` 對應的相對路徑）。
2. 修改 `jobs/test.json`（單張）與 `jobs/batch.json`（陣列，一筆一個輸出）。每筆欄位：
   - `id`：輸出檔名（英數字、底線較安全）
   - `image`：單張參考圖路徑，例如 `inputs/my_photo.jpg`
   - `prompt`：任務／參考圖角色／必須保留／必須修改／輸出規格／限制
   - `seed`：整數（固定 seed 方便重現）
   - 可選：`steps` 必須是 `8`（Turbo 固定 8 步 schedule）；`cfg` 預設 `1.0`；`ref_resolution` 預設 `1024`（約 1MP）
3. 重新上傳 `jobs/`、`inputs/`，再跑第 3～6 步。
4. 若要多參考圖，把 `image` 改成 `"images": ["inputs/role1.jpg", "inputs/role2.jpg"]`，在 prompt 以「圖1＝…、圖2＝…」標明角色；這個路徑尚未在 T4 實測，先小規模試。

## 注意

- `colab stop` 之後 VM 的 `/content` 會清空，模型也會消失；下次要重新執行 `setup_env.py`（約 2.5 分鐘）。
- 如果要在同一個 session 連續跑多批，**先不要 stop**，把新 `inputs/`、`jobs/batch.json` 上傳後直接跑 `run_batch.py`；這就是本次量到「第二次生成 105.35s」的使用情境。
- 需要調整 T4 記憶體時，可用環境變數 `QWEN_CACHE_DEVICE`（`auto`／`gpu`／`cpu`／`off`）、`QWEN_CACHE_DTYPE`（`default`／`int8`／`int4`）、`QWEN_COMFY_ARGS`（預設 `--lowvram`）經 `colab exec --env` 傳入；本次使用預設值即成功。
- `setup_env.py` 刻意不安裝 xformers（Colab 的 PyTorch 2.14.1+cu130 與 notebook 的 cu121 pin 不相容）；ComfyUI 用 SDPA 即可。
- 不要公開 `outputs.zip` 的個人圖片或任何憑證；`evidence/` 只保留本次公開範例圖的第二次下載副本。
