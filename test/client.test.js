import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function loadClient(react) {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let definition = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(value) {
          definition = value
        },
      },
    },
  }
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  assert.ok(definition, 'client.js must register itself with the module loader')
  const plugin = definition.factory((name) => {
    assert.equal(name, 'react')
    return react ?? { createElement() {} }
  })
  return { definition, plugin }
}

function placeholders(text) {
  return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]).sort().join(',')
}

test('client registers the provider row configuration and the shared sidebar console', () => {
  const { definition, plugin } = loadClient()
  assert.equal(definition.id, 'dsh-antigravity-cli')
  assert.equal(plugin.name, 'dsh-antigravity-cli')
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'layout', 'configForms'])
  assert.equal(plugin.__slotKey, 'dsh-antigravity-cli#subagent-antigravity')
  assert.equal(plugin.__bundleKey, 'dsh-antigravity-cli')
  assert.equal(typeof plugin.apply, 'function')
  assert.match(plugin.__build, /^antigravity-/)
})

test('client applies its locale dictionaries and all slot registrations', () => {
  const { plugin } = loadClient()
  const registrations = []
  const yielded = []
  const slotOwners = []
  const localeRegistrations = []
  const locale = {
    bind() {
      return (key) => key
    },
    register(ns, dicts) {
      localeRegistrations.push({ ns, dicts })
      return () => {}
    },
  }
  const slots = {
    inject(owner, callback) {
      slotOwners.push(owner)
      const result = callback()
      if (result && typeof result.next === 'function') {
        let step = result.next()
        while (!step.done) {
          yielded.push(step.value)
          step = result.next()
        }
      } else if (typeof result === 'function') {
        yielded.push(result)
      }
    },
    register(options, component) {
      registrations.push({ options, component })
      return () => {}
    },
  }
  const providerForm = {
    getSnapshot() { return { status: 'ready', value: {}, writable: true, revision: 1 } },
    subscribe() { return () => {} },
    mutate() { return Promise.resolve(true) },
  }
  const configForms = {
    get(id) {
      assert.equal(id, 'subagent-antigravity')
      return providerForm
    },
    whileServed(namespaces, register) {
      assert.deepEqual(Array.from(namespaces), ['subagent-antigravity'])
      return register()
    },
  }
  const ctx = {
    slots,
    locale,
    configForms,
    get(name) {
      if (name === 'locale') return locale
      if (name === 'slots') return slots
      if (name === 'configForms') return configForms
      return undefined
    },
    effect(callback) {
      const cleanup = callback()
      if (typeof cleanup === 'function') cleanup()
    },
  }

  plugin.apply(ctx)
  assert.deepEqual(localeRegistrations.map((entry) => entry.ns).sort(), ['antigravity', 'colabConsole'])
  for (const entry of localeRegistrations) {
    assert.ok(entry.dicts.en)
    assert.ok(entry.dicts.zh)
  }
  assert.deepEqual(
    registrations.map((entry) => entry.options.name).sort(),
    ['main', 'plugins.bundle.config', 'plugins.row.config', 'sidebar.panellist'],
  )
  assert.deepEqual(slotOwners.sort(), ['main', 'plugins.bundle.config', 'plugins.row.config', 'sidebar.panellist'])
  const bundleConfig = registrations.find((entry) => entry.options.name === 'plugins.bundle.config')
  assert.equal(bundleConfig.options.key, 'dsh-antigravity-cli')
  assert.equal(bundleConfig.options.locale, 'antigravity')
  assert.equal(typeof bundleConfig.options.inject, 'function')
  assert.equal(bundleConfig.options.inject().configForm, providerForm)
  assert.equal(registrations.find((entry) => entry.options.name === 'plugins.row.config').options.key,
    'dsh-antigravity-cli#subagent-antigravity')
  assert.equal(registrations.find((entry) => entry.options.name === 'plugins.row.config').options.locale,
    'antigravity')
  assert.equal(registrations.find((entry) => entry.options.name === 'main').options.key,
      'colab-antigravity-console')
})

test('bundle view adapts the shared provider form and stays subscribed', async () => {
  const view = { status: 'ready', value: { model: 'gemini-helium-high' }, writable: true, revision: 7 }
  let subscribed = 0
  let saved = null
  const providerForm = {
    getSnapshot() { return view },
    subscribe() {
      subscribed += 1
      return () => {}
    },
    async mutate(ops, revision) {
      saved = { ops, revision }
      return true
    },
  }
  const React = {
    createElement(type, props) { return { type, props } },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect(effect) {
      effect()
    },
  }
  const { plugin } = loadClient(React)
  const output = plugin.__bundleConfigView({ view: 'page', configForm: providerForm, t: (key) => key })
  assert.equal(output.type, plugin.__configView)
  assert.equal(output.props.form.state, view)
  assert.equal(subscribed, 1)
  const ops = [{ op: 'set', path: ['model'], value: 'gemini-helium-high' }]
  assert.equal(await output.props.form.mutate(ops, 7), true)
  assert.deepEqual(saved, { ops, revision: 7 })
})

