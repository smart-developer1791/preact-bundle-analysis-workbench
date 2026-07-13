import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { hierarchy, treemap, type HierarchyRectangularNode } from 'd3-hierarchy'
import type { ModuleRecord } from '../domain/types'

type TreeDatum = { name: string; value?: number; module?: ModuleRecord; children?: TreeDatum[] }

type Props = {
  modules: ModuleRecord[]
  selectedId: string | null
  onSelect: (module: ModuleRecord) => void
}

const colors: Record<ModuleRecord['group'], string> = { application: '#248f7b', vendor: '#3f78a6', styles: '#e4a83e', assets: '#e16c58' }

export function TreemapView({ modules, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 900, height: 520 })

  useEffect(() => {
    if (!containerRef.current) return
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.max(320, entry.contentRect.width), height: Math.max(360, entry.contentRect.height) }))
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  const leaves = useMemo(() => {
    const byChunk = new Map<string, ModuleRecord[]>()
    for (const module of modules) byChunk.set(module.chunk, [...(byChunk.get(module.chunk) ?? []), module])
    const data: TreeDatum = { name: 'bundle', children: [...byChunk].map(([chunk, chunkModules]) => ({ name: chunk, children: chunkModules.map((module) => ({ name: module.name, value: Math.max(1, module.bytes), module })) })) }
    const root = hierarchy(data).sum((node) => node.value ?? 0).sort((left, right) => (right.value ?? 0) - (left.value ?? 0))
    treemap<TreeDatum>().size([size.width, size.height]).paddingOuter(3).paddingTop(22).paddingInner(2).round(true)(root)
    return (root.leaves() as HierarchyRectangularNode<TreeDatum>[]).filter((leaf) => leaf.data.module)
  }, [modules, size.height, size.width])

  return (
    <div ref={containerRef} class="relative h-full min-h-[420px] overflow-hidden bg-[#22272e]">
      {leaves.length === 0 ? <div class="flex h-full min-h-[420px] items-center justify-center p-8 text-center text-sm text-[#b8c0c7]">No modules match the current filters.</div> : null}
      {leaves.map((leaf) => {
        const module = leaf.data.module!
        const width = leaf.x1 - leaf.x0
        const height = leaf.y1 - leaf.y0
        return <button class={`absolute overflow-hidden border text-left transition hover:brightness-110 ${selectedId === module.id ? 'z-10 border-white shadow-[0_0_0_2px_#fff]' : 'border-[#22272e]'}`} style={{ left: leaf.x0, top: leaf.y0, width, height, background: colors[module.group] }} type="button" onClick={() => onSelect(module)} title={`${module.path} · ${module.bytes.toLocaleString()} bytes`}><span class="block truncate px-2 pt-1 text-[11px] font-semibold text-white">{width > 62 && height > 30 ? module.name : ''}</span><span class="block truncate px-2 text-[10px] text-white/75">{width > 90 && height > 48 ? `${(module.bytes / 1024).toFixed(1)} KB` : ''}</span></button>
      })}
    </div>
  )
}
