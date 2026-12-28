# Colab 工具鏈實測報告（2026-12-28）

> 50.00 CU 是**餘額**，不是方案名稱。正式的 Colab 訂閱層級未透過本機 CLI 的會話 API 取得。

## 環境
- Windows 11、Python 3.14.6
- 已安裝 `google-colab-cli 0.8.1`（pip 安裝到使用者環境）
- Google 帳號已完成 OAuth（Colab／Drive／Cloud 權限）
- CU 餘額：**50.00 compute units**；使用率 0 CU/hr；Active assignments 0

## CLI 功能實測
| 功能 | 結果 |
|---|---|
| `colab usage` | 顯示 50.00 CU、使用率 0 CU/hr |
| `colab sessions` | 無 session 時正確回報 |
| `colab new -s t4probe --gpu T4` | READY |
| `colab status -s ...` | Hardware: T4 / Shape: Standard / Variant: GPU / IDLE |
| `colab exec -s ...` | 可執行 Python；PyTorch 程式成功 |
| `colab upload` | 成功上傳測試檔到 `/content` |
| `colab ls` | 正確列出 `/content` 內容 |
| `colab download` | 成功下載 `/content/out.txt` 到本機 |
| `colab log -n 5` | 可讀出 session 事件歷史 |
| `colab stop` | Session terminated |
| `colab run --gpu T4 script.py` | 自動開 VM → 執行 → 自動關閉，成功 |
| 結束後餘額 | 仍顯示 50.00 CU（短 session 四捨五入／尚未結算完） |

## T4 GPU 實測結果
- GPU：Tesla T4
- VRAM：15,360 MiB
- 驅動：580.82.07
- `torch.cuda.is_available()` = True
- 1024×1024 CUDA 矩陣乘法驗證通過
- `t4_test.py` 輸出：`device: Tesla T4`、`matmul ok: True`

## 方案加速器資格
透過 Colab CLI 的既有認證查詢帳號資格端點（`/tun/m/ccu-info`）：

| 欄位 | 值 |
|---|---|
| `eligibleGpus` | `G4`, `A100`, `L4`, `T4` |
| `ineligibleGpus` | `H100` |
| `eligibleTpus` | `V6E1`, `V5E1` |
| `ineligibleTpus` | （空） |

這表示該帳號可以**申請** G4、A100、L4、T4、TPU v6e1、TPU v5e1；H100 不在目前方案的資格內。資格不等於當下容量。

## 加速器實測與方案資格對照
| 型號 | 方案資格 | 先前實測 |
|---|---|---|
| T4 | 可申請 | 可分配、可執行（最穩） |
| L4 | 可申請 | HTTP 503：容量暫時不足，或首次使用需先開啟 Colab 網頁接受條款 |
| A100 | 可申請 | 等待 60 秒以上無回應、無 session；已中止 |
| G4 | 可申請 | 等待 60 秒以上無回應、無 session；已中止 |
| TPU v5e1 | 可申請 | 等待 60 秒以上無回應、無 session；已中止 |
| TPU v6e1 | 可申請 | 尚未測試 |
| H100 | 方案不允許 | 尚未測試 |

## 已知限制
- CLI 官方支援 Linux／macOS；本次在 Windows 上實測的主要命令可正常運作。
- Colab 的公開 API（`colab.pa.googleapis.com/v1/user-info`、`colaboratory.googleapis.com`）以本機 CLI OAuth 查詢會回 403：需要 allowlisted OAuth client／quota project。已安裝 CLI 的會話 API 只提供方案**資格清單**，沒有正式訂閱名稱（free／Pro／Pro+）。
- 付費方案授權不代表高階 GPU 一定有容量。官方 FAQ 明講資源分配不保證，需求高峰時可能連 CPU 都暫時不可用；資格只回答「能不能申請」。實測 L4 回 503，其餘高階型號長時間等待後中止，符合容量問題，不是方案排除。
- 2026-12 的公開 issue 也回報多個付費帳號有類似情況：T4／CPU 可開，但 L4／A100／G4 回 503 或逾時；文中 `GET /tun/m/assign` 可取得 token 代表 entitlement 正常，失敗在後續分配。

## 產生物件
- `hello_colab.txt`：上傳測試檔
- `t4_test.py`：CUDA 驗證腳本
- `colab_out.txt`：由 VM 下載回來的結果
- `colab-toolchain-test.md`：本報告
