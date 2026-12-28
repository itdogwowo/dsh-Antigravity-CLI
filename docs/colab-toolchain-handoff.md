# Antigravity 控制台 —— 交接文件

> 目的：即使離開原本的 DSH 對話框，也能看懂目前完成了什麼、下一步要做什麼。

## 1. 一句話
本工作區的 DSH 左側欄插件整合 Antigravity CLI 與 Colab 狀態；Colab 餘額為 50.00 CU，並已實測 T4、探測其他加速器。CU 餘額不是方案名稱。

## 2. 目前狀態
- 插件位於此工作區；以本機目錄（`link:`）安裝到目前 DSH profile，左側欄入口為 **Antigravity**。
- 控制台包含：Antigravity 狀態、Colab CU 餘額、方案加速器資格、活躍 session（可停止）、T4 快速探測、保留的先前實測紀錄。
- 所有測試 VM 均已停止。

## 3. 已安裝的工具
- **Google Colab CLI**：`google-colab-cli 0.8.1`
  - 執行檔：`%APPDATA%\Python\Python314\Scripts\colab.exe`
  - 官方支援 Linux／macOS；Windows 上本次實測的主要命令可用。
- **Antigravity CLI**：`agy 1.6.4`
  - 執行檔：`%LOCALAPPDATA%\agy\bin\agy.exe`
  - 已加入使用者 PATH；開著的終端要重開才生效。
- **Python**：Python 3.14.6（`python` 指令）；插件的 Colab 方案資格輔助程式需能匯入 `google-colab-cli`，可用 `DSH_COLAB_PYTHON` 指定。

## 4. Colab 帳號與用量
- 已完成 OAuth；OAuth token 存在 Windows 憑證管理員（keyring，service `google-colab-cli`），由 Colab CLI 管理。
- CU 餘額：**50.00**；使用率 0.00 CU/hr；活躍 session 0。
- 方案資格：GPU 可申請 **G4、A100、L4、T4**；**H100** 不在方案內；TPU 可申請 **V6E1、V5E1**。
- 正式方案名稱（free／Pro／Pro+）未由 CLI 的會話 API 提供；嘗試直接查公開 subscription API 會因缺少 allowlisted quota project 回 403。

## 5. 已驗證的 Colab CLI 指令
- [x] `colab usage` → 50.00 CU
- [x] `colab sessions` → 無 session 時正確回報
- [x] `colab new -s t4probe --gpu T4` → READY
- [x] `colab status -s ...` → Hardware: T4 / Shape: Standard / GPU / IDLE
- [x] `colab exec -s ...` → PyTorch CUDA 程式執行成功
- [x] `colab upload` / `colab ls` / `colab download`
- [x] `colab log -n 5` → 事件紀錄
- [x] `colab run --gpu T4 script.py` → 自動開 VM、執行、關閉
- [x] `colab stop` → Session terminated

## 6. 加速器資格與實測
- **T4**：方案允許；可分配、可執行。Tesla T4、15,360 MiB VRAM、驅動 580.82.07；`torch.cuda.is_available()` 為 True；1024×1024 矩陣運算驗證成功。
- **L4**：方案允許；HTTP 503（容量暫時不足，或首次使用需先開啟 Colab 網頁接受條款）。
- **G4／A100／TPU v5e1**：方案允許；等待 60 秒以上無回應、無 session，已中止。
- **TPU v6e1**：方案允許，尚未測試。
- **H100**：方案排除，未測試。
- 結論：方案不是只能 T4；目前只有 T4 經實測可用，其餘符合資格但當下容量不足。Colab 官方不保證資源分配，公開 issue 也有多個付費帳號相同情況。

## 7. 控制台的完整流程
1. 以 Colab CLI 的認證唯讀讀取 CU 餘額與方案資格（`lib/colab_account.py`）；資格讀取失敗時，餘額退回用 `colab usage` 讀取，UI 明確顯示方案資格未讀取／上次已知。
2. 顯示「可申請」與「方案排除」的 GPU／TPU 清單，並註明方案名稱是否可得。
3. 保留先前實測的加速器紀錄；卡片下方另設唯讀的「目前方案資格研判」對照區（方案允許但配置／容量失敗、方案排除、或資格未確認），不寫入或改寫實測列。
4. 只有使用者明確按下並確認的 T4 快速探測會建立 VM，且只更新 T4 這一列；探測後 VM 保持運作，需手動停止。
5. 開啟頁面或按「重新整理」只做唯讀查詢；沒有背景輪詢、不自動啟動 VM。

## 8. 續作注意事項
- 不要把「可申請」寫成「可用」；方案資格與容量實測是兩件事。
- 不要把 50 CU 稱為方案名稱；它只是餘額。
- 公開 API 的訂閱層級查詢需要 allowlisted OAuth client／quota project；目前 CLI OAuth 不可用。
- 需要真正保證資源時，Colab FAQ 建議 Colab Enterprise 或自備運算資源。
- 不要公開或寫入任何 OAuth token、授權碼或帳號 email。

## 9. 相關檔案
- `docs/colab-toolchain-test.md`：完整測試報告
- `README.md`：插件功能、隱私邊界與限制
- `lib/colab_account.py`：方案資格唯讀輔助程式（只輸出白名單欄位）
- `docs/colab-toolchain-handoff.md`：本交接文件
- 其他早期測試檔（若仍存在）：`t4_test.py`、`colab_out.txt`、`hello_colab.txt`