test('client dictionaries share identical keys and placeholder names', () => {
  const { plugin } = loadClient()
  const dicts = plugin.__dicts
  assert.deepEqual(Object.keys(dicts).sort(), ['en', 'zh'])
  const reference = Object.keys(dicts.en).sort()
  for (const [locale, table] of Object.entries(dicts)) {
    assert.deepEqual(Object.keys(table).sort(), reference, `${locale} key set differs`)
    for (const key of reference) {
      assert.equal(typeof table[key], 'string', `${locale}.${key} must be a string`)
      assert.notEqual(table[key].trim(), '', `${locale}.${key} must not be empty`)
      assert.equal(
        placeholders(table[key]),
        placeholders(dicts.en[key]),
        `${locale}.${key} placeholder set differs from en`,
      )
    }
  }
})

test('client builds a dynamic catalog, parses saved ids, and composes selections', () => {
  const { plugin } = loadClient()
  const catalog = JSON.parse(JSON.stringify(plugin.__buildModelCatalog([
    { id: 'gemini-helium-high', label: 'Gemini Helium (High)' },
    { id: 'gemini-helium-xhigh', label: 'Gemini Helium (XHigh)' },
    { id: 'gemini-helium-medium', label: 'Gemini Helium (Medium)' },
    { id: 'gemini-helium-low', label: 'Gemini Helium (Low)' },
    { id: 'gemini-4-hydrogen-high', label: 'Gemini Hydrogen (High)' },
    { id: 'gemini-4-hydrogen-xhigh', label: 'Gemini Hydrogen (XHigh)' },
    { id: 'gemini-4-hydrogen-medium', label: 'Gemini Hydrogen (Medium)' },
    { id: 'gemini-4-hydrogen-low', label: 'Gemini Hydrogen (Low)' },
    { id: 'solo-model', label: 'Solo Model' },
    { id: 'other', label: 'Other (High)' },
  ])))
  assert.deepEqual(Array.from(catalog.families, (family) => [family.id, family.label, family.efforts]), [
    ['gemini-helium', 'Gemini Helium', ['low', 'medium', 'high', 'xhigh']],
    ['gemini-4-hydrogen', 'Gemini Hydrogen', ['low', 'medium', 'high', 'xhigh']],
  ])
  assert.deepEqual(catalog.standalone, [
    { id: 'solo-model', label: 'Solo Model' },
    { id: 'other', label: 'Other (High)' },
  ])
  const parse = (model) => JSON.parse(JSON.stringify(plugin.__parseModelSelection(model, catalog)))
  assert.equal(parse(undefined).value, 'default')
  assert.equal(parse('gemini-helium-medium').value, 'family:gemini-helium')
  assert.equal(parse('gemini-helium-medium').effort, 'medium')
  assert.equal(parse('gemini-4-hydrogen-xhigh').value, 'family:gemini-4-hydrogen')
  assert.equal(parse('gemini-4-hydrogen-xhigh').effort, 'xhigh')
  assert.deepEqual(parse('solo-model'), {
    value: 'model:solo-model',
    family: null,
    effort: '',
    raw: 'solo-model',
  })
  assert.equal(parse('some-future-model').value, 'custom')
  const family = catalog.families.find((item) => item.id === 'gemini-helium')
  assert.equal(plugin.__composeModelId(family, 'low'), 'gemini-helium-low')
  assert.equal(plugin.__composeModelId(family, 'unknown-effort'), 'gemini-helium-high')
  assert.equal(plugin.__composeModelId(null, 'high'), '')
})

