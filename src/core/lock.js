// A machine-wide browser lock (`--lock <file>`, TOURWRIGHT_BROWSER_LOCK) with a number of slots (`--slots`,
// TOURWRIGHT_BROWSER_SLOTS; default 1). Held from the moment a browser starts until it closes, so renders, explore
// and workers on one machine (from one person or several) take turns: never more than `slots` browsers at once.
// Slot 1 is the file itself; slot n is <file>.<n>.
//
// On Linux with `flock` the lock is a flock(2) on the file: the same lock a shell script takes with
// `flock <file> …`, so Tourwright and the machine's other tools respect each other. Elsewhere it is a file
// created exclusively next to it (<file>.tourwright) holding the owner's pid; a lock left by a process that
// died is taken over.
import { spawn } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeSync } from 'node:fs'
import { dirname } from 'node:path'
import { createInterface } from 'node:readline'
import { log, sleep, which } from './util.js'

// Prints "locked" once flock holds the lock, then holds it until its stdin closes
const HOLDER = "process.stdout.write('locked\\n'); process.stdin.resume(); process.stdin.on('end', () => process.exit(0))"

// flock exits with this code when --nonblock finds the lock taken
const BUSY = 75

/** Resolves with the release function, or null when `nonblock` finds the slot taken */
const withFlock = (flock, file, waiting, nonblock = false) =>
  new Promise((resolve, reject) => {
    const args = ['--exclusive', ...(nonblock ? ['--nonblock', '--conflict-exit-code', String(BUSY)] : []), file, process.execPath, '-e', HOLDER]
    const child = spawn(flock, args, { stdio: ['pipe', 'pipe', 'inherit'] })
    const timer = nonblock ? undefined : setTimeout(waiting, 2000)
    const kill = () => child.kill()
    const release = () => {
      process.removeListener('exit', kill)
      child.stdin.end()
    }
    process.once('exit', kill)
    child.on('error', error => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('exit', code => {
      clearTimeout(timer)
      process.removeListener('exit', kill)
      if (nonblock && code === BUSY) resolve(null)
      else reject(new Error(`flock ${file} stopped (${code})`))
    })
    createInterface({ input: child.stdout }).once('line', () => {
      clearTimeout(timer)
      child.removeAllListeners('exit')
      // While held it must not keep Node running on its own
      child.unref()
      resolve(release)
    })
  })

const alive = pid => {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

// A lock file with no pid yet is being written by its new owner; only an old one was left by a process that died
const UNWRITTEN_STALE_MS = 10_000

// The pid in the lock file; 0 when it holds none yet; null when it is gone
const ownerOf = path => {
  try {
    return Number(readFileSync(path, 'utf8').trim() || 0)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const ageOf = path => {
  try {
    return Date.now() - statSync(path).mtimeMs
  } catch {
    return 0
  }
}

/**
 * Takes away a lock left by a process that died. Two waiters may find the same dead owner: they take turns on a
 * second file, and each looks again before removing, so neither removes the lock the other has just taken.
 */
const takeOver = (path, dead) => {
  const turn = `${path}.takeover`
  try {
    closeSync(openSync(turn, 'wx'))
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    // A waiter that died in the middle of a takeover
    if (ageOf(turn) > UNWRITTEN_STALE_MS) rmSync(turn, { force: true })
    return
  }
  try {
    if (ownerOf(path) === dead) rmSync(path, { force: true })
  } finally {
    rmSync(turn, { force: true })
  }
}

/**
 * One try at the lock file: the release function, null when a live process holds it, or 'again' when it was
 * just freed or taken over (look again at once).
 */
const tryLockFile = path => {
  try {
    const fd = openSync(path, 'wx')
    writeSync(fd, String(process.pid))
    closeSync(fd)
    let released = false
    const release = () => {
      if (released) return
      released = true
      rmSync(path, { force: true })
    }
    process.once('exit', release)
    return release
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const owner = ownerOf(path)
    // Released between the two looks: try again at once
    if (owner === null) return 'again'
    if (owner ? !alive(owner) : ageOf(path) > UNWRITTEN_STALE_MS) {
      takeOver(path, owner)
      return 'again'
    }
    return null
  }
}

const slotFile = (file, n) => (n === 0 ? file : `${file}.${n + 1}`)

/** Every slot tried once, in order: the release function of the first free one, or null */
const freeSlot = async (file, slots, flock) => {
  for (let n = 0; n < slots; n++) {
    if (flock) {
      const release = await withFlock(flock, slotFile(file, n), () => {}, true)
      if (release) return release
      continue
    }
    const path = `${slotFile(file, n)}.tourwright`
    let got = tryLockFile(path)
    for (let tries = 0; got === 'again' && tries < 5; tries++) {
      await sleep(50)
      got = tryLockFile(path)
    }
    if (typeof got === 'function') return got
  }
  return null
}

/**
 * Waits for a free slot of the lock and returns the function that releases it.
 * @param {string} file
 * @param {number} [slots] browsers allowed at once on this machine
 * @returns {Promise<() => void>}
 */
export const acquireLock = async (file, slots = 1) => {
  mkdirSync(dirname(file), { recursive: true })
  const flock = process.platform === 'linux' ? which('flock') : null
  const count = Math.max(1, Math.floor(slots))
  const what = count > 1 ? `all ${count} browser slots of ${file} are taken` : `another browser holds the lock ${file}`
  const waiting = () => log.info(`waiting for the browser lock: ${what}`)
  // One slot: wait in line (flock queues the waiters itself)
  if (count === 1 && flock) return withFlock(flock, file, waiting)
  let warned = false
  for (;;) {
    const release = await freeSlot(file, count, flock)
    if (release) return release
    if (!warned) {
      warned = true
      waiting()
    }
    await sleep(1000)
  }
}
