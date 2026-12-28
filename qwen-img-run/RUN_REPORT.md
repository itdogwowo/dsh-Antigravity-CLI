# Qwen-Image-2.1-Turbo 圖生圖／編輯 — Colab T4 實測報告

- 實測日期：2026-12-28（Asia/Hong_Kong）
- Colab session：`img`（Tesla T4，15,360 MiB VRAM）
- 目前狀態：**已停止**（`colab stop -s img` 完成；`colab sessions` 顯示無 active session）
- 驗收結論：**3/3 張成功、0 error、0 retry；批次 2 筆輸入 → 2 個輸出；已下載 `outputs.zip`；session 已停止。**

---

## 1. 結果總覽

| 階段 | 輸出 | 輸入 | 尺寸 / 比例 | seed | 推理秒數 | 備註 |
|---|---|---|---|---:|---:|---|
| 單張測試 | [`outputs/test_watercolor.png`](outputs/test_watercolor.png) | `inputs/001_portrait.jpg` | 832×1248（2:3） | 20261228 | 139.44s | 冷啟動：包含首次模型／文字編碼器載入 |
| 批次 #1 | [`outputs/batch_001_dusk_seaside.png`](outputs/batch_001_dusk_seaside.png) | `inputs/001_portrait.jpg` | 832×1248（2:3） | 1001 | 105.35s | 暖啟動：ComfyUI 與模型已載入 |
| 批次 #2 | [`outputs/batch_002_neon_night.png`](outputs/batch_002_neon_night.png) | `inputs/002_street.jpg` | 1248×832（3:2） | 1002 | 106.94s | 暖啟動：同上 |

- 所有請求：`steps=8`、`cfg=1.0`、`euler`、`ref_resolution=1024`，使用 Turbo 官方 8 步 `ManualSigmas`。
- 輸出皆為 PNG（RGBA；Qwen-Image-2.1 原生輸出帶 alpha，本次 alpha 範圍 230–255，視覺上不透明）。
- 批次階段總耗時 212.36s（2 張，平均 106.2s/張）。
- 完整提示詞、seed、輸出 hash：見 [`outputs.zip`](outputs.zip) 內的 `README.md`、`manifest.json`、`timings.json`、`jobs/*.json`。
- 對照圖：[`comparison.jpg`](comparison.jpg)。

> 說明：你沒有附上實際要編輯的圖片，所以本次用 2 張 Unsplash 公開範例圖做端到端 pilot，提示詞按你的 5 段式清單撰寫（圖1、保留、修改、輸出規格、限制）。下次可直接替換 `inputs/` 與 `jobs/batch.json`。

---

## 2. 「在開啓狀態下第二次獲取」實測

你要求「在關閉之前測試在開啓的狀態下第二次獲取的時間」。由於「獲取」可以指**第二次生成**，也可以指**第二次下載輸出**，兩者都量了：

### 2.1 第二次生成（session 保持開著，ComfyUI 常駐、模型已載入）

| 次序 | Job | 時間 | 說明 |
|---|---|---:|---|
| 第 1 次（冷啟動） | `test_watercolor` | **139.44s** | 包含首次 UNET／Qwen3-VL／VAE 載入與初始化 |
| 第 2 次（暖啟動） | `batch_001_dusk_seaside` | **105.35s** | 同一個 session、同一個 ComfyUI process、模型已在記憶體 |
| 第 3 次（暖啟動） | `batch_002_neon_night` | **106.94s** | 同上 |

- **第二次獲取 = 105.35s**（暖啟動），比第一次冷啟動快 **34.09s，約 24.4%**。
- 暖啟動兩張平均 **106.15s/張**（約 1 分 46 秒）；第二次與第三次時間幾乎相同（差 1.59s，屬正常波動）。
- 暖啟動時 ComfyUI log 顯示每次 `Prompt executed in 104.96 / 106.04 秒`；8 步取樣本身約 57–59s，其餘為模型初始化、文字／參考圖編碼與 VAE 解碼。
- 第 2、3 次沒有重新下載模型，也沒有重啟 ComfyUI（`server_started=False`）。

### 2.2 第二次下載輸出檔（session 開著）

`outputs.zip` 大小 **6,535,735 bytes（6.54 MB）**：

| 次序 | 指令 | 實測時間 | 備註 |
|---|---|---:|---|
| 第一次下載 | `colab download -s img /content/outputs.zip .\outputs.zip` | **2.53s** | 約 2.58 MB/s |
| 第二次下載 | 同上，另存 `outputs_second_fetch.zip` | **2.82s** | 約 2.32 MB/s；SHA-256 與第一次相同 |

