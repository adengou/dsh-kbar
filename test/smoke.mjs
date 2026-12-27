// Dependency-free smoke test: loads client.js in a VM with a fake DSH Client
// context and asserts registration, row composition and action wiring.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const code = readFileSync(join(root, 'client.js'), 'utf8')
const pkgVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version

const clipboard = []
const win = {
  __ModuleLoader__: null,
  addEventListener() {},
  removeEventListener() {},
}
let factory
win.__ModuleLoader__ = { load: (spec) => { factory = spec.factory } }

const sandbox = {
  window: win,
  document: { activeElement: null },
  navigator: {
    language: 'zh-CN',
    platform: 'Win32',
    userAgent: 'node-test',
    clipboard: { writeText: async (text) => { clipboard.push(text) } },
  },
  localStorage: { getItem: () => null, setItem: () => {} },
  setTimeout,
  clearTimeout,
  requestAnimationFrame: (fn) => setTimeout(fn, 16),
  cancelAnimationFrame: (id) => clearTimeout(id),
  AbortController,
  fetch: async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      plugins: [{ name: 'dsh-chubby-whale', version: '1.10.3', title: 'Chubby Whale', description: 'whale pet' }],
      skills: [{ name: 'office', description: 'Office documents', provider: 'filesystem' }],
    }),
  }),
  XMLHttpRequest: class {
    open(method, url) {
      this.method = method
      this.url = url
    }
    setRequestHeader() {}
    send(body) {
      setTimeout(() => {
        this.status = 200
        if (this.url && this.url.includes('/api/kbar/execute')) {
          calls.executed.push(JSON.parse(body).line)
          this.responseText = JSON.stringify({ ok: true, kind: 'success' })
        } else {
          this.responseText = JSON.stringify({
            ok: true,
            plugins: [
              { name: 'dsh-chubby-whale', version: '1.10.3', title: 'Chubby Whale', description: 'whale pet' },
              { name: 'dsh-vision-toolkit', version: '0.1.47', title: 'dsh-vision-toolkit', description: 'vision tools' },
              {
                name: '@deepseek-ai/dsh-experimental-translator',
                version: '0.4.0-rc.1',
                title: 'Translator',
                description: 'translation tools',
                rowIds: ['translator-row'],
              },
            ],
            skills: [{ name: 'office', description: 'Office documents', provider: 'filesystem' }],
            commands: [
              { name: 'compact', description: 'Compact the conversation' },
              { name: 'plan', description: 'Enter plan mode', input: { hint: '<message>' } },
            ],
          })
        }
        if (this.onload) this.onload()
      }, 0)
    }
  },
  console,
  queueMicrotask,
}
vm.createContext(sandbox)
vm.runInContext(code, sandbox)
assert.ok(factory, 'client.js registers a module factory')

