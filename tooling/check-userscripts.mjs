#!/usr/bin/env node
// Gate for every userscript in this repo: the file must parse, its header must
// carry the metadata an installer needs, and its update URLs must point at the
// file's own raw path on `main` — a rename that forgets them silently kills
// auto-update for everyone who installed it.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const REQUIRED = ['name', 'namespace', 'version', 'description', 'author', 'match', 'grant']
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const RAW_PREFIX = 'https://raw.githubusercontent.com/'

function findScripts(dir) {
  const found = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) found.push(...findScripts(full))
    else if (entry.endsWith('.user.js')) found.push(full)
  }
  return found
}

/** `@key value` pairs from the metadata block; locale suffixes are kept as-is. */
function readHeader(source) {
  const block = source.match(/^\/\/ ==UserScript==\r?\n([\s\S]*?)\/\/ ==\/UserScript==/m)
  if (!block) return null

  const meta = new Map()
  for (const line of block[1].split(/\r?\n/)) {
    const hit = line.match(/^\/\/\s*@(\S+)\s+(.*)$/)
    if (!hit) continue
    const [, key, value] = hit
    // @match/@grant repeat: keep every occurrence.
    if (meta.has(key)) meta.set(key, `${meta.get(key)}\n${value.trim()}`)
    else meta.set(key, value.trim())
  }

  return meta
}

function check(file) {
  const source = readFileSync(file, 'utf8')
  const rel = file.slice(ROOT.length).split('\\').join('/')
  const problems = []
  const meta = readHeader(source)

  if (!meta) return [`${rel}: no ==UserScript== metadata block`]

  try {
    new vm.Script(source, { filename: rel })
  } catch (error) {
    problems.push(`${rel}: does not parse — ${error.message}`)
  }

  for (const key of REQUIRED) {
    if (!meta.get(key)) problems.push(`${rel}: missing @${key}`)
  }

  const version = meta.get('version') ?? ''
  if (version && !SEMVER.test(version)) problems.push(`${rel}: @version "${version}" is not semver`)

  const namespace = meta.get('namespace') ?? ''
  if (namespace && !namespace.startsWith('https://github.com/')) {
    problems.push(`${rel}: @namespace should be the repo URL, got "${namespace}"`)
  }

  const update = meta.get('updateURL') ?? ''
  const download = meta.get('downloadURL') ?? ''
  if (update !== download) problems.push(`${rel}: @updateURL and @downloadURL differ`)
  if (!update.startsWith(RAW_PREFIX)) problems.push(`${rel}: @updateURL must be a raw.githubusercontent.com URL`)
  if (!update.endsWith(`/${rel}`)) problems.push(`${rel}: @updateURL must end with "/${rel}"`)

  // A running copy reports its own version; keep it honest.
  const constant = source.match(/const VERSION = '([^']+)'/)
  if (constant && constant[1] !== version) {
    problems.push(`${rel}: VERSION constant "${constant[1]}" != @version "${version}"`)
  }

  // The locale name is what most users see — require it next to the ASCII one.
  if (!meta.get('name:zh-TW')) problems.push(`${rel}: missing @name:zh-TW`)

  return problems
}

const scripts = findScripts(join(ROOT, 'scripts'))
if (!scripts.length) {
  console.error('No .user.js files under scripts/')
  process.exit(1)
}

const problems = scripts.flatMap(check)
for (const file of scripts) {
  const rel = file.slice(ROOT.length).split('\\').join('/')
  console.log(problems.some(p => p.startsWith(rel)) ? `✗ ${rel}` : `✓ ${rel}`)
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(`\nAll ${scripts.length} script(s) OK.`)