test('console plan helpers distinguish plan eligibility from measured availability', () => {
  const { plugin } = loadClient()
  const helpers = plugin.__consoleTest
  const plan = {
    source: 'live',
    eligibleGpus: ['G4', 'A100', 'L4', 'T4'],
    ineligibleGpus: ['H100'],
    eligibleTpus: ['V6E1', 'V5E1'],
    ineligibleTpus: [],
  }

  assert.equal(helpers.planEligibilityFor(plan, 'T4'), 'eligible')
  assert.equal(helpers.planEligibilityFor(plan, 'H100'), 'ineligible')
  assert.equal(helpers.planEligibilityFor(plan, 'TPU v5e1'), 'eligible')
  assert.equal(helpers.planEligibilityFor(plan, 'V6E1'), 'eligible')
  assert.equal(helpers.planEligibilityFor(plan, 'X1'), 'unknown')
  assert.equal(helpers.planEligibilityFor({ ...plan, source: 'unavailable' }, 'T4'), 'unknown')

  assert.equal(helpers.planAcceleratorLabel('V5E1'), 'TPU v5e1')
  assert.equal(helpers.planAcceleratorLabel('V6E1'), 'TPU v6e1')
  assert.equal(helpers.planAcceleratorLabel('V28'), 'TPU v2-8')
  assert.deepEqual(Array.from(helpers.sortPlanCodes(plan.eligibleGpus)), ['T4', 'L4', 'A100', 'G4'])
  assert.deepEqual(Array.from(helpers.sortPlanCodes(plan.eligibleTpus)), ['V5E1', 'V6E1'])

  const t = (key) => key
  const capacity = helpers.probePlanDiagnosis(t, { accelerator: 'L4', status: 'http-error' }, plan)
  assert.equal(capacity.tone, 'accent')
  assert.equal(capacity.text, 'probe.plan.eligibleUnavailable')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'A100', status: 'timeout' }, plan).text,
    'probe.plan.eligibleUnavailable')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'T4', status: 'available' }, plan).text,
    'probe.plan.eligibleAvailable')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'H100', status: 'timeout' }, plan).text,
    'probe.plan.ineligible')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'H100', status: 'available' }, plan).text,
    'probe.plan.ineligibleButAvailable')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'T4', status: 'timeout' },
    { ...plan, source: 'stale' }).text, 'probe.plan.eligibleUnavailableprobe.plan.staleSuffix')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'T4', status: 'timeout' },
    { ...plan, source: 'unavailable' }).text, 'probe.plan.unknown')
  assert.equal(helpers.probePlanDiagnosis(t, { accelerator: 'H100', status: 'timeout' },
    { ...plan, ineligibleGpus: null }).text, 'probe.plan.notProvided')
})

test('console plan card renders live eligibility and an explicit unavailable state', () => {
  const React = {
    createElement(type, props, ...children) {
      return { type, props: { ...(props || {}), children } }
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect() {},
    useRef(initial) {
      return { current: initial }
    },
  }
  const { plugin } = loadClient(React)
  const helpers = plugin.__consoleTest
  const snapshot = helpers.createInitialSnapshot()
  snapshot.initial = false
  const t = (key) => key

  snapshot.colab.plan = {
    source: 'live',
    checkedAt: 1700000000000,
    error: null,
    eligibleGpus: ['G4', 'A100', 'L4', 'T4'],
    ineligibleGpus: ['H100'],
    eligibleTpus: ['V6E1', 'V5E1'],
    ineligibleTpus: [],
  }
  const live = JSON.stringify(helpers.PlanCard({ t, snapshot, loading: false }))
  for (const expected of [
    'plan.title',
    'plan.eligible',
    'plan.ineligible',
    'G4',
    'A100',
    'L4',
    'T4',
    'H100',
    'TPU v6e1',
    'TPU v5e1',
    'plan.nameUnavailable',
    'plan.updatedAt',
    'plan.note',
  ]) {
    assert.ok(live.includes(expected), `expected live plan card to include ${expected}`)
  }

  snapshot.colab.plan = {
    source: 'unavailable',
    checkedAt: null,
    error: { code: 'plan-unavailable', message: 'unavailable' },
    eligibleGpus: null,
    ineligibleGpus: null,
    eligibleTpus: null,
    ineligibleTpus: null,
  }
  const unavailable = JSON.stringify(helpers.PlanCard({ t, snapshot, loading: false }))
  assert.ok(unavailable.includes('error.plan-unavailable'))
  assert.ok(unavailable.includes('plan.errorSuffix'))
  assert.ok(unavailable.includes('plan.openSignup'))
  assert.ok(!unavailable.includes('plan.nameUnavailable'))
  assert.ok(!unavailable.includes('plan.nameNote'))
  assert.ok(!unavailable.includes('TPU v6e1'))

  snapshot.colab.plan = {
    source: 'live',
    checkedAt: 1700000000000,
    error: null,
    eligibleGpus: ['T4'],
    ineligibleGpus: null,
    eligibleTpus: [],
    ineligibleTpus: null,
  }
  const partial = JSON.stringify(helpers.PlanCard({ t, snapshot, loading: false }))
  assert.ok(partial.includes('plan.notProvided'))
  assert.ok(partial.includes('plan.none'))
  assert.ok(partial.includes('plan.partial'))

  snapshot.initial = true
  snapshot.colab.plan = {
    source: 'initial',
    checkedAt: null,
    error: null,
    eligibleGpus: null,
    ineligibleGpus: null,
    eligibleTpus: null,
    ineligibleTpus: null,
  }
  const unread = JSON.stringify(helpers.PlanCard({ t, snapshot, loading: false }))
  assert.ok(unread.includes('plan.unreadMessage'))
  assert.ok(!unread.includes('error.plan-unavailable'))
})
