// Keep SDK acquisition out of Gradle's app-build result (#952). sdkmanager
// owns archive verification; this wrapper records its decision and checks the
// installed toolchain, not merely the installer's sometimes-successful exit.
import { spawn } from 'node:child_process'
import {
  accessSync,
  appendFileSync,
  closeSync,
  constants,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  renameSync,
  statfsSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'

export function ndkVersion(project) {
  const source = readFileSync(path.join(project, 'build.gradle'), 'utf8')
  const versions = [...source.matchAll(/^\s*ndkVersion\s*=\s*"(\d+\.\d+\.\d+)"\s*$/gm)]
  if (versions.length === 1) return versions[0][1]
  // An Expo project pins none: its root plugin takes the one in the version
  // catalog of the React Native the app installed. Apps here are on different
  // React Natives, so another app's version is an NDK this build never opens.
  if (versions.length === 0 && /^apply plugin: "expo-root-project"\s*$/m.test(source)) {
    const require = createRequire(path.resolve(project, '../package.json'))
    const catalog = path.join(
      path.dirname(require.resolve('react-native/package.json')),
      'gradle/libs.versions.toml',
    )
    const version = readFileSync(catalog, 'utf8').match(
      /^ndkVersion\s*=\s*"(\d+\.\d+\.\d+)"\s*$/m,
    )?.[1]
    if (!version) throw new Error(`Expected one ndkVersion in ${catalog}`)
    return version
  }
  throw new Error('Expected one pinned ndkVersion in build.gradle')
}

export function validateNdk(directory, version) {
  const revision = readFileSync(path.join(directory, 'source.properties'), 'utf8').match(
    /^Pkg\.Revision\s*=\s*(\S+)\s*$/m,
  )?.[1]
  if (revision !== version) throw new Error(`NDK revision ${revision} does not match ${version}`)
  for (const file of ['ndk-build', 'toolchains/llvm/prebuilt/linux-x86_64/bin/clang']) {
    accessSync(path.join(directory, file), constants.X_OK)
  }
  accessSync(
    path.join(directory, 'toolchains/llvm/prebuilt/linux-x86_64/sysroot/usr/include/stdlib.h'),
  )
}

// Deliberately not a generic network/build retry. Licenses, missing packages,
// permissions, timeouts and arbitrary failures stop on their first attempt.
export function isArchiveFailure(result) {
  return (
    !result.error &&
    !result.signal &&
    !/No space left on device|Permission denied|licenses?.*(?:not accepted|not been accepted)|Failed to find package/i.test(
      result.log,
    ) &&
    /(?:Archive is not a ZIP archive|Error reading Zip content from a SeekableByteChannel)/i.test(
      result.log,
    )
  )
}

export function runInstaller(command, args, { env, logFile, timeout = 600_000 }) {
  return new Promise((resolve) => {
    let log = ''
    let error
    writeFileSync(logFile, '')
    const child = spawn(command, args, {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout,
      killSignal: 'SIGKILL',
    })
    const record = (chunk) => {
      appendFileSync(logFile, chunk)
      log += chunk.toString()
      process.stdout.write(chunk)
    }
    child.stdout.on('data', record)
    child.stderr.on('data', record)
    child.on('error', (cause) => {
      error = cause.message
    })
    child.on('close', (code, signal) => {
      resolve({ code, signal, error, log })
    })
  })
}

function filesystemFacts(directory) {
  try {
    const disk = statfsSync(directory)
    return { availableBytes: disk.bavail * disk.bsize }
  } catch (error) {
    return { error: error.message }
  }
}

function directoryFacts(directory, depth = 2, budget = { remaining: 50 }) {
  try {
    return {
      directory,
      entries: readdirSync(directory)
        .slice(0, budget.remaining)
        .flatMap((name) => {
          if (budget.remaining <= 0) return []
          budget.remaining--
          const file = path.join(directory, name)
          const stat = lstatSync(file)
          const entry = { name, bytes: stat.size, directory: stat.isDirectory() }
          if (stat.isDirectory() && depth > 0 && budget.remaining > 0) {
            entry.children = directoryFacts(file, depth - 1, budget)
          } else if (stat.isFile() && /\.(zip|tmp)$/.test(name)) {
            // Keep a small magic/header sample, not a gigabyte-sized archive.
            const fd = openSync(file, 'r')
            try {
              const prefix = Buffer.alloc(64)
              entry.prefixHex = prefix.subarray(0, readSync(fd, prefix, 0, 64, 0)).toString('hex')
            } finally {
              closeSync(fd)
            }
          }
          return [entry]
        }),
    }
  } catch (error) {
    return { directory, error: error.message }
  }
}

export async function prepareAndroidNdk({
  project,
  sdkRoot,
  output,
  env = process.env,
  toolSdkRoot = env.ANDROID_HOME ?? env.ANDROID_SDK_ROOT,
  temporaryRoot = env.RUNNER_TEMP ?? tmpdir(),
  install = runInstaller,
  warn = (message) => console.warn(`::warning::${message}`),
}) {
  sdkRoot = path.resolve(sdkRoot)
  output = path.resolve(output)
  mkdirSync(output, { recursive: true })
  const report = { passed: false, driverCommit: env.GITHUB_SHA, attempts: [] }
  const save = () =>
    writeFileSync(path.join(output, 'result.json'), `${JSON.stringify(report, null, 2)}\n`)
  try {
    const version = ndkVersion(project)
    report.version = version
    report.sdkRoot = sdkRoot
    mkdirSync(sdkRoot, { recursive: true })
    const target = path.join(sdkRoot, 'ndk', version)
    if (existsSync(target)) {
      // Never delete or overwrite a runner's existing toolchain, even a broken
      // one. Incomplete preinstalls are actionable failures, not cache hits.
      validateNdk(target, version)
      report.reused = true
    } else {
      report.reused = false
      const command = path.join(toolSdkRoot, 'cmdline-tools/latest/bin/sdkmanager')
      for (let number = 1; number <= 2; number++) {
        // Separate SDK roots AND user caches prevent reusing a corrupt first
        // download. Only this exact mkdtemp directory belongs to this attempt;
        // preserve it for investigation rather than deleting shared SDK data.
        const stage = mkdtempSync(path.join(temporaryRoot, 'hozo-ndk-'))
        const userHome = path.join(stage, 'user-home')
        mkdirSync(userHome)
        const licenses = path.join(toolSdkRoot, 'licenses')
        if (existsSync(licenses))
          cpSync(licenses, path.join(stage, 'licenses'), { recursive: true })
        const args = [`--sdk_root=${stage}`, '--verbose', '--install', `ndk;${version}`]
        const attempt = {
          number,
          stage,
          command,
          args,
          startedAt: new Date().toISOString(),
          diskBefore: filesystemFacts(stage),
        }
        report.attempts.push(attempt)
        save()
        const result = await install(command, args, {
          env: { ...env, ANDROID_USER_HOME: userHome },
          logFile: path.join(output, `attempt-${number}.log`),
        })
        Object.assign(attempt, {
          code: result.code,
          signal: result.signal,
          error: result.error,
          finishedAt: new Date().toISOString(),
          diskAfter: filesystemFacts(stage),
          directories: ['.temp', 'ndk', 'user-home/cache'].map((dir) =>
            directoryFacts(path.join(stage, dir)),
          ),
        })
        const stagedNdk = path.join(stage, 'ndk', version)
        let validationError
        try {
          validateNdk(stagedNdk, version)
        } catch (error) {
          validationError = error.message
        }
        attempt.validationError = validationError
        // Some SDK tool failures print warnings yet exit zero. Both the exit
        // AND installed payload must pass; an archive warning cannot be success.
        if (
          result.code === 0 &&
          !result.error &&
          !result.signal &&
          !isArchiveFailure(result) &&
          !validationError
        ) {
          mkdirSync(path.dirname(target), { recursive: true })
          if (existsSync(target))
            throw new Error(`NDK target appeared during preparation: ${target}`)
          try {
            renameSync(stagedNdk, target)
          } catch (error) {
            if (error.code !== 'EXDEV') throw error
            cpSync(stagedNdk, target, {
              recursive: true,
              force: false,
              errorOnExist: true,
              verbatimSymlinks: true,
            })
          }
          validateNdk(target, version)
          attempt.passed = true
          break
        }
        attempt.passed = false
        attempt.archiveFailure = isArchiveFailure(result)
        save()
        if (number === 1 && attempt.archiveFailure) {
          warn(
            'NDK archive preparation failed; retrying acquisition once with a fresh SDK/cache. First log retained (#952).',
          )
          continue
        }
        throw new Error(
          `NDK acquisition failed on attempt ${number}: ${result.error ?? result.signal ?? validationError ?? `exit ${result.code}`}`,
        )
      }
    }
    report.passed = true
    return report
  } catch (error) {
    report.error = error.message
    throw error
  } finally {
    save()
  }
}

if (import.meta.filename === process.argv[1]) {
  const { values } = parseArgs({
    options: {
      project: { type: 'string' },
      'sdk-root': { type: 'string' },
      output: { type: 'string', default: 'artifacts/android-ndk' },
    },
  })
  // No default: a workflow that forgot to name its app prepared another app's.
  if (!values.project) throw new Error('Name the Android project to prepare for with --project')
  const env = process.env
  const toolSdkRoot = env.ANDROID_HOME ?? env.ANDROID_SDK_ROOT
  if (process.platform !== 'linux' || !toolSdkRoot) {
    throw new Error('NDK preparation requires Linux and ANDROID_HOME or ANDROID_SDK_ROOT')
  }
  await prepareAndroidNdk({
    project: values.project,
    sdkRoot: values['sdk-root'] ?? toolSdkRoot,
    output: values.output,
    toolSdkRoot,
  })
}
