# dsh-antigravity-cli

把 [Antigravity CLI](https://antigravity.google)（`agy`）接進 DeepSeek Harness（DSH）的插件：提供一次性的 **Antigravity subagent provider**，讓 DSH 代理透過共用的委派工具 `subagent_antigravity` 把獨立任務交給 Antigravity；同一個插件也提供 **Antigravity** 控制台，入口預設收在左側欄的「更多」選單，可在控制台內切換到側欄獨立一行。provider 設定在 DSH 的 **Plugins** 頁面。

> 不是 Google 官方插件，也不附帶或代管 Antigravity CLI；你需要自己安裝並登入 `agy`。

## 功能

- **Antigravity subagent provider**：註冊在 `ctx.subagents` 上的 `antigravity` provider，使用 Antigravity CLI 的原生認證與設定。
- **共用委派工具 `subagent_antigravity`**：由 DSH 的 `@deepseek-ai/dsh-tool-subagent` 提供，綁定到這個 provider。
- **一次性執行**：每次委派啟動全新的 `agy` 程序與 Antigravity 對話，在呼叫者 session 的工作區執行一個自包含任務。
- **只回傳最終結果**：父代理收到的是最後文字回覆或固定格式的安全失敗摘要；不會收到中間推理、工具流量或 stderr。
- **可設定的 provider**：`model`、`permissionMode`、`env` 與 `disposeGraceMs` 在 Plugins 頁面的 provider 設定中調整。
- **Antigravity 控制台**（同一個 bundle，分為「Antigravity CLI」「Colab」「介面」三個小分頁）：Antigravity CLI 分頁顯示版本、登入狀態、每週配額與可用模型；Colab 分頁顯示 CU 餘額、方案加速器資格（可申請／方案排除的 GPU 與 TPU）、活躍 session（可手動停止）、手動確認的 T4 GPU 探測與探測紀錄；介面分頁提供「側欄入口」開關。沒有背景輪詢，也不自動啟動 VM。入口預設收在左側欄的「更多」選單，開關可即時切換到側欄獨立一行或切回「更多」，入口始終保留。
- 沒有舊版的同步工具 `antigravity_run`。

## 需求

- DSH `0.4.0-rc.1` 或相容的 `0.4.x`（`package.json` 的 `engines.dsh` 為 `^0.4.0-rc.1`）。
- Node.js `>= 22`。
- 本機 Python 需能匯入 `google-colab-cli`（與 `colab` CLI 同一個 Python 環境），供方案資格唯讀查詢使用；可用 `DSH_COLAB_PYTHON` 指定 Python 執行檔。
- 已安裝並登入 Antigravity CLI，終端機可執行 `agy --version`。登入可在終端機執行 `agy login`。
- `agy` 的位置：預設先找環境變數 `DSH_ANTIGRAVITY_BIN`，再找 Windows 安裝程式的 `%LOCALAPPDATA%\agy\bin\agy.exe`（非 Windows 會看 `~/.local/bin/agy`），最後才找 `PATH` 上的 `agy`。

## 安裝

1. 在此資料夾執行 `npm install`（安裝 `@deepseek-ai/schemastery`，供 provider 的設定 schema 使用）。
2. 在 DSH 的 **Plugins**（外掛）頁面選擇新增外掛，指向這個資料夾（本機目錄安裝），或由 `plugin_manager` 的 `install_bundle` 指定此資料夾的絕對路徑。
3. 確認 `dsh-antigravity-cli` 這個 bundle 已啟用。它會掛上兩個元件：
   - **Antigravity subagent**：subagent provider 本體與設定。
   - **子智能體委派工具**：共用委派工具，模型看到的工具名是 `subagent_antigravity`。
4. 若安裝器要求重啟才生效，依它的指示重啟；否則新開的對話中代理就會看到 `subagent_antigravity`。

安裝是對目前 DSH profile 生效。插件需要 `npm install`，但沒有建置步驟。

## 使用

DSH 主代理會在工具清單中看到 `subagent_antigravity`。你可以直接用自然語言要求它委派，或明確指定工具：

> 請用 `subagent_antigravity` 幫我委派一個任務給 Antigravity：檢查目前工作區的說明文件有沒有錯字，只回報清單，不要修改檔案。

行為：

- 呼叫後立即回傳 `started subagent <name>`，不是同步等待最終答案。
- Antigravity 完成後，DSH 的 subagent runtime 會發 completion notice 給父代理，內含 Antigravity 的最終文字回覆或安全失敗摘要；父代理再繼續整理或回答你。
- 工具只接受 `description`、`prompt` 與可選的 `name`；**沒有** `workspace` 或 `model` 參數。工作目錄是呼叫者目前的 DSH session 工作區。
- 每次都是全新的 `agy` 程序與對話；不帶 `--conversation`，不接受續問、resume 或中途訊息。
- 這個 provider 不支援逐次選擇 DSH 模型、agent preset 或 agent options；設定是在 provider 層級固定的。

### 設定

1. 打開左側欄的 **Plugins**。
2. 在「已安裝」清單點 **Antigravity 子智能體**。
3. 「設置」分頁最上方直接顯示模型、思考強度、權限模式、終止寬限與環境變數表單；填好按 **儲存**。
4. 也可以點「包含的組件」裡的 **Antigravity 子智能體** 這一列（有向右箭頭）進入原本的元件內頁；兩邊是同一份 provider 設定，改任何一邊都會寫入同一個宿主設定。

這些欄位是 volatile 設定：儲存後不需要重啟 DSH，下一次 `subagent_antigravity` 委派就會讀到新值。

模型清單是**動態讀取**的：每次打開 provider 設定頁，Host 會執行 `agy models`，把目前帳號可用的完整 model ID 與顯示名稱交給表單。表單再依 model ID 的結尾（例如 `-xhigh`）和顯示名稱（例如 `Gemini Hydrogen (XHigh)`）自動拆成兩個下拉選單：

1. **模型**：`CLI 預設`、`Gemini Helium`、`Gemini Hydrogen`，以及任何 `agy models` 新回傳的系列。
2. **思考強度**：依所選模型系列實際可用的強度顯示（例如 `Low`、`Medium`、`High`、`XHigh`）。

選定模型系列後，思考強度會與系列組合成 `agy models` 的完整 model ID（例如 `gemini-4-hydrogen-high`），再以 `agy --model` 傳入。選擇「CLI 預設」時不會設定 `model`，思考強度也交給 CLI 的預設。沒有可辨識強度結尾的 model ID 會直接出現在「模型」選單；若 profile 裡已有不在目前清單中的 model ID，表單會把它顯示成一個「其他（…）」選項，選回其他選項才會覆寫它。

| 欄位 | 預設 | 說明 |
|---|---|---|
| `model` | 不設定 | 固定傳給 `agy --model`；省略時用 Antigravity CLI 自己的設定。表單動態讀取 `agy models` 後，把它拆成「模型 + 思考強度」兩個下拉選單。 |
| `permissionMode` | `default` | 見下表。 |
| `env` | `{}` | 明確覆寫的子程序環境變數，疊加在 DSH 已清除敏感變數的父環境之上。 |
| `disposeGraceMs` | `3000` | 終止 `agy` 程序範圍時，各層終止之間的寬限毫秒數。 |

`providerName` 不在表單中，預設是 `antigravity`；只有進階需求才需要在 profile patch 修改它（也要同步改工具列的 `provider`）。

| `permissionMode` | 傳給 `agy` 的參數 |
|---|---|
| `default` | 不傳 `--mode`，也不傳 `--dangerously-skip-permissions`；沿用 CLI 預設。 |
| `plan` | `--mode plan` |
| `auto` | `--mode auto` |
| `accept-edits` | `--mode accept-edits` |
| `dangerously-skip-permissions` | `--dangerously-skip-permissions`（必須明確設定才會啟用） |

### 登入與帳號

Antigravity CLI 原生管理登入，插件不讀取也不保存你的登入憑證，也不提供登入畫面：

- 登入：在終端機執行 `agy login`
- 登出：`agy logout`
- 查看可用模型：`agy models`
- 查看額度：`agy usage`

如果委派失敗，請先確認終端機裡 `agy --version` 可執行且已完成登入；詳細原因會留在 Host 端日誌。

## 權限、隱私與資料

- 插件以你的使用者身分啟動 `agy`，並把提示詞、工作區路徑、provider 設定與模型/權限選項交給它。Antigravity 依它自己的設定與登入狀態處理資料、讀寫自己的紀錄。
- 插件包含 subagent provider、共用工具，以及控制台的 Host 路由。`GET /api/dsh-antigravity/models` 執行 `agy models` 並回傳模型清單；`GET /api/colab-antigravity-console/snapshot` 讀取 Colab 餘額、方案加速器資格、session、Antigravity 版本與登入狀態；`POST /api/colab-antigravity-console/probe-t4` 只在手動確認後配置 T4；`POST /api/colab-antigravity-console/stop` 先驗證 session 端點再停止；`GET`／`POST /api/colab-antigravity-console/preferences` 讀取與保存「側欄入口」開關的位置偏好（存在 `~/.dsh/cache/dsh-antigravity-cli/ui-settings.json`，只有 `more`／`sidebar` 兩個值）。方案資格由隨附的唯讀 `lib/colab_account.py` 透過本機 Colab CLI 的認證輔助函式取得；令牌只留在該子程序內，插件不接收、保存或回傳 OAuth token 或帳號 email。所有路由都只接受本機同源請求。
- 子智能體的中間訊息、工具活動與 stderr 不會寫進父 DSH Session；stderr 只會出現在 Host 端。DSH subagent runtime 仍會在父 Session 保存這次外部委派的身分與最終終止結果（最終答案或安全摘要）。
- 子智能體透過 DSH 的 subprocess 服務管理 `agy` 程序；`env` 設定會疊加在已清除敏感變數的父環境之上。
- 你送給 Antigravity 的提示詞與它讀到的檔案內容會交給 Antigravity 服務依其條款處理；不要送出你不願交給該服務的資料。

## 已知限制

- `agy` 是外部安裝、沒有被本插件 pin 住版本的 CLI；這和官方 Claude Code／Codex provider 自帶固定 runtime 的方式不同。
- `agy --output-format stream-json` 的事件格式不是插件可控制的穩定介面；目前以 Antigravity CLI 1.6.4 實測的 `init`／`step_update`／`result` 事件解析，其他事件會被忽略。CLI 改版後可能需要調整解析。
- 每次執行都開啟全新的 `agy` 程序，沒有續談、resume、串流進度或執行池；一個 parent 可以並行啟動多個子智能體，但每個都是獨立對話。
- 權限模式是 provider 設定，不能由模型逐次呼叫覆寫；`dangerously-skip-permissions` 必須由使用者明確設定。
- 提示詞會放在 `--print=` 參數中，限制最多 20,000 個字元。
- 沒有固定的 wall-clock 逾時，由呼叫者或 DSH 的取消機制中止；取消前已發生的檔案或外部系統變更不會被還原。
- **方案名稱**：Colab CLI 的會話 API 只提供加速器資格清單，不提供正式訂閱名稱；控制台會明確標示「Colab CLI 未提供」並連到 Colab 訂閱頁。Colab 的公開 `user-info`／subscription API 需要被 allowlist 的 OAuth client 或 quota project，本機 CLI OAuth 直接查詢會得到 403，因此不在介面上臆測方案名稱。
- **方案資格只是可申請性**：`可申請` 不代表目前有容量；L4、A100、G4 等仍可能因 Colab 當下容量而 503／逾時。資格讀取失敗時，餘額會退回用 `colab usage` 讀取，UI 顯示資格未讀取；既有實測列不受影響。

## 版本變更

- **0.9.0**：Antigravity 控制台分成「Antigravity CLI」「Colab」「介面」三個小分頁，各自只顯示對應功能區，不再把全部卡片堆在同一頁；「側欄入口」開關移到「介面」分頁，重新整理仍一次更新全部狀態。
- **0.8.0**：Antigravity 控制台的入口預設收進左側欄的「更多」選單，不再佔用側欄一行；控制台新增「側欄入口」開關，可即時切換「側欄獨立一行」或「更多」選單，選擇由 Host 持久保存；入口不會被完全關閉，因此隨時能再開啟控制台。
- **0.7.0**：控制台新增「Colab 方案與加速器資格」卡片，直接讀取帳號的 eligible／ineligible GPU 與 TPU，並把方案資格和容量實測分開顯示；另設獨立的「目前方案資格研判」對照區，明確區分「方案排除」與「方案允許但配置／容量失敗」，不寫入或改寫實測列。方案名稱不可得時明確標示；缺少的資格清單顯示為「未提供」而不是「無」。舊有實測結果保留，只有 T4 快速探測會更新 T4 列。
- **0.6.1**：provider 設定表單同時掛在組合包的「設置」分頁（`plugins.bundle.config`）和原本的元件內頁（`plugins.row.config`）；兩邊共用同一份 `configForms` 設定，不用再進入內頁才能改模型、思考強度、權限模式、終止寬限或環境變數。
- **0.6.0**：把 Antigravity 控制台整合進本插件；左側欄的單一入口同時提供 Antigravity CLI 狀態與 Colab CU / session 管理。原獨立的 `colab-console` 子套件已移除。
- **0.5.0**：模型清單改為在打開設定頁時透過 Host 執行 `agy models` 動態取得；UI 依回傳的 model ID 自動分組成「模型 + 思考強度」選單，不再由插件維護固定清單。
- **0.4.0**：設定表單的模型欄位改成「先選模型系列，再選思考強度」兩個下拉選單，不再把 8 個完整型號 ID 全部列成文字輸入建議。
- **0.3.1**：補回瀏覽器半部，但只註冊 Plugins 頁的 provider 設定表單（`plugins.row.config`）；可在元件頁直接編輯模型、權限模式、環境變數與終止寬限（volatile，儲存後下一次委派生效），沒有側欄或聊天入口。
- **0.3.0**：移除側欄聊天面板、`/api/dsh-antigravity/*` HTTP 路由與同步工具 `antigravity_run`。插件現在只是一個與官方 Claude Code／Codex 子智能體相同形式的 provider bundle；設定全部移到 **Plugins → Antigravity 子智能體 → Antigravity 子智能體（元件列）**。

## 開發

```powershell
npm install
npm test        # provider、CLI 輔助函式與 manifest 測試
npm run check   # node --check subagent.js lib/agy.js client.js
```

檔案一覽：

| 檔案 | 角色 |
|---|---|
| `index.js` | 套件根入口：只 re-export `subagent.js` 的 provider |
| `subagent.js` | Host：Antigravity subagent provider、設定 schema、一次性的受管 `agy` 執行、安全錯誤摘要 |
| `lib/agy.js` | 共用 CLI 輔助：`agy` 參數、位置解析與 stream-json 轉譯 |
| `lib/colab_account.py` | 唯讀 Colab 帳號輔助：透過 Colab CLI 的認證讀取 CU 與加速器資格，只輸出白名單欄位 |
| `lib/ui-settings.js` | Host：持久保存 Antigravity 入口的側欄位置偏好（`more`／`sidebar`） |
| `client.js` | 瀏覽器半：在 Plugins 的 bundle 設置分頁與 provider 元件內頁註冊同一份設定表單，以及分為三個小分頁的 Antigravity 控制台與「側欄入口」開關 |
| `cordis.patch.yml` | 插入 provider 與共用委派工具列的 bundle patch |
| `locale/*.json` | Bundle 在 Plugins 頁面的名稱與說明（英、繁中、簡中） |
| `icon.svg` | 原創圖標 |
| `test/*.test.js` | provider、CLI 輔助與 manifest 測試 |

## 相關文件

- [`docs/colab-toolchain-handoff.md`](docs/colab-toolchain-handoff.md)：Colab CLI / 50 CU 測試結果與左側欄控制台的交接說明
- [`docs/colab-toolchain-test.md`](docs/colab-toolchain-test.md)：Colab 工具鏈實際測試報告

## Antigravity 控制台

控制台已整合在同一插件 `dsh-antigravity-cli` 中，安裝並啟用插件後，**Antigravity** 預設收在左側欄的「更多」選單裡，不佔用側欄一行；在「更多」點擊 **Antigravity** 即可開啟控制台。控制台以「Antigravity CLI」「Colab」「介面」三個小分頁分開功能區；「介面」分頁的「側欄入口」開關可把入口切換成側欄獨立一行（開）或收在「更多」選單（關），更改即時生效並記住；入口始終存在，不會因關閉而無法再進入設定。內容與安全邊界：

- **Antigravity CLI** 分頁：顯示 Antigravity CLI 版本、登入狀態、每週配額與可用模型
- **Colab** 分頁：
  - 顯示 Colab CU 餘額與活躍 session，並可手動停止 session
  - 顯示 Colab 方案加速器資格（GPU／TPU 的可申請與方案排除清單），並以時間戳與來源標示新鮮度；方案名稱未由 Colab CLI 提供時會明示並連到訂閱頁
  - 手動確認後啟動 T4 探測，讀取 GPU 名稱與 VRAM
  - 加速器探測紀錄保留先前實測；卡片下方另設唯讀的「目前方案資格研判」對照區，區分「方案允許但配置／容量失敗」與「方案排除」，不寫入或改寫實測列
- **介面** 分頁：切換 Antigravity 入口在側欄或「更多」選單
- 模型、權限模式與環境變數仍由 Plugins 頁面的 Antigravity 設定表單管理
- 開啟頁面或重新整理只執行唯讀命令；不會自動啟動 VM，也沒有背景輪詢
- CLI 路徑可用 `DSH_COLAB_BIN` / `DSH_ANTIGRAVITY_BIN` 覆寫；方案資格查詢使用的 Python 可用 `DSH_COLAB_PYTHON` 覆寫

本機開發測試（`npm test`、`npm run check`）與啟動流程不依賴 Colab 或 Antigravity CLI；只有控制台頁面的即時狀態與探測會呼叫它們。