const React = {
  createElement: () => null,
  useEffect: () => {},
  useRef: () => ({ current: null }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
}

const mod = factory((name) => {
  if (name === 'react') return React
  throw new Error('unexpected require: ' + name)
})
assert.equal(mod.inject.join(','), 'slots,shortcuts,sessions,uiWorkspace,layout,pluginNavigation')

const calls = {
  executed: [],
  selected: [],
  openedBundle: null,
  openedItem: null,
  openedWorkspace: null,
  openedSession: null,
  invoked: null,
  settingsTargets: [],
  searches: [],
}
const directory = {
  load: async () => {},
  store: {
    getSnapshot: () => ({
      groups: [{ id: 'deepseek', name: 'DeepSeek', models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash', reasoning: { defaultEffort: 'max' } }] }],
      current: { provider: 'deepseek', model: 'deepseek-flash' },
    }),
  },
  select: (selection) => { calls.selected.push(selection) },
}

const auxiliarySlots = [
  {
    id: 'session-title',
    label: { en: 'Session title', zh: '会话标题' },
    defaultModel: 'auxiliary',
    defaultEffort: 'lowest',
    settingsNs: 'auxiliary-model-session-title',
  },
  {
    id: 'translation',
    label: { en: 'Translation', zh: '翻译' },
    defaultModel: 'auxiliary',
    defaultEffort: 'lowest',
    settingsNs: 'auxiliary-model-translation',
    rowId: 'translator-row',
  },
]
const modelDirectories = {
  directoryFor: () => directory,
  catalogState: {
    getSnapshot: () => ({ status: 'ready', value: { auxiliarySlots } }),
    subscribe: () => () => {},
  },
  readCatalog: async () => ({ status: 'ready', value: { auxiliarySlots } }),
}
const workspaces = {
  list: {
    getSnapshot: () => ({
      items: [
        {
          workspaceId: 'ws1',
          title: 'Alpha Project',
          path: 'C:\\work\\alpha',
          defaultEnvironmentId: 'env1',
          sessionIds: ['s1', 's2'],
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      archivedSessionIds: ['s3'],
    }),
    subscribe: () => () => {},
  },
  environments: {
    getSnapshot: () => [
      {
        environmentId: 'env1',
        resources: [
          { kind: 'dir', path: 'C:\\work\\alpha' },
          { kind: 'dir', path: 'C:\\work\\alpha\\extra' },
        ],
      },
    ],
    subscribe: () => () => {},
  },
}
const settingsNavigation = { open: (target) => { calls.settingsTargets.push(target) } }
const locale = { resolveText: (value) => (typeof value === 'string' ? value : value.zh || value.en || '') }

const ctx = {
  effect: (fn) => { fn() },
  get: (name) =>
    ({
      modelDirectories,
      workspaces,
      settingsNavigation,
      locale,
    })[name],
  remote: {
    pluginManager: { listBundles: async () => ({ ok: true, value: [{ name: 'dsh-chubby-whale', displayName: 'Chubby Whale', version: '1.10.3' }] }) },
    commands: {
      list: async () => ({
        ok: true,
        value: [
          { name: 'compact', description: 'Compact the conversation' },
          { name: 'plan', description: 'Enter plan mode', input: { hint: '<message>' } },
        ],
      }),
      execute: async (_sessionId, line) => { calls.executed.push(line); return { ok: true } },
    },
    skills: { list: async () => ({ ok: true, value: { skills: [{ name: 'office', description: 'Office documents' }] } }) },
  },
  pluginNavigation: {
    openBundle: (name) => { calls.openedBundle = name },
    openItem: (id) => { calls.openedItem = id },
    openList: () => {},
  },
  sessions: {
    list: {
      getSnapshot: () => ({
        byId: {
          s1: { id: 's1', title: 'Test session', retainedBy: { mainView: 1 }, updatedAt: 10, cwd: 'C:\\work\\alpha' },
          s2: { id: 's2', title: 'Budget review', retainedBy: {}, updatedAt: 20, cwd: 'C:\\work\\alpha\\extra' },
          s3: { id: 's3', title: 'Archived talk', retainedBy: {}, updatedAt: 30, cwd: 'C:\\work\\alpha' },
        },
      }),
      subscribe: () => () => {},
    },
    async *searchStream(request) {
      calls.searches.push({
        query: request.query,
        archived: request.archived,
        continuation: request.continuation === true,
      })
      const query = String(request.query || '').toLowerCase()
      if (query.includes('approved') || query.includes('budget')) {
        await wait(10)
        yield {
          type: 'matches',
          items: [
            {
              sessionId: 's2',
              title: 'Budget review',
              field: 'response',
              snippet: 'The budget is approved',
              highlights: [{ start: 4, end: 10 }],
            },
            {
              sessionId: 's1',
              title: 'Test session',
              field: 'tool-call',
              snippet: 'read budget file',
              highlights: [{ start: 5, end: 11 }],
            },
          ],
        }
      }
      if (query === 'indexing') {
        yield {
          type: 'done',
          hasMore: false,
          available: true,
          complete: false,
          progress: { state: 'indexing' },
        }
        return
      }
      yield { type: 'done', hasMore: false, available: true, complete: true }
    },
  },
  shortcuts: {
    catalog: { getSnapshot: () => [{ id: 'app.terminal', label: 'New terminal', aliases: ['terminal'], keys: [] }], subscribe: () => () => {} },
    register: (spec) => { calls.shortcut = spec; return () => {} },
    invoke: (id) => { calls.invoked = id },
  },
  slots: {
    inject: (_name, fn) => { fn() },
    register: (options) => { calls.slots = calls.slots || []; calls.slots.push(options); return () => {} },
  },
  layout: { selectPanel: () => {} },
  uiWorkspace: {
    openSession: (id) => { calls.openedSession = id },
    openWorkspace: (id) => { calls.openedWorkspace = id },
    startSession: () => {},
  },
}

mod.apply(ctx)
assert.equal(calls.shortcut.id, 'kbar.open')
assert.equal(JSON.stringify(calls.shortcut.defaults['desktop:windows']), JSON.stringify({ code: 'KeyP', modifiers: ['primary', 'shift'] }))
assert.equal(calls.shortcut.defaults['web:linux'], undefined, 'web:linux has no admitted default')
assert.ok(calls.slots.some((slot) => slot.name === 'shell.overlay'), 'overlay slot registered')
assert.ok(calls.slots.some((slot) => slot.name === 'sidebar.footer.action'), 'sidebar action registered')

const store = calls.slots.find((slot) => slot.name === 'shell.overlay').inject().kbar
assert.equal(store.getSnapshot().version, pkgVersion, 'palette version matches package.json')
calls.shortcut.resolve({}).run()

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms))
await wait()

const kinds = new Set(store.getSnapshot().rows.map((row) => row.kind))
for (const kind of ['action', 'session', 'command', 'model', 'plugin', 'slash', 'skill', 'workspace', 'auxiliary']) {
  assert.ok(kinds.has(kind), `rows include ${kind}`)
}
assert.ok(
  !store.getSnapshot().rows.some((row) => row.sessionId === 's3'),
  'archived sessions are excluded like the official default search filter',
)

const currentModel = store.getSnapshot().rows.find((row) => row.id === 'model:deepseek:deepseek-flash')
assert.ok(currentModel, 'current model row exists')
assert.ok(currentModel.secondary.includes('当前'), 'current model is marked')

store.setQuery('模型')
assert.equal(store.getSnapshot().rows[0].kind, 'model', 'models outrank auxiliary rows for a generic model query')

store.setQuery('terminal')
assert.equal(store.getSnapshot().rows.map((row) => row.kind).join(','), 'command')
store.run(0)
await wait(40)
assert.equal(calls.invoked, 'app.terminal')

store.open()
await wait()
store.setQuery('/')
const slashKinds = store.getSnapshot().rows.map((row) => row.kind)
assert.ok(slashKinds.length > 0 && slashKinds.every((kind) => kind === 'slash' || kind === 'skill'), 'slash query lists only slash commands and skills')

store.open()
await wait()
store.setQuery('vision toolkit')
const visionRows = store.getSnapshot().rows
assert.ok(visionRows.length > 0, 'multi-word query matches hyphenated title')
assert.equal(visionRows[0].kind, 'plugin')
assert.ok(visionRows[0].title.includes('vision'), 'multi-word query picks the vision plugin')

store.open()
await wait()
store.setQuery('flash')
store.run(0)
await wait(40)
assert.equal(JSON.stringify(calls.selected), JSON.stringify([{ provider: 'deepseek', model: 'deepseek-flash', reasoningEffort: 'max' }]))

store.open()
await wait()
store.setQuery('chubby')
store.run(0)
await wait(40)
assert.equal(calls.openedBundle, 'dsh-chubby-whale')

store.open()
await wait()
store.setQuery('office')
store.run(0)
await wait(40)
assert.equal(JSON.stringify(clipboard), JSON.stringify(['/office']))

store.open()
await wait()
store.setQuery('compact')
store.run(0)
await wait(40)
assert.equal(JSON.stringify(calls.executed), JSON.stringify(['/compact']))

store.open()
await wait()
store.setQuery('plan')
store.run(0)
await wait(40)
assert.equal(JSON.stringify(clipboard), JSON.stringify(['/office', '/plan ']))
assert.equal(JSON.stringify(calls.executed), JSON.stringify(['/compact']))

store.open()
await wait()
store.setQuery('Test session')
store.run(0)
await wait(40)
assert.equal(calls.openedSession, 's1')

store.open()
await wait()
store.setQuery('alpha')
const workspaceRows = store.getSnapshot().rows
const workspaceRow = workspaceRows.find((row) => row.id === 'workspace:ws1')
assert.ok(workspaceRow, 'workspace row exists')
assert.ok(workspaceRow.secondary.includes('C:\\work\\alpha\\extra'), 'workspace lists every folder')
store.run(workspaceRows.indexOf(workspaceRow))
await wait(40)
assert.equal(calls.openedWorkspace, 'ws1')

store.open()
await wait()
store.setQuery('extra')
assert.ok(
  store.getSnapshot().rows.some((row) => row.kind === 'session' && row.sessionId === 's2'),
  'sessions are searchable by workspace folder',
)

store.open()
await wait()
store.setQuery('approved')
await wait(260)
const contentRows = store.getSnapshot().rows
assert.equal(contentRows[0].kind, 'content')
assert.equal(contentRows[0].sessionId, 's2')
assert.equal(contentRows[0].snippet, 'The budget is approved')
assert.deepEqual(contentRows[0].highlights, [{ start: 4, end: 10 }])
assert.equal(contentRows[0].field, 'response')
const approvedSearch = calls.searches.find((entry) => entry.query === 'approved')
assert.ok(approvedSearch, 'searchStream was called')
assert.equal(approvedSearch.archived, 'exclude')
store.run(0)
await wait(40)
assert.equal(calls.openedSession, 's2')

store.open()
await wait()
store.setQuery('budget')
await wait(260)
const budgetRows = store.getSnapshot().rows
assert.equal(
  budgetRows.filter((row) => row.kind === 'session' && row.sessionId === 's2').length,
  1,
  'title-matched session appears once',
)
assert.equal(
  budgetRows.filter((row) => row.kind === 'content' && row.sessionId === 's2').length,
  0,
  'content hit deduplicated against title match',
)
const toolContent = budgetRows.find((row) => row.kind === 'content' && row.sessionId === 's1')
assert.ok(toolContent, 'content hit without a title match stays')
assert.equal(toolContent.field, 'tool-call')

store.open()
await wait()
store.setQuery('共用默认')
let auxiliaryRows = store.getSnapshot().rows
assert.equal(auxiliaryRows[0].id, 'action:auxiliary-models')
assert.equal(auxiliaryRows[0].title, '辅助模型 · 共用默认')
store.run(0)
await wait(40)
assert.equal(JSON.stringify(calls.settingsTargets), JSON.stringify([{ section: 'models' }]))

store.open()
await wait()
store.setQuery('会话标题')
auxiliaryRows = store.getSnapshot().rows
assert.ok(auxiliaryRows.some((row) => row.kind === 'auxiliary' && row.id === 'auxiliary:session-title'))
assert.equal(auxiliaryRows[0].kind, 'auxiliary')
store.run(0)
await wait(40)
assert.equal(calls.openedItem, 'auxiliary-model:session-title')

store.open()
await wait()
store.setQuery('翻译')
auxiliaryRows = store.getSnapshot().rows
const translationRow = auxiliaryRows.find((row) => row.id === 'auxiliary:translation')
assert.ok(translationRow, 'translation auxiliary task row exists')
store.run(auxiliaryRows.indexOf(translationRow))
await wait(40)
assert.equal(calls.openedBundle, '@deepseek-ai/dsh-experimental-translator')

store.open()
await wait()
store.setQuery('indexing')
await wait(220)
let indexedState = store.getSnapshot()
assert.equal(indexedState.searching, false)
assert.equal(indexedState.indexing, true, 'an incomplete index shows the indexing state between retries')
store.close()
indexedState = store.getSnapshot()
assert.equal(indexedState.indexing, false, 'closing clears the indexing state')

const conflictingCtx = {
  ...ctx,
  shortcuts: {
    ...ctx.shortcuts,
    register: () => {
      throw new Error('Conflicting shortcut defaults: kbar.open')
    },
  },
}
let conflictError
try {
  mod.apply(conflictingCtx)
} catch (error) {
  conflictError = error
}
assert.equal(conflictError, undefined, 'shortcut conflicts do not fail activation: ' + (conflictError && conflictError.message))

console.log('kbar smoke test passed')