- 第二次下載沒有變快（反而慢 0.29s），差異屬本機↔Colab 網路波動；兩次內容完全相同。
- SHA-256 兩次皆為 `3ddd88bade9b26b964633b00beb55e4cdd506eedfae4ec68406491871323d0ca`，與遠端打包時的 hash 一致。
- 結論：**同一 session 內重複生成可省下約 34 秒的首次載入；重複下載 6.5 MB 壓縮檔約 2.5–2.8 秒，沒有明顯快取加速。**

### 2.3 由開 session 到第一張圖的整體時間

| 階段 | 實測 | 累計（由 session 建立起算） |
|---|---:|---:|
| Session 建立 | 17:43:31 HKT | 0s |
| 探測、上傳腳本／輸入圖 | ~241s | ~241s |
| 安裝依賴 + 下載 17.28 GB 模型 | 141.12s | ~382s |
| ComfyUI server 啟動 | 22.03s | ~404s |
| 第一張推論（冷啟動） | 139.44s | ~544s |
| 第一張圖完成 | 17:52:44 HKT | **553s（約 9 分 13 秒）** |

其中 setup 141.12s 包括：pip 安裝 ComfyUI requirements **37.25s**；模型下載 UNET 7.26 GB **38.01s（190.9 MB/s）**、文字編碼器 9.35 GB **46.77s（199.9 MB/s）**、VAE 0.68 GB **6.47s（104.4 MB/s）**。Colab VM 對 Hugging Face 的下載速度約 190–200 MB/s，比本機↔VM 的 2.3–2.6 MB/s 快很多，所以大型模型讓 VM 自己下載是正確做法。

---

## 3. 使用的模型與環境

| 項目 | 內容 |
|---|---|
| 模型 | **Qwen-Image-2.1-Turbo**（不是 SDXL） |
| DiT 權重 | `qwen_image_2.1_turbo_int8_convrot.safetensors`（7.26 GB，Comfy-Org T4 友善 int8_convrot） |
| 文字／視覺編碼器 | `qwen3vl_8b_int8_convrot.safetensors`（9.35 GB） |
| VAE | `qwen_image_2.1_vae_bf16.safetensors`（0.68 GB） |
| 推理後端 | ComfyUI（commit `f0c5e28`），API 模式，`--lowvram`，Python 3.13.18，PyTorch 2.14.1+cu130 |
| Sampler | `ManualSigmas` 官方 Turbo 8 步 schedule：`1.0, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534, 0.414568, 0`；`euler`；CFG 1.0 |
| KV cache | `QwenImage21Cache`：`device=auto`、`dtype=default` |
| 解析度控制 | `TextEncodeQwenImage21(resolution=1024)`；編輯 latent 直接沿用圖1 的比例（32 對齊，約 1MP） |
| GPU | Tesla T4，15,360 MiB（可用 14.56 GiB），驅動 580.82.07 |
| Host | 2 vCPU、12,975 MB RAM（無 swap）、`/content` 253 GB |

