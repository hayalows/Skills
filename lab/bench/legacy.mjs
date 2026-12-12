// Run the historical planner and inventory in an isolated filesystem tree.
// GIT_DIR gives the original tests a valid local revision for structured fixtures.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const revision = readFileSync(new URL('BASE', import.meta.url), 'utf8').trim()
assert.equal(revision, '06c98a0959662ed4c60ec212318b8754cef5a2fe')

export async function snapshot() {
  const cwd = mkdtempSync(join(tmpdir(), 'craft-control-'))
  try {
    const git = (...args) => execFileSync('git', args, {
      cwd: new URL('../../', import.meta.url), maxBuffer: 128 * 1024 ** 2
    })
    const env = { ...process.env, GIT_DIR: git('rev-parse', '--absolute-git-dir').toString().trim() }
    execFileSync('tar', ['-xf', '-'], { cwd, input: git('archive', revision) })
    const run = (...args) => execFileSync(process.execPath, args, { cwd, env, encoding: 'utf8' })
    const scripts = 'master-craft/scripts/'
    const inventory = JSON.parse(run(scripts + 'inventory.mjs', '--local', '--json'))
    assert.equal(inventory.skills.length, 81)
    const control = run('master-craft/tests/plan.e2e.mjs').trim()
    const sizes = Object.fromEntries(inventory.skills.map(s => [s.path, statSync(join(cwd, s.path)).size]))
    const cases = readFileSync(join(cwd, 'master-craft/tests/plan-cases.tsv'), 'utf8')
      .trim().split('\n').filter(line => !line.startsWith('#'))
    const { plan } = await import(pathToFileURL(join(cwd, scripts, 'plan.mjs')))
    const flags = ['substantial','productDesign','measureProduct','validateModel','hostedBuild','releaseAuthorized','freshnessRequired']
    const selected = cases.map(line => {
      const [, mode, host, raw, names] = line.split('|').map(v => v.trim())
      const active = raw.split(',')
      const specialists = names === '-' ? [] : names.split(',').map(name => inventory.skills.find(s => s.name === name).path)
      const intent = { mode, host, specialists, ...Object.fromEntries(flags.map(f => [f,active.includes(f)])),
        releaseToolAvailable: !active.includes('no-tool'), explicitSkills: active.includes('explicit') ? specialists : [] }
      const source = active.includes('offline') ? inventory : { ...inventory, revision, verified_latest:true, source:'git-origin-main' }
      return plan(intent, source).skills
    })
    const master = sizes['master-craft/SKILL.md']
    const bytes = selected.map(row => row.reduce((n, path) => n + sizes[path], master))
    return { summary: { revision, control, master, cases:cases.length,
      meanEntryBytes: Math.round(bytes.reduce((a,b) => a+b) / bytes.length),
      meanSkills: +(selected.flat().length / cases.length).toFixed(2) },
      skills: inventory.skills.map(s => ({ ...s, bytes:sizes[s.path] })) }
  } finally {
    rmSync(cwd, { recursive:true, force:true })
  }
}
