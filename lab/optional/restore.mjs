// Extract the exact repository copy, including the local routing files.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const commit = '5e2e0eb94ad4a70dcff7d41d6eb918e01163e832'
const tree = 'b28a8f2a1f8c5f5d914085159c9ec4bfc0d523e9'
const source = commit + ':collections/matt-pocock-skills'
const git = (...args) => execFileSync('git', ['--no-replace-objects', ...args], {
  cwd: new URL('../../', import.meta.url), maxBuffer: 8 * 1024 * 1024,
  stdio: ['ignore', 'pipe', 'pipe']
})

function restore(destination) {
  let found
  try {
    found = git('rev-parse', '--verify', source).toString().trim()
  } catch {
    throw Error('Missing Git history. Fetch commit ' + commit + ' from the Skills repository and retry.')
  }
  if (found !== tree) throw Error('Unexpected collection tree. No files written.')
  const archive = git('archive', '--format=tar', tree)
  mkdirSync(destination) // Deliberately refuse existing directories and symlinks.
  try {
    execFileSync('tar', ['-xf', '-'], { cwd: destination, input: archive })
  } catch (error) {
    rmSync(destination, { recursive: true, force: true })
    throw error
  }
  console.log('Restored ' + source + ' to ' + destination)
}

try {
  if (process.argv.length !== 3 || !process.argv[2]) throw Error('Usage: node lab/optional/restore.mjs NEW_DIRECTORY')
  restore(resolve(process.argv[2]))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
