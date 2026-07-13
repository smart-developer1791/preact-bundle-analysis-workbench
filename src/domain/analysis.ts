import type { BundleSnapshot, DuplicateGroup } from './types'

export function bundleMetrics(snapshot: BundleSnapshot) {
  const total = snapshot.chunks.reduce((sum, chunk) => sum + chunk.bytes, 0)
  const js = snapshot.chunks.filter((chunk) => chunk.kind === 'js').reduce((sum, chunk) => sum + chunk.bytes, 0)
  const css = snapshot.chunks.filter((chunk) => chunk.kind === 'css').reduce((sum, chunk) => sum + chunk.bytes, 0)
  const vendor = snapshot.modules.filter((module) => module.group === 'vendor').reduce((sum, module) => sum + module.bytes, 0)
  const entry = snapshot.chunks.filter((chunk) => chunk.entry || chunk.kind === 'css').reduce((sum, chunk) => sum + chunk.bytes, 0)
  const largest = [...snapshot.modules].sort((left, right) => right.bytes - left.bytes)[0]
  return { total, js, css, vendor, entry, largest }
}

export function duplicateGroups(snapshot: BundleSnapshot): DuplicateGroup[] {
  const grouped = new Map<string, typeof snapshot.modules>()
  for (const module of snapshot.modules) {
    if (module.group !== 'vendor') continue
    const list = grouped.get(module.path) ?? []
    list.push(module)
    grouped.set(module.path, list)
  }

  return [...grouped.entries()].flatMap(([path, modules]) => {
    const chunks = [...new Set(modules.map((module) => module.chunk))]
    return chunks.length > 1 ? [{ path, packageName: modules[0].packageName, chunks, bytes: modules.reduce((sum, module) => sum + module.bytes, 0) }] : []
  }).sort((left, right) => right.bytes - left.bytes)
}

export function compareBundles(current: BundleSnapshot, baseline: BundleSnapshot | null) {
  if (!baseline) return null
  const currentMetrics = bundleMetrics(current)
  const baselineMetrics = bundleMetrics(baseline)
  return {
    totalDelta: currentMetrics.total - baselineMetrics.total,
    jsDelta: currentMetrics.js - baselineMetrics.js,
    cssDelta: currentMetrics.css - baselineMetrics.css,
    moduleDelta: new Set(current.modules.map((module) => module.path)).size - new Set(baseline.modules.map((module) => module.path)).size,
    chunkDelta: current.chunks.length - baseline.chunks.length,
  }
}
