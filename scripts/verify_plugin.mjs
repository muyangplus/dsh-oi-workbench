#!/usr/bin/env node
/**
 * Standalone verification harness for @muyangplus/algohone.
 *
 * Runs without booting DSH: it imports the built host bundle, exercises the
 * HTTP/service layer against the in-repo example problem, checks the browser
 * bundle's module-table contract, and re-validates the DSH compatibility gate
 * the DSH launcher applies before it loads a plugin.
 *
 * Usage:
 *   node scripts/verify_plugin.mjs [--runtime 0.3.0-rc.4] [--skip-slow]
 *
 * Exits non-zero on the first failed group, after printing every check.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Script } from 'node:vm'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Baseline specifiers the DSH Web shell seeds into `staticModules`. */
const CLIENT_BASELINE = new Set([
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
  '@tanstack/react-virtual',
  'zod',
])

const results = []
let failures = 0

function check(name, fn) {
  try {
    const detail = fn()
    results.push({ name, ok: true, detail })
    console.log(`PASS  ${name}${detail === undefined ? '' : ` — ${detail}`}`)
  } catch (error) {
    failures += 1
    results.push({ name, ok: false, detail: String(error?.message ?? error) })
    console.log(`FAIL  ${name} — ${error?.message ?? error}`)
  }
}

async function checkAsync(name, fn) {
  try {
    const detail = await fn()
    results.push({ name, ok: true, detail })
    console.log(`PASS  ${name}${detail === undefined ? '' : ` — ${detail}`}`)
  } catch (error) {
    failures += 1
    results.push({ name, ok: false, detail: String(error?.message ?? error) })
    console.log(`FAIL  ${name} — ${error?.message ?? error}`)
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

/** Compare two SemVer versions including prerelease identifiers (subset rule). */
function compareVersions(a, b) {
  const parse = value => {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim())
    if (match === null) throw new Error(`not a semantic version: ${value}`)
    return { core: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4]?.split('.') ?? [] }
  }
  const left = parse(a)
  const right = parse(b)
  for (let index = 0; index < 3; index += 1) {
    if (left.core[index] !== right.core[index]) return left.core[index] - right.core[index]
  }
  if (left.pre.length === 0 && right.pre.length === 0) return 0
  if (left.pre.length === 0) return 1
  if (right.pre.length === 0) return -1
  const length = Math.max(left.pre.length, right.pre.length)
  for (let index = 0; index < length; index += 1) {
    const l = left.pre[index]
    const r = right.pre[index]
    if (l === undefined) return -1
    if (r === undefined) return 1
    const ln = /^\d+$/.test(l) ? Number(l) : undefined
    const rn = /^\d+$/.test(r) ? Number(r) : undefined
    if (ln !== undefined && rn !== undefined) {
      if (ln !== rn) return ln - rn
    } else if (ln !== undefined) {
      return -1
    } else if (rn !== undefined) {
      return 1
    } else if (l !== r) {
      return l < r ? -1 : 1
    }
  }
  return 0
}

/** Minimal `>=` / `^` / `~` / exact range evaluation used by `dsh.engines.dsh`. */
function satisfiesRange(version, range) {
  const text = range.trim()
  const alternatives = text.split('||').map(part => part.trim())
  return alternatives.some(alternative => {
    const comparators = alternative.split(/\s+/).filter(Boolean)
    return comparators.every(comparator => satisfiesComparator(version, comparator))
  })
}