**與第三方 notebook 的差異**：流程改編自 [salman02-12/Qwen-Image-2.1-in-Google-Colab](https://github.com/salman02-12/Qwen-Image-2.1-in-Google-Colab) 的 ComfyUI API 工作流，但改成 headless 批次腳本（不用 `google.colab.files`）。另外**沒有安裝 xformers**：Colab 目前預載 PyTorch 2.14.1+cu130，而 notebook 的 `xformers --extra-index-url .../cu121` 與現有 torch 不相容；ComfyUI 使用 PyTorch 內建 SDPA 注意力即可正常跑完，無需 xformers。

---

## 4. 對照你的提交前檢查清單

- [x] 已確認使用的是 **Qwen-Image-2.1-Turbo**，不是 SDXL（權重檔名 `qwen_image_2.1_turbo_int8_convrot.safetensors`）。
- [x] 參考圖已上傳到 `/content/inputs/`（`001_portrait.jpg`、`002_street.jpg`）。
- [x] 每張參考圖都有標明角色（單張參考圖的提示詞均以「圖1＝…」說明；本次未測多參考圖，見下）。
- [x] 明講要「保留」和「修改」的部分（每個 prompt 都有獨立的「必須保留」「必須修改」段落）。
- [x] 沒有互相矛盾的指令：**已修正原清單模板的「16:9、1024×1024」矛盾**（見下方說明）。
- [x] 已指定解析度／比例（2:3 → 832×1248；3:2 → 1248×832；皆約 1MP、32 對齊）。
- [x] 先用 **1 張圖、8 步**測試（`test_watercolor`），再跑批次。
- [x] 批次前已用 JSON 列好每張輸入圖對應的 prompt（`jobs/batch.json`，2 筆）。
- [x] 跑完後確認輸出名稱與數量：批次 2 筆 → 2 張；另有 1 張測試圖，共 3 張，名稱與 manifest 一致。
- [x] 任務完成後執行 `colab stop -s img`，且確認 `colab sessions` 沒有殘留。

### 重要修正：原模板的比例／解析度矛盾

原清單模板寫「輸出：16:9、1024×1024」——16:9 與正方形 1024×1024 互相矛盾；而且 image-edit 模式會沿用**圖1 的比例**產生 latent。因此本次把輸出規格改成與參考圖一致：

- `001_portrait.jpg` 是 2:3 → 輸出 **832×1248**（約 1MP）。
- `002_street.jpg` 是 3:2 → 輸出 **1248×832**（約 1MP）。

下次若要 16:9：**先把參考圖裁成 16:9 再上傳**，`resolution=1024` 會得到約 1376×768（Qwen 官方 16:9 preset 是 2752×1536，同為 32 對齊的近似 16:9）。不要在同一句裡同時寫 16:9 和 1024×1024，否則模型要猜哪個優先。

### 本次未覆蓋的項目（誠實標註）

- 多參考圖（例如「圖1＝人物、圖2＝背景」）本次**沒有實測**；runner 已預留 `"images": ["inputs/a.jpg","inputs/b.jpg"]` 與 `images.image_1`／`image_2` 的接法，但本次只用單張參考圖。若之後要多圖合成，建議先維持 8 步、≤1MP，並在 prompt 明確寫出圖1、圖2 角色。
- 所有效能數字都是 **T4、1MP、8 步、int8_convrot、`--lowvram`** 下的結果；換 GPU、解析度、cache 設定或模型精度都會變。

---

## 5. 跑完後檢查（QA）

1. **數量**：批次 2 筆 job → 2 張輸出（`batch_001_dusk_seaside.png`、`batch_002_neon_night.png`）；加上 1 張測試共 3 張，與寫入 manifest 的數量一致。
2. **錯誤／重試**：3 個 job 全部一次成功，`errors=[]`、`retries=0`；沒有需要單獨重試的項目。
3. **臉部／文字／手部**：
   - `test_watercolor`：臉部身份、五官、髮型、衣著保留得很好；水彩紙紋與暈染明顯；無文字、無水印、無邊框。
   - `batch_001_dusk_seaside`：臉部、髮型、服裝、姿勢均保留；背景成功換成黃昏海邊＋暖色逆光；無新增文字或人物；五官正常。
   - `batch_002_neon_night`：街道透視、兩側高樓、車道與車輛排列保留；白天→夜晚霓虹＋濕路面反光成功；**小瑕疵**：原圖右側的「THE…」招牌仍部分保留，遠處霓虹燈牌有一些抽象偽文字；沒有新增可讀品牌文字或水印。此場景沒有特寫手部；路人是遠景小人物，臉部細節不可考。若你要求「完全零文字」，可用更強的限制或把招牌區域做局部重繪，但需注意與「保留原構圖」的取捨。
4. **比例與風格**：3 張尺寸與比例全部符合（832×1248 ×2、1248×832 ×1）；水彩／換背景／夜景霓虹三種指定風格都到位。
5. **下載與停止**：`outputs.zip` 已下載兩次（SHA-256 相同，內容完整）；`colab stop -s img` 成功，之後 `colab sessions` 回報無 active session、`colab usage` 顯示 usage rate 0.00/hr、active assignments 0。

Alpha 備註：輸出的 PNG 是 RGBA。`test_watercolor` alpha 249–255、`batch_001` 253–255、`batch_002` 230–255，整體不透明；若下游要求純 RGB，可另存 RGB 版本。

---

## 6. 下載檔與 session 停止證據

- [`outputs.zip`](outputs.zip)：6,535,735 bytes；共 13 個項目：`README.md`、`manifest.json`、`timings.json`、`inputs/`（2 張原圖）、`jobs/`（2 個 JSON）、`outputs/`（3 張 PNG）、`logs/`（setup_summary、runner.log、comfyui 尾段）。
- SHA-256：`3ddd88bade9b26b964633b00beb55e4cdd506eedfae4ec68406491871323d0ca`（下載兩次皆一致）。
- 第二次下載的副本保存在 [`evidence/outputs_second_fetch.zip`](evidence/outputs_second_fetch.zip)。
- Session `img` 生命週期：2026-12-28 17:43:31 HKT 建立 → **17:58:54 HKT 終止**（約 15 分 23 秒）。
- CU：開始 49.99 → 停止前 49.71（本次消耗約 **0.28 CU**）；停止後 `colab usage`：`Current balance: 49.71 compute units`、`Usage rate: 0.00/hr`、`Active assignments: 0`。
- `colab stop -s img` 回報：`Session terminated.`；執行 `colab sessions` 回報：`No active sessions found on server.`

---

## 7. 檔案與下次重用

```
qwen-img-run/
├─ RUN_REPORT.md
├─ comparison.jpg                  # 輸入 / 輸出對照圖
├─ outputs.zip                     # ══ 主要交付壓縮檔 ══
├─ outputs/                        # 已解壓的 3 張 PNG
│  ├─ test_watercolor.png
│  ├─ batch_001_dusk_seaside.png
│  └─ batch_002_neon_night.png
├─ inputs/                         # 本次使用的 2 張範例輸入
├─ jobs/
│  ├─ test.json                    # 單張測試 job
│  └─ batch.json                   # 批次 job（2 筆）
├─ pipeline/                       # 可重複使用的腳本
│  ├─ setup_env.py                 # 安裝 ComfyUI + 下載 3 個模型（可重入）
│  ├─ qwen_runner.py               # ComfyUI API 編輯／批次 runner
│  ├─ run_test.py / run_batch.py   # 測試／批次入口
│  ├─ package_outputs.py           # 打包 zip（含 manifest、計時、檢查）
│  ├─ colab-local.ps1              # 工作區-local 的 colab CLI wrapper
│  ├─ make_comparison.py
│  └─ timings_full.json
└─ evidence/
   └─ outputs_second_fetch.zip     # 第二次下載（hash 相同）
```

### 下次要跑自己的圖（重點）

因為 `colab stop` 後 VM 的 `/content` 會清空，模型也會清空。下次流程：

1. 把你的圖放在 `inputs/`，在 `jobs/batch.json` 逐張寫好 prompt（每筆含 `id`、`image`、`prompt`、`seed`；若要多張參考圖改用 `images` 陣列並在 prompt 寫圖1、圖2）。
2. 建立新 session 並上傳腳本、job、輸入圖，執行 `setup_env.py`（約 2.5 分鐘，17.28 GB 下載），再執行 `run_batch.py`。
3. `package_outputs.py` 會驗證數量並打包；下載 `outputs.zip`；最後一定要 `colab stop -s img`。

可參考 [`pipeline/README.md`](pipeline/README.md) 的指令範例（`colab-local.ps1` 會把 Colab CLI 狀態放在 `qwen-img-run/.colab-home`，以符合本機沙盒寫入限制；OAuth token 仍由 Windows 憑證管理員保存）。

### 提示詞檢查重點（本次實測後得到的實務建議）

- 用「任務／參考圖＝圖1／必須保留／必須修改／輸出規格／限制」六段式最清楚；「輸出規格」只寫一組比例與對應尺寸。
- 風格改寫時（水彩、夜景）要同時寫「保留什麼」；單純說「改成夜景」較易改動建築或構圖。
- 要求「不要文字」時，若原圖本身有招牌／標誌，模型可能保留原招牌的局部字樣；這是「保留原構圖」與「去文字」的取捨，建議在 prompt 明說「原圖招牌可保留原位置，但不要新增可讀文字」或指定局部重繪。
- 批量前先用 JSON 固定每筆的 `seed`，便於重現與對照；本次 seed 分別為 `20261228`、`1001`、`1002`。

---

## 8. 模型與來源

- [Qwen/Qwen-Image-2.1-Turbo（Hugging Face）](https://huggingface.co/Qwen/Qwen-Image-2.1-Turbo)：7B、8 步、含編輯能力；官方 README 的 8 步 schedule 與 `QwenImage21Pipeline`。
- [Comfy-Org/Qwen-Image-2.1](https://huggingface.co/Comfy-Org/Qwen-Image-2.1)：本次下載的 `turbo_int8_convrot`、`qwen3vl_8b_int8_convrot`、`vae_bf16` 權重鏡像。
- [salman02-12/Qwen-Image-2.1-in-Google-Colab](https://github.com/salman02-12/Qwen-Image-2.1-in-Google-Colab)：ComfyUI API 工作流、Turbo 8 步 `ManualSigmas` 與 T4 `int8_convrot` 設定的參考。
- [ComfyUI](https://github.com/comfyanonymous/ComfyUI) commit `f0c5e28`。
- 範例輸入圖：Unsplash 公開圖片（`photo-1500648767791-00dcc994a43e`、`photo-1449824913935-59a10b8d2000`；Unsplash License，僅作本次功能驗證）。
