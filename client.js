/**
 * Antigravity subagent — browser half.
 *
 * Registers the Plugins-page provider configuration in two places: the
 * bundle's own Settings tab (`plugins.bundle.config`) and the provider row's
 * page (`plugins.row.config`). Both render the same form over the same shared
 * Host configuration. The Antigravity sidebar console is mounted separately.
 *
 * Hand-written __ModuleLoader__ bundle: no ESM import and no JSX, only
 * `require('react')`.
 */

window.__ModuleLoader__.load({
  id: 'dsh-antigravity-cli',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    var React = require('react')
    var h = React.createElement

    var NS = 'antigravity'
    var BUNDLE_KEY = 'dsh-antigravity-cli'
    var PROVIDER_ROW_ID = 'subagent-antigravity'
    var SLOT_KEY = BUNDLE_KEY + '#' + PROVIDER_ROW_ID
    var CLIENT_BUILD = 'antigravity-0.9.0'
    var STYLE_ID = 'dsh-antigravity-config-style'
    var MAX_GRACE_MS = 2147483647
    var MODELS_ENDPOINT = '/api/dsh-antigravity/models'
    var EFFORT_ORDER = ['low', 'medium', 'high', 'xhigh', 'max', 'none']
    var EFFORT_LABELS = {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      xhigh: 'XHigh',
      max: 'Max',
      none: 'None',
    }

    var PERMISSION_MODES = [
      'default',
      'plan',
      'auto',
      'accept-edits',
      'dangerously-skip-permissions',
    ]

    var DICTS = {
      en: {
        summary: 'Configure the Antigravity subagent provider.',
        loading: 'Loading Antigravity settings…',
        unavailable: 'Antigravity settings are not available in this DSH profile. Check that the subagent provider row is enabled.',
        readOnly: 'This profile is read-only here. Settings cannot be saved.',
        model: 'Model',
        modelHint: 'Models are read from agy models when this page opens. Choose a model first, then its reasoning effort; the two selections become the full agy --model id. Choose CLI default to leave the model and effort to the CLI.',
        'model.default': 'CLI default (no model selected)',
        'model.custom': 'Other ({model})',
        modelLoading: 'Reading models from Antigravity CLI…',
        modelLoadFailed: 'Could not read models from Antigravity CLI: {error}',
        effort: 'Reasoning effort',
        effortHint: 'Combined with the model family into the full model id, for example gemini-4-hydrogen-high.',
        'effort.unavailable': 'Select a model first',
        'effort.notAvailable': 'This model has no separate effort option',
        'effort.low': 'Low',
        'effort.medium': 'Medium',
        'effort.high': 'High',
        'effort.xhigh': 'XHigh',
        'effort.max': 'Max',
        'effort.none': 'None',
        permissionMode: 'Permission mode',
        permissionHint: 'Fixed for every run of this provider. dangerously-skip-permissions bypasses all permission prompts; use it only in trusted workspaces.',
        'permission.default': 'CLI default (no --mode, no skip flag)',
        'permission.plan': 'Plan (--mode plan)',
        'permission.auto': 'Auto (--mode auto)',
        'permission.accept-edits': 'Accept edits (--mode accept-edits)',
        'permission.dangerously-skip-permissions': 'Dangerously skip permissions (--dangerously-skip-permissions)',
        disposeGraceMs: 'Termination grace (ms)',
        disposeGraceMsHint: 'Grace between termination tiers when the managed agy process range is stopped. Default 3000.',
        env: 'Environment overrides (JSON)',
        envHint: 'JSON object of string values layered over the credential-scrubbed parent environment. Leave as {} when not needed.',
        envInvalid: 'Environment overrides must be a JSON object whose values are strings.',
        invalidGrace: 'Termination grace must be a positive number no greater than 2147483647.',
        accountHint: 'Antigravity CLI manages sign-in and quota. Run agy login or agy logout in a terminal; use agy models to list models and agy usage to inspect quota.',
        save: 'Save',
        saving: 'Saving…',
        discard: 'Discard',
        saved: 'Saved. The next delegation uses the new settings.',
        unsaved: 'Unsaved changes',
        saveFailed: 'Could not save settings.',
        saveRejected: 'The profile rejected this change.',
      },
      zh: {
        summary: '配置 Antigravity 子智能体 provider。',
        loading: '正在加载 Antigravity 设置…',
        unavailable: '此 DSH profile 无法使用 Antigravity 设置。请确认 subagent provider 组件已启用。',
        readOnly: '此 profile 在这里为只读，无法保存设置。',
        model: '模型',
        modelHint: '模型列表会在打开此页面时从 agy models 读取。先选模型，再选思考强度；两者会组成完整的 agy --model 型号 ID。选择「CLI 默认」则型号与思考强度都交给 CLI。',
        'model.default': 'CLI 默认（不指定型号）',
        'model.custom': '其他（{model}）',
        modelLoading: '正在从 Antigravity CLI 读取模型…',
        modelLoadFailed: '无法从 Antigravity CLI 读取模型：{error}',
        effort: '思考强度',
        effortHint: '会与模型系列组合成完整型号 ID，例如 gemini-4-hydrogen-high。',
        'effort.unavailable': '请先选择模型',
        'effort.notAvailable': '此模型没有单独的思考强度选项',
        'effort.low': '低（Low）',
        'effort.medium': '中（Medium）',
        'effort.high': '高（High）',
        'effort.xhigh': '超高（XHigh）',
        'effort.max': '最高（Max）',
        'effort.none': '无（None）',
        permissionMode: '权限模式',
        permissionHint: '同一 provider 的所有运行都固定使用这个模式。dangerously-skip-permissions 会跳过所有权限提示，请只在信任的工作区使用。',
        'permission.default': 'CLI 默认（不传 --mode，也不跳过权限）',
        'permission.plan': '规划（--mode plan）',
        'permission.auto': '自动（--mode auto）',
        'permission.accept-edits': '接受编辑（--mode accept-edits）',
        'permission.dangerously-skip-permissions': '跳过所有权限（--dangerously-skip-permissions）',
        disposeGraceMs: '终止宽限（毫秒）',
        disposeGraceMsHint: '停止受管的 agy 进程范围时，各层终止之间的宽限时间。默认 3000。',
        env: '环境变量覆盖（JSON）',
        envHint: 'JSON 对象，值必须是字符串；会叠加在已清除敏感变量的父环境之上。不需要时保持 {}。',
        envInvalid: '环境变量覆盖必须是 JSON 对象，且所有值都是字符串。',
        invalidGrace: '终止宽限必须是大于 0、且不超过 2147483647 的数字。',
        accountHint: '登录与额度由 Antigravity CLI 原生管理。请在终端执行 agy login／agy logout；用 agy models 查看模型，用 agy usage 查看额度。',
        save: '保存',
        saving: '保存中…',
        discard: '放弃',
        saved: '已保存。下一次委派会使用新设置。',
        unsaved: '有未保存的更改',
        saveFailed: '无法保存设置。',
        saveRejected: '此 profile 拒绝了这次更改。',
      },
    }

    var STYLE = [
      '.dsh-ag-form{display:flex;flex-direction:column;gap:16px;max-width:760px;padding:2px 0 24px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}',
      '.dsh-ag-fields{display:flex;flex-direction:column;gap:16px}',
      '.dsh-ag-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:640px}',
      '.dsh-ag-field{display:flex;flex-direction:column;gap:6px}',
      '.dsh-ag-label{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dsh-ag-input{box-sizing:border-box;width:100%;max-width:520px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}',
      '.dsh-ag-input:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-ag-input:disabled{opacity:.55}',
      '.dsh-ag-textarea{max-width:640px;min-height:110px;resize:vertical;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.5}',
      '.dsh-ag-select{max-width:420px}',
      '.dsh-ag-row .dsh-ag-select{max-width:100%}',
      '.dsh-ag-hint{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-primary));opacity:.85}',
      '.dsh-ag-error{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-primary);font-weight:600}',
      '.dsh-ag-notice{margin:0;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-layer-2);font-size:12px}',
      '.dsh-ag-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}',
      '.dsh-ag-status{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-primary))}',
      '.dsh-ag-actions{display:flex;gap:8px}',
      '.dsh-ag-btn{height:32px;padding:0 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-weight:500;cursor:pointer}',
      '.dsh-ag-btn:hover:not(:disabled){filter:brightness(1.06)}',
      '.dsh-ag-btnPrimary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600}',
      '.dsh-ag-btn:disabled{opacity:.45;cursor:not-allowed}',
      '@media (max-width:640px){.dsh-ag-row{grid-template-columns:1fr}.dsh-ag-footer{align-items:flex-start;flex-direction:column}}',
    ].join('\n')

    function fallbackT(key) {
      return Object.prototype.hasOwnProperty.call(DICTS.zh, key) ? DICTS.zh[key] : key
    }

    function envToText(env) {
      if (env === null || env === undefined || typeof env !== 'object' || Array.isArray(env)) {
        return '{}'
      }
      try {
        return JSON.stringify(env, null, 2)
      } catch (error) {
        return '{}'
      }
    }

    function parseEnv(text) {
      if (typeof text !== 'string' || text.trim() === '') return {}
      var parsed
      try {
        parsed = JSON.parse(text)
      } catch (error) {
        throw new Error('invalid JSON')
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('not an object')
      }
      var keys = Object.keys(parsed)
      for (var i = 0; i < keys.length; i += 1) {
        if (typeof parsed[keys[i]] !== 'string') throw new Error('not a string map')
      }
      return parsed
    }

    function effortParts(model) {
      var match = /^(.*)-(none|low|medium|high|xhigh|max)$/.exec(model.id)
      if (match === null) return null
      var effort = match[2]
      var effortLabel = EFFORT_LABELS[effort]
      var tag = new RegExp('\\s*\\(\\s*' + effortLabel + '\\s*\\)\\s*$', 'i')
      if (!tag.test(model.label)) return null
      var familyLabel = model.label.replace(tag, '').trim() || match[1]
      return { familyId: match[1], effort: effort, familyLabel: familyLabel }
    }

    function buildModelCatalog(models) {
      var families = []
      var byId = {}
      var standalone = []
      var list = Array.isArray(models) ? models : []
      for (var i = 0; i < list.length; i += 1) {
        var item = list[i]
        if (item === null || typeof item !== 'object') continue
        var id = typeof item.id === 'string' ? item.id.trim() : ''
        var label = typeof item.label === 'string' && item.label.trim() !== ''
          ? item.label.trim()
          : id
        if (id === '') continue
        var parts = effortParts({ id: id, label: label })
        if (parts === null) {
          standalone.push({ id: id, label: label })
          continue
        }
        var family = byId[parts.familyId]
        if (family === undefined) {
          family = { id: parts.familyId, label: parts.familyLabel, efforts: [] }
          byId[parts.familyId] = family
          families.push(family)
        }
        if (family.efforts.indexOf(parts.effort) === -1) {
          family.efforts.push(parts.effort)
        }
      }
      for (var fi = 0; fi < families.length; fi += 1) {
        families[fi].efforts.sort(function(a, b) {
          var ai = EFFORT_ORDER.indexOf(a)
          var bi = EFFORT_ORDER.indexOf(b)
          if (ai === -1) ai = EFFORT_ORDER.length
          if (bi === -1) bi = EFFORT_ORDER.length
          return ai - bi
        })
      }
      return { families: families, standalone: standalone }
    }

    function parseModelSelection(model, catalog) {
      var raw = typeof model === 'string' ? model.trim() : ''
      if (raw === '') {
        return { value: 'default', family: null, effort: '', raw: '' }
      }
      var families = catalog !== null && catalog !== undefined && Array.isArray(catalog.families)
        ? catalog.families
        : []
      for (var i = 0; i < families.length; i += 1) {
        var family = families[i]
        for (var j = 0; j < family.efforts.length; j += 1) {
          if (raw === family.id + '-' + family.efforts[j]) {
            return {
              value: 'family:' + family.id,
              family: family,
              effort: family.efforts[j],
              raw: raw,
            }
          }
        }
      }
      var standalone = catalog !== null && catalog !== undefined && Array.isArray(catalog.standalone)
        ? catalog.standalone
        : []
      for (var k = 0; k < standalone.length; k += 1) {
        if (raw === standalone[k].id) {
          return { value: 'model:' + raw, family: null, effort: '', raw: raw }
        }
      }
      return { value: 'custom', family: null, effort: '', raw: raw }
    }

    function defaultEffortFor(family) {
      if (family === null || family === undefined || !Array.isArray(family.efforts) || family.efforts.length === 0) {
        return ''
      }
      return family.efforts.indexOf('high') !== -1 ? 'high' : family.efforts[0]
    }

    function composeModelId(family, effort) {
      if (family === null || family === undefined || typeof family.id !== 'string') return ''
      if (!Array.isArray(family.efforts) || family.efforts.length === 0) return ''
      var nextEffort = family.efforts.indexOf(effort) !== -1 ? effort : defaultEffortFor(family)
      return family.id + '-' + nextEffort
    }

    function BoxField(props) {
      return h(
        'div',
        { className: 'dsh-ag-field' },
        h('label', { className: 'dsh-ag-label', htmlFor: props.id }, props.label),
        props.control,
        props.hint ? h('p', { className: 'dsh-ag-hint' }, props.hint) : null,
        props.error ? h('p', { className: 'dsh-ag-error', role: 'alert' }, props.error) : null,
      )
    }

    function AntigravityConfigView(props) {
      var t = typeof props.t === 'function' ? props.t : fallbackT
      var form = props.form
      var snap = form !== null && form !== undefined
        && form.state !== null && form.state !== undefined
        ? form.state
        : null
      var useState = React.useState
      var draftState = useState(null)
      var draft = draftState[0]
      var setDraft = draftState[1]
      var busyState = useState(false)
      var busy = busyState[0]
      var setBusy = busyState[1]
      var resultState = useState(null)
      var result = resultState[0]
      var setResult = resultState[1]
      var envTextState = useState(null)
      var envText = envTextState[0]
      var setEnvText = envTextState[1]
      var envErrorState = useState('')
      var envError = envErrorState[0]
      var setEnvError = envErrorState[1]
      var modelListState = useState({ status: 'loading', models: [], error: '' })
      var modelList = modelListState[0]
      var setModelList = modelListState[1]
      var useEffect = React.useEffect
      useEffect(function() {
        if (props.view !== 'page' || snap === null || snap.status !== 'ready') return undefined
        var alive = true
        setModelList({ status: 'loading', models: [], error: '' })
        if (typeof window === 'undefined' || typeof window.fetch !== 'function') {
          setModelList({ status: 'error', models: [], error: 'fetch unavailable' })
          return function() { alive = false }
        }
        window.fetch(MODELS_ENDPOINT, {
          cache: 'no-store',
          headers: { accept: 'application/json' },
        }).then(function(response) {
          return response.json().catch(function() { return null }).then(function(data) {
            if (!response.ok || data === null || data.ok !== true || !Array.isArray(data.models)) {
              var message = data !== null && typeof data.error === 'string' && data.error !== ''
                ? data.error
                : 'HTTP ' + response.status
              throw new Error(message)
            }
            if (alive) setModelList({ status: 'ready', models: data.models, error: '' })
          })
        }).catch(function(error) {
          if (alive) {
            setModelList({
              status: 'error',
              models: [],
              error: error instanceof Error && error.message !== '' ? error.message : String(error),
            })
          }
        })
        return function() { alive = false }
      }, [props.view, snap === null ? null : snap.status])

      if (props.view === 'summary') return t('summary')
      if (snap === null) {
        return h('p', { className: 'dsh-ag-notice', role: 'status' }, t('unavailable'))
      }
      if (snap.status === 'loading') {
        return h('p', { className: 'dsh-ag-notice', role: 'status' }, t('loading'))
      }
      if (snap.status === 'unavailable') {
        return h('p', { className: 'dsh-ag-notice', role: 'status' }, t('unavailable'))
      }

      var values = snap.value !== null && snap.value !== undefined && typeof snap.value === 'object'
        ? snap.value
        : {}

      var effective = draft === null ? values : draft
      var writable = snap.writable === true
      var modelValue = typeof effective.model === 'string' ? effective.model : ''
      var permissionMode = typeof effective.permissionMode === 'string' && PERMISSION_MODES.indexOf(effective.permissionMode) !== -1
        ? effective.permissionMode
        : 'default'
      var graceValue = effective.disposeGraceMs === null || effective.disposeGraceMs === undefined
        ? ''
        : String(effective.disposeGraceMs)
      var shownEnvText = envText === null ? envToText(effective.env) : envText
      var modelCatalog = buildModelCatalog(modelList.models)
      var modelSelection = parseModelSelection(effective.model, modelCatalog)
      var selectedFamily = modelSelection.family

      function edit(key, value) {
        var next = Object.assign({}, effective)
        next[key] = value
        setResult(null)
        setDraft(next)
      }

      function reset() {
        setDraft(null)
        setEnvText(null)
        setEnvError('')
        setResult(null)
      }

      var graceNumber = graceValue === '' ? NaN : Number(graceValue)
      var graceValid = Number.isFinite(graceNumber) && graceNumber > 0 && graceNumber <= MAX_GRACE_MS

      function changedOps() {
        var ops = []
        var baseModel = typeof values.model === 'string' ? values.model.trim() : ''
        var nextModel = modelValue.trim()
        if (nextModel !== baseModel) {
          if (nextModel === '') ops.push({ op: 'unset', path: ['model'] })
          else ops.push({ op: 'set', path: ['model'], value: nextModel })
        }
        var basePermission = typeof values.permissionMode === 'string' ? values.permissionMode : 'default'
        if (permissionMode !== basePermission) {
          ops.push({ op: 'set', path: ['permissionMode'], value: permissionMode })
        }
        if (graceValid && graceNumber !== Number(values.disposeGraceMs)) {
          ops.push({ op: 'set', path: ['disposeGraceMs'], value: graceNumber })
        }
        if (JSON.stringify(effective.env || {}) !== JSON.stringify(values.env || {})) {
          ops.push({ op: 'set', path: ['env'], value: effective.env || {} })
        }
        return ops
      }

      var ops = changedOps()
      var dirty = ops.length > 0

      function save() {
        if (envError !== '') {
          setResult({ ok: false, message: envError })
          return
        }
        if (!graceValid) {
          setResult({ ok: false, message: t('invalidGrace') })
          return
        }
        var pendingOps = changedOps()
        if (pendingOps.length === 0) {
          reset()
          return
        }
        setBusy(true)
        setResult(null)
        Promise.resolve(form.mutate(pendingOps, snap.revision)).then(function(accepted) {
          setBusy(false)
          if (accepted === false) {
            setResult({ ok: false, message: t('saveRejected') })
            return
          }
          setDraft(null)
          setEnvText(null)
          setEnvError('')
          setResult({ ok: true })
        }).catch(function(error) {
          setBusy(false)
          setResult({
            ok: false,
            message: error instanceof Error && error.message !== ''
              ? error.message
              : t('saveFailed'),
          })
        })
      }

      var status = null
      if (busy) status = t('saving')
      else if (result && result.ok) status = t('saved')
      else if (result && result.ok === false) status = result.message || t('saveFailed')
      else if (!writable) status = t('readOnly')
      else if (envError !== '') status = envError
      else if (dirty) status = t('unsaved')

      var disabled = busy || !writable
      var modelOptions = [
        h('option', { key: 'default', value: 'default' }, t('model.default')),
      ]
      for (var fi = 0; fi < modelCatalog.families.length; fi += 1) {
        var familyOption = modelCatalog.families[fi]
        modelOptions.push(h(
          'option',
          { key: 'family:' + familyOption.id, value: 'family:' + familyOption.id },
          familyOption.label,
        ))
      }
      for (var mi = 0; mi < modelCatalog.standalone.length; mi += 1) {
        var standaloneOption = modelCatalog.standalone[mi]
        modelOptions.push(h(
          'option',
          { key: 'model:' + standaloneOption.id, value: 'model:' + standaloneOption.id },
          standaloneOption.label,
        ))
      }
      if (modelSelection.value === 'custom') {
        modelOptions.push(h(
          'option',
          { key: 'custom', value: 'custom' },
          t('model.custom').replace('{model}', modelSelection.raw),
        ))
      }
      var modelLoading = modelList.status === 'loading'
      var modelControl = h(
        'select',
        {
          id: 'dsh-ag-model',
          className: 'dsh-ag-input dsh-ag-select',
          value: modelSelection.value,
          disabled: disabled || modelLoading,
          onChange: function(event) {
            var nextValue = event.target.value
            if (nextValue === 'default') {
              edit('model', undefined)
              return
            }
            if (nextValue === 'custom') return
            if (nextValue.indexOf('family:') === 0) {
              var familyId = nextValue.slice('family:'.length)
              var target = null
              for (var i = 0; i < modelCatalog.families.length; i += 1) {
                if (modelCatalog.families[i].id === familyId) target = modelCatalog.families[i]
              }
              if (target === null) return
              var wanted = selectedFamily !== null ? modelSelection.effort : ''
              var effort = target.efforts.indexOf(wanted) !== -1 ? wanted : defaultEffortFor(target)
              edit('model', composeModelId(target, effort))
              return
            }
            if (nextValue.indexOf('model:') === 0) {
              edit('model', nextValue.slice('model:'.length))
            }
          },
        },
        modelOptions,
      )
      var effortOptions = []
      var effortAvailable = selectedFamily !== null
      var effortValue = effortAvailable ? modelSelection.effort : ''
      if (effortAvailable) {
        for (var ei = 0; ei < selectedFamily.efforts.length; ei += 1) {
          var effortId = selectedFamily.efforts[ei]
          effortOptions.push(h(
            'option',
            { key: effortId, value: effortId },
            EFFORT_ORDER.indexOf(effortId) !== -1 ? t('effort.' + effortId) : effortId,
          ))
        }
      } else {
        effortOptions.push(h(
          'option',
          { key: 'unavailable', value: '' },
          t(modelSelection.value === 'default' ? 'effort.unavailable' : 'effort.notAvailable'),
        ))
      }
      var effortControl = h(
        'select',
        {
          id: 'dsh-ag-effort',
          className: 'dsh-ag-input dsh-ag-select',
          value: effortValue,
          disabled: disabled || modelLoading || !effortAvailable,
          onChange: function(event) {
            if (!effortAvailable) return
            edit('model', composeModelId(selectedFamily, event.target.value))
          },
        },
        effortOptions,
      )

      var permissionControl = h(
        'select',
        {
          id: 'dsh-ag-permission',
          className: 'dsh-ag-input dsh-ag-select',
          value: permissionMode,
          disabled: disabled,
          onChange: function(event) {
            edit('permissionMode', event.target.value)
          },
        },
        PERMISSION_MODES.map(function(mode) {
          return h('option', { key: mode, value: mode }, t('permission.' + mode))
        }),
      )

      var graceControl = h('input', {
        id: 'dsh-ag-grace',
        className: 'dsh-ag-input',
        type: 'number',
        min: 1,
        max: MAX_GRACE_MS,
        step: 100,
        value: graceValue,
        disabled: disabled,
        onChange: function(event) {
          edit('disposeGraceMs', event.target.value === '' ? '' : Number(event.target.value))
        },
      })

      var envControl = h('textarea', {
        id: 'dsh-ag-env',
        className: 'dsh-ag-input dsh-ag-textarea',
        rows: 5,
        value: shownEnvText,
        spellCheck: false,
        disabled: disabled,
        onChange: function(event) {
          var text = event.target.value
          setEnvText(text)
          setResult(null)
          try {
            var parsed = parseEnv(text)
            setEnvError('')
            edit('env', parsed)
          } catch (error) {
            setEnvError(t('envInvalid'))
          }
        },
      })

      return h(
        'div',
        { className: 'dsh-ag-form' },
        writable ? null : h('p', { className: 'dsh-ag-notice', role: 'status' }, t('readOnly')),
        h(
          'div',
          { className: 'dsh-ag-fields' },
          h(
            'div',
            { className: 'dsh-ag-row' },
            h(BoxField, {
              id: 'dsh-ag-model',
              label: t('model'),
              control: modelControl,
              hint: modelLoading ? t('modelLoading') : t('modelHint'),
              error: modelList.status === 'error'
                ? t('modelLoadFailed').replace('{error}', modelList.error)
                : null,
            }),
            h(BoxField, {
              id: 'dsh-ag-effort',
              label: t('effort'),
              control: effortControl,
              hint: t('effortHint'),
            }),
          ),
          h(BoxField, {
            id: 'dsh-ag-permission',
            label: t('permissionMode'),
            control: permissionControl,
            hint: t('permissionHint'),
          }),
          h(BoxField, {
            id: 'dsh-ag-grace',
            label: t('disposeGraceMs'),
            control: graceControl,
            hint: t('disposeGraceMsHint'),
            error: graceValid || graceValue === '' ? null : t('invalidGrace'),
          }),
          h(BoxField, {
            id: 'dsh-ag-env',
            label: t('env'),
            control: envControl,
            hint: t('envHint'),
            error: envError === '' ? null : envError,
          }),
        ),
        h('p', { className: 'dsh-ag-hint' }, t('accountHint')),
        h(
          'div',
          { className: 'dsh-ag-footer' },
          status ? h('p', { className: 'dsh-ag-status', role: 'status' }, status) : null,
          h(
            'div',
            { className: 'dsh-ag-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-ag-btn',
                disabled: busy || (!dirty && envText === null),
                onClick: reset,
              },
              t('discard'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-ag-btn dsh-ag-btnPrimary',
                disabled: busy || !dirty || !writable,
                onClick: save,
              },
              busy ? t('saving') : t('save'),
            ),
          ),
        ),
      )
    }

    /**
     * Bundle-page view of the provider settings.
     *
     * `plugins.bundle.config` does not receive the row page's `form` prop, so
     * this adapter reads the shared `configForms` entry for the provider row and
     * subscribes to it. The bundle's Settings tab and the inner row page then
     * edit the same Host configuration through the same controller.
     */
    function AntigravityBundleConfigView(props) {
      var controller = props.configForm
      var statePair = React.useState(function() {
        return controller !== null && controller !== undefined && typeof controller.getSnapshot === 'function'
          ? controller.getSnapshot()
          : null
      })
      var snap = statePair[0]
      var setSnap = statePair[1]
      React.useEffect(function() {
        if (controller === null || controller === undefined || typeof controller.subscribe !== 'function') {
          return undefined
        }
        setSnap(controller.getSnapshot())
        return controller.subscribe(function() {
          setSnap(controller.getSnapshot())
        })
      }, [controller])
      if (controller === null || controller === undefined || typeof controller.mutate !== 'function') {
        return h(AntigravityConfigView, props)
      }
      var form = {
        state: snap,
        mutate: function(ops, revision) {
          return controller.mutate(ops, revision)
        },
      }
      return h(AntigravityConfigView, Object.assign({}, props, { form: form }))
    }

    var dshConsoleModule = (function (require) {
    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useRef = React.useRef

    var NS = 'colabConsole'
    var PANEL_ID = 'colab-antigravity-console'
    var ROUTE_PREFIX = '/api/colab-antigravity-console'
    var SIDEBAR_PLACEMENTS = ['more', 'sidebar']
    var DEFAULT_SIDEBAR_PLACEMENT = 'more'
    var sidebarPlacement = DEFAULT_SIDEBAR_PLACEMENT
    var sidebarPlacementWatchers = new Set()

    function normalizeSidebarPlacement(value) {
      return SIDEBAR_PLACEMENTS.indexOf(value) !== -1 ? value : DEFAULT_SIDEBAR_PLACEMENT
    }

    function getSidebarPlacement() {
      return sidebarPlacement
    }

    function publishSidebarPlacement(value) {
      var next = normalizeSidebarPlacement(value)
      if (sidebarPlacement === next) return
      sidebarPlacement = next
      sidebarPlacementWatchers.forEach(function (watcher) {
        try {
          watcher(next)
        } catch (error) {
          // A watcher that already unmounted must not break the placement change.
        }
      })
    }

    function subscribeSidebarPlacement(watcher) {
      if (typeof watcher !== 'function') return function () {}
      sidebarPlacementWatchers.add(watcher)
      return function () {
        sidebarPlacementWatchers.delete(watcher)
      }
    }

    var HYBRID_MODES = ['off', 'auto', 'pro-first', 'fast']
    var DEFAULT_HYBRID_STATE = {
      mode: 'off',
      proModel: null,
      flashModel: null,
      metrics: { recent: [], summary: { totalRuns: 0, totalTokens: 0, proRuns: 0, flashRuns: 0 } },
    }
    var hybridState = {
      mode: DEFAULT_HYBRID_STATE.mode,
      proModel: null,
      flashModel: null,
      metrics: DEFAULT_HYBRID_STATE.metrics,
    }
    var hybridStateWatchers = new Set()

    function normalizeHybridMode(value) {
      if (typeof value === 'string') {
        var lower = value.trim().toLowerCase()
        if (HYBRID_MODES.indexOf(lower) !== -1) return lower
      }
      return 'off'
    }

    function normalizeHybridModel(value) {
      if (typeof value !== 'string') return null
      var trimmed = value.trim()
      return trimmed === '' ? null : trimmed
    }

    function normalizeHybridState(raw, metricsRaw) {
      var src = raw && typeof raw === 'object' ? raw : {}
      var metrics = metricsRaw && typeof metricsRaw === 'object'
        ? metricsRaw
        : (src.metrics && typeof src.metrics === 'object' ? src.metrics : hybridState.metrics)
      var summary = metrics && metrics.summary && typeof metrics.summary === 'object'
        ? metrics.summary
        : { totalRuns: 0, totalTokens: 0, proRuns: 0, flashRuns: 0 }
      var recent = metrics && Array.isArray(metrics.recent) ? metrics.recent.slice(0, 20) : []
      return {
        mode: normalizeHybridMode(src.mode),
        proModel: src.proModel === undefined ? null : normalizeHybridModel(src.proModel),
        flashModel: src.flashModel === undefined ? null : normalizeHybridModel(src.flashModel),
        metrics: {
          recent: recent,
          summary: {
            totalRuns: typeof summary.totalRuns === 'number' ? summary.totalRuns : 0,
            totalTokens: typeof summary.totalTokens === 'number' ? summary.totalTokens : 0,
            proRuns: typeof summary.proRuns === 'number' ? summary.proRuns : 0,
            flashRuns: typeof summary.flashRuns === 'number' ? summary.flashRuns : 0,
          },
        },
      }
    }

    function getHybridState() {
      return hybridState
    }

    function publishHybridState(raw, metricsRaw) {
      var next = normalizeHybridState(raw, metricsRaw)
      hybridState = next
      hybridStateWatchers.forEach(function (watcher) {
        try {
          watcher(next)
        } catch (error) {
          // A watcher that already unmounted must not break updates.
        }
      })
      return next
    }

    function subscribeHybridState(watcher) {
      if (typeof watcher !== 'function') return function () {}
      hybridStateWatchers.add(watcher)
      return function () {
        hybridStateWatchers.delete(watcher)
      }
    }

    function refreshHybridState() {
      if (typeof fetch !== 'function') return Promise.resolve(hybridState)
      return requestJson('/hybrid', { method: 'GET' }).then(function (payload) {
        if (payload && payload.hybrid) {
          return publishHybridState(payload.hybrid, payload.metrics)
        }
        return hybridState
      }).catch(function () {
        return hybridState
      })
    }

    function saveHybridPatch(patch) {
      if (typeof fetch !== 'function') {
        return Promise.reject(new Error('network'))
      }
      return requestJson('/hybrid', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch || {}),
      }).then(function (payload) {
        if (payload && payload.hybrid) {
          return publishHybridState(payload.hybrid, payload.metrics)
        }
        return hybridState
      })
    }

    var HYBRID_MODELS_URL = '/api/dsh-antigravity/models'
    var hybridModelsCache = { status: 'idle', models: [], error: '' }

    function fetchHybridModels() {
      if (hybridModelsCache.status === 'ready' && hybridModelsCache.models.length > 0) {
        return Promise.resolve(hybridModelsCache)
      }
      if (typeof fetch !== 'function') {
        return Promise.resolve({ status: 'error', models: [], error: 'Unavailable' })
      }
      return fetch(HYBRID_MODELS_URL, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      }).then(function (res) {
        return res.json().catch(function () { return null }).then(function (body) {
          if (!res.ok || !body || body.ok !== true || !Array.isArray(body.models)) {
            var msg = body && typeof body.error === 'string' ? body.error : 'HTTP ' + res.status
            hybridModelsCache = { status: 'error', models: [], error: msg }
            return hybridModelsCache
          }
          hybridModelsCache = { status: 'ready', models: body.models, error: '' }
          return hybridModelsCache
        })
      }).catch(function (error) {
        var msg = error instanceof Error ? error.message : String(error)
        hybridModelsCache = { status: 'error', models: [], error: msg }
        return hybridModelsCache
      })
    }

    /* ------------------------------------------------------------------ *
     * Copy (Traditional Chinese + English)
     * ------------------------------------------------------------------ */

    var STRINGS = {
      'panel.title': ['Antigravity', 'Antigravity'],
      'page.kicker': ['Antigravity CLI', 'Antigravity CLI'],
      'tabs.label': ['控制台分頁', 'Console sections'],
      'tab.cli': ['Antigravity CLI', 'Antigravity CLI'],
      'tab.colab': ['Colab', 'Colab'],
      'tab.interface': ['介面', 'Interface'],
      'page.subtitle': [
        '查看 Antigravity CLI 登入狀態、每週餘額與模型，並管理 Colab 餘額、方案資格、活躍 session 與手動 T4 探測。',
        'Check Antigravity CLI sign-in, weekly quota and models, and manage Colab balance, plan eligibility, active sessions, and on-demand T4 probes.',
      ],
      'page.manualNote': [
        '所有 VM 啟動都需要你手動確認。',
        'Every VM start requires your manual confirmation.',
      ],
      'page.footer': [
        'Colab 餘額、方案資格與 session 使用本機 colab CLI 的認證查詢；此頁沒有背景輪詢或自動啟動 VM。',
        'Colab balance, plan eligibility and sessions use the local colab CLI authentication; this page has no background polling and never starts a VM automatically.',
      ],

      'placement.title': ['側欄入口', 'Sidebar entry'],
      'placement.hint': [
        '用開關決定 Antigravity 入口放在哪裡：開啟時在左側欄顯示獨立一行，關閉時收在「更多」選單。入口始終保留，不會消失。更改會即時套用並記住。',
        'Use the switch to choose where the Antigravity entry lives: on shows its own sidebar row, off keeps it in the More menu. The entry never disappears. Changes apply immediately and are remembered.',
      ],
      'placement.switchLabel': ['在側欄顯示 Antigravity', 'Show Antigravity in the sidebar'],
      'placement.switchHint': [
        '開啟：側欄獨立一行；關閉：收在「更多」選單',
        'On: its own sidebar row; off: inside the More menu',
      ],
      'placement.whereSidebar': ['目前位置：左側欄', 'Current location: sidebar'],
      'placement.whereMore': ['目前位置：「更多」選單', 'Current location: More menu'],
      'placement.saved': ['已套用', 'Applied'],

      'hybrid.chipPrefix': ['AGY', 'AGY'],
      'hybrid.popoverTitle': ['DSH × Antigravity 協作模式', 'DSH × Antigravity Hybrid'],
      'hybrid.popoverSubtitle': [
        '協作對象：你的 DSH 主模型 ⇄ Google Antigravity CLI（下一輪對話生效）。',
        'Coordinates your DSH main model ⇄ Google Antigravity CLI starting next turn.',
      ],
      'hybrid.roleFlow': [
        '主執行：目前 DSH 主模型（改檔、跑測試） · 外派：Antigravity（agy）',
        'Main executor: current DSH model · Delegate: Antigravity (agy)',
      ],
      'hybrid.mode.off.short': ['Off', 'Off'],
      'hybrid.mode.off.label': ['關閉（僅手動委派）', 'Off (manual only)'],
      'hybrid.mode.off.detail': [
        '不自動注入分工指引；仍可手動呼叫 Antigravity 工具。',
        'No auto-routing hints; Antigravity tools stay callable manually.',
      ],
      'hybrid.mode.auto.short': ['Auto', 'Auto'],
      'hybrid.mode.auto.label': ['DSH 主模型 ＋ Antigravity 自動協作', 'DSH + Antigravity Auto'],
      'hybrid.mode.auto.detail': [
        'DSH 主模型負責日常實作；規劃、卡關 2 次除錯與 Review 才叫 Antigravity Pro。',
        'DSH executes daily work; Antigravity Pro handles plan, 2-try debug, and review.',
      ],
      'hybrid.mode.pro-first.short': ['Pro+', 'Pro+'],
      'hybrid.mode.pro-first.label': ['Antigravity 規劃 → DSH 執行 → 審查', 'Pro Plan → DSH Build → Review'],
      'hybrid.mode.pro-first.detail': [
        '先由 Antigravity Pro 擬計畫，DSH 主模型執行，收尾交回 Pro 審 diff。',
        'Antigravity Pro plans first, DSH executes, then Pro reviews the diff.',
      ],
      'hybrid.mode.fast.short': ['Eco', 'Eco'],
      'hybrid.mode.fast.label': ['以 DSH 為主（省 Antigravity 額度）', 'DSH First (Save AGY Quota)'],
      'hybrid.mode.fast.detail': [
        '盡量留給 DSH 主模型（或可選 Flash 幫手），卡關 2 次才叫 Pro。',
        'Prefer DSH main model (and optional Flash helper); call Pro only when stuck.',
      ],
      'hybrid.activeBadge': ['目前', 'Active'],
      'hybrid.recommendedBadge': ['推薦', 'Best'],
      'hybrid.modelsSection': ['Antigravity（agy）委派模型', 'Antigravity (agy) delegate models'],
      'hybrid.modelsHint': [
        '僅列出 Google Antigravity CLI 可用模型，不會更動你 DSH 的主模型。',
        'Lists only Google Antigravity CLI models; never changes your DSH main model.',
      ],
      'hybrid.proModel': ['主顧問 · Pro（規劃／除錯／審查）', 'Lead advisor · Pro (plan / debug / review)'],
      'hybrid.flashModel': ['可選幫手 · Flash（平行摘要／探索，非 DSH 模型）', 'Optional helper · Flash (parallel summaries, not DSH)'],
      'hybrid.followDefault': ['跟隨 Antigravity 預設', 'Follow Antigravity default'],
      'hybrid.modelsLoading': ['讀取模型清單中…', 'Loading models…'],
      'hybrid.modelsError': ['無法讀取 agy 模型清單', 'Could not load agy models'],
      'hybrid.saveError': ['儲存混合模式失敗，請稍後再試。', 'Failed to save hybrid mode.'],
      'hybrid.metrics': [
        'Antigravity 近期委派：{total} 次（Pro {pro} / Flash {flash}），共 {tokens} tokens',
        'AGY recent runs: {total} (Pro {pro} / Flash {flash}), {tokens} tokens',
      ],
      'hybrid.openConsole': ['開啟控制台', 'Open console'],
      'hybrid.searchPlaceholder': ['搜尋 DSH × Antigravity 模式…', 'Search DSH × Antigravity modes…'],
      'hybrid.searchEmpty': ['找不到符合的模式', 'No matching mode'],

      'action.refresh': ['重新整理', 'Refresh'],
      'action.refreshing': ['更新中…', 'Refreshing…'],
      'action.back': ['返回會話', 'Back to conversation'],
      'action.dismiss': ['關閉通知', 'Dismiss notice'],
      'action.cancel': ['取消', 'Cancel'],
      'action.close': ['關閉', 'Close'],
      'action.startProbe': ['啟動 T4 探測', 'Start T4 probe'],
      'action.probing': ['正在探測 T4…', 'Probing T4…'],
      'action.stop': ['停止', 'Stop'],
      'action.stopping': ['停止中…', 'Stopping…'],
      'action.confirmProbe': ['確認啟動 T4', 'Start T4 VM'],
      'action.keepSession': ['保留 session', 'Keep session'],
      'action.confirmStop': ['停止 session', 'Stop session'],

      'source.live': ['即時', 'Live'],
      'source.initial': ['上次已知', 'Last known'],
      'source.checking': ['檢查中', 'Checking'],
      'source.unavailable': ['未能讀取', 'Unreadable'],
      'source.unread': ['尚未讀取', 'Not read yet'],

      'balance.title': ['Colab 餘額', 'Colab balance'],
      'balance.unit': ['CU', 'CU'],
      'balance.usageRate': ['使用率 {rate} CU/hr', 'Usage rate {rate} CU/hr'],
      'balance.usageUnknown': ['使用率尚未讀取', 'Usage rate not read yet'],
      'balance.updatedAt': ['更新於 {time}', 'Updated {time}'],
      'balance.initialTime': ['先前記錄', 'Previous record'],
      'balance.errorSuffix': ['目前顯示上次已知的餘額。', 'Showing the last known balance.'],

      'sessions.title': ['活躍 session', 'Active sessions'],
      'sessions.count': ['{n}', '{n}'],
      'sessions.countAria': ['活躍 session：{n} 個', 'Active sessions: {n}'],
      'sessions.loading': ['正在讀取活躍 session…', 'Reading active sessions…'],
      'sessions.emptyTitle': ['目前沒有活躍 session', 'No active sessions'],
      'sessions.emptyBody': [
        '按下 T4 快速探測並確認後，新 VM 會出現在這裡。',
        'After you confirm a T4 quick probe, the new VM appears here.',
      ],
      'sessions.errorLastKnown': [
        '以下維持上次已知狀態；請稍後重新整理。',
        'Showing the last known state; refresh again shortly.',
      ],
      'sessions.lastKnownEmpty': [
        '上次已知：沒有活躍 session。',
        'Last known: no active sessions.',
      ],
      'sessions.unnamed': ['未命名工作階段', 'Unnamed session'],
      'sessions.stopAria': ['停止 session {name}', 'Stop session {name}'],
      'sessions.stoppingAria': ['正在停止 session {name}', 'Stopping session {name}'],
      'sessions.busyHint': ['請等待目前操作完成。', 'Wait for the current action to finish.'],
      'sessions.staleHint': [
        '請先重新整理以取得即時清單，再停止 session。',
        'Refresh for the live list before stopping a session.',
      ],
      'sessions.updatedAt': ['更新於 {time}', 'Updated {time}'],
      'sessions.initialTime': ['先前記錄', 'Previous record'],

      'antigravity.title': ['Antigravity CLI', 'Antigravity CLI'],
      'antigravity.versionLabel': ['版本', 'Version'],
      'antigravity.installed': ['已安裝', 'Installed'],
      'antigravity.notInstalled': ['找不到 CLI', 'CLI not found'],
      'antigravity.loginLabel': ['登入狀態', 'Login status'],
      'antigravity.login.signedIn': ['已登入', 'Signed in'],
      'antigravity.login.signedOut': ['未登入', 'Signed out'],
      'antigravity.login.unknown': ['尚未確認', 'Not confirmed'],
      'antigravity.login.checking': ['檢查中…', 'Checking…'],
      'antigravity.note': [
        '由本機 agy 指令讀取；登入與憑證仍由 CLI 管理。',
        'Read from the local agy CLI; sign-in and credentials remain managed by the CLI.',
      ],
      'antigravity.quotaTitle': ['每週餘額', 'Weekly quota'],
      'antigravity.quotaEmpty': ['尚無配額資料', 'No quota data yet'],
      'antigravity.quotaRemaining': ['剩餘 {percent}%', '{percent}% remaining'],
      'antigravity.quotaReset': ['重設於 {time}', 'Resets {time}'],
      'antigravity.modelsTitle': ['可用模型', 'Available models'],
      'antigravity.modelsEmpty': ['尚未讀取模型清單', 'No models read yet'],
      'antigravity.signInHint': ['認證可在本機終端執行 agy login 或 agy logout。', 'Manage authentication in a local terminal with agy login or agy logout.'],
      'antigravity.settingsHint': ['模型、權限模式與環境變數可在 Plugins → Antigravity 子智能體設定。', 'Model, permission mode and environment are configured in Plugins → Antigravity subagent.'],
      'antigravity.updatedAt': ['更新於 {time}', 'Updated {time}'],
      'antigravity.initialTime': ['先前記錄', 'Previous record'],

      'plan.title': ['Colab 方案與加速器資格', 'Colab plan and accelerator eligibility'],
      'plan.description': [
        '讀取 Colab 帳號實際可申請與被排除的加速器；方案資格與下方「加速器探測紀錄」的容量實測分開。',
        'Read which accelerators this Colab account may request and which are excluded; plan eligibility is separate from the capacity results in the Accelerator probe record below.',
      ],
      'plan.nameLabel': ['方案名稱：', 'Plan name:'],
      'plan.nameUnavailable': ['Colab CLI 未提供', 'Not provided by Colab CLI'],
      'plan.openSignup': ['在 Colab 查看訂閱方案 ↗', 'View Colab plans ↗'],
      'plan.nameNote': [
        'Colab CLI 的會話 API 只回傳資格清單；正式方案名稱請在 Colab 訂閱頁確認。',
        'The Colab CLI session API returns eligibility only; confirm the official plan name on the Colab subscription page.',
      ],
      'plan.gpu': ['GPU', 'GPU'],
      'plan.tpu': ['TPU', 'TPU'],
      'plan.eligible': ['可申請', 'Eligible'],
      'plan.ineligible': ['方案排除', 'Excluded by plan'],
      'plan.none': ['無', 'None'],
      'plan.notProvided': ['未提供', 'Not provided'],
      'plan.note': [
        '可申請 ≠ 目前有容量：方案允許仍可能因 Colab 容量而配置失敗。',
        '"Eligible" does not mean capacity is available now: an allowed runtime can still fail while Colab has no capacity.',
      ],
      'plan.partial': [
        'Colab 沒有回傳部分資格清單；標示「未提供」的欄位不代表方案排除。',
        'Colab did not return some eligibility lists; fields marked "Not provided" do not mean excluded.',
      ],
      'plan.loading': ['正在讀取 Colab 方案資格…', 'Reading Colab plan eligibility…'],
      'plan.unreadMessage': [
        '尚未取得控制台資料，因此方案資格尚未讀取。請稍後重新整理。',
        'Console data has not loaded, so plan eligibility has not been read. Refresh shortly.',
      ],
      'plan.errorSuffix': [
        '下方保留的實測結果不會因此改變。',
        'The recorded results below are unchanged.',
      ],
      'plan.stale': [
        '目前顯示上次成功讀取的資格；最新讀取失敗（{reason}），可能已經變動。',
        'Showing the last successfully read eligibility; the latest read failed ({reason}) and it may have changed.',
      ],
      'plan.updatedAt': ['資格讀取於 {time}', 'Eligibility read {time}'],
      'plan.previousTime': ['先前讀取的資格', 'Earlier eligibility'],

      'probe.plan.unknown': [
        '方案資格未確認，無法判斷是否受方案限制',
        'Plan eligibility is unconfirmed; cannot tell whether the plan is the limit',
      ],
      'probe.plan.notListed': [
        '方案資格清單未列出這個型號',
        'This type is not in the eligibility lists',
      ],
      'probe.plan.notProvided': [
        '這個型號的資格資料未提供',
        'Eligibility data for this type was not provided',
      ],
      'probe.plan.eligibleAvailable': [
        '符合方案資格，且先前實測可用',
        'Allowed by plan and the earlier check was available',
      ],
      'probe.plan.eligibleUnavailable': [
        '符合方案資格；失敗屬配置／容量問題，不是方案排除',
        'Allowed by plan; the failure is an allocation/capacity issue, not a plan exclusion',
      ],
      'probe.plan.eligibleRefused': [
        '符合方案資格；被拒可能與 session 上限或暫時限制有關',
        'Allowed by plan; refusal may be a session limit or temporary restriction',
      ],
      'probe.plan.eligibleFailed': [
        '符合方案資格；這次探測未完成',
        'Allowed by plan; this probe did not complete',
      ],
      'probe.plan.ineligible': [
        '目前方案排除這個型號',
        'Excluded by the current plan',
      ],
      'probe.plan.ineligibleButAvailable': [
        '目前方案已排除，但先前實測可用',
        'Excluded by the current plan, although the earlier check was available',
      ],
      'probe.plan.staleSuffix': ['（依上次資格）', ' (from last known eligibility)'],
      'probe.planCheck.title': ['目前方案資格研判', 'Current plan verdicts'],
      'probe.planCheck.meta': [
        '依 {time} 讀取的方案資格；不寫入上方實測紀錄。',
        'Based on plan eligibility read {time}; does not modify the measurements above.',
      ],
      'probe.planCheck.unavailable': [
        '方案資格未確認，無法研判；上方實測紀錄不受影響。',
        'Plan eligibility is unconfirmed, so no verdict is shown; the measurements above are unchanged.',
      ],

      'probe.title': ['T4 快速探測', 'T4 quick probe'],
      'probe.description': [
        '需要時再配置一台 T4 VM，讀取 GPU 名稱與 VRAM；可能消耗 CU。',
        'Allocate a T4 VM only when needed and read its GPU name and VRAM; this may consume CU.',
      ],
      'probe.lastResult': ['上次 T4 結果', 'Last T4 result'],
      'probe.manualPill': ['需手動確認', 'Manual only'],
      'probe.actionHint': ['按下後會先請你確認。', 'You will confirm before anything starts.'],
      'probe.manualNote': [
        '只有明確按下並確認才會啟動；探測完成後 VM 會保持運作，直到你手動停止。',
        'A VM starts only after you press and confirm; it stays running until you stop it manually.',
      ],
      'probe.busyTitle': ['正在配置 T4 VM', 'Allocating a T4 VM'],
      'probe.busyBody': [
        '正在向 Colab 申請 T4，可能需要一點時間。完成後結果會顯示在下方，VM 會出現在活躍 session。',
        'Colab is allocating T4; this may take a moment. The result appears below and the VM appears under active sessions when ready.',
      ],
      'probe.busyExternal': [
        '另一個分頁或先前的操作正在進行 T4 探測。請稍後重新整理。',
        'A T4 probe is running in another tab or from an earlier action. Refresh shortly.',
      ],
      'probe.busyAria': ['T4 探測進行中', 'T4 probe in progress'],
      'probe.disabledBusy': ['請等待目前操作完成。', 'Wait for the current action to finish.'],
      'probe.disabledLoading': ['正在同步 Colab 狀態…', 'Syncing Colab status…'],
      'probe.disabledUnknown': [
        '需要先讀到目前的 Colab 餘額與活躍 session，才能開始探測。',
        'The current Colab balance and active sessions must be readable before starting a probe.',
      ],
      'probe.disabledMissing': ['找不到 Colab CLI，無法探測 T4。', 'Colab CLI was not found, so T4 cannot be probed.'],
      'probe.historyTitle': ['加速器探測紀錄', 'Accelerator probe record'],
      'probe.historySubtitle': [
        '保留先前實測結果；只有 T4 快速探測會更新 T4 這一列。',
        'Earlier measurements are preserved; only the T4 quick probe updates the T4 row.',
      ],
      'probe.column.accelerator': ['加速器', 'Accelerator'],
      'probe.column.result': ['結果', 'Result'],
      'probe.column.detail': ['詳情', 'Details'],
      'probe.column.checked': ['時間', 'Checked'],
      'probe.previous': ['先前實測', 'Earlier check'],
      'probe.status.available': ['可用', 'Available'],
      'probe.status.httpError': ['HTTP {status}', 'HTTP {status}'],
      'probe.status.timeout': ['逾時', 'Timed out'],
      'probe.status.refused': ['已拒絕', 'Refused'],
      'probe.status.failed': ['失敗', 'Failed'],
      'probe.detail.backend503': ['Colab 配置服務回傳 503', 'Colab allocation service returned 503'],
      'probe.detail.backendHttp': [
        'Colab 配置服務回傳 HTTP {status}',
        'Colab allocation service returned HTTP {status}',
      ],
      'probe.detail.waited': ['等待 60 秒以上無回應', 'No response after 60+ seconds'],
      'probe.detail.timeoutCheckSessions': [
        '配置請求逾時；請檢查活躍 session',
        'Allocation timed out; check active sessions',
      ],
      'probe.detail.refused': [
        'Colab 拒絕配置（可能已達 session 上限或暫時限制）',
        'Colab refused allocation (session limit or temporary restriction)',
      ],
      'probe.detail.gpuUnavailable': ['GPU 規格未取得', 'GPU details unavailable'],
      'probe.detail.ready': ['VM 已建立', 'VM created'],
      'probe.detail.colabMissing': ['找不到 Colab CLI', 'Colab CLI was not found'],
      'probe.detail.failed': ['探測未完成', 'Probe did not complete'],
      'probe.detail.unknown': ['沒有更多詳情', 'No further details'],
      'probe.storageWarning': [
        '探測結果未能寫入本機紀錄；這次仍會顯示，但重新開啟後可能回到初始紀錄。',
        'The probe result could not be saved locally; it is shown for now, but the initial record may return after reopening.',
      ],

      'dialog.probe.eyebrow': ['手動操作', 'Manual action'],
      'dialog.probe.title': ['啟動 T4 VM？', 'Start a T4 VM?'],
      'dialog.probe.body': [
        '這會在 Colab 配置一台 T4 VM，並可能消耗 CU 餘額。目前餘額 {balance} CU。',
        'This allocates a T4 VM in Colab and may consume CU. Current balance: {balance} CU.',
      ],
      'dialog.probe.bodyUnknown': [
        '這會在 Colab 配置一台 T4 VM，並可能消耗 CU 餘額。',
        'This allocates a T4 VM in Colab and may consume CU.',
      ],
      'dialog.probe.withSessions': [
        '目前已有 {n} 個活躍 session；仍要再啟動一台嗎？',
        '{n} active session(s) already exist. Start another one?',
      ],
      'dialog.probe.detail': [
        '探測會讀取 GPU 名稱與 VRAM。VM 不會自動停止；使用完畢請回到此頁手動停止。',
        'The probe reads the GPU name and VRAM. The VM is not stopped automatically; return here to stop it when finished.',
      ],
      'dialog.stop.eyebrow': ['手動操作', 'Manual action'],
      'dialog.stop.title': ['停止這個 session？', 'Stop this session?'],
      'dialog.stop.body': [
        '即將停止「{name}」。VM 會立即終止，遠端未儲存的工作會中斷。',
        'This stops "{name}". The VM ends immediately and unsaved remote work is lost.',
      ],
      'dialog.stop.detail': [
        '停止後無法復原，但可以再次手動啟動新的 T4 探測。',
        'This cannot be undone, but you can start a new T4 probe manually.',
      ],

      'notice.probeReadyTitle': ['T4 已就緒', 'T4 is ready'],
      'notice.probeReadyBody': [
        '已建立 {name}：{details}。VM 會保持運作，直到你停止 session。',
        'Created {name}: {details}. The VM stays active until you stop it.',
      ],
      'notice.probePartialBody': [
        '已建立 {name}，但未能讀取 GPU 規格。請在活躍 session 查看並手動停止。',
        'Created {name}, but GPU details could not be read. Check active sessions and stop it manually.',
      ],
      'notice.probeFailedTitle': ['T4 探測未完成', 'T4 probe did not complete'],
      'notice.stopTitle': ['已停止 session', 'Session stopped'],
      'notice.stopBody': ['「{name}」已終止。', '"{name}" was terminated.'],
      'notice.errorTitle': ['操作未完成', 'Action not completed'],
      'notice.refreshErrorTitle': ['無法更新本機狀態', 'Could not refresh local status'],
      'notice.refreshErrorBody': [
        '請稍後再按一次重新整理。畫面保留目前顯示的資料。',
        'Try Refresh again shortly. The current values stay on screen.',
      ],
      'notice.loadErrorTitle': ['無法連線到控制台服務', 'Could not reach the console service'],
      'notice.loadErrorBody': [
        '目前顯示初始或上次已知資料。請稍後重新整理。',
        'Showing initial or last known data. Refresh again shortly.',
      ],

      'error.colab-missing': [
        '找不到 Colab CLI。請確認 colab 已安裝在 PATH 或使用者 Python 指令碼目錄。',
        'Colab CLI was not found. Check that colab is installed on PATH or in your user Python scripts directory.',
      ],
      'error.usage-timeout': ['讀取 Colab 餘額逾時。', 'Reading the Colab balance timed out.'],
      'error.usage-failed': ['無法讀取 Colab 餘額。', 'Could not read the Colab balance.'],
      'error.sessions-timeout': ['讀取活躍 session 逾時。', 'Reading active sessions timed out.'],
      'error.sessions-failed': ['無法讀取活躍 session。', 'Could not read active sessions.'],
      'error.plan-unavailable': [
        '未能從 Colab 讀取方案資格。',
        'Could not read the Colab plan eligibility.',
      ],
      'error.agy-missing': ['找不到 Antigravity CLI（agy）。', 'Antigravity CLI (agy) was not found.'],
      'error.agy-version-timeout': [
        'Antigravity CLI 版本檢查逾時。',
        'The Antigravity CLI version check timed out.',
      ],
      'error.agy-version-failed': [
        '無法讀取 Antigravity CLI 版本。',
        'Could not read the Antigravity CLI version.',
      ],
      'error.agy-login-timeout': [
        'Antigravity CLI 登入狀態檢查逾時。',
        'The Antigravity CLI login check timed out.',
      ],
      'error.agy-login-unsupported': [
        '這個 Antigravity CLI 版本不支援登入狀態檢查。',
        'This Antigravity CLI version does not support login status checks.',
      ],
      'error.agy-login-failed': [
        '無法讀取 Antigravity CLI 登入狀態。',
        'Could not read the Antigravity CLI login status.',
      ],
      'error.agy-usage-timeout': [
        'Antigravity CLI 配額查詢逾時。',
        'The Antigravity CLI quota check timed out.',
      ],
      'error.agy-usage-failed': [
        '無法讀取 Antigravity CLI 配額。',
        'Could not read the Antigravity CLI quota.',
      ],
      'error.agy-models-timeout': [
        'Antigravity CLI 模型清單查詢逾時。',
        'The Antigravity CLI model list check timed out.',
      ],
      'error.agy-models-failed': [
        '無法讀取 Antigravity CLI 模型清單。',
        'Could not read the Antigravity CLI model list.',
      ],
      'error.probe-busy': ['已有 T4 探測正在進行，請稍候。', 'A T4 probe is already running. Please wait.'],
      'error.probe-timeout': [
        'T4 配置請求逾時。請重新整理並檢查活躍 session；若 VM 已建立，請手動停止。',
        'The T4 allocation request timed out. Refresh and check active sessions; stop the VM manually if it was created.',
      ],
      'error.probe-http': [
        'Colab 回傳 HTTP {status}，T4 目前無法分配。',
        'Colab answered HTTP {status}; T4 could not be allocated.',
      ],
      'error.probe-refused': [
        'Colab 拒絕配置 T4（可能已達 session 上限或暫時限制）。',
        'Colab refused the T4 allocation (session limit or temporary restriction).',
      ],
      'error.probe-failed': [
        'T4 探測未完成，Colab CLI 回傳錯誤。',
        'The T4 probe did not complete; Colab CLI returned an error.',
      ],
      'error.session-invalid': [
        '無效的 session 識別，請重新整理後再試。',
        'Invalid session identifier. Refresh and try again.',
      ],
      'error.session-not-found': [
        '找不到這個活躍 session，可能已經被停止。',
        'That active session could not be found; it may already be stopped.',
      ],
      'error.session-stop-timeout': [
        '停止 session 逾時；請重新整理確認狀態。',
        'Stopping the session timed out. Refresh to confirm its state.',
      ],
      'error.session-stop-failed': [
        '停止 session 失敗，請稍後再試。',
        'Could not stop the session. Try again shortly.',
      ],
      'error.bad-request': ['請求格式無效。', 'The request was invalid.'],
      'error.invalid-json': ['請求內容不是有效 JSON。', 'The request body was not valid JSON.'],
      'error.body-too-large': ['請求內容過大。', 'The request was too large.'],
      'error.forbidden': ['此請求被拒絕。', 'The request was refused.'],
      'error.method-not-allowed': ['不支援的請求方法。', 'Method not allowed.'],
      'error.internal': [
        '控制台發生未預期的錯誤，請稍後再試。',
        'The console hit an unexpected error. Try again shortly.',
      ],
      'error.network': [
        '無法連線到本機控制台服務。',
        'Could not connect to the local console service.',
      ],
      'error.unknown': ['操作失敗，請稍後再試。', 'The operation failed. Try again shortly.'],
    }

    var zh = {}
    var en = {}
    Object.keys(STRINGS).forEach(function (key) {
      zh[key] = STRINGS[key][0]
      en[key] = STRINGS[key][1]
    })

    var ERROR_CODES = {
      'colab-missing': true,
      'usage-timeout': true,
      'usage-failed': true,
      'sessions-timeout': true,
      'sessions-failed': true,
      'plan-unavailable': true,
      'agy-missing': true,
      'agy-version-timeout': true,
      'agy-version-failed': true,
      'agy-login-timeout': true,
      'agy-login-unsupported': true,
      'agy-login-failed': true,
      'probe-busy': true,
      'probe-timeout': true,
      'probe-http': true,
      'probe-refused': true,
      'probe-failed': true,
      'session-invalid': true,
      'session-not-found': true,
      'session-stop-timeout': true,
      'session-stop-failed': true,
      'bad-request': true,
      'invalid-json': true,
      'body-too-large': true,
      'forbidden': true,
      'method-not-allowed': true,
      'internal': true,
      'network': true,
      'unknown': true,
    }

    /* ------------------------------------------------------------------ *
     * Accepted starting content and formatting helpers
     * ------------------------------------------------------------------ */

    var INITIAL_PROBE_HISTORY = [
      { accelerator: 'T4', status: 'available', hardware: 'Tesla T4', vramMiB: 15360, httpStatus: null, detailCode: null, checkedAt: null },
      { accelerator: 'L4', status: 'http-error', hardware: null, vramMiB: null, httpStatus: 503, detailCode: 'backend-503', checkedAt: null },
      { accelerator: 'A100', status: 'timeout', hardware: null, vramMiB: null, httpStatus: null, detailCode: 'waited-over-60s', checkedAt: null },
      { accelerator: 'G4', status: 'timeout', hardware: null, vramMiB: null, httpStatus: null, detailCode: 'waited-over-60s', checkedAt: null },
      { accelerator: 'TPU v5e1', status: 'timeout', hardware: null, vramMiB: null, httpStatus: null, detailCode: 'waited-over-60s', checkedAt: null },
    ]

    function createInitialSnapshot() {
      return {
        generatedAt: 0,
        initial: true,
        colab: {
          balanceCU: 50,
          usageRatePerHourCU: null,
          balanceSource: 'initial',
          balanceError: null,
          sessions: [],
          sessionsSource: 'initial',
          sessionsError: null,
          cliAvailable: null,
          plan: {
            source: 'initial',
            checkedAt: null,
            error: null,
            eligibleGpus: null,
            ineligibleGpus: null,
            eligibleTpus: null,
            ineligibleTpus: null,
          },
        },
        probe: {
          inProgress: false,
          history: INITIAL_PROBE_HISTORY.map(function (entry) {
            return {
              accelerator: entry.accelerator,
              status: entry.status,
              hardware: entry.hardware,
              vramMiB: entry.vramMiB,
              httpStatus: entry.httpStatus,
              detailCode: entry.detailCode,
              checkedAt: entry.checkedAt,
            }
          }),
          storageError: false,
        },
        antigravity: {
          installed: true,
          version: '1.6.4',
          versionSource: 'initial',
          versionError: null,
          login: 'unknown',
          loginError: null,
          quota: { groups: [] },
          quotaSource: 'initial',
          quotaError: null,
          models: [],
          modelsSource: 'initial',
          modelsError: null,
        },
      }
    }

    function isFiniteNumber(value) {
      return typeof value === 'number' && isFinite(value)
    }

    function formatBalance(value) {
      return isFiniteNumber(value) ? value.toFixed(2) : '—'
    }

    function formatRate(value) {
      return isFiniteNumber(value) ? value.toFixed(2) : null
    }

    function formatVram(value) {
      if (!isFiniteNumber(value) || value <= 0) return ''
      return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' MiB'
    }

    function formatTime(epoch) {
      if (!isFiniteNumber(epoch) || epoch <= 0) return ''
      var date = new Date(epoch)
      try {
        return date.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      } catch (error) {
        return date.toLocaleString()
      }
    }

    function errorCodeOf(error) {
      if (error && typeof error === 'object' && typeof error.consoleCode === 'string') return error.consoleCode
      if (error && typeof error === 'object' && typeof error.code === 'string') return error.code
      return 'unknown'
    }

    function describeError(t, error) {
      var code = error && typeof error === 'object' && typeof error.code === 'string' ? error.code : null
      if (code !== null && ERROR_CODES[code] === true) {
        var params = {}
        if (error.httpStatus !== undefined && error.httpStatus !== null) {
          params.status = String(error.httpStatus)
        }
        return t('error.' + code, params)
      }
      if (error && typeof error === 'object' && typeof error.message === 'string' && error.message.trim() !== '') {
        return error.message
      }
      return t('error.unknown')
    }

    var DETAIL_KEYS = {
      'backend-503': 'probe.detail.backend503',
      'waited-over-60s': 'probe.detail.waited',
      'backend-http': 'probe.detail.backendHttp',
      'probe-timeout-check-sessions': 'probe.detail.timeoutCheckSessions',
      'allocation-refused': 'probe.detail.refused',
      'gpu-details-unavailable': 'probe.detail.gpuUnavailable',
      'colab-missing': 'probe.detail.colabMissing',
      'probe-failed': 'probe.detail.failed',
    }

    function probeStatusLabel(t, entry) {
      if (!entry || typeof entry !== 'object') return t('probe.status.failed')
      if (entry.status === 'available') return t('probe.status.available')
      if (entry.status === 'http-error') {
        return t('probe.status.httpError', {
          status: entry.httpStatus === null || entry.httpStatus === undefined ? '—' : String(entry.httpStatus),
        })
      }
      if (entry.status === 'timeout') return t('probe.status.timeout')
      if (entry.status === 'refused') return t('probe.status.refused')
      return t('probe.status.failed')
    }

    function probeStatusTone(entry) {
      if (!entry || typeof entry !== 'object') return 'error'
      if (entry.status === 'available') return 'success'
      if (entry.status === 'http-error' || entry.status === 'failed') return 'error'
      return 'warn'
    }

    function probeDetailText(t, entry) {
      if (!entry || typeof entry !== 'object') return t('probe.detail.unknown')
      if (entry.status === 'available') {
        var parts = []
        if (typeof entry.hardware === 'string' && entry.hardware !== '') parts.push(entry.hardware)
        var vram = formatVram(entry.vramMiB)
        if (vram !== '') parts.push(vram)
        if (entry.detailCode === 'gpu-details-unavailable') parts.push(t('probe.detail.gpuUnavailable'))
        if (parts.length === 0) parts.push(t('probe.detail.ready'))
        return parts.join(' · ')
      }
      if (entry.status === 'http-error') {
        if (entry.httpStatus === 503 && entry.detailCode === 'backend-503') {
          return t('probe.detail.backend503')
        }
        return t('probe.detail.backendHttp', {
          status: entry.httpStatus === null || entry.httpStatus === undefined ? '—' : String(entry.httpStatus),
        })
      }
      if (entry.status === 'timeout') {
        if (entry.detailCode === 'probe-timeout-check-sessions') return t('probe.detail.timeoutCheckSessions')
        return t('probe.detail.waited')
      }
      if (entry.status === 'refused') return t('probe.detail.refused')
      var key = DETAIL_KEYS[entry.detailCode]
      return t(key || 'probe.detail.failed')
    }

    function historyOf(snapshot) {
      var list = snapshot && snapshot.probe && Array.isArray(snapshot.probe.history)
        ? snapshot.probe.history
        : null
      if (list !== null && list.length > 0) return list
      return createInitialSnapshot().probe.history
    }

    function planOf(snapshot) {
      var plan = snapshot && snapshot.colab && snapshot.colab.plan
      return plan && typeof plan === 'object' ? plan : null
    }

    function acceleratorCodeOf(name) {
      if (typeof name !== 'string') return ''
      var text = name.trim()
      if (text === '') return ''
      if (/^TPU\s+/i.test(text)) text = text.replace(/^TPU\s+/i, '')
      var code = text.toUpperCase()
      if (code === 'V2-8') return 'V28'
      if (/^\d+E\d+$/.test(code)) return 'V' + code
      return code
    }

    function planAcceleratorLabel(code) {
      var normalized = typeof code === 'string' ? code.trim().toUpperCase() : ''
      if (normalized === 'V5E1') return 'TPU v5e1'
      if (normalized === 'V6E1') return 'TPU v6e1'
      if (normalized === 'V28') return 'TPU v2-8'
      return normalized
    }

    var PLAN_CODE_ORDER = ['T4', 'L4', 'A100', 'G4', 'H100', 'V5E1', 'V6E1', 'V28']

    function sortPlanCodes(codes) {
      if (!Array.isArray(codes)) return []
      return codes.slice().sort(function (a, b) {
        var left = String(a).toUpperCase()
        var right = String(b).toUpperCase()
        var leftRank = PLAN_CODE_ORDER.indexOf(left)
        var rightRank = PLAN_CODE_ORDER.indexOf(right)
        if (leftRank < 0) leftRank = 1000
        if (rightRank < 0) rightRank = 1000
        if (leftRank !== rightRank) return leftRank - rightRank
        return left.localeCompare(right)
      })
    }

    function planEligibilityListsComplete(plan, accelerator) {
      if (!plan || typeof plan !== 'object') return false
      var code = acceleratorCodeOf(accelerator)
      if (code === '') return false
      var isTpu = /^V\d/.test(code)
      return Array.isArray(plan[isTpu ? 'eligibleTpus' : 'eligibleGpus'])
        && Array.isArray(plan[isTpu ? 'ineligibleTpus' : 'ineligibleGpus'])
    }

    function planEligibilityFor(plan, accelerator) {
      if (!plan || typeof plan !== 'object') return 'unknown'
      if (plan.source !== 'live' && plan.source !== 'stale') return 'unknown'
      var code = acceleratorCodeOf(accelerator)
      if (code === '') return 'unknown'
      var isTpu = /^V\d/.test(code)
      var eligibleKey = isTpu ? 'eligibleTpus' : 'eligibleGpus'
      var ineligibleKey = isTpu ? 'ineligibleTpus' : 'ineligibleGpus'
      var eligible = Array.isArray(plan[eligibleKey]) ? plan[eligibleKey] : []
      var ineligible = Array.isArray(plan[ineligibleKey]) ? plan[ineligibleKey] : []
      if (eligible.indexOf(code) >= 0) return 'eligible'
      if (ineligible.indexOf(code) >= 0) return 'ineligible'
      return 'unknown'
    }

    function probePlanDiagnosis(t, entry, plan) {
      if (!entry || typeof entry !== 'object') return null
      if (!plan || typeof plan !== 'object' || (plan.source !== 'live' && plan.source !== 'stale')) {
        return { tone: 'neutral', text: t('probe.plan.unknown') }
      }
      var staleSuffix = plan.source === 'stale' ? t('probe.plan.staleSuffix') : ''
      var eligibility = planEligibilityFor(plan, entry.accelerator)
      var tone = 'neutral'
      var text
      if (eligibility === 'unknown') {
        text = t(planEligibilityListsComplete(plan, entry.accelerator)
          ? 'probe.plan.notListed'
          : 'probe.plan.notProvided')
      } else if (eligibility === 'eligible') {
        if (entry.status === 'available') {
          tone = 'success'
          text = t('probe.plan.eligibleAvailable')
        } else if (entry.status === 'refused') {
          tone = 'warn'
          text = t('probe.plan.eligibleRefused')
        } else if (entry.status === 'http-error' || entry.status === 'timeout') {
          tone = 'accent'
          text = t('probe.plan.eligibleUnavailable')
        } else {
          tone = 'warn'
          text = t('probe.plan.eligibleFailed')
        }
      } else if (entry.status === 'available') {
        tone = 'warn'
        text = t('probe.plan.ineligibleButAvailable')
      } else {
        tone = 'warn'
        text = t('probe.plan.ineligible')
      }
      text += staleSuffix
      return { tone: tone, text: text }
    }

    /* ------------------------------------------------------------------ *
     * Icons (line art; currentColor only)
     * ------------------------------------------------------------------ */

    function Glyph(props) {
      var size = props.size || 16
      return h('svg', {
        width: size,
        height: size,
        viewBox: props.viewBox || '0 0 24 24',
        fill: props.fill || 'none',
        stroke: props.stroke === undefined ? 'currentColor' : props.stroke,
        strokeWidth: props.strokeWidth || 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        className: props.className || 'cac-glyph',
      }, props.children)
    }

    function ConsoleGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18, strokeWidth: p.active ? 1.95 : 1.7 },
        h('rect', { key: 'frame', x: 3.2, y: 4.6, width: 17.6, height: 14.8, rx: 3.4 }),
        h('path', { key: 'prompt', d: 'M7.8 9.5l3 2.5-3 2.5' }),
        h('path', { key: 'line', d: 'M12.4 14.5h3.8' }),
      )
    }

    function BrandGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 24, viewBox: '0 0 36 36', strokeWidth: 2.3 },
        h('rect', { key: 'frame', x: 4.8, y: 11, width: 23.6, height: 17.2, rx: 5 }),
        h('path', { key: 'prompt', d: 'M10.3 16.6l3.8 3.2-3.8 3.2' }),
        h('path', { key: 'line', d: 'M16.4 23h5.8' }),
        h('path', {
          key: 'spark',
          d: 'M28.4 5.2l1.3 3.5 3.5 1.3-3.5 1.3-1.3 3.5-1.3-3.5-3.5-1.3 3.5-1.3 1.3-3.5z',
          fill: 'var(--dsw-alias-state-warn-primary)',
          stroke: 'none',
        }),
      )
    }

    function CoinGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18 },
        h('ellipse', { key: 'top', cx: 12, cy: 7, rx: 7.2, ry: 3 }),
        h('path', { key: 'side1', d: 'M4.8 7v4c0 1.65 3.22 3 7.2 3s7.2-1.35 7.2-3V7' }),
        h('path', { key: 'side2', d: 'M4.8 11.6v4c0 1.65 3.22 3 7.2 3s7.2-1.35 7.2-3v-4' }),
      )
    }

    function ServerGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18 },
        h('rect', { key: 'top', x: 4, y: 4.5, width: 16, height: 6.5, rx: 2.2 }),
        h('rect', { key: 'bottom', x: 4, y: 13, width: 16, height: 6.5, rx: 2.2 }),
        h('circle', { key: 'dot1', cx: 7.7, cy: 7.75, r: 0.95, fill: 'currentColor', stroke: 'none' }),
        h('circle', { key: 'dot2', cx: 7.7, cy: 16.25, r: 0.95, fill: 'currentColor', stroke: 'none' }),
        h('path', { key: 'slot1', d: 'M11.2 7.75h4.8' }),
        h('path', { key: 'slot2', d: 'M11.2 16.25h4.8' }),
      )
    }

    function SparkGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18 },
        h('path', { key: 'star', d: 'M12 3.6l1.75 5.05L18.8 10.4l-5.05 1.75L12 17.2l-1.75-5.05L5.2 10.4l5.05-1.75L12 3.6z' }),
        h('circle', { key: 'orbit', cx: 18.8, cy: 18.8, r: 1.4, fill: 'currentColor', stroke: 'none' }),
      )
    }

    function ChipGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18 },
        h('rect', { key: 'die', x: 7.2, y: 7.2, width: 9.6, height: 9.6, rx: 2.4 }),
        h('rect', { key: 'core', x: 10, y: 10, width: 4, height: 4, rx: 1 }),
        h('path', { key: 'pins', d: 'M9.4 4.8v2.4M14.6 4.8v2.4M9.4 16.8v2.4M14.6 16.8v2.4M4.8 9.4h2.4M4.8 14.6h2.4M16.8 9.4h2.4M16.8 14.6h2.4' }),
      )
    }

    function KeyGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18 },
        h('circle', { key: 'ring', cx: 8.1, cy: 12, r: 3.8 }),
        h('path', { key: 'shaft', d: 'M11.9 12H20.2' }),
        h('path', { key: 'tooth1', d: 'M16.8 12v3' }),
        h('path', { key: 'tooth2', d: 'M19.8 12v2.2' }),
      )
    }

    function ClockGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 18 },
        h('circle', { key: 'dial', cx: 12, cy: 12, r: 8.4 }),
        h('path', { key: 'hands', d: 'M12 7.4v4.8l3.2 1.9' }),
      )
    }

    function RefreshGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 15 },
        h('path', { key: 'a', d: 'M19.5 8.5A8 8 0 0 0 5.6 7.2' }),
        h('path', { key: 'b', d: 'M5.5 3.8v4h4' }),
        h('path', { key: 'c', d: 'M4.5 15.5a8 8 0 0 0 13.9 1.3' }),
        h('path', { key: 'd', d: 'M18.5 20.2v-4h-4' }),
      )
    }

    function BackGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 15 },
        h('path', { key: 'a', d: 'M14.8 5.8L8.6 12l6.2 6.2' }),
        h('path', { key: 'b', d: 'M8.8 12h11' }),
      )
    }

    function PlayGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 14, fill: 'currentColor', stroke: 'none' },
        h('path', { key: 'play', d: 'M8.6 5.8v12.4a.7.7 0 0 0 1.08.59l9.2-6.2a.7.7 0 0 0 0-1.18l-9.2-6.2A.7.7 0 0 0 8.6 5.8z' }),
      )
    }

    function StopGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 13, fill: 'currentColor', stroke: 'none' },
        h('rect', { key: 'stop', x: 6.5, y: 6.5, width: 11, height: 11, rx: 2.4 }),
      )
    }

    function CloseGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 15 },
        h('path', { key: 'a', d: 'M6.5 6.5l11 11' }),
        h('path', { key: 'b', d: 'M17.5 6.5l-11 11' }),
      )
    }

    function AlertGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 15 },
        h('path', { key: 'tri', d: 'M12 4.6l8.6 14.8H3.4z' }),
        h('path', { key: 'mark', d: 'M12 9.5v4.4' }),
        h('circle', { key: 'dot', cx: 12, cy: 16.5, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      )
    }

    function InfoGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 14 },
        h('circle', { key: 'circle', cx: 12, cy: 12, r: 8.4 }),
        h('path', { key: 'stem', d: 'M12 10.8v5' }),
        h('circle', { key: 'dot', cx: 12, cy: 7.9, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      )
    }

    function CheckGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 15 },
        h('path', { key: 'check', d: 'M5.4 12.4l4.2 4.2 8.9-9.2' }),
      )
    }

    function Spinner(props) {
      var p = props || {}
      return h('span', {
        className: 'cac-spinner' + (p.small ? ' cac-spinnerSm' : '') + (p.tiny ? ' cac-spinnerTiny' : ''),
        'aria-hidden': 'true',
      })
    }

    /* ------------------------------------------------------------------ *
     * Shared small components
     * ------------------------------------------------------------------ */

    var MORE_ENTRY_CSS = [
      '.cac-moreEntry{display:flex;align-items:center;gap:9px;width:100%;min-height:34px;padding:7px 10px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}',
      '.cac-moreEntry:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.cac-moreEntry:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}',
      '.cac-moreEntryIcon{display:inline-grid;place-items:center;flex:none;width:16px;height:16px;color:var(--dsw-alias-label-secondary)}',
      '.cac-moreEntry:hover .cac-moreEntryIcon{color:var(--dsw-alias-label-primary)}',
      '.cac-moreEntryLabel{min-width:0}',
    ].join('')

    var HYBRID_CONTROL_CSS = [
      '.cac-hybridWrap{position:relative;display:inline-flex;align-items:center;flex:none}',
      '.cac-hybridPill{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.24));background:transparent;color:var(--dsw-alias-label-secondary, inherit);font:inherit;font-size:12px;font-weight:550;line-height:1;white-space:nowrap;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}',
      '.cac-hybridPill:hover{background:var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12));color:var(--dsw-alias-label-primary, inherit)}',
      '.cac-hybridPill:focus-visible{outline:2px solid var(--dsw-alias-brand-primary, #4f6ef7);outline-offset:1px}',
      '.cac-hybridPillActive{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary, #4f6ef7) 55%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary, #4f6ef7) 10%, transparent);color:var(--dsw-alias-label-primary, inherit)}',
      '.cac-hybridDot{width:7px;height:7px;border-radius:999px;background:var(--dsw-alias-label-tertiary, #8e8e93);flex:none}',
      '.cac-hybridDotAuto{background:#22c55e}',
      '.cac-hybridDotPro{background:var(--dsw-alias-brand-primary, #4f6ef7)}',
      '.cac-hybridDotFast{background:#f59e0b}',
      '.cac-hybridPop{position:absolute;right:0;bottom:calc(100% + 8px);z-index:1200;width:min(320px, calc(100vw - 24px));padding:12px;border-radius:14px;border:1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.24));background:var(--dsw-alias-bg-layer-1, #fff);color:var(--dsw-alias-label-primary, #111);box-shadow:0 12px 32px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:10px;text-align:left}',
      '.cac-hybridHead{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}',
      '.cac-hybridTitle{margin:0;font-size:13px;font-weight:650;line-height:1.3}',
      '.cac-hybridSub{margin:2px 0 0;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-secondary, #666)}',
      '.cac-hybridFlow{padding:6px 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.16));background:var(--dsw-alias-bg-layer-2, rgba(128,128,128,.08));font-size:11px;line-height:1.4;color:var(--dsw-alias-label-primary, #111)}',
      '.cac-hybridModes{display:flex;flex-direction:column;gap:4px}',
      '.cac-hybridModeBtn{display:flex;flex-direction:column;gap:2px;width:100%;padding:8px 10px;border-radius:9px;border:1px solid transparent;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}',
      '.cac-hybridModeBtn:hover{background:var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))}',
      '.cac-hybridModeBtn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary, #4f6ef7);outline-offset:-1px}',
      '.cac-hybridModeBtnActive{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary, #4f6ef7) 45%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary, #4f6ef7) 10%, transparent)}',
      '.cac-hybridModeTop{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12.5px;font-weight:600}',
      '.cac-hybridModeDetail{font-size:11px;line-height:1.4;color:var(--dsw-alias-label-secondary, #666)}',
      '.cac-hybridBadge{display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:650;background:color-mix(in srgb, var(--dsw-alias-brand-primary, #4f6ef7) 16%, transparent);color:var(--dsw-alias-brand-primary, #4f6ef7)}',
      '.cac-hybridModels{display:flex;flex-direction:column;gap:7px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.16))}',
      '.cac-hybridSectionLabel{font-size:11px;font-weight:650;color:var(--dsw-alias-label-secondary, #666)}',
      '.cac-hybridField{display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--dsw-alias-label-secondary, #666)}',
      '.cac-hybridSelect{width:100%;height:30px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.24));background:var(--dsw-alias-bg-layer-2, transparent);color:var(--dsw-alias-label-primary, inherit);font:inherit;font-size:12px}',
      '.cac-hybridNote{margin:0;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-secondary, #666)}',
      '.cac-hybridErr{margin:0;font-size:11px;color:#ef4444}',
      '.cac-hybridFoot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.16))}',
      '.cac-hybridLink{border:0;background:transparent;padding:4px 6px;border-radius:6px;color:var(--dsw-alias-brand-primary, #4f6ef7);font:inherit;font-size:11.5px;font-weight:600;cursor:pointer}',
      '.cac-hybridLink:hover{background:var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))}',
    ].join('')

    function hybridDotClass(mode) {
      if (mode === 'auto') return 'cac-hybridDot cac-hybridDotAuto'
      if (mode === 'pro-first') return 'cac-hybridDot cac-hybridDotPro'
      if (mode === 'fast') return 'cac-hybridDot cac-hybridDotFast'
      return 'cac-hybridDot'
    }

    function buildHybridPopupOptions(t, currentMode) {
      var mode = normalizeHybridMode(currentMode)
      return HYBRID_MODES.map(function (id) {
        var badge = id === mode
          ? t('hybrid.activeBadge')
          : (id === 'auto' ? t('hybrid.recommendedBadge') : undefined)
        return {
          id: id,
          label: t('hybrid.mode.' + id + '.label'),
          detail: t('hybrid.mode.' + id + '.detail'),
          badge: badge,
          active: id === mode,
        }
      })
    }

    function HybridComposerControl(props) {
      var p = props || {}
      var t = typeof p.t === 'function' ? p.t : function (key) { return key }
      var [state, setState] = useState(getHybridState)
      var [open, setOpen] = useState(false)
      var [busy, setBusy] = useState(false)
      var [saveError, setSaveError] = useState('')
      var [modelsState, setModelsState] = useState(hybridModelsCache)
      var wrapRef = useRef(null)

      useEffect(function () {
        var unsubscribe = subscribeHybridState(setState)
        refreshHybridState()
        return unsubscribe
      }, [])

      useEffect(function () {
        if (!open) return undefined
        fetchHybridModels().then(setModelsState)
        refreshHybridState()
        function onDocMouseDown(event) {
          if (wrapRef.current && wrapRef.current.contains && !wrapRef.current.contains(event.target)) {
            setOpen(false)
          }
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') setOpen(false)
        }
        if (typeof document !== 'undefined') {
          document.addEventListener('mousedown', onDocMouseDown)
          document.addEventListener('keydown', onKeyDown)
        }
        return function () {
          if (typeof document !== 'undefined') {
            document.removeEventListener('mousedown', onDocMouseDown)
            document.removeEventListener('keydown', onKeyDown)
          }
        }
      }, [open])

      function updatePatch(patch) {
        if (busy) return
        setBusy(true)
        setSaveError('')
        saveHybridPatch(patch).then(function (next) {
          setState(next)
          setBusy(false)
        }).catch(function () {
          setSaveError(t('hybrid.saveError'))
          setBusy(false)
        })
      }

      var mode = normalizeHybridMode(state && state.mode)
      var shortLabel = t('hybrid.mode.' + mode + '.short')
      var summary = state && state.metrics && state.metrics.summary ? state.metrics.summary : null
      var models = modelsState && Array.isArray(modelsState.models) ? modelsState.models : []
      function renderModelSelect(labelKey, fieldKey, currentValue) {
        var value = currentValue || ''
        var hasValue = value !== '' && models.some(function (item) { return item.id === value })
        return h('label', { className: 'cac-hybridField' },
          h('span', null, t(labelKey)),
          h('select', {
            className: 'cac-hybridSelect',
            value: value,
            disabled: busy,
            onChange: function (event) {
              var nextVal = event.target.value
              var patch = {}
              patch[fieldKey] = nextVal === '' ? null : nextVal
              updatePatch(patch)
            },
          },
          h('option', { value: '' }, t('hybrid.followDefault')),
          value !== '' && !hasValue
            ? h('option', { value: value }, value)
            : null,
          models.map(function (item) {
            return h('option', { key: item.id, value: item.id }, item.label || item.id)
          })),
        )
      }

      return h(React.Fragment, null,
        h('style', { key: 'hybrid-control-style' }, HYBRID_CONTROL_CSS),
        h('div', { className: 'cac-hybridWrap', ref: wrapRef },
          h('button', {
            type: 'button',
            className: 'cac-hybridPill' + (mode !== 'off' ? ' cac-hybridPillActive' : ''),
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
            title: t('hybrid.popoverTitle'),
            onClick: function () { setOpen(function (prev) { return !prev }) },
          },
          h('span', { className: hybridDotClass(mode), 'aria-hidden': 'true' }),
          h('span', null, t('hybrid.chipPrefix') + ' ' + shortLabel)),
          open ? h('div', {
            className: 'cac-hybridPop',
            role: 'dialog',
            'aria-label': t('hybrid.popoverTitle'),
          },
          h('div', { className: 'cac-hybridHead' },
            h('div', null,
              h('p', { className: 'cac-hybridTitle' }, t('hybrid.popoverTitle')),
              h('p', { className: 'cac-hybridSub' }, t('hybrid.popoverSubtitle'))),
            h('button', {
              type: 'button',
              className: 'cac-hybridLink',
              'aria-label': t('action.close'),
              onClick: function () { setOpen(false) },
            }, '×')),
          h('div', { className: 'cac-hybridFlow' }, t('hybrid.roleFlow')),
          h('div', { className: 'cac-hybridModes', role: 'group', 'aria-label': t('hybrid.popoverTitle') },
            HYBRID_MODES.map(function (id) {
              var active = id === mode
              return h('button', {
                key: id,
                type: 'button',
                className: 'cac-hybridModeBtn' + (active ? ' cac-hybridModeBtnActive' : ''),
                'aria-pressed': active,
                disabled: busy,
                onClick: function () { updatePatch({ mode: id }) },
              },
              h('span', { className: 'cac-hybridModeTop' },
                h('span', null, t('hybrid.mode.' + id + '.label')),
                active
                  ? h('span', { className: 'cac-hybridBadge' }, t('hybrid.activeBadge'))
                  : (id === 'auto' ? h('span', { className: 'cac-hybridBadge' }, t('hybrid.recommendedBadge')) : null)),
              h('span', { className: 'cac-hybridModeDetail' }, t('hybrid.mode.' + id + '.detail')))
            })),
          h('div', { className: 'cac-hybridModels' },
            h('span', { className: 'cac-hybridSectionLabel' }, t('hybrid.modelsSection')),
            h('p', { className: 'cac-hybridNote' }, t('hybrid.modelsHint')),
            renderModelSelect('hybrid.proModel', 'proModel', state && state.proModel),
            renderModelSelect('hybrid.flashModel', 'flashModel', state && state.flashModel),
            modelsState.status === 'error'
              ? h('p', { className: 'cac-hybridNote' }, t('hybrid.modelsError'))
              : (modelsState.status === 'idle' ? h('p', { className: 'cac-hybridNote' }, t('hybrid.modelsLoading')) : null)),
          saveError !== '' ? h('p', { className: 'cac-hybridErr' }, saveError) : null,
          h('div', { className: 'cac-hybridFoot' },
            summary && summary.totalRuns > 0
              ? h('span', { className: 'cac-hybridNote' },
                t('hybrid.metrics')
                  .replace('{total}', String(summary.totalRuns))
                  .replace('{pro}', String(summary.proRuns))
                  .replace('{flash}', String(summary.flashRuns))
                  .replace('{tokens}', String(summary.totalTokens)))
              : h('span', { className: 'cac-hybridNote' }, '/agy'),
            typeof p.onOpenConsole === 'function'
              ? h('button', {
                type: 'button',
                className: 'cac-hybridLink',
                onClick: function () {
                  setOpen(false)
                  p.onOpenConsole()
                },
              }, t('hybrid.openConsole'))
              : null))
          : null),
      )
    }

    /**
     * Row for the sidebar's More menu. The Antigravity console has no row of
     * its own in the sidebar; this entry is its only launcher.
     */
    function SidebarMoreEntry(props) {
      var p = props || {}
      var t = typeof p.t === 'function' ? p.t : function(key) { return key }
      var label = t('panel.title')
      function open() {
        try {
          if (typeof p.onDismiss === 'function') p.onDismiss()
        } catch (error) {
          // The menu may already be closed.
        }
        try {
          if (typeof p.onOpenPanel === 'function') p.onOpenPanel()
        } catch (error) {
          // Opening the console is best-effort navigation.
        }
      }
      return h(React.Fragment, null,
        h('style', { key: 'more-entry-style' }, MORE_ENTRY_CSS),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'cac-moreEntry',
          key: 'more-entry',
          onClick: open,
        },
        h('span', { className: 'cac-moreEntryIcon', 'aria-hidden': 'true' },
          h(ConsoleGlyph, { size: 16, active: false }),
        ),
        h('span', { className: 'cac-moreEntryLabel' }, label),
        ),
      )
    }

    function SidebarEntryIcon(props) {
      var p = props || {}
      return h('span', { className: 'cac-sidebarIcon' },
        h(ConsoleGlyph, { size: p.size || 18, active: p.active === true }),
      )
    }

    function Badge(props) {
      return h('span', {
        className: 'cac-badge',
        'data-tone': props.tone || 'neutral',
        'aria-label': props.ariaLabel || undefined,
      },
      props.busy ? h(Spinner, { tiny: true, key: 'spinner' }) : null,
      props.dot ? h('span', { className: 'cac-dot', 'aria-hidden': 'true', key: 'dot' }) : null,
      h('span', { key: 'text' }, props.children),
      )
    }

    function SourceBadge(props) {
      var t = props.t
      if (props.loading) return h(Badge, { tone: 'neutral', busy: true }, t('source.checking'))
      if (props.source === 'live') return h(Badge, { tone: 'success', dot: true }, t('source.live'))
      if (props.source === 'unavailable') return h(Badge, { tone: 'warn', dot: true }, t('source.unavailable'))
      if (props.source === 'unread') return h(Badge, { tone: 'neutral', dot: true }, t('source.unread'))
      return h(Badge, { tone: 'neutral', dot: true }, t('source.initial'))
    }

    function CardHead(props) {
      return h('div', { className: 'cac-cardHead' },
        h('div', { className: 'cac-cardTitleGroup' },
          h('span', { className: 'cac-iconTile', 'aria-hidden': 'true' }, props.icon),
          h('div', { className: 'cac-cardHeading' },
            props.eyebrow ? h('p', { className: 'cac-cardEyebrow' }, props.eyebrow) : null,
            h('h2', { className: 'cac-cardTitle', id: props.titleId }, props.title),
          ),
        ),
        props.right ? h('div', { className: 'cac-cardBadges' }, props.right) : null,
      )
    }

    function Notice(props) {
      var t = props.t
      var tone = props.tone || 'info'
      var icon = tone === 'error'
        ? h(AlertGlyph, { size: 16 })
        : tone === 'success'
          ? h(CheckGlyph, { size: 16 })
          : h(InfoGlyph, { size: 16 })
      return h('div', {
        className: 'cac-notice',
        'data-tone': tone,
        role: props.role || (tone === 'error' ? 'alert' : 'status'),
      },
      h('span', { className: 'cac-noticeIcon', 'aria-hidden': 'true' }, icon),
      h('div', { className: 'cac-noticeBody' },
        h('p', { className: 'cac-noticeTitle' }, props.title),
        h('p', { className: 'cac-noticeText' }, props.text),
      ),
      h('button', {
        type: 'button',
        className: 'cac-iconBtn',
        'aria-label': t('action.dismiss'),
        title: t('action.dismiss'),
        onClick: props.onDismiss,
      }, h(CloseGlyph, { size: 14 })),
      )
    }

    /* ------------------------------------------------------------------ *
     * Accessible confirmation dialog
     * ------------------------------------------------------------------ */

    var dialogSequence = 0

    function ConfirmDialog(props) {
      var t = props.t
      var dialogRef = useRef(null)
      var cancelRef = useRef(null)
      var restoreRef = useRef(null)
      var idRef = useRef(null)
      if (idRef.current === null) {
        dialogSequence += 1
        idRef.current = 'cac-confirm-' + String(dialogSequence)
      }
      var titleId = idRef.current + '-title'
      var copyId = idRef.current + '-copy'
      var tone = props.tone === 'danger' ? 'danger' : 'primary'

      useEffect(function () {
        if (typeof document !== 'undefined') restoreRef.current = document.activeElement
        var target = cancelRef.current
        if (target !== null && typeof target.focus === 'function') {
          try {
            target.focus()
          } catch (error) {
            // Focus can fail if the dialog is removed during the same frame.
          }
        }
        return function () {
          var previous = restoreRef.current
          if (previous !== null && previous !== undefined && previous.isConnected !== false
            && typeof previous.focus === 'function') {
            try {
              previous.focus()
            } catch (error) {
              // The trigger may be gone after a state change.
            }
          }
        }
      }, [])

      useEffect(function () {
        if (typeof document === 'undefined') return undefined
        function onKeyDown(event) {
          if (event.key === 'Escape') {
            event.preventDefault()
            props.onCancel()
            return
          }
          if (event.key !== 'Tab') return
          var root = dialogRef.current
          if (root === null) return
          var focusable = Array.prototype.slice.call(root.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ))
          if (focusable.length === 0) {
            event.preventDefault()
            root.focus()
            return
          }
          var first = focusable[0]
          var last = focusable[focusable.length - 1]
          if (!root.contains(document.activeElement)) {
            event.preventDefault()
            if (event.shiftKey) last.focus()
            else first.focus()
            return
          }
          if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown)
        return function () {
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [props.onCancel])

      return h('div', {
        className: 'cac-modalBackdrop',
        onMouseDown: function (event) {
          if (event.target === event.currentTarget) props.onCancel()
        },
      },
      h('div', {
        className: 'cac-modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': titleId,
        'aria-describedby': copyId,
        tabIndex: -1,
        ref: dialogRef,
      },
      h('div', { className: 'cac-modalTop' },
        h('span', { className: 'cac-modalIcon', 'data-tone': tone, 'aria-hidden': 'true' },
          tone === 'danger' ? h(StopGlyph, { size: 17 }) : h(PlayGlyph, { size: 17 }),
        ),
        h('button', {
          type: 'button',
          className: 'cac-iconBtn',
          'aria-label': t('action.close'),
          title: t('action.close'),
          onClick: props.onCancel,
        }, h(CloseGlyph, { size: 15 })),
      ),
      h('p', { className: 'cac-eyebrow' }, props.eyebrow),
      h('h2', { className: 'cac-modalTitle', id: titleId }, props.title),
      h('div', { className: 'cac-modalCopy', id: copyId },
        h('p', { className: 'cac-modalBody' }, props.body),
        props.meta ? h('p', { className: 'cac-modalMeta' }, props.meta) : null,
        props.detail ? h('p', { className: 'cac-modalDetail' }, props.detail) : null,
      ),
      h('div', { className: 'cac-modalActions' },
        h('button', {
          type: 'button',
          className: 'cac-btn',
          ref: cancelRef,
          onClick: props.onCancel,
        }, props.cancelLabel),
        h('button', {
          type: 'button',
          className: tone === 'danger' ? 'cac-btn cac-btnDanger' : 'cac-btn cac-btnPrimary',
          onClick: props.onConfirm,
        },
        tone === 'danger' ? h(StopGlyph, { size: 13 }) : h(PlayGlyph, { size: 13 }),
        h('span', null, props.confirmLabel),
        ),
      ),
      ),
      )
    }

    /* ------------------------------------------------------------------ *
     * Cards
     * ------------------------------------------------------------------ */

    function BalanceCard(props) {
      var t = props.t
      var snapshot = props.snapshot
      var colab = snapshot.colab
      var initialChecking = props.loading && snapshot.initial === true
      var rate = formatRate(colab.usageRatePerHourCU)
      var usageText = rate !== null
        ? t('balance.usageRate', { rate: rate })
        : t('balance.usageUnknown')
      var timeText = colab.balanceSource === 'live' && snapshot.generatedAt > 0
        ? t('balance.updatedAt', { time: formatTime(snapshot.generatedAt) })
        : t('balance.initialTime')

      return h('section', { className: 'cac-card cac-balance', 'aria-labelledby': 'cac-balance-title' },
        h(CardHead, {
          titleId: 'cac-balance-title',
          icon: h(CoinGlyph, { size: 18 }),
          title: t('balance.title'),
          right: h(SourceBadge, { t: t, source: colab.balanceSource, loading: initialChecking }),
        }),
        h('div', { className: 'cac-balanceBody' },
          h('div', { className: 'cac-balanceValue' },
            h('span', { className: 'cac-balanceNumber' }, formatBalance(colab.balanceCU)),
            h('span', { className: 'cac-balanceUnit' }, t('balance.unit')),
          ),
          h('div', { className: 'cac-balanceMeta' },
            h('span', null, usageText),
            h('span', { className: 'cac-dotSep', 'aria-hidden': 'true' }, '·'),
            h('span', null, timeText),
          ),
          colab.balanceError ? h('p', {
            className: 'cac-warning',
            'data-tone': 'error',
            role: 'status',
          },
          h(AlertGlyph, { size: 15 }),
          h('span', null, describeError(t, colab.balanceError) + ' ' + t('balance.errorSuffix')),
          ) : null,
        ),
      )
    }

    function SessionsCard(props) {
      var t = props.t
      var snapshot = props.snapshot
      var colab = snapshot.colab
      var sessions = Array.isArray(colab.sessions) ? colab.sessions : []
      var initialChecking = props.loading && snapshot.initial === true
      var timeText = colab.sessionsSource === 'live' && snapshot.generatedAt > 0
        ? t('sessions.updatedAt', { time: formatTime(snapshot.generatedAt) })
        : t('sessions.initialTime')
      var locked = props.action !== null || props.refreshing === true || colab.sessionsSource !== 'live'
      var lockReason = props.action !== null || props.refreshing === true
        ? t('sessions.busyHint')
        : t('sessions.staleHint')

      var body
      if (initialChecking) {
        body = h('div', { className: 'cac-sessionsBody' },
          h('div', { className: 'cac-loadingLine', role: 'status' },
            h(Spinner, { small: true }),
            h('span', null, t('sessions.loading')),
          ),
        )
      } else {
        var pieces = []
        if (colab.sessionsError) {
          pieces.push(h('p', {
            className: 'cac-warning',
            'data-tone': 'error',
            role: 'status',
            key: 'error',
          },
          h(AlertGlyph, { size: 15 }),
          h('span', null, describeError(t, colab.sessionsError) + ' ' + t('sessions.errorLastKnown')),
          ))
        }
        if (sessions.length > 0) {
          pieces.push(h('ul', { className: 'cac-sessionList', key: 'list' },
            sessions.map(function (session, index) {
              var endpoint = typeof session.endpoint === 'string' ? session.endpoint : ''
              var name = typeof session.name === 'string' && session.name !== ''
                ? session.name
                : t('sessions.unnamed')
              var stopping = props.action === 'stop:' + endpoint
              var disabled = locked
              return h('li', { className: 'cac-session', key: endpoint || 'session-' + index },
                h('div', { className: 'cac-sessionMain' },
                  h('div', { className: 'cac-sessionNameRow' },
                    h('span', { className: 'cac-sessionDot', 'aria-hidden': 'true' }),
                    h('span', { className: 'cac-sessionName' }, name),
                    h('span', { className: 'cac-chip cac-chipStrong' }, String(session.hardware || '—')),
                    session.shape ? h('span', { className: 'cac-chip' }, String(session.shape)) : null,
                    session.variant ? h('span', { className: 'cac-chip' }, String(session.variant)) : null,
                  ),
                  endpoint !== '' ? h('div', { className: 'cac-sessionEndpoint', title: endpoint }, endpoint) : null,
                ),
                h('button', {
                  type: 'button',
                  className: 'cac-btn cac-btnDangerGhost',
                  disabled: disabled,
                  'aria-label': stopping
                    ? t('sessions.stoppingAria', { name: name })
                    : t('sessions.stopAria', { name: name }),
                  'aria-busy': stopping ? 'true' : undefined,
                  title: disabled && !stopping ? lockReason : undefined,
                  onClick: function () {
                    props.onStop(session)
                  },
                },
                stopping ? h(Spinner, { small: true }) : h(StopGlyph, { size: 13 }),
                h('span', null, stopping ? t('action.stopping') : t('action.stop')),
                ),
              )
            }),
          ))
        } else if (colab.sessionsError) {
          pieces.push(h('p', { className: 'cac-inlineHint', key: 'last-known' }, t('sessions.lastKnownEmpty')))
        } else {
          pieces.push(h('div', { className: 'cac-empty', key: 'empty' },
            h('span', { className: 'cac-emptyIcon', 'aria-hidden': 'true' }, h(ServerGlyph, { size: 17 })),
            h('div', null,
              h('p', { className: 'cac-emptyTitle' }, t('sessions.emptyTitle')),
              h('p', { className: 'cac-emptyBody' }, t('sessions.emptyBody')),
            ),
          ))
        }
        body = h('div', { className: 'cac-sessionsBody' }, pieces)
      }

      return h('section', { className: 'cac-card cac-sessions', 'aria-labelledby': 'cac-sessions-title' },
        h(CardHead, {
          titleId: 'cac-sessions-title',
          icon: h(ServerGlyph, { size: 18 }),
          title: t('sessions.title'),
          right: [
            h(Badge, {
              key: 'count',
              tone: 'neutral',
              ariaLabel: t('sessions.countAria', { n: sessions.length }),
            }, t('sessions.count', { n: sessions.length })),
            h(SourceBadge, {
              key: 'source',
              t: t,
              source: colab.sessionsSource,
              loading: initialChecking,
            }),
          ],
        }),
        body,
        initialChecking ? null : h('div', { className: 'cac-cardFoot' },
          h('span', null, timeText),
        ),
      )
    }

    function AntigravityCard(props) {
      var t = props.t
      var snapshot = props.snapshot
      var agy = snapshot.antigravity
      var initialChecking = props.loading && snapshot.initial === true
      var versionText = typeof agy.version === 'string' && agy.version !== '' ? agy.version : '—'
      var installed = agy.installed !== false
      var loginBadge
      if (initialChecking && agy.login === 'unknown') {
        loginBadge = h(Badge, { tone: 'neutral', busy: true }, t('antigravity.login.checking'))
      } else if (agy.login === 'signed-in') {
        loginBadge = h(Badge, { tone: 'success', dot: true }, t('antigravity.login.signedIn'))
      } else if (agy.login === 'signed-out') {
        loginBadge = h(Badge, { tone: 'warn', dot: true }, t('antigravity.login.signedOut'))
      } else {
        loginBadge = h(Badge, { tone: 'neutral', dot: true }, t('antigravity.login.unknown'))
      }

      var warnings = []
      if (agy.versionError) warnings.push(describeError(t, agy.versionError))
      if (agy.loginError && (!agy.versionError || agy.loginError.code !== agy.versionError.code)) {
        warnings.push(describeError(t, agy.loginError))
      }
      if (agy.quotaError) warnings.push(describeError(t, agy.quotaError))
      if (agy.modelsError) warnings.push(describeError(t, agy.modelsError))
      var timeText = agy.versionSource === 'live' && snapshot.generatedAt > 0
        ? t('antigravity.updatedAt', { time: formatTime(snapshot.generatedAt) })
        : t('antigravity.initialTime')
      var quotaGroups = agy.quota && Array.isArray(agy.quota.groups) ? agy.quota.groups : []
      var quotaNodes = []
      for (var q = 0; q < quotaGroups.length; q++) {
        var group = quotaGroups[q] || {}
        var buckets = Array.isArray(group.buckets) ? group.buckets : []
        if (buckets.length === 0) continue
        var rows = []
        for (var b = 0; b < buckets.length; b++) {
          var bucket = buckets[b] || {}
          var remaining = typeof bucket.remainingFraction === 'number'
            ? Math.max(0, Math.min(100, Math.round(bucket.remainingFraction * 100)))
            : null
          rows.push(h('div', { className: 'cac-quotaRow', key: bucket.id || b },
            h('span', { className: 'cac-quotaName' }, bucket.label || bucket.window || bucket.id || '—'),
            h('span', null, remaining === null ? '—' : t('antigravity.quotaRemaining', { percent: remaining })),
            bucket.resetAt ? h('span', { className: 'cac-quotaMeta' }, t('antigravity.quotaReset', { time: formatTime(Date.parse(bucket.resetAt)) })) : null,
          ))
        }
        quotaNodes.push(h('div', { className: 'cac-quotaGroup', key: group.name || q },
          group.name ? h('p', { className: 'cac-eyebrow' }, group.name) : null,
          rows,
        ))
      }
      var modelList = Array.isArray(agy.models) ? agy.models : []
      var modelNodes = modelList.slice(0, 12).map(function (model) {
        return h('span', { className: 'cac-modelChip', key: model.id || model.label }, model.label || model.id)
      })

      return h('section', { className: 'cac-card cac-agy', 'aria-labelledby': 'cac-agy-title' },
        h(CardHead, {
          titleId: 'cac-agy-title',
          icon: h(SparkGlyph, { size: 18 }),
          title: t('antigravity.title'),
          right: h(SourceBadge, { t: t, source: agy.versionSource, loading: initialChecking }),
        }),
        h('div', { className: 'cac-agyBody' },
          h('dl', { className: 'cac-facts' },
            h('div', { className: 'cac-fact' },
              h('dt', null, t('antigravity.versionLabel')),
              h('dd', null,
                h('span', { className: 'cac-version' }, versionText),
                installed
                  ? h(Badge, { tone: 'success', dot: true }, t('antigravity.installed'))
                  : h(Badge, { tone: 'error', dot: true }, t('antigravity.notInstalled')),
              ),
            ),
            h('div', { className: 'cac-fact' },
              h('dt', null, t('antigravity.loginLabel')),
              h('dd', null, loginBadge),
            ),
          ),
          h('div', { className: 'cac-agySection' },
            h('p', { className: 'cac-eyebrow' }, t('antigravity.quotaTitle')),
            quotaNodes.length > 0 ? h('div', { className: 'cac-quotaList' }, quotaNodes)
              : h('p', { className: 'cac-inlineHint' }, t('antigravity.quotaEmpty')),
          ),
          h('div', { className: 'cac-agySection' },
            h('p', { className: 'cac-eyebrow' }, t('antigravity.modelsTitle')),
            modelNodes.length > 0 ? h('div', { className: 'cac-modelList' }, modelNodes)
              : h('p', { className: 'cac-inlineHint' }, t('antigravity.modelsEmpty')),
          ),
          warnings.length > 0 ? h('p', {
            className: 'cac-warning',
            'data-tone': 'error',
            role: 'status',
          },
          h(AlertGlyph, { size: 15 }),
          h('span', null, warnings.join(' ')),
          ) : null,
          h('p', { className: 'cac-note' }, t('antigravity.note')),
          h('p', { className: 'cac-inlineHint' }, t('antigravity.signInHint')),
          h('p', { className: 'cac-inlineHint' }, t('antigravity.settingsHint')),
        ),
        h('div', { className: 'cac-cardFoot' },
          h('span', null, timeText),
        ),
      )
    }

    function ProbeCard(props) {
      var t = props.t
      var snapshot = props.snapshot
      var colab = snapshot.colab
      var action = props.action
      var history = historyOf(snapshot)
      var t4Entry = null
      for (var index = 0; index < history.length; index += 1) {
        if (history[index] && history[index].accelerator === 'T4') {
          t4Entry = history[index]
          break
        }
      }
      var probing = action === 'probe' || (snapshot.probe && snapshot.probe.inProgress === true)
      var externalProbe = probing && action !== 'probe'
      var canProbe = !probing
        && action === null
        && props.refreshing !== true
        && props.loading !== true
        && colab.cliAvailable === true
        && colab.balanceSource === 'live'
        && colab.sessionsSource === 'live'
      var disabledReason = null
      if (!canProbe && !probing) {
        if (props.loading === true || props.refreshing === true) disabledReason = t('probe.disabledLoading')
        else if (action !== null) disabledReason = t('probe.disabledBusy')
        else if (colab.cliAvailable === false) disabledReason = t('probe.disabledMissing')
        else if (colab.balanceSource !== 'live' || colab.sessionsSource !== 'live') disabledReason = t('probe.disabledUnknown')
      }

      return h('section', { className: 'cac-card cac-probe', 'aria-labelledby': 'cac-probe-title' },
        h(CardHead, {
          titleId: 'cac-probe-title',
          icon: h(ChipGlyph, { size: 18 }),
          title: t('probe.title'),
          right: h(Badge, { tone: 'neutral' }, t('probe.manualPill')),
        }),
        h('div', { className: 'cac-probeBody' },
          h('p', { className: 'cac-probeDesc' }, t('probe.description')),
          t4Entry !== null ? h('div', { className: 'cac-probeLast' },
            h('span', { className: 'cac-probeLastLabel' }, t('probe.lastResult')),
            h(Badge, { tone: probeStatusTone(t4Entry), dot: true }, probeStatusLabel(t, t4Entry)),
            h('span', { className: 'cac-probeLastDetail' }, probeDetailText(t, t4Entry)),
          ) : null,
          h('div', { className: 'cac-probeRow' },
            h('button', {
              type: 'button',
              className: 'cac-btn cac-btnPrimary cac-probeButton',
              disabled: !canProbe,
              'aria-busy': probing ? 'true' : undefined,
              onClick: props.onOpenProbe,
            },
            probing ? h(Spinner, { small: true }) : h(PlayGlyph, { size: 14 }),
            h('span', null, probing ? t('action.probing') : t('action.startProbe')),
            ),
            h('span', { className: 'cac-probeHint' }, t('probe.actionHint')),
          ),
          probing ? h('div', { className: 'cac-progressPanel', role: 'status' },
            h('div', { className: 'cac-progressHead' },
              h(Spinner, { small: true }),
              h('span', null, t('probe.busyTitle')),
            ),
            h('div', {
              className: 'cac-progressBar',
              role: 'progressbar',
              'aria-label': t('probe.busyAria'),
            }, h('span')),
            h('p', { className: 'cac-progressBody' }, t('probe.busyBody')),
            externalProbe ? h('p', { className: 'cac-progressBody' }, t('probe.busyExternal')) : null,
          ) : null,
          disabledReason !== null ? h('p', { className: 'cac-inlineHint' }, disabledReason) : null,
          h('p', { className: 'cac-manualNote' },
            h(InfoGlyph, { size: 14 }),
            h('span', null, t('probe.manualNote')),
          ),
        ),
      )
    }

    function PlanCard(props) {
      var t = props.t
      var snapshot = props.snapshot
      var plan = planOf(snapshot)
      var source = plan && typeof plan.source === 'string' ? plan.source : 'unavailable'
      var checking = props.loading === true && snapshot.initial === true
      var effectiveSource = source === 'initial' ? 'unread' : source
      var hasData = plan !== null && (source === 'live' || source === 'stale')
      var planError = plan && plan.error && typeof plan.error === 'object' ? plan.error : null
      var hasMissingLists = hasData && ['eligibleGpus', 'ineligibleGpus', 'eligibleTpus', 'ineligibleTpus']
        .some(function (key) { return !Array.isArray(plan[key]) })

      function badgeList(codes, tone) {
        if (!Array.isArray(codes)) {
          return h('span', { className: 'cac-planNone' }, t('plan.notProvided'))
        }
        if (codes.length === 0) {
          return h('span', { className: 'cac-planNone' }, t('plan.none'))
        }
        return sortPlanCodes(codes).map(function (code) {
          return h(Badge, { key: code, tone: tone }, planAcceleratorLabel(code))
        })
      }

      function group(kindKey, eligible, ineligible) {
        return h('div', { className: 'cac-planGroup', key: kindKey },
          h('p', { className: 'cac-planGroupTitle' }, t(kindKey)),
          h('div', { className: 'cac-planGroupRow' },
            h('span', { className: 'cac-planRowLabel' }, t('plan.eligible')),
            h('div', { className: 'cac-planBadges' }, badgeList(eligible, 'accent')),
          ),
          h('div', { className: 'cac-planGroupRow' },
            h('span', { className: 'cac-planRowLabel' }, t('plan.ineligible')),
            h('div', { className: 'cac-planBadges' }, badgeList(ineligible, 'warn')),
          ),
        )
      }

      var body
      if (checking) {
        body = h('div', { className: 'cac-planBody' },
          h('div', { className: 'cac-loadingLine', role: 'status' },
            h(Spinner, { small: true }),
            h('span', null, t('plan.loading')),
          ),
        )
      } else {
        var pieces = []
        pieces.push(h('p', { className: 'cac-planDesc', key: 'desc' }, t('plan.description')))
        if (hasData) {
          pieces.push(h('p', { className: 'cac-planCaveat', key: 'caveat' },
            h(InfoGlyph, { size: 15 }),
            h('span', null, t('plan.note')),
          ))
          pieces.push(h('div', { className: 'cac-planGroups', key: 'groups' },
            group('plan.gpu', plan.eligibleGpus, plan.ineligibleGpus),
            group('plan.tpu', plan.eligibleTpus, plan.ineligibleTpus),
          ))
          if (hasMissingLists) {
            pieces.push(h('p', {
              className: 'cac-warning',
              role: 'status',
              key: 'partial',
            },
            h(AlertGlyph, { size: 15 }),
            h('span', null, t('plan.partial')),
            ))
          }
          if (source === 'stale') {
            var staleReason = planError !== null
              ? describeError(t, planError)
              : t('error.plan-unavailable')
            pieces.push(h('p', {
              className: 'cac-inlineHint',
              key: 'stale',
              role: 'status',
            }, t('plan.stale', { reason: staleReason })))
          }
          pieces.push(h('div', { className: 'cac-planName', key: 'name' },
            h('div', { className: 'cac-planNameMain' },
              h('span', { className: 'cac-planNameLabel' }, t('plan.nameLabel')),
              h('span', { className: 'cac-planNameValue' }, t('plan.nameUnavailable')),
            ),
            h('a', {
              className: 'cac-planLink',
              href: 'https://colab.research.google.com/signup',
              target: '_blank',
              rel: 'noreferrer noopener',
            }, t('plan.openSignup')),
          ))
          pieces.push(h('p', { className: 'cac-inlineHint', key: 'name-note' }, t('plan.nameNote')))
        } else {
          var errorText = source === 'initial'
            ? t('plan.unreadMessage')
            : (planError !== null ? describeError(t, planError) : t('error.plan-unavailable'))
              + ' ' + t('plan.errorSuffix')
          pieces.push(h('p', {
            className: 'cac-warning',
            'data-tone': 'error',
            role: 'status',
            key: 'error',
          },
          h(AlertGlyph, { size: 15 }),
          h('span', null, errorText),
          ))
          pieces.push(h('div', { className: 'cac-planActions', key: 'actions' },
            h('a', {
              className: 'cac-planLink',
              href: 'https://colab.research.google.com/signup',
              target: '_blank',
              rel: 'noreferrer noopener',
            }, t('plan.openSignup')),
          ))
        }
        body = h('div', { className: 'cac-planBody' }, pieces)
      }

      var timeText = hasData && isFiniteNumber(plan.checkedAt)
        ? t('plan.updatedAt', { time: formatTime(plan.checkedAt) })
        : t('plan.previousTime')

      return h('section', { className: 'cac-card cac-plan', 'aria-labelledby': 'cac-plan-title' },
        h(CardHead, {
          titleId: 'cac-plan-title',
          icon: h(KeyGlyph, { size: 18 }),
          title: t('plan.title'),
          right: h(SourceBadge, { t: t, source: effectiveSource, loading: checking }),
        }),
        body,
        !checking && hasData ? h('div', { className: 'cac-cardFoot' },
          h('span', null, timeText),
        ) : null,
      )
    }

    function HistoryCard(props) {
      var t = props.t
      var snapshot = props.snapshot
      var history = historyOf(snapshot)
      var plan = planOf(snapshot)
      var storageError = snapshot.probe && snapshot.probe.storageError === true
      var planHasData = plan !== null && (plan.source === 'live' || plan.source === 'stale')

      var planCheck
      if (planHasData) {
        var planCheckMeta = isFiniteNumber(plan.checkedAt)
          ? t('probe.planCheck.meta', { time: formatTime(plan.checkedAt) })
          : t('plan.previousTime')
        planCheck = h('div', {
          className: 'cac-planCheck',
          role: 'group',
          'aria-label': t('probe.planCheck.title'),
        },
        h('div', { className: 'cac-planCheckHead' },
          h('p', { className: 'cac-planCheckTitle' }, t('probe.planCheck.title')),
          h('p', { className: 'cac-planCheckMeta' }, planCheckMeta),
        ),
        h('ul', { className: 'cac-planCheckList' },
          history.map(function (entry, index) {
            var accelerator = entry && typeof entry.accelerator === 'string' ? entry.accelerator : '—'
            var diagnosis = probePlanDiagnosis(t, entry, plan)
            return h('li', {
              className: 'cac-planCheckItem',
              key: accelerator + '-' + String(index),
            },
            h('span', { className: 'cac-planCheckAccel' }, accelerator),
            diagnosis !== null ? h('span', {
              className: 'cac-planCheckText',
              'data-tone': diagnosis.tone,
            }, diagnosis.text) : null,
            )
          }),
        ),
        )
      } else {
        planCheck = h('div', {
          className: 'cac-planCheck',
          role: 'group',
          'aria-label': t('probe.planCheck.title'),
        },
        h('p', { className: 'cac-planCheckTitle' }, t('probe.planCheck.title')),
        h('p', { className: 'cac-planCheckMeta' }, t('probe.planCheck.unavailable')),
        )
      }

      return h('section', { className: 'cac-card cac-history', 'aria-labelledby': 'cac-history-title' },
        h(CardHead, {
          titleId: 'cac-history-title',
          icon: h(ClockGlyph, { size: 18 }),
          title: t('probe.historyTitle'),
        }),
        h('p', { className: 'cac-historySub' }, t('probe.historySubtitle')),
        storageError ? h('p', {
          className: 'cac-warning',
          'data-tone': 'error',
          role: 'status',
          style: { marginTop: '12px' },
        },
        h(AlertGlyph, { size: 15 }),
        h('span', null, t('probe.storageWarning')),
        ) : null,
        h('div', { className: 'cac-historyLabels', 'aria-hidden': 'true' },
          h('span', null, t('probe.column.accelerator')),
          h('span', null, t('probe.column.result')),
          h('span', null, t('probe.column.detail')),
          h('span', { className: 'cac-historyWhen' }, t('probe.column.checked')),
        ),
        h('ul', { className: 'cac-historyList', 'aria-label': t('probe.historyTitle') },
          history.map(function (entry, index) {
            var accelerator = entry && typeof entry.accelerator === 'string' ? entry.accelerator : '—'
            var checkedAt = entry && isFiniteNumber(entry.checkedAt) ? entry.checkedAt : null
            return h('li', {
              className: 'cac-historyRow',
              key: accelerator + '-' + String(index),
              'data-primary': accelerator === 'T4' ? 'true' : undefined,
            },
            h('span', { className: 'cac-historyAccel' },
              h('span', { className: 'cac-srOnly' }, t('probe.column.accelerator') + ': '),
              accelerator,
            ),
            h('span', { className: 'cac-historyResult' },
              h('span', { className: 'cac-srOnly' }, t('probe.column.result') + ': '),
              h(Badge, { tone: probeStatusTone(entry), dot: true }, probeStatusLabel(t, entry)),
            ),
            h('span', { className: 'cac-historyDetail' },
              h('span', { className: 'cac-srOnly' }, t('probe.column.detail') + ': '),
              probeDetailText(t, entry),
            ),
            h('span', { className: 'cac-historyWhen' },
              h('span', { className: 'cac-srOnly' }, t('probe.column.checked') + ': '),
              checkedAt !== null ? formatTime(checkedAt) : t('probe.previous'),
            ),
            )
          }),
        ),
        planCheck,
      )
    }

    function PanelGlyph(props) {
      var p = props || {}
      return h(Glyph, { size: p.size || 16 },
        h('rect', { key: 'frame', x: 3.5, y: 4.5, width: 17, height: 15, rx: 3 }),
        h('path', { key: 'divider', d: 'M9.5 5v14' }),
      )
    }

    function ConsoleTabs(props) {
      var t = props.t
      var active = props.active
      var tabs = [
        { id: 'cli', label: t('tab.cli'), Icon: SparkGlyph },
        { id: 'colab', label: t('tab.colab'), Icon: ServerGlyph },
        { id: 'interface', label: t('tab.interface'), Icon: PanelGlyph },
      ]

      function select(next) {
        if (typeof props.onChange === 'function') props.onChange(next)
      }

      function onKeyDown(event) {
        var current = 0
        for (var i = 0; i < tabs.length; i += 1) {
          if (tabs[i].id === active) current = i
        }
        var next = null
        if (event.key === 'ArrowRight') next = (current + 1) % tabs.length
        else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = tabs.length - 1
        if (next === null) return
        event.preventDefault()
        var target = tabs[next]
        select(target.id)
        if (typeof document !== 'undefined') {
          var node = document.getElementById('cac-tab-' + target.id)
          if (node !== null && node !== undefined && typeof node.focus === 'function') node.focus()
        }
      }

      return h('div', {
        className: 'cac-tabs',
        role: 'tablist',
        'aria-label': t('tabs.label'),
        onKeyDown: onKeyDown,
      }, tabs.map(function (item) {
        var selected = item.id === active
        return h('button', {
          key: item.id,
          id: 'cac-tab-' + item.id,
          type: 'button',
          role: 'tab',
          'aria-selected': selected,
          'aria-controls': 'cac-tabpanel',
          tabIndex: selected ? 0 : -1,
          className: 'cac-tab',
          onClick: function () {
            select(item.id)
          },
        },
        h('span', { className: 'cac-tabIcon', 'aria-hidden': 'true' }, h(item.Icon, { size: 14 })),
        h('span', { className: 'cac-tabLabel' }, item.label),
        )
      }))
    }

    /**
     * Card that switches the Antigravity launcher between its own row in the
     * left sidebar (on) and the sidebar's More menu (off). There is no hidden
     * state: the entry always stays reachable, so this page can always be
     * opened again. The choice is persisted by the Host preferences route.
     */
    function PlacementCard(props) {
      var t = props.t
      var placement = normalizeSidebarPlacement(props.placement)
      var inSidebar = placement === 'sidebar'
      var saving = props.saving === true
      var notice = props.notice || null
      return h('section', {
        className: 'cac-card cac-placementCard',
        'aria-labelledby': 'cac-placement-title',
      },
      h(CardHead, {
        titleId: 'cac-placement-title',
        icon: h(PanelGlyph, { size: 18 }),
        title: t('placement.title'),
        right: saving ? h(Spinner, { small: true }) : null,
      }),
      h('p', { className: 'cac-placementHint' }, t('placement.hint')),
      h('div', { className: 'cac-placementSwitchRow' },
        h('div', { className: 'cac-placementSwitchCopy' },
          h('strong', { id: 'cac-placement-switch-label' }, t('placement.switchLabel')),
          h('span', null, t('placement.switchHint')),
        ),
        h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': inSidebar,
          'aria-labelledby': 'cac-placement-switch-label',
          className: 'cac-placementSwitch' + (inSidebar ? ' cac-placementSwitchOn' : ''),
          disabled: saving,
          onClick: function () {
            if (typeof props.onChange === 'function') {
              props.onChange(inSidebar ? 'more' : 'sidebar')
            }
          },
        },
        h('span', { className: 'cac-placementSwitchThumb', 'aria-hidden': 'true' }),
        ),
      ),
      h('p', { className: 'cac-placementWhere' },
        inSidebar ? t('placement.whereSidebar') : t('placement.whereMore')),
      notice !== null
        ? h('p', {
          className: 'cac-placementNotice',
          role: notice.tone === 'error' ? 'alert' : 'status',
        }, notice.tone === 'error' ? notice.text : t(notice.key))
        : null,
      )
    }

    /* ------------------------------------------------------------------ *
     * HTTP client for this plugin's Host routes
     * ------------------------------------------------------------------ */

    async function requestJson(path, init) {
      var response
      try {
        response = await fetch(ROUTE_PREFIX + path, Object.assign({
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { accept: 'application/json' },
        }, init || {}))
      } catch (error) {
        if (error && error.name === 'AbortError') throw error
        var network = new Error('console service unreachable')
        network.consoleCode = 'network'
        throw network
      }

      var payload = null
      try {
        payload = await response.json()
      } catch (error) {
        payload = null
      }
      if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
        var fallback = new Error('unexpected console response')
        fallback.consoleCode = response.status === 403 ? 'forbidden' : 'internal'
        throw fallback
      }
      if (!response.ok) {
        var failure = new Error('console request failed')
        failure.consoleCode = payload.error && typeof payload.error.code === 'string'
          ? payload.error.code
          : 'internal'
        throw failure
      }
      return payload
    }

    /* ------------------------------------------------------------------ *
     * Main page
     * ------------------------------------------------------------------ */

    function ConsolePage(props) {
      var t = props.t
      var onBackToChat = props.onBackToChat
      var [snapshot, setSnapshot] = useState(createInitialSnapshot)
      var [loading, setLoading] = useState(true)
      var [refreshing, setRefreshing] = useState(false)
      var [loadedOnce, setLoadedOnce] = useState(false)
      var [action, setAction] = useState(null)
      var [dialog, setDialog] = useState(null)
      var [notice, setNotice] = useState(null)
      var [loadError, setLoadError] = useState(null)
      var [placement, setPlacement] = useState(getSidebarPlacement)
      var [placementSaving, setPlacementSaving] = useState(false)
      var [placementNotice, setPlacementNotice] = useState(null)
      var [tab, setTab] = useState('cli')
      var mountedRef = useRef(true)
      var busyRef = useRef(null)
      var refreshingRef = useRef(false)

      useEffect(function () {
        mountedRef.current = true
        return function () {
          mountedRef.current = false
        }
      }, [])

      useEffect(function () {
        return subscribeSidebarPlacement(function (next) {
          setPlacement(next)
        })
      }, [])

      useEffect(function () {
        var active = true
        var controller = typeof AbortController === 'function' ? new AbortController() : null
        async function loadInitial() {
          try {
            var payload = await requestJson('/snapshot', {
              method: 'GET',
              signal: controller ? controller.signal : undefined,
            })
            if (!active) return
            if (payload.ok === true && payload.snapshot && typeof payload.snapshot === 'object') {
              setSnapshot(payload.snapshot)
              setLoadedOnce(true)
              setLoadError(null)
            } else {
              setLoadError({ code: 'internal' })
            }
          } catch (error) {
            if (!active || (error && error.name === 'AbortError')) return
            setLoadError({ code: errorCodeOf(error) })
          } finally {
            if (active) setLoading(false)
          }
        }
        void loadInitial()
        return function () {
          active = false
          if (controller !== null) controller.abort()
        }
      }, [])

      async function refresh() {
        if (loading || refreshingRef.current || busyRef.current !== null) return
        refreshingRef.current = true
        setRefreshing(true)
        try {
          var payload = await requestJson('/snapshot', { method: 'GET' })
          if (!mountedRef.current) return
          if (payload.ok === true && payload.snapshot && typeof payload.snapshot === 'object') {
            setSnapshot(payload.snapshot)
            setLoadedOnce(true)
            setLoadError(null)
          } else {
            setLoadError({ code: 'internal' })
          }
        } catch (error) {
          if (!mountedRef.current || (error && error.name === 'AbortError')) return
          setLoadError({ code: errorCodeOf(error) })
        } finally {
          refreshingRef.current = false
          if (mountedRef.current) setRefreshing(false)
        }
      }

      async function changePlacement(next) {
        var target = normalizeSidebarPlacement(next)
        if (placementSaving || target === placement) return
        setPlacementSaving(true)
        setPlacementNotice(null)
        try {
          var payload = await requestJson('/preferences', {
            method: 'POST',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({ sidebarPlacement: target }),
          })
          if (!mountedRef.current) return
          var saved = normalizeSidebarPlacement(
            payload.preferences && payload.preferences.sidebarPlacement,
          )
          publishSidebarPlacement(saved)
          setPlacement(saved)
          setPlacementNotice({ tone: 'success', key: 'placement.saved' })
        } catch (error) {
          if (!mountedRef.current) return
          setPlacementNotice({
            tone: 'error',
            text: describeError(t, { code: errorCodeOf(error) }),
          })
        } finally {
          if (mountedRef.current) setPlacementSaving(false)
        }
      }

      async function runProbe() {
        if (busyRef.current !== null) return
        busyRef.current = 'probe'
        setNotice(null)
        setAction('probe')
        try {
          var payload = await requestJson('/probe-t4', {
            method: 'POST',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: '{}',
          })
          if (!mountedRef.current) return
          if (payload.snapshot && typeof payload.snapshot === 'object') {
            setSnapshot(payload.snapshot)
            setLoadedOnce(true)
            setLoadError(null)
          }
          if (payload.ok === true) {
            var probe = payload.probe && typeof payload.probe === 'object' ? payload.probe : {}
            var entry = probe.entry && typeof probe.entry === 'object' ? probe.entry : null
            var name = typeof probe.sessionName === 'string' && probe.sessionName !== ''
              ? probe.sessionName
              : 'T4'
            var partial = entry !== null && entry.detailCode === 'gpu-details-unavailable'
            setNotice({
              tone: 'success',
              title: t('notice.probeReadyTitle'),
              text: partial
                ? t('notice.probePartialBody', { name: name })
                : t('notice.probeReadyBody', {
                  name: name,
                  details: entry !== null ? probeDetailText(t, entry) : t('probe.detail.ready'),
                }),
            })
          } else {
            setNotice({
              tone: 'error',
              title: t('notice.probeFailedTitle'),
              text: describeError(t, payload.error && typeof payload.error === 'object'
                ? payload.error
                : { code: 'probe-failed' }),
            })
          }
        } catch (error) {
          if (!mountedRef.current || (error && error.name === 'AbortError')) return
          setNotice({
            tone: 'error',
            title: t('notice.probeFailedTitle'),
            text: describeError(t, { code: errorCodeOf(error) }),
          })
        } finally {
          if (busyRef.current === 'probe') busyRef.current = null
          if (mountedRef.current) setAction(null)
        }
      }

      async function runStop(session) {
        if (busyRef.current !== null) return
        var endpoint = session && typeof session.endpoint === 'string' ? session.endpoint : ''
        var key = 'stop:' + endpoint
        var name = session && typeof session.name === 'string' && session.name !== ''
          ? session.name
          : t('sessions.unnamed')
        busyRef.current = key
        setNotice(null)
        setAction(key)
        try {
          var payload = await requestJson('/stop', {
            method: 'POST',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({ endpoint: endpoint }),
          })
          if (!mountedRef.current) return
          if (payload.snapshot && typeof payload.snapshot === 'object') {
            setSnapshot(payload.snapshot)
            setLoadedOnce(true)
            setLoadError(null)
          }
          if (payload.ok === true) {
            setNotice({
              tone: 'success',
              title: t('notice.stopTitle'),
              text: t('notice.stopBody', { name: name }),
            })
          } else {
            setNotice({
              tone: 'error',
              title: t('notice.errorTitle'),
              text: describeError(t, payload.error && typeof payload.error === 'object'
                ? payload.error
                : { code: 'session-stop-failed' }),
            })
          }
        } catch (error) {
          if (!mountedRef.current || (error && error.name === 'AbortError')) return
          setNotice({
            tone: 'error',
            title: t('notice.errorTitle'),
            text: describeError(t, { code: errorCodeOf(error) }),
          })
        } finally {
          if (busyRef.current === key) busyRef.current = null
          if (mountedRef.current) setAction(null)
        }
      }

      function openProbeDialog() {
        if (busyRef.current !== null || action !== null || refreshing || loading) return
        setDialog({ kind: 'probe' })
      }

      function openStopDialog(session) {
        if (busyRef.current !== null || action !== null || refreshing) return
        setDialog({ kind: 'stop', session: session })
      }

      function closeDialog() {
        setDialog(null)
      }

      function confirmProbe() {
        if (busyRef.current !== null) return
        setDialog(null)
        void runProbe()
      }

      function confirmStop() {
        if (busyRef.current !== null || dialog === null || dialog.kind !== 'stop') return
        var session = dialog.session
        setDialog(null)
        void runStop(session)
      }

      var initialChecking = loading && snapshot.initial === true
      var busyRefresh = loading || refreshing
      var banners = []
      if (loadError !== null) {
        banners.push(h(Notice, {
          key: 'load-error',
          t: t,
          tone: 'error',
          role: 'alert',
          title: loadedOnce ? t('notice.refreshErrorTitle') : t('notice.loadErrorTitle'),
          text: loadedOnce ? t('notice.refreshErrorBody') : t('notice.loadErrorBody'),
          onDismiss: function () {
            setLoadError(null)
          },
        }))
      }
      if (notice !== null) {
        banners.push(h(Notice, {
          key: 'action-notice',
          t: t,
          tone: notice.tone,
          role: notice.tone === 'error' ? 'alert' : 'status',
          title: notice.title,
          text: notice.text,
          onDismiss: function () {
            setNotice(null)
          },
        }))
      }

      var dialogNode = null
      if (dialog !== null && dialog.kind === 'probe') {
        var colab = snapshot.colab
        var sessionCount = Array.isArray(colab.sessions) ? colab.sessions.length : 0
        dialogNode = h(ConfirmDialog, {
          key: 'probe-dialog',
          t: t,
          eyebrow: t('dialog.probe.eyebrow'),
          title: t('dialog.probe.title'),
          body: colab.balanceSource === 'live'
            ? t('dialog.probe.body', { balance: formatBalance(colab.balanceCU) })
            : t('dialog.probe.bodyUnknown'),
          meta: sessionCount > 0 ? t('dialog.probe.withSessions', { n: sessionCount }) : null,
          detail: t('dialog.probe.detail'),
          confirmLabel: t('action.confirmProbe'),
          cancelLabel: t('action.cancel'),
          tone: 'primary',
          onConfirm: confirmProbe,
          onCancel: closeDialog,
        })
      } else if (dialog !== null && dialog.kind === 'stop') {
        var stopSession = dialog.session || {}
        var stopName = typeof stopSession.name === 'string' && stopSession.name !== ''
          ? stopSession.name
          : t('sessions.unnamed')
        var metaParts = []
        if (typeof stopSession.hardware === 'string' && stopSession.hardware !== '') metaParts.push(stopSession.hardware)
        if (typeof stopSession.shape === 'string' && stopSession.shape !== '') metaParts.push(stopSession.shape)
        if (typeof stopSession.variant === 'string' && stopSession.variant !== '') metaParts.push(stopSession.variant)
        dialogNode = h(ConfirmDialog, {
          key: 'stop-dialog',
          t: t,
          eyebrow: t('dialog.stop.eyebrow'),
          title: t('dialog.stop.title'),
          body: t('dialog.stop.body', { name: stopName }),
          meta: metaParts.length > 0 ? metaParts.join(' · ') : null,
          detail: t('dialog.stop.detail'),
          confirmLabel: t('action.confirmStop'),
          cancelLabel: t('action.keepSession'),
          tone: 'danger',
          onConfirm: confirmStop,
          onCancel: closeDialog,
        })
      }

      return h('div', { className: 'cac-page', 'data-plugin': PANEL_ID },
        h('style', { key: 'styles' }, CSS),
        h('div', { className: 'cac-shell' },
          h('header', { className: 'cac-head' },
            h('div', { className: 'cac-headMain' },
              h('div', { className: 'cac-brandRow' },
                h('span', { className: 'cac-brandMark', 'aria-hidden': 'true' },
                  h(BrandGlyph, { size: 24 }),
                ),
                h('div', null,
                  h('p', { className: 'cac-kicker' }, t('page.kicker')),
                  h('h1', { className: 'cac-title' }, t('panel.title')),
                ),
              ),
              h('p', { className: 'cac-subtitle' }, t('page.subtitle')),
              h('p', { className: 'cac-policyPill' },
                h(InfoGlyph, { size: 13 }),
                h('span', null, t('page.manualNote')),
              ),
            ),
            h('div', { className: 'cac-headActions' },
              typeof onBackToChat === 'function' ? h('button', {
                type: 'button',
                className: 'cac-btn',
                onClick: onBackToChat,
              },
              h(BackGlyph, { size: 15 }),
              h('span', null, t('action.back')),
              ) : null,
              h('button', {
                type: 'button',
                className: 'cac-btn',
                disabled: busyRefresh || action !== null,
                'aria-busy': busyRefresh ? 'true' : undefined,
                onClick: function () {
                  void refresh()
                },
              },
              busyRefresh ? h(Spinner, { small: true }) : h(RefreshGlyph, { size: 15 }),
              h('span', null, busyRefresh ? t('action.refreshing') : t('action.refresh')),
              ),
            ),
          ),
          banners.length > 0 ? h('div', { className: 'cac-banners' }, banners) : null,
          h(ConsoleTabs, {
            key: 'tabs',
            t: t,
            active: tab,
            onChange: function (next) {
              setTab(next)
            },
          }),
          h('div', {
            key: 'tabpanel',
            className: 'cac-tabPanel',
            role: 'tabpanel',
            id: 'cac-tabpanel',
            'aria-labelledby': 'cac-tab-' + tab,
          },
          tab === 'cli' ? h('div', { key: 'cli', className: 'cac-cliPanel' },
            h(AntigravityCard, {
              t: t,
              snapshot: snapshot,
              loading: loading,
            }),
          ) : null,
          tab === 'colab' ? h(React.Fragment, { key: 'colab' },
            h('div', { className: 'cac-colabTop' },
              h(BalanceCard, {
                t: t,
                snapshot: snapshot,
                loading: initialChecking,
              }),
              h(SessionsCard, {
                t: t,
                snapshot: snapshot,
                loading: loading,
                refreshing: refreshing,
                action: action,
                onStop: openStopDialog,
              }),
              h(ProbeCard, {
                t: t,
                snapshot: snapshot,
                loading: loading,
                refreshing: refreshing,
                action: action,
                onOpenProbe: openProbeDialog,
              }),
            ),
            h(PlanCard, {
              t: t,
              snapshot: snapshot,
              loading: loading,
            }),
            h(HistoryCard, { t: t, snapshot: snapshot }),
          ) : null,
          tab === 'interface' ? h('div', { key: 'interface', className: 'cac-interfacePanel' },
            h(PlacementCard, {
              t: t,
              placement: placement,
              saving: placementSaving,
              notice: placementNotice,
              onChange: function (next) {
                void changePlacement(next)
              },
            }),
          ) : null,
          ),
          h('p', { className: 'cac-pageFoot' },
            h(InfoGlyph, { size: 14 }),
            h('span', null, t('page.footer')),
          ),
        ),
        dialogNode,
      )
    }

    /* ------------------------------------------------------------------ *
     * Styles — theme tokens only, no literal colors
     * ------------------------------------------------------------------ */

    var CSS = `
.cac-page {
  --cac-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  --cac-surface: var(--dsw-alias-bg-layer-1);
  --cac-surface-soft: color-mix(in srgb, var(--dsw-alias-label-primary) 3.5%, var(--dsw-alias-bg-base));
  --cac-ink: var(--dsw-alias-label-primary);
  --cac-muted: var(--dsw-alias-label-secondary);
  --cac-line: color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent);
  --cac-line-soft: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  --cac-hover: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent));
  --cac-success: var(--dsw-alias-state-success-primary);
  --cac-error: var(--dsw-alias-state-error-primary);
  --cac-warn: var(--dsw-alias-state-warn-primary);
  --cac-success-text: color-mix(in srgb, var(--cac-success) 38%, var(--cac-ink));
  --cac-error-text: color-mix(in srgb, var(--cac-error) 58%, var(--cac-ink));
  --cac-warn-text: color-mix(in srgb, var(--cac-warn) 42%, var(--cac-ink));
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
  overflow: auto;
  padding: calc(var(--dsh-frame-top-clearance, 0px) + 24px) clamp(16px, 2.8vw, 36px) 40px;
  background: var(--dsw-alias-bg-base);
  color: var(--cac-ink);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}
.cac-page *,
.cac-page *::before,
.cac-page *::after { box-sizing: border-box; }
.cac-page svg { display: block; flex: none; }
.cac-page button { font-family: inherit; }
.cac-srOnly {
  position: absolute !important; width: 1px !important; height: 1px !important;
  padding: 0 !important; margin: -1px !important; overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important; white-space: nowrap !important; border: 0 !important;
}
.cac-shell { width: 100%; max-width: 1240px; margin: 0 auto; }

/* Header */
.cac-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px 24px; flex-wrap: wrap; }
.cac-headMain { flex: 1 1 420px; min-width: 0; }
.cac-brandRow { display: flex; align-items: flex-start; gap: 12px; }
.cac-brandMark {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 42px; height: 42px; border-radius: 12px;
  border: 1px solid var(--cac-line);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--cac-surface));
  color: var(--cac-ink);
}
.cac-kicker {
  margin: 1px 0 2px; font-size: 10.5px; line-height: 1.4; font-weight: 650;
  letter-spacing: 0.09em; text-transform: uppercase; color: var(--cac-muted);
}
.cac-title { margin: 0; font-size: 24px; line-height: 1.22; font-weight: 650; letter-spacing: -0.025em; }
.cac-subtitle { margin: 9px 0 0; max-width: 68ch; font-size: 13px; line-height: 1.6; color: var(--cac-muted); }
.cac-policyPill {
  display: inline-flex; align-items: center; gap: 6px; margin: 10px 0 0;
  padding: 4px 9px; border-radius: 999px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft);
  color: var(--cac-muted); font-size: 11.5px; line-height: 1.45;
}
.cac-headActions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-top: 4px; }

/* Buttons */
.cac-btn {
  appearance: none; box-sizing: border-box;
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: 36px; padding: 0 13px; border-radius: 10px;
  border: 1px solid var(--cac-line); background: var(--cac-surface); color: var(--cac-ink);
  font-size: 13px; font-weight: 550; line-height: 1; white-space: nowrap;
  cursor: pointer; text-decoration: none; touch-action: manipulation;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease, transform 120ms ease;
}
.cac-btn:hover:not(:disabled) { background: var(--cac-hover); }
.cac-btn:active:not(:disabled) { transform: translateY(1px); }
.cac-btn:disabled { opacity: 0.52; cursor: default; }
.cac-btn:focus-visible,
.cac-iconBtn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.cac-btnPrimary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary));
  color: var(--dsw-alias-label-primary-inverted, var(--dsw-alias-bg-base));
  font-weight: 600;
}
.cac-btnPrimary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)));
}
.cac-btnDanger {
  border-color: color-mix(in srgb, var(--cac-error) 55%, var(--cac-line));
  background: color-mix(in srgb, var(--cac-error) 10%, var(--cac-surface));
  color: var(--cac-error-text);
  font-weight: 600;
}
.cac-btnDanger:hover:not(:disabled) {
  border-color: var(--cac-error);
  background: color-mix(in srgb, var(--cac-error) 16%, var(--cac-surface));
}
.cac-btnDangerGhost {
  min-height: 34px; padding: 0 11px; border-radius: 9px; font-size: 12px;
  border-color: color-mix(in srgb, var(--cac-error) 38%, var(--cac-line));
  background: transparent;
  color: var(--cac-error-text);
}
.cac-btnDangerGhost:hover:not(:disabled) {
  border-color: var(--cac-error);
  background: color-mix(in srgb, var(--cac-error) 10%, transparent);
}
.cac-iconBtn {
  appearance: none; flex: none;
  display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; padding: 0; border-radius: 9px;
  border: 1px solid transparent; background: transparent; color: var(--cac-muted);
  cursor: pointer; touch-action: manipulation;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
}
.cac-iconBtn:hover { background: var(--cac-hover); color: var(--cac-ink); border-color: var(--cac-line-soft); }

/* Spinner and progress */
.cac-spinner {
  display: inline-block; flex: none; width: 14px; height: 14px; border-radius: 50%;
  border: 2px solid color-mix(in srgb, currentColor 26%, transparent);
  border-top-color: currentColor;
  animation: cac-spin 0.9s linear infinite;
}
.cac-spinnerSm { width: 12px; height: 12px; }
.cac-spinnerTiny { width: 9px; height: 9px; border-width: 1.5px; }
@keyframes cac-spin { to { transform: rotate(360deg); } }
.cac-progressPanel {
  display: flex; flex-direction: column; gap: 8px;
  padding: 12px; border-radius: 12px;
  border: 1px solid var(--cac-line); background: var(--cac-surface-soft);
}
.cac-progressHead { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; line-height: 1.4; }
.cac-progressBar {
  position: relative; overflow: hidden; height: 4px; border-radius: 999px;
  background: color-mix(in srgb, var(--cac-ink) 9%, transparent);
}
.cac-progressBar > span {
  position: absolute; top: 0; bottom: 0; left: -40%; width: 38%;
  border-radius: inherit; background: var(--dsw-alias-brand-primary);
  animation: cac-indeterminate 1.35s ease-in-out infinite;
}
@keyframes cac-indeterminate {
  0% { left: -40%; }
  100% { left: 100%; }
}
.cac-progressBody { margin: 0; font-size: 11.5px; line-height: 1.55; color: var(--cac-muted); }

/* Badges */
.cac-badge {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 8px; border-radius: 999px; border: 1px solid transparent;
  font-size: 11px; font-weight: 600; line-height: 1.35; white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.cac-dot { display: inline-block; flex: none; width: 6px; height: 6px; border-radius: 999px; background: currentColor; }
.cac-badge[data-tone="success"] {
  color: var(--cac-success-text);
  background: color-mix(in srgb, var(--cac-success) 12%, transparent);
  border-color: color-mix(in srgb, var(--cac-success) 28%, transparent);
}
.cac-badge[data-tone="error"] {
  color: var(--cac-error-text);
  background: color-mix(in srgb, var(--cac-error) 10%, transparent);
  border-color: color-mix(in srgb, var(--cac-error) 28%, transparent);
}
.cac-badge[data-tone="warn"] {
  color: var(--cac-warn-text);
  background: color-mix(in srgb, var(--cac-warn) 12%, transparent);
  border-color: color-mix(in srgb, var(--cac-warn) 30%, transparent);
}
.cac-badge[data-tone="neutral"] {
  color: var(--cac-muted);
  background: var(--cac-surface-soft);
  border-color: var(--cac-line-soft);
}
.cac-badge[data-tone="accent"] {
  color: var(--cac-ink);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, transparent);
  border-color: var(--cac-line);
}

/* Cards and layout */
.cac-tabs {
  display: flex; align-items: center; gap: 2px;
  margin-top: 18px; border-bottom: 1px solid var(--cac-line-soft);
  overflow-x: auto; scrollbar-width: none;
}
.cac-tabs::-webkit-scrollbar { display: none; }
.cac-tab {
  position: relative; flex: none; display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 12px; border: 0; border-radius: 8px; background: transparent;
  color: var(--cac-muted); font: inherit; font-size: 12.5px; line-height: 1.4; font-weight: 550;
  white-space: nowrap; cursor: pointer;
}
.cac-tab:hover { color: var(--cac-ink); background: var(--cac-hover); }
.cac-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.cac-tab[aria-selected="true"] { color: var(--cac-ink); font-weight: 650; }
.cac-tab[aria-selected="true"]::after {
  content: ''; position: absolute; left: 12px; right: 12px; bottom: -1px; height: 2px;
  border-radius: 2px; background: var(--dsw-alias-brand-primary);
}
.cac-tabIcon { display: inline-flex; align-items: center; color: inherit; }
.cac-tabPanel { margin-top: 16px; }
.cac-placementCard { margin-top: 0; }
.cac-placementHint { margin: 8px 0 0; font-size: 12px; line-height: 1.55; color: var(--cac-muted); }
.cac-placementSwitchRow {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  margin-top: 12px; padding: 11px 12px;
  border: 1px solid var(--cac-line-soft); border-radius: 10px;
  background: var(--cac-surface-soft);
}
.cac-placementSwitchCopy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cac-placementSwitchCopy strong { font-size: 12.5px; line-height: 1.4; font-weight: 600; }
.cac-placementSwitchCopy span { font-size: 11px; line-height: 1.5; color: var(--cac-muted); }
.cac-placementSwitch {
  position: relative; flex: none; width: 42px; height: 24px; padding: 0;
  border: 1px solid var(--cac-line); border-radius: 999px;
  background: var(--cac-surface); cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}
.cac-placementSwitch:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.cac-placementSwitch:disabled { opacity: 0.58; cursor: default; }
.cac-placementSwitchThumb {
  position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%;
  background: var(--cac-muted);
  transition: transform 120ms ease, background 120ms ease;
}
.cac-placementSwitchOn {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, var(--cac-surface));
}
.cac-placementSwitchOn .cac-placementSwitchThumb {
  transform: translateX(18px); background: var(--dsw-alias-brand-primary);
}
.cac-placementWhere { margin: 10px 0 0; font-size: 11.5px; line-height: 1.55; color: var(--cac-muted); }
.cac-placementNotice { margin: 4px 0 0; font-size: 11.5px; line-height: 1.55; color: var(--cac-muted); }
.cac-placementNotice[role="alert"] { color: var(--cac-error-text); }
.cac-colabTop {
  display: grid; gap: 16px; align-items: stretch;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: "balance" "sessions" "probe";
}
.cac-balance { grid-area: balance; }
.cac-sessions { grid-area: sessions; }
.cac-probe { grid-area: probe; }
.cac-agy { grid-area: agy; }
.cac-card {
  display: flex; flex-direction: column; min-width: 0;
  padding: 18px; border: 1px solid var(--cac-line); border-radius: 16px;
  background: var(--cac-surface);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-bg-mask-2, transparent) 65%, transparent);
}
.cac-cardHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px 12px; flex-wrap: wrap; }
.cac-cardTitleGroup { display: flex; align-items: center; gap: 10px; min-width: 0; }
.cac-iconTile {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; border-radius: 10px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft);
  color: var(--cac-ink);
}
.cac-cardHeading { min-width: 0; }
.cac-cardEyebrow {
  margin: 0 0 1px; font-size: 10px; line-height: 1.4; font-weight: 650;
  letter-spacing: 0.08em; text-transform: uppercase; color: var(--cac-muted);
}
.cac-cardTitle { margin: 0; font-size: 14px; line-height: 1.4; font-weight: 600; letter-spacing: -0.01em; }
.cac-cardBadges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cac-cardFoot {
  display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap;
  margin-top: auto; padding-top: 14px;
  font-size: 11px; line-height: 1.5; color: var(--cac-muted); font-variant-numeric: tabular-nums;
}
.cac-cardSub { margin: 8px 0 0; font-size: 12px; line-height: 1.55; color: var(--cac-muted); }
.cac-eyebrow {
  margin: 0 0 4px; font-size: 10.5px; line-height: 1.4; font-weight: 650;
  letter-spacing: 0.08em; text-transform: uppercase; color: var(--cac-muted);
}
.cac-inlineHint { margin: 0; font-size: 11.5px; line-height: 1.55; color: var(--cac-muted); }
.cac-dotSep { color: var(--cac-muted); }
.cac-warning {
  display: flex; align-items: flex-start; gap: 8px; margin: 0;
  padding: 9px 10px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--cac-warn) 32%, transparent);
  background: color-mix(in srgb, var(--cac-warn) 9%, transparent);
  color: var(--cac-warn-text); font-size: 11.5px; line-height: 1.55;
}
.cac-warning svg { margin-top: 2px; }
.cac-warning[data-tone="error"] {
  border-color: color-mix(in srgb, var(--cac-error) 28%, transparent);
  background: color-mix(in srgb, var(--cac-error) 8%, transparent);
  color: var(--cac-error-text);
}
.cac-loadingLine { display: flex; align-items: center; gap: 8px; padding: 12px; font-size: 12px; color: var(--cac-muted); }

/* Balance */
.cac-balanceBody { flex: 1; display: flex; flex-direction: column; gap: 8px; padding-top: 14px; }
.cac-balanceValue { display: flex; align-items: baseline; gap: 9px; flex-wrap: wrap; }
.cac-balanceNumber {
  font-family: var(--cac-mono); font-size: clamp(34px, 4vw, 44px); line-height: 1.05;
  font-weight: 600; letter-spacing: -0.04em; font-variant-numeric: tabular-nums;
}
.cac-balanceUnit {
  display: inline-flex; align-items: center; padding: 3px 7px; border-radius: 7px;
  border: 1px solid var(--cac-line); background: var(--cac-surface-soft);
  color: var(--cac-muted); font-size: 11px; font-weight: 650; letter-spacing: 0.06em; line-height: 1.4;
}
.cac-balanceMeta {
  display: flex; align-items: center; gap: 4px 8px; flex-wrap: wrap;
  font-size: 12px; line-height: 1.55; color: var(--cac-muted); font-variant-numeric: tabular-nums;
}

/* Sessions */
.cac-sessionsBody { flex: 1; display: flex; flex-direction: column; gap: 10px; padding-top: 14px; }
.cac-sessionList { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.cac-session {
  display: flex; align-items: center; justify-content: space-between; gap: 10px 12px; flex-wrap: wrap;
  padding: 11px 12px; border-radius: 12px;
  border: 1px solid var(--cac-line); background: var(--cac-surface-soft);
}
.cac-sessionMain { flex: 1 1 160px; min-width: 0; }
.cac-sessionNameRow { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cac-sessionDot { flex: none; width: 7px; height: 7px; border-radius: 999px; background: var(--cac-success); }
.cac-sessionName { margin-right: 2px; font-size: 13px; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.cac-chip {
  display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 6px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface);
  color: var(--cac-muted); font-family: var(--cac-mono); font-size: 10.5px; font-weight: 600;
  line-height: 1.5; letter-spacing: 0.01em; white-space: nowrap;
}
.cac-chipStrong { color: var(--cac-ink); border-color: var(--cac-line); }
.cac-sessionEndpoint {
  margin-top: 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-family: var(--cac-mono); font-size: 10.5px; line-height: 1.5; color: var(--cac-muted);
}
.cac-empty {
  display: flex; align-items: flex-start; gap: 10px; padding: 12px;
  border: 1px dashed var(--cac-line); border-radius: 12px; background: var(--cac-surface-soft);
}
.cac-emptyIcon { flex: none; margin-top: 1px; color: var(--cac-muted); }
.cac-emptyTitle { margin: 0; font-size: 12.5px; font-weight: 600; line-height: 1.45; }
.cac-emptyBody { margin: 2px 0 0; font-size: 12px; line-height: 1.55; color: var(--cac-muted); }

/* Antigravity */
.cac-agyBody { flex: 1; display: flex; flex-direction: column; padding-top: 14px; }
.cac-facts { margin: 0; display: flex; flex-direction: column; gap: 10px; }
.cac-fact {
  display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; flex-wrap: wrap;
  padding-bottom: 10px; border-bottom: 1px solid var(--cac-line-soft);
}
.cac-fact:last-child { padding-bottom: 0; border-bottom: 0; }
.cac-fact dt { margin: 0; font-size: 12px; line-height: 1.5; font-weight: 500; color: var(--cac-muted); }
.cac-fact dd { margin: 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cac-version {
  font-family: var(--cac-mono); font-size: 18px; line-height: 1.25; font-weight: 600;
  letter-spacing: -0.025em; font-variant-numeric: tabular-nums;
}
.cac-note { margin: 12px 0 0; font-size: 11.5px; line-height: 1.55; color: var(--cac-muted); }
.cac-agyBody .cac-warning { margin-top: 12px; }
.cac-agySection { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--cac-line-soft); }
.cac-quotaList { display: flex; flex-direction: column; gap: 8px; }
.cac-quotaGroup { display: flex; flex-direction: column; gap: 5px; }
.cac-quotaRow {
  display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; flex-wrap: wrap;
  padding: 8px 10px; border-radius: 10px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft);
  font-size: 12px; line-height: 1.5;
}
.cac-quotaName { font-weight: 550; }
.cac-quotaMeta { color: var(--cac-muted); font-size: 11px; }
.cac-modelList { display: flex; flex-wrap: wrap; gap: 6px; }
.cac-modelChip {
  display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 999px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft);
  color: var(--cac-muted); font-size: 11px; line-height: 1.45;
}
.cac-agyBody .cac-inlineHint { margin-top: 6px; }

/* Colab plan eligibility */
.cac-plan { margin-top: 16px; }
.cac-planBody { display: flex; flex-direction: column; gap: 12px; padding-top: 14px; }
.cac-planDesc { margin: 0; max-width: 78ch; font-size: 12.5px; line-height: 1.6; color: var(--cac-muted); }
.cac-planCaveat {
  display: flex; align-items: flex-start; gap: 7px; margin: 0;
  padding: 8px 10px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--cac-warn) 28%, transparent);
  background: color-mix(in srgb, var(--cac-warn) 9%, var(--cac-surface-soft));
  color: var(--cac-warn-text); font-size: 11.5px; line-height: 1.55;
}
.cac-planCaveat svg { margin-top: 1px; }
.cac-planGroups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.cac-planGroup {
  display: flex; flex-direction: column; gap: 7px; min-width: 0;
  padding: 12px; border: 1px solid var(--cac-line-soft); border-radius: 12px;
  background: var(--cac-surface-soft);
}
.cac-planGroupTitle {
  margin: 0; font-size: 10.5px; font-weight: 650; line-height: 1.4;
  letter-spacing: 0.07em; text-transform: uppercase; color: var(--cac-muted);
}
.cac-planGroupRow { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
.cac-planRowLabel {
  flex: none; width: 58px; padding-top: 3px;
  font-size: 11px; line-height: 1.4; color: var(--cac-muted);
}
.cac-planBadges { display: flex; flex-wrap: wrap; gap: 5px; min-width: 0; }
.cac-planNone { font-size: 11.5px; line-height: 1.55; color: var(--cac-muted); }
.cac-planName {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
  gap: 8px 12px; padding-top: 12px; border-top: 1px solid var(--cac-line-soft);
}
.cac-planNameMain { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 4px; min-width: 0; }
.cac-planNameLabel { font-size: 11.5px; font-weight: 600; color: var(--cac-muted); }
.cac-planNameValue { font-size: 12.5px; font-weight: 550; overflow-wrap: anywhere; }
.cac-planLink {
  border-radius: 4px; color: var(--dsw-alias-brand-primary);
  font-size: 12px; font-weight: 550; line-height: 1.5;
  text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px;
}
.cac-planLink:hover { text-decoration-thickness: 2px; }
.cac-planLink:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.cac-planActions { display: flex; align-items: center; justify-content: flex-start; flex-wrap: wrap; }

/* T4 probe */
.cac-probeBody { flex: 1; display: flex; flex-direction: column; gap: 12px; padding-top: 14px; }
.cac-probeDesc { margin: 0; max-width: 58ch; font-size: 12.5px; line-height: 1.6; color: var(--cac-muted); }
.cac-probeLast {
  display: flex; align-items: center; gap: 6px 8px; flex-wrap: wrap;
  padding: 8px 10px; border-radius: 10px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft);
  font-size: 11.5px; line-height: 1.55;
}
.cac-probeLastLabel { font-weight: 600; color: var(--cac-muted); }
.cac-probeLastDetail { color: var(--cac-muted); overflow-wrap: anywhere; }
.cac-probeRow { display: flex; align-items: center; gap: 8px 10px; flex-wrap: wrap; }
.cac-probeButton { min-height: 40px; padding: 0 16px; }
.cac-probeHint { font-size: 11.5px; line-height: 1.5; color: var(--cac-muted); }
.cac-manualNote {
  display: flex; align-items: flex-start; gap: 7px; margin: 0; padding-top: 2px;
  font-size: 11.5px; line-height: 1.55; color: var(--cac-muted);
}
.cac-manualNote svg { margin-top: 2px; }

/* Accelerator history */
.cac-history { margin-top: 16px; }
.cac-historySub { margin: 8px 0 0; font-size: 12px; line-height: 1.55; color: var(--cac-muted); }
.cac-historyLabels,
.cac-historyRow {
  display: grid; grid-template-columns: 86px 118px minmax(0, 1fr) 132px;
  gap: 12px; align-items: center;
}
.cac-historyLabels {
  margin-top: 14px; padding: 0 10px 4px;
  font-size: 10px; font-weight: 650; letter-spacing: 0.07em; text-transform: uppercase; color: var(--cac-muted);
}
.cac-historyList { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.cac-historyRow { padding: 9px 10px; border-radius: 10px; border: 1px solid transparent; }
.cac-historyRow[data-primary="true"] {
  border-color: var(--cac-line-soft); background: var(--cac-surface-soft);
}
.cac-historyAccel {
  min-width: 0; font-family: var(--cac-mono); font-size: 12.5px; font-weight: 600;
  line-height: 1.45; letter-spacing: 0.01em; white-space: nowrap;
}
.cac-historyResult { display: flex; align-items: center; min-width: 0; }
.cac-historyDetail { min-width: 0; font-size: 12px; line-height: 1.5; color: var(--cac-muted); overflow-wrap: anywhere; }
.cac-historyWhen {
  text-align: right; font-size: 11px; line-height: 1.5; color: var(--cac-muted);
  white-space: nowrap; font-variant-numeric: tabular-nums;
}
.cac-historyLabels .cac-historyWhen { text-align: right; }
.cac-planCheck {
  display: flex; flex-direction: column; gap: 8px;
  margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--cac-line-soft);
}
.cac-planCheckHead {
  display: flex; align-items: baseline; justify-content: space-between;
  gap: 6px 12px; flex-wrap: wrap;
}
.cac-planCheckTitle { margin: 0; font-size: 11.5px; font-weight: 650; line-height: 1.5; color: var(--cac-ink); }
.cac-planCheckMeta { margin: 0; font-size: 11px; line-height: 1.5; color: var(--cac-muted); }
.cac-planCheckList {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 16px;
}
.cac-planCheckItem { display: flex; align-items: baseline; gap: 7px; min-width: 0; font-size: 11.5px; line-height: 1.5; }
.cac-planCheckAccel {
  flex: none; min-width: 58px; font-family: var(--cac-mono);
  font-size: 11px; font-weight: 600; letter-spacing: 0.01em; white-space: nowrap;
}
.cac-planCheckText { min-width: 0; color: var(--cac-muted); overflow-wrap: anywhere; }
.cac-planCheckText[data-tone="success"] { color: var(--cac-success-text); }
.cac-planCheckText[data-tone="warn"] { color: var(--cac-warn-text); }
.cac-planCheckText[data-tone="accent"] { color: var(--cac-ink); }

/* Banners */
.cac-banners { display: flex; flex-direction: column; gap: 8px; margin-top: 16px; }
.cac-banners + .cac-tabs { margin-top: 14px; }
.cac-notice {
  display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; border-radius: 12px;
  border: 1px solid var(--cac-line); background: var(--cac-surface-soft);
}
.cac-notice[data-tone="success"] {
  border-color: color-mix(in srgb, var(--cac-success) 30%, transparent);
  background: color-mix(in srgb, var(--cac-success) 8%, var(--cac-surface));
}
.cac-notice[data-tone="error"] {
  border-color: color-mix(in srgb, var(--cac-error) 28%, transparent);
  background: color-mix(in srgb, var(--cac-error) 7%, var(--cac-surface));
}
.cac-noticeIcon { flex: none; margin-top: 2px; color: var(--cac-muted); }
.cac-notice[data-tone="success"] .cac-noticeIcon { color: var(--cac-success-text); }
.cac-notice[data-tone="error"] .cac-noticeIcon { color: var(--cac-error-text); }
.cac-noticeBody { flex: 1; min-width: 0; }
.cac-noticeTitle { margin: 0; font-size: 12.5px; line-height: 1.45; font-weight: 650; }
.cac-noticeText { margin: 2px 0 0; font-size: 12px; line-height: 1.55; color: var(--cac-muted); overflow-wrap: anywhere; }
.cac-notice .cac-iconBtn { width: 28px; height: 28px; margin: -2px -4px 0 0; }

/* Footer */
.cac-pageFoot {
  display: flex; align-items: flex-start; gap: 8px; margin: 18px 2px 0;
  font-size: 11.5px; line-height: 1.55; color: var(--cac-muted);
}
.cac-pageFoot svg { margin-top: 2px; }

/* Modal */
.cac-modalBackdrop {
  position: fixed; inset: 0; z-index: 1000;
  display: flex; align-items: center; justify-content: center; padding: 20px;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-label-primary) 42%, transparent));
}
.cac-modal {
  width: min(460px, 100%); max-height: calc(100dvh - 40px); overflow: auto;
  padding: 18px; border: 1px solid var(--cac-line); border-radius: 18px;
  background: var(--cac-surface);
  color: var(--cac-ink);
  box-shadow: 0 20px 56px color-mix(in srgb, var(--dsw-alias-bg-mask-3, var(--dsw-alias-bg-mask-1, transparent)) 72%, transparent);
  outline: none;
}
.cac-modalTop { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.cac-modalIcon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 38px; height: 38px; border-radius: 11px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft); color: var(--cac-ink);
}
.cac-modalIcon[data-tone="danger"] {
  border-color: color-mix(in srgb, var(--cac-error) 28%, transparent);
  background: color-mix(in srgb, var(--cac-error) 9%, transparent);
  color: var(--cac-error-text);
}
.cac-modalTitle { margin: 0; font-size: 18px; line-height: 1.3; font-weight: 650; letter-spacing: -0.02em; }
.cac-modalCopy { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.cac-modalBody { margin: 0; font-size: 13px; line-height: 1.65; }
.cac-modalMeta { margin: 0; font-size: 12px; line-height: 1.55; color: var(--cac-muted); }
.cac-modalDetail {
  margin: 0; padding: 10px 11px; border-radius: 10px;
  border: 1px solid var(--cac-line-soft); background: var(--cac-surface-soft);
  font-size: 11.5px; line-height: 1.55; color: var(--cac-muted);
}
.cac-modalActions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 18px; }

/* Responsive layout. Media queries rather than size containment keep the fixed
   confirmation backdrop anchored to the viewport even while this page scrolls. */
@media (min-width: 1180px) {
  .cac-colabTop {
    grid-template-columns: minmax(0, 1.3fr) minmax(300px, 0.92fr);
    grid-template-areas:
      "balance sessions"
      "probe probe";
  }
}
@media (max-width: 1120px) {
  .cac-historyLabels { display: none; }
  .cac-historyList { gap: 8px; margin-top: 12px; }
  .cac-historyRow {
    grid-template-columns: minmax(0, 1fr) auto; gap: 6px 10px;
    padding: 11px; border-color: var(--cac-line-soft); background: var(--cac-surface-soft);
  }
  .cac-historyAccel { grid-column: 1; }
  .cac-historyResult { grid-column: 2; justify-content: flex-end; }
  .cac-historyDetail { grid-column: 1 / -1; }
  .cac-historyWhen { grid-column: 1 / -1; text-align: left; white-space: normal; }
}
@media (max-width: 760px) {
  .cac-title { font-size: 22px; }
  .cac-headActions { width: 100%; padding-top: 0; }
  .cac-headActions .cac-btn { flex: 1 1 auto; }
  .cac-card { padding: 15px; border-radius: 14px; }
  .cac-planGroups { grid-template-columns: 1fr; }
  .cac-planCheckList { grid-template-columns: 1fr; }
  .cac-probeButton { width: 100%; }
  .cac-probeHint { flex-basis: 100%; }
  .cac-modalActions .cac-btn { flex: 1 1 auto; }
}
@media (max-width: 480px) {
  .cac-modalBackdrop { align-items: flex-end; padding: 12px; }
  .cac-modal { width: 100%; max-height: calc(100dvh - 24px); }
}
@media (prefers-reduced-motion: reduce) {
  .cac-page .cac-btn,
  .cac-page .cac-iconBtn { transition: none; }
  .cac-page .cac-btn:active:not(:disabled) { transform: none; }
  .cac-page .cac-spinner { animation: none; opacity: 0.6; }
  .cac-page .cac-progressBar > span { animation: none; left: 0; width: 100%; opacity: 0.55; }
}
`

    /* ------------------------------------------------------------------ *
     * Activation
     * ------------------------------------------------------------------ */

    function readLayout(ctx) {
      try {
        if (ctx !== null && ctx !== undefined && typeof ctx.get === 'function') {
          var value = ctx.get('layout')
          if (value !== undefined && value !== null) return value
        }
      } catch (error) {
        // Fall through to the direct property lookup.
      }
      try {
        return ctx && ctx.layout !== undefined ? ctx.layout : undefined
      } catch (error) {
        return undefined
      }
    }

    function apply(ctx) {
      var t = ctx.locale.bind(NS)
      var layout = readLayout(ctx)

      function requestBack() {
        var current = readLayout(ctx) || layout
        if (current && typeof current.selectPanel === 'function') {
          try {
            current.selectPanel(null)
          } catch (error) {
            // Returning to the conversation is best-effort navigation.
          }
        }
      }

      function openConsolePanel() {
        var current = readLayout(ctx) || layout
        if (current && typeof current.selectPanel === 'function') {
          try {
            current.selectPanel(PANEL_ID)
          } catch (error) {
            // Opening the console is best-effort navigation.
          }
        }
      }

      ctx.effect(function () {
        return ctx.locale.register(NS, { zh: zh, en: en })
      }, 'colab-antigravity-console: dictionaries')

      var placementDisposer = null
      var activePlacement = null

      function applyPlacement(value) {
        var mode = normalizeSidebarPlacement(value)
        if (activePlacement === mode) return
        if (placementDisposer !== null) {
          try {
            placementDisposer()
          } catch (error) {
            // The previous registration may already be disposed.
          }
          placementDisposer = null
        }
        activePlacement = mode
        if (mode === 'sidebar') {
          placementDisposer = ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register({
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 50,
              label: function () {
                return t('panel.title')
              },
              locale: NS,
            }, SidebarEntryIcon)
          })
        } else if (mode === 'more') {
          placementDisposer = ctx.slots.inject('sidebar.panellist.actions', function () {
            return ctx.slots.register({
              name: 'sidebar.panellist.actions',
              id: 'colab-antigravity-console:more-entry',
              order: -5,
              locale: NS,
              inject: function () {
                return { onOpenPanel: openConsolePanel }
              },
            }, SidebarMoreEntry)
          })
        }
      }

      ctx.effect(function () {
        var disposed = false
        var unsubscribe = subscribeSidebarPlacement(function (next) {
          if (!disposed) applyPlacement(next)
        })
        applyPlacement(getSidebarPlacement())
        if (typeof fetch === 'function') {
          requestJson('/preferences', { method: 'GET' }).then(function (payload) {
            if (disposed) return
            var saved = normalizeSidebarPlacement(
              payload.preferences && payload.preferences.sidebarPlacement,
            )
            publishSidebarPlacement(saved)
          }).catch(function () {
            // Keep the safe More default while the Host preference is unavailable.
          })
        }
        return function () {
          disposed = true
          unsubscribe()
          if (placementDisposer !== null) {
            try {
              placementDisposer()
            } catch (error) {
              // Registration may already be gone with the plugin.
            }
            placementDisposer = null
          }
          activePlacement = null
        }
      }, 'colab-antigravity-console: sidebar placement')

      ctx.effect(function () {
        return ctx.slots.inject('conversation.input.right', function () {
          return ctx.slots.register({
            name: 'conversation.input.right',
            id: 'dsh-antigravity-cli:hybrid-control',
            order: 20,
            locale: NS,
            inject: function () {
              return { t: t, onOpenConsole: openConsolePanel }
            },
          }, HybridComposerControl)
        })
      }, 'colab-antigravity-console: hybrid composer control')

      function registerCommandUi(commandUi) {
        if (!commandUi || typeof commandUi.decorate !== 'function') return undefined
        return commandUi.decorate('agy', {
          kind: 'popupSelect',
          searchLabels: function () {
            return {
              placeholder: t('hybrid.searchPlaceholder'),
              empty: t('hybrid.searchEmpty'),
            }
          },
          options: function () {
            return refreshHybridState().then(function (current) {
              return buildHybridPopupOptions(t, current.mode)
            })
          },
          onSelect: function (option) {
            var nextMode = normalizeHybridMode(option && option.id)
            return saveHybridPatch({ mode: nextMode }).then(function () {})
          },
        })
      }

      ctx.effect(function () {
        var direct = null
        try {
          direct = typeof ctx.get === 'function' ? ctx.get('commandUi') : ctx.commandUi
        } catch (error) {
          direct = null
        }
        if (direct && typeof direct.decorate === 'function') {
          return registerCommandUi(direct)
        }
        if (typeof ctx.inject === 'function') {
          var disposed = false
          var activeDispose = null
          try {
            ctx.inject(['commandUi'], function (child) {
              if (disposed) return
              var svc = child && child.commandUi ? child.commandUi : null
              activeDispose = registerCommandUi(svc)
              if (typeof child.effect === 'function' && typeof activeDispose === 'function') {
                child.effect(function () { return activeDispose }, 'dsh-antigravity-cli: /agy popup')
              }
            })
          } catch (error) {
            // Optional commandUi integration: degrade gracefully when absent.
          }
          return function () {
            disposed = true
            if (typeof activeDispose === 'function') {
              try {
                activeDispose()
              } catch (error) {
                // Already disposed.
              }
              activeDispose = null
            }
          }
        }
        return undefined
      }, 'dsh-antigravity-cli: /agy commandUi popup')

      ctx.effect(function () {
        return ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: function () {
              return { t: t, onBackToChat: requestBack }
            },
          }, ConsolePage)
        })
      }, 'colab-antigravity-console: main panel')

      // On unload, leave the panel only if this plugin owns the current
      // selection; never reset a page the user reached from another plugin.
      ctx.effect(function () {
        return function () {
          var current = readLayout(ctx) || layout
          try {
            var panelInfo = current && current.panelInfo
            var info = panelInfo && typeof panelInfo.getSnapshot === 'function'
              ? panelInfo.getSnapshot()
              : null
            if (info && info.activePanelId === PANEL_ID && typeof current.selectPanel === 'function') {
              current.selectPanel(null)
            }
          } catch (error) {
            // Layout may already be disposing the panel with this plugin.
          }
        }
      }, 'colab-antigravity-console: panel selection cleanup')
    }

    return {
      name: 'colab-antigravity-console',
      inject: ['slots', 'locale', 'layout'],
      apply: apply,
      __test: {
        PANEL_ID: PANEL_ID,
        ROUTE_PREFIX: ROUTE_PREFIX,
        zh: zh,
        en: en,
        ERROR_CODES: ERROR_CODES,
        INITIAL_PROBE_HISTORY: INITIAL_PROBE_HISTORY,
        createInitialSnapshot: createInitialSnapshot,
        formatBalance: formatBalance,
        formatVram: formatVram,
        formatTime: formatTime,
        describeError: describeError,
        probeDetailText: probeDetailText,
        probeStatusLabel: probeStatusLabel,
        probeStatusTone: probeStatusTone,
        historyOf: historyOf,
        planOf: planOf,
        planEligibilityFor: planEligibilityFor,
        sortPlanCodes: sortPlanCodes,
        probePlanDiagnosis: probePlanDiagnosis,
        planAcceleratorLabel: planAcceleratorLabel,
        PlanCard: PlanCard,
        ConfirmDialog: ConfirmDialog,
        SidebarMoreEntry: SidebarMoreEntry,
        SidebarEntryIcon: SidebarEntryIcon,
        PlacementCard: PlacementCard,
        ConsoleTabs: ConsoleTabs,
        getSidebarPlacement: getSidebarPlacement,
        publishSidebarPlacement: publishSidebarPlacement,
        normalizeSidebarPlacement: normalizeSidebarPlacement,
        HYBRID_MODES: HYBRID_MODES,
        HybridComposerControl: HybridComposerControl,
        buildHybridPopupOptions: buildHybridPopupOptions,
        getHybridState: getHybridState,
        publishHybridState: publishHybridState,
        normalizeHybridState: normalizeHybridState,
      },
    }
    })(require)

    function apply(ctx) {
      dshConsoleModule.apply(ctx)
      ctx.effect(function() {
        var locale = null
        try {
          locale = typeof ctx.get === 'function' ? ctx.get('locale') : null
        } catch (error) {
          locale = null
        }
        if (locale === null || locale === undefined || typeof locale.register !== 'function') return undefined
        return locale.register(NS, DICTS)
      }, 'dsh-antigravity-cli: locale dictionaries')

      ctx.effect(function() {
        if (typeof document === 'undefined') return undefined
        var existing = document.getElementById(STYLE_ID)
        if (existing !== null) existing.remove()
        var tag = document.createElement('style')
        tag.id = STYLE_ID
        tag.dataset.plugin = 'dsh-antigravity-cli'
        tag.textContent = STYLE
        document.head.appendChild(tag)
        return function() {
          tag.remove()
        }
      }, 'dsh-antigravity-cli: config styles')

      var slots = ctx.slots
      if (slots === null || slots === undefined) {
        try {
          slots = typeof ctx.get === 'function' ? ctx.get('slots') : undefined
        } catch (error) {
          slots = undefined
        }
      }
      if (slots === null || slots === undefined || typeof slots.inject !== 'function') return

      // The same provider form on the bundle's own Settings tab, above the
      // component list. The row page keeps its own entry below; both share the
      // configForms controller for the provider row.
      var configForms = null
      try {
        configForms = ctx.configForms !== undefined && ctx.configForms !== null
          ? ctx.configForms
          : typeof ctx.get === 'function' ? ctx.get('configForms') : null
      } catch (error) {
        configForms = null
      }
      if (configForms !== null && configForms !== undefined && typeof configForms.get === 'function') {
        ctx.effect(function() {
          var register = function() {
            var providerForm = configForms.get(PROVIDER_ROW_ID)
            return slots.inject('plugins.bundle.config', function() {
              return slots.register({
                name: 'plugins.bundle.config',
                key: BUNDLE_KEY,
                locale: NS,
                inject: function() {
                  return { configForm: providerForm }
                },
              }, AntigravityBundleConfigView)
            })
          }
          if (typeof configForms.whileServed === 'function') {
            return configForms.whileServed([PROVIDER_ROW_ID], register)
          }
          return register()
        }, 'dsh-antigravity-cli: bundle settings')
      }

      slots.inject('plugins.row.config', function*() {
        yield slots.register({
          name: 'plugins.row.config',
          key: SLOT_KEY,
          locale: NS,
        }, AntigravityConfigView)
      }, 'dsh-antigravity-cli: provider row settings')
    }

    var inject = ['slots', 'locale', 'layout', 'configForms']
    var name = 'dsh-antigravity-cli'

    exports.apply = apply
    exports.inject = inject
    exports.name = name
    exports.__build = CLIENT_BUILD
    exports.__dicts = DICTS
    exports.__slotKey = SLOT_KEY
    exports.__bundleKey = BUNDLE_KEY
    exports.__providerRowId = PROVIDER_ROW_ID
    exports.__configView = AntigravityConfigView
    exports.__bundleConfigView = AntigravityBundleConfigView
    exports.__buildModelCatalog = buildModelCatalog
    exports.__parseModelSelection = parseModelSelection
    exports.__composeModelId = composeModelId
    exports.__consoleTest = dshConsoleModule.__test
    return module.exports
  },
})