function satisfiesComparator(version, comparator) {
  const match = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(comparator)
  if (match === null) throw new Error(`unsupported range comparator: ${comparator}`)
  const operator = match[1] ?? '='
  const target = match[2]
  const cmp = compareVersions(version, target)
  switch (operator) {
    case '>=': return cmp >= 0
    case '>': return cmp > 0
    case '<=': return cmp <= 0
    case '<': return cmp < 0
    case '=': return cmp === 0
    case '^': {
      if (cmp < 0) return false
      const base = target.split('-')[0].split('.').map(Number)
      const upper = base[0] > 0
        ? `${base[0] + 1}.0.0`
        : base[1] > 0
          ? `0.${base[1] + 1}.0`
          : `0.0.${base[2] + 1}`
      return compareVersions(version, upper) < 0
    }
    case '~': {
      if (cmp < 0) return false
      const base = target.split('-')[0].split('.').map(Number)
      return compareVersions(version, `${base[0]}.${base[1] + 1}.0`) < 0
    }
    default:
      throw new Error(`unsupported range operator: ${operator}`)
  }
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function runtimeVersion() {
  const index = process.argv.indexOf('--runtime')
  if (index >= 0 && process.argv[index + 1] !== undefined) return process.argv[index + 1]
  if (process.env.DSH_RUNTIME_VERSION) return process.env.DSH_RUNTIME_VERSION
  try {
    const text = execFileSync('dsh', ['--version'], { encoding: 'utf8', timeout: 30_000, shell: true })
    const match = /\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/.exec(text)
    if (match !== null) return match[0]
  } catch {
    /* fall through */
  }
  return readJson(join(ROOT, 'node_modules', '@deepseek-ai', 'dsh-app-boot', 'package.json')).version
}

const pkg = readJson(join(ROOT, 'package.json'))
const runtime = runtimeVersion()
const slow = !process.argv.includes('--skip-slow')

console.log(`\n=== algohone ${pkg.version} verification (DSH ${runtime}) ===\n`)

// ── 1. Manifest + compatibility gate ────────────────────────────────────────
check('manifest name/version/main/exports', () => {
  assert(pkg.name === '@muyangplus/algohone', `unexpected name ${pkg.name}`)
  assert(/^\d+\.\d+\.\d+/.test(pkg.version), `unexpected version ${pkg.version}`)
  assert(pkg.main === './lib/index.js', `unexpected main ${pkg.main}`)
  assert(pkg.exports?.['./client']?.default === './lib/client.js', 'client export missing')
  return `${pkg.name}@${pkg.version}`
})

check('compatibility gate: dsh.engines.dsh accepts runtime', () => {
  const range = pkg.dsh?.engines?.dsh
  assert(typeof range === 'string' && range.trim() !== '', 'dsh.engines.dsh is required by DSH 0.2.1')
  assert(satisfiesRange(runtime, range), `dsh.engines.dsh "${range}" does not accept ${runtime}`)
  return `${range} ⊇ ${runtime}`
})

// Versions the panel was actually opened on; keep in step with version-records/VERSION.md.
const TESTED_DSH = [
  '0.1.5-rc.3', '0.1.7-rc.2', '0.2.0-rc.2', '0.2.1-alpha.5', '0.2.1-rc.1', '0.2.1-rc.2',
  '0.2.1-rc.5', '0.2.2-rc.5', '0.2.3-alpha.4', '0.3.0-rc.4',
]

check('compatibility gate: accepts every tested DSH version', () => {
  const range = pkg.dsh.engines.dsh
  const refused = TESTED_DSH.filter(version => !satisfiesRange(version, range))
  assert(refused.length === 0, `dsh.engines.dsh "${range}" refuses ${refused.join(', ')}`)
  // npm never matches a prerelease of another x.y.z against a plain range, and
  // DSH only ships prereleases, so any range but "*" makes npm fail with ERESOLVE.
  const peer = pkg.peerDependencies?.['@deepseek-ai/dsh']
  assert(peer === undefined || peer === '*', `peer @deepseek-ai/dsh must be "*", got "${peer}"`)
  return `${TESTED_DSH.length} versions`
})

check('compatibility gate: no stale @deepseek-ai/dsh-* peers', () => {
  // An own engines.dsh decides alone, but a stale peer range would still bite
  // any launcher that reads peers directly.
  const stale = Object.entries(pkg.peerDependencies ?? {})
    .filter(([name]) => name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-'))
    .filter(([name, range]) => name !== '@deepseek-ai/dsh' && !satisfiesRange(runtime, range))
  assert(stale.length === 0, `stale peer requirements: ${JSON.stringify(Object.fromEntries(stale))}`)
  return 'ok'
})

check('bundle patch inserts only the plugin row', () => {
  const patch = readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8')
  assert(!patch.includes('dsh-skill-filesystem'), 'skill-filesystem patch is obsolete in 0.2.1')
  assert(patch.includes("'@muyangplus/algohone'"), 'plugin row missing from patch')
  return 'ok'
})

check('client declaration targets the web platform', () => {
  assert(pkg.dsh?.client?.platform === 'web', 'dsh.client.platform must be web')
  const inject = pkg.dsh?.client?.inject ?? []
  assert(Array.isArray(inject) && inject.length === 0, 'baseline modules must not be declared as client inject rows')
  return 'web'
})

// ── 2. Host bundle ─────────────────────────────────────────────────────────
const hostPath = join(ROOT, 'lib', 'index.js')
let hostModule
await checkAsync('host bundle imports and exports plugin entry', async () => {
  assert(existsSync(hostPath), `missing ${hostPath}; run npm run build:all`)
  hostModule = await import(pathToFileURL(hostPath).href)
  assert(hostModule.name === 'algohone', `unexpected plugin name ${hostModule.name}`)
  assert(typeof hostModule.apply === 'function', 'apply() is not a function')
  assert(hostModule.Config !== undefined, 'Config schema is missing')
  const inject = hostModule.inject ?? []
  for (const service of ['webServer', 'tools', 'skills']) {
    assert(inject.includes(service), `inject is missing "${service}"`)
  }
  return `inject=[${inject.join(', ')}]`
})

// ── 3. Plugin wiring against a mock Cordis context ─────────────────────────
await checkAsync('apply() wires routes, the skill provider, and the status tool', async () => {
  assert(hostModule !== undefined, 'host bundle did not import')
  const registered = { routes: [], tools: [], providers: 0, effects: 0 }
  const ctx = {
    webServer: { register: route => { registered.routes.push(route); return () => {} } },
    tools: { register: definition => { registered.tools.push(definition); return () => {} } },
    skills: { registerProvider: (factory) => { registered.providers += 1; factory(); return () => {} } },
    effect: (install) => { registered.effects += 1; return install() },
  }
  const config = hostModule.Config({ rootDir: join(ROOT, 'skills', 'algohone', 'examples') })
  hostModule.apply(ctx, config)
  assert(registered.routes.length >= 2, `expected at least 2 API routes, got ${registered.routes.length}`)
  const paths = registered.routes.map(route => route.path)
  for (const expected of ['/algohone/api/state', '/algohone/api/problems', '/algohone/api/action']) {
    assert(paths.includes(expected), `route ${expected} is not registered (got ${paths.join(', ')})`)
  }
  const tools = registered.tools.map((tool) => tool.name).join(', ')
  assert(tools === 'algohone_status, algohone_inbox_done, algohone_propose', `unexpected tools ${tools}`)
  assert(registered.providers === 1, `expected one skill provider, got ${registered.providers}`)
  return `${paths.length} routes, ${registered.tools.length} tools, 1 provider`
})

// ── 4. Skill provider ──────────────────────────────────────────────────────
await checkAsync('skill provider serves algohone', async () => {
  const skillPath = join(ROOT, 'lib', 'skill.js')
  assert(existsSync(skillPath), `missing ${skillPath}`)
  const module = await import(pathToFileURL(skillPath).href)
  const factories = []
  const ctx = { skills: { registerProvider: factory => { factories.push(factory); return () => {} } } }
  module.registerWorkbenchSkill(ctx)
  assert(factories.length === 1, `expected one provider registration, got ${factories.length}`)
  const provider = factories[0]()
  const listed = await provider.list({})
  const candidates = Array.isArray(listed) ? listed : listed.candidates
  const candidate = candidates.find(item => item.name === 'algohone')
  assert(candidate !== undefined, 'algohone is not listed')
  assert(typeof candidate.description === 'string' && candidate.description.length > 20, 'description missing')
  const definition = await provider.get(candidate, {})
  assert(definition !== undefined && definition.content.includes('# '), 'skill body is empty')
  assert(definition.content.includes('Hydro') && definition.content.includes('HOJ'), 'skill body lost the OJ workflow')
  return `${definition.content.length} chars, source=${candidate.source}`
})

// ── 5. HTTP API over the example problem ───────────────────────────────────
await checkAsync('workbench service scans the example problem', async () => {
  const servicePath = join(ROOT, 'lib', 'api', 'service.js')
  assert(existsSync(servicePath), `missing ${servicePath}`)
  const { WorkbenchService } = await import(pathToFileURL(servicePath).href)
  const home = join(ROOT, '.tmp', 'verify-home')
  rmSync(home, { recursive: true, force: true })
  mkdirSync(home, { recursive: true })
  const root = join(ROOT, 'skills', 'algohone', 'examples')
  const service = new WorkbenchService({ rootDir: root, homeDir: home })
  const state = await service.state()
  assert(state.root === root, `unexpected root ${state.root}`)
  assert(state.problems.some(problem => problem.name === 'demo'), `demo not discovered: ${JSON.stringify(state.problems.map(p => p.name))}`)
  assert(state.skillRegistered === true, 'skillRegistered should be true')
  return `${state.problems.length} problem(s), version ${state.version}`
})

await checkAsync('route layer answers /state and /problems', async () => {
  const routesPath = join(ROOT, 'lib', 'api', 'routes.js')
  assert(existsSync(routesPath), `missing ${routesPath}`)
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib', 'api', 'service.js')).href)
  const { createRoutes } = await import(pathToFileURL(routesPath).href)
  const home = join(ROOT, '.tmp', 'verify-home')
  const service = new WorkbenchService({ rootDir: join(ROOT, 'skills', 'algohone', 'examples'), homeDir: home })
  const routes = createRoutes(service)
  assert(Array.isArray(routes) && routes.length >= 2, `expected routes, got ${JSON.stringify(routes)}`)
  const find = path => routes.find(route => route.path === path)
  const call = async (route, method, body) => {
    const url = new URL(`http://127.0.0.1:3080${route.path}`)
    const req = { method, url: url.pathname + url.search, headers: { 'content-type': 'application/json' }, async *[Symbol.asyncIterator]() {
      if (body !== undefined) yield Buffer.from(JSON.stringify(body), 'utf8')
    } }
    let status = 200
    let payload = ''
    const res = {
      setHeader() {},
      writeHead(code) { status = code },
      end(text) { if (text !== undefined) payload += String(text) },
      write(text) { payload += String(text) },
      once() {},
      on() {},
    }
    await route.handler(req, res)
    return { status, json: payload === '' ? undefined : JSON.parse(payload) }
  }
  const stateRoute = find('/algohone/api/state')
  assert(stateRoute !== undefined, '/state route missing')
  const state = await call(stateRoute, 'GET')
  assert(state.status === 200 && state.json.ok === true, `state failed: ${state.status} ${JSON.stringify(state.json)}`)
  const problemsRoute = find('/algohone/api/problems')
  assert(problemsRoute !== undefined, '/problems route missing')
  const problems = await call(problemsRoute, 'GET')
  assert(problems.status === 200 && problems.json.ok === true, `problems failed: ${problems.status}`)
  const actionRoute = find('/algohone/api/action')
  assert(actionRoute !== undefined, '/action route missing')
  const bad = await call(actionRoute, 'POST', { kind: 'nope' })
  assert(bad.status === 400, `invalid action should be 400, got ${bad.status}`)
  return `/state /problems /action`
})

await checkAsync('check action runs tools/check_problem.py on the demo', async () => {
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib', 'api', 'service.js')).href)
  const service = new WorkbenchService({
    rootDir: join(ROOT, 'skills', 'algohone', 'examples'),
    homeDir: join(ROOT, '.tmp', 'verify-home'),
  })
  const dir = join(ROOT, 'skills', 'algohone', 'examples', 'demo')
  const outcome = await service.act({ kind: 'check', dir })
  assert(outcome.ok === true, `check failed: ${outcome.message}`)
  assert(outcome.command !== undefined && outcome.command.exitCode === 0, `check exit ${outcome.command?.exitCode}`)
  return `check OK in ${outcome.command.durationMs}ms`
})

await checkAsync('path escape is refused', async () => {
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib', 'api', 'service.js')).href)
  const service = new WorkbenchService({
    rootDir: join(ROOT, 'skills', 'algohone', 'examples'),
    homeDir: join(ROOT, '.tmp', 'verify-home'),
  })
  let refused = false
  try {
    const outcome = await service.act({ kind: 'check', dir: ROOT })
    refused = outcome.ok === false
  } catch {
    refused = true
  }
  assert(refused, 'a directory outside the workbench root must be refused')
  return 'refused'
})

if (slow) {
  await checkAsync('judge action compiles and runs the demo std', async () => {
    const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib', 'api', 'service.js')).href)
    const service = new WorkbenchService({
      rootDir: join(ROOT, 'skills', 'algohone', 'examples'),
      homeDir: join(ROOT, '.tmp', 'verify-home'),
    })
    const outcome = await service.act({
      kind: 'judge',
      dir: join(ROOT, 'skills', 'algohone', 'examples', 'demo'),
      source: 'std/std.cpp',
      timeLimitMs: 2000,
    })
    assert(outcome.ok === true, `judge failed: ${outcome.message}\n${outcome.command?.stderr ?? ''}`)
    assert(outcome.command !== undefined && outcome.command.exitCode === 0, `judge exit ${outcome.command?.exitCode}`)
    return `judge OK in ${outcome.command.durationMs}ms`
  })
}

// ── 6. Client bundle module-table contract ─────────────────────────────────
const clientPath = join(ROOT, 'lib', 'client.js')
check('client bundle exists and is wrapped for the DSH module loader', () => {
  assert(existsSync(clientPath), `missing ${clientPath}`)
  const text = readFileSync(clientPath, 'utf8')
  assert(text.startsWith('window.__ModuleLoader__.load({'), 'client bundle must start with the module-loader wrapper')
  assert(text.includes("id: '@muyangplus/algohone'") || text.includes('id: "@muyangplus/algohone"'), 'client bundle id mismatch')
  // tsdown 0.22 formats the injected footer across lines and appends a
  // sourceMappingURL comment; compare the code tail, not one exact line.
  assert(text.includes('return module.exports;'), 'client bundle factory does not return its exports')
  const codeTail = text.replace(/^\/\/# sourceMappingURL=.*$/m, '').trimEnd()
  assert(codeTail.endsWith('});'), 'client bundle does not close the module-loader call')
  return `${Math.round(statSync(clientPath).size / 1024)} KiB`
})

check('client bundle only requires baseline modules', () => {
  const text = readFileSync(clientPath, 'utf8')
  const specifiers = [...text.matchAll(/require\("([^"]+)"\)/g)].map(match => match[1])
  const unknown = [...new Set(specifiers.filter(specifier => !CLIENT_BASELINE.has(specifier)))]
  assert(unknown.length === 0, `non-baseline requires: ${unknown.join(', ')}`)
  assert(!specifiers.some(specifier => specifier.startsWith('node:')), 'client bundle requires a Node built-in')
  return `${[...new Set(specifiers)].join(', ')}`
})

check('client bundle parses as JavaScript', () => {
  // Parse with `vm` instead of spawning `node --check`: the DSH file sandbox
  // refuses piped child stdio, and a syntax-only parse needs no subprocess.
  const text = readFileSync(clientPath, 'utf8')
  const script = new Script(text, { filename: clientPath })
  assert(script !== undefined, 'vm.Script rejected the bundle')
  return 'syntax OK'
})

check('client bundle registers the sidebar row and the main panel', () => {
  const text = readFileSync(clientPath, 'utf8')
  assert(text.includes('sidebar.panellist'), 'sidebar.panellist registration missing')
  assert(text.includes("'main'") || text.includes('"main"'), 'main panel registration missing')
  assert(text.includes('算砚'), 'panel label missing')
  return 'slots wired'
})

// ── 7. Package contents ────────────────────────────────────────────────────
check('published file set keeps the skill and the host bundle', () => {
  const files = pkg.files ?? []
  assert(files.includes('lib') && files.includes('cordis.patch.yml') && files.includes('skills'), 'published file set incomplete')
  const skill = join(ROOT, 'skills', 'algohone', 'SKILL.md')
  assert(existsSync(skill), 'SKILL.md missing')
  const frontmatter = readFileSync(skill, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  assert(frontmatter !== null, 'SKILL.md frontmatter is malformed')
  assert(/^name:\s*algohone\s*$/m.test(frontmatter[1]), 'SKILL.md name must be algohone')
  assert(/^description:\s*\S+/m.test(frontmatter[1]), 'SKILL.md description missing')
  return 'skills/algohone/SKILL.md'
})

// ── Summary ────────────────────────────────────────────────────────────────
const passed = results.filter(item => item.ok).length
console.log(`\n=== ${passed}/${results.length} checks passed ===`)
if (failures > 0) {
  console.log('\nFailed checks:')
  for (const item of results.filter(result => !result.ok)) console.log(`  - ${item.name}: ${item.detail}`)
  process.exit(1)
}
