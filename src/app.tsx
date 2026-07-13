import { useEffect, useMemo, useState } from 'preact/hooks'
import Fuse from 'fuse.js'
import { filesize } from 'filesize'
import { get, set } from 'idb-keyval'
import { AlertTriangle, ArrowDown, ArrowUp, Boxes, Braces, Download, FileJson, Gauge, Layers3, PackageSearch, Scale, Search, Upload } from 'lucide-preact'
import { TreemapView } from './components/treemap-view'
import { bundleMetrics, compareBundles, duplicateGroups } from './domain/analysis'
import { parseBundle } from './domain/parser'
import type { BundleSnapshot, ModuleRecord } from './domain/types'

type Tab = 'chunks' | 'duplicates' | 'comparison'
type GroupFilter = ModuleRecord['group'] | 'all'

const displaySize = (bytes: number) => filesize(bytes, { standard: 'jedec', round: 1 })
const errorMessage = (error: unknown) => error instanceof Error ? error.message : typeof error === 'string' ? error : 'Bundle analysis failed.'

export function App() {
  const [snapshot, setSnapshot] = useState<BundleSnapshot | null>(null)
  const [baseline, setBaseline] = useState<BundleSnapshot | null>(null)
  const [selected, setSelected] = useState<ModuleRecord | null>(null)
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<GroupFilter>('all')
  const [tab, setTab] = useState<Tab>('chunks')
  const [budgetKb, setBudgetKb] = useState(190)
  const [status, setStatus] = useState('Loading bundled metafile comparison')

  const loadJson = async (input: unknown, name: string, target: 'current' | 'baseline') => {
    const parsed = parseBundle(input, name)
    if (target === 'current') {
      setSnapshot(parsed)
      setSelected([...parsed.modules].sort((left, right) => right.bytes - left.bytes)[0] ?? null)
      setStatus(`${parsed.modules.length} module contributions parsed from ${parsed.format}`)
    } else {
      setBaseline(parsed)
    }
  }

  const loadSamples = async () => {
    setStatus('Loading bundled metafile comparison')
    try {
      const [currentResponse, baselineResponse] = await Promise.all([fetch('/sample-metafile.json'), fetch('/sample-metafile-baseline.json')])
      if (!currentResponse.ok || !baselineResponse.ok) throw new Error('One or more sample reports could not be loaded.')
      await loadJson(await currentResponse.json(), 'sample-metafile.json', 'current')
      await loadJson(await baselineResponse.json(), 'sample-metafile-baseline.json', 'baseline')
    } catch (error) {
      setStatus(errorMessage(error))
    }
  }

  useEffect(() => {
    void loadSamples()
    void get<number>('bundle-budget-kb').then((value) => value && setBudgetKb(value))
  }, [])

  const modules = snapshot?.modules ?? []
  const fuse = useMemo(() => new Fuse(modules, { keys: ['name', 'path', 'packageName', 'chunk'], threshold: 0.34 }), [modules])
  const filteredModules = useMemo(() => {
    const searched = search.trim() ? fuse.search(search).map((result) => result.item) : modules
    return searched.filter((module) => group === 'all' || module.group === group)
  }, [fuse, group, modules, search])
  const metrics = snapshot ? bundleMetrics(snapshot) : null
  const duplicates = snapshot ? duplicateGroups(snapshot) : []
  const comparison = snapshot ? compareBundles(snapshot, baseline) : null
  const budgetBytes = budgetKb * 1024
  const budgetUsed = metrics ? metrics.entry / budgetBytes * 100 : 0

  const importReport = async (file: File | null, target: 'current' | 'baseline') => {
    if (!file) return
    try {
      await loadJson(JSON.parse(await file.text()), file.name, target)
    } catch (error) {
      setStatus(errorMessage(error))
    }
  }

  const exportReport = () => {
    if (!snapshot || !metrics) return
    const report = { generatedAt: new Date().toISOString(), source: snapshot.name, format: snapshot.format, metrics, duplicates, comparison, budget: { limitBytes: budgetBytes, entryBytes: metrics.entry, passed: metrics.entry <= budgetBytes } }
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'bundle-analysis-report.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <main class="min-h-screen bg-[#eef1f3] text-[#22272e]">
      <header class="border-b border-[#3b424b] bg-[#252a31] text-white">
        <div class="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div class="flex items-center gap-3"><div class="flex h-11 w-11 items-center justify-center rounded-md bg-[#30a68f] text-white"><Boxes size={22} /></div><div><p class="text-xs font-semibold text-[#9fd5ca]">BUILD OUTPUT INTELLIGENCE</p><h1 class="text-xl font-semibold sm:text-2xl">Preact Bundle Analysis Workbench</h1></div></div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-md border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-[#dce3e8]">{snapshot?.format ?? 'waiting'} report</span>
            <label class="inline-flex cursor-pointer items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm font-semibold hover:bg-white/10"><Upload size={16} /> Current<input class="sr-only" type="file" accept=".json,application/json" onClick={(event) => { event.currentTarget.value = '' }} onChange={(event) => void importReport(event.currentTarget.files?.[0] ?? null, 'current')} /></label>
            <label class="inline-flex cursor-pointer items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm font-semibold hover:bg-white/10"><Scale size={16} /> Baseline<input class="sr-only" type="file" accept=".json,application/json" onClick={(event) => { event.currentTarget.value = '' }} onChange={(event) => void importReport(event.currentTarget.files?.[0] ?? null, 'baseline')} /></label>
            <button class="inline-flex items-center gap-2 rounded-md bg-[#30a68f] px-3 py-2 text-sm font-semibold text-white hover:bg-[#3ab89f]" type="button" onClick={() => void loadSamples()}><FileJson size={16} /> Load samples</button>
            <button class="rounded-md border border-white/20 p-2 hover:bg-white/10" type="button" onClick={exportReport} title="Export analysis report"><Download size={17} /></button>
          </div>
        </div>
      </header>

      <section class="mx-auto w-full max-w-[1600px] space-y-3 px-3 py-3 sm:px-5 lg:px-6">
        <div class="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {[
            { label: 'Total output', value: displaySize(metrics?.total ?? 0), detail: `${snapshot?.chunks.length ?? 0} emitted files`, icon: Layers3, color: 'bg-[#30a68f]' },
            { label: 'JavaScript', value: displaySize(metrics?.js ?? 0), detail: `${metrics?.total ? (metrics.js / metrics.total * 100).toFixed(0) : 0}% of output`, icon: Braces, color: 'bg-[#3f78a6]' },
            { label: 'Vendor code', value: displaySize(metrics?.vendor ?? 0), detail: `${new Set(modules.filter((module) => module.group === 'vendor').map((module) => module.packageName)).size} packages`, icon: PackageSearch, color: 'bg-[#ef775f]' },
            { label: 'Duplicate cost', value: displaySize(duplicates.reduce((sum, item) => sum + item.bytes, 0)), detail: `${duplicates.length} repeated modules`, icon: AlertTriangle, color: 'bg-[#e5a83b]' },
            { label: 'Entry budget', value: `${budgetUsed.toFixed(0)}%`, detail: `${displaySize(metrics?.entry ?? 0)} / ${budgetKb} KiB`, icon: Gauge, color: budgetUsed > 100 ? 'bg-[#d9534f]' : 'bg-[#6a8f4e]' },
          ].map((item) => <div class="overflow-hidden rounded-md border border-[#d4dbe0] bg-white shadow-sm"><div class={`h-1 ${item.color}`} /><div class="flex items-start justify-between gap-2 p-3"><div><p class="text-xs text-[#68747e]">{item.label}</p><p class="mt-1 text-lg font-semibold">{item.value}</p><p class="mt-1 text-xs text-[#7b8690]">{item.detail}</p></div><item.icon size={18} class="text-[#52616d]" /></div></div>)}
        </div>

        <section class="overflow-hidden rounded-md border border-[#cdd5db] bg-white shadow-sm xl:grid xl:h-[calc(100vh-12rem)] xl:min-h-[720px] xl:grid-cols-[340px_minmax(0,1fr)_310px]">
          <aside class="flex min-h-0 flex-col border-r border-[#d7dde2]">
            <div class="border-b border-[#d7dde2] p-4"><div class="mb-3 flex items-center justify-between"><h2 class="text-sm font-semibold">Module navigator</h2><span class="text-xs text-[#73808a]">{filteredModules.length}</span></div><label class="flex items-center gap-2 rounded-md border border-[#cdd5db] bg-[#f8fafb] px-3 py-2 text-sm text-[#64717b]"><Search size={15} /><input class="min-w-0 flex-1 border-0 bg-transparent outline-none" value={search} onInput={(event) => setSearch(event.currentTarget.value)} placeholder="Search modules" /></label><div class="mt-3 grid grid-cols-5 gap-1 rounded-md bg-[#edf1f3] p-1">{(['all','application','vendor','styles','assets'] as GroupFilter[]).map((value) => <button class={`rounded px-1 py-1.5 text-[10px] font-semibold ${group === value ? 'bg-white text-[#127262] shadow-sm' : 'text-[#6e7a84]'}`} type="button" onClick={() => setGroup(value)} title={value}>{value === 'application' ? 'app' : value}</button>)}</div></div>
            <div class="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-2">{[...filteredModules].sort((left,right) => right.bytes-left.bytes).map((module) => <button class={`mb-1 w-full rounded-md border px-3 py-2 text-left ${selected?.id === module.id ? 'border-[#62ad9f] bg-[#ecf8f5]' : 'border-transparent hover:border-[#d8dfe3] hover:bg-[#f6f8f9]'}`} type="button" onClick={() => setSelected(module)}><div class="flex items-center justify-between gap-2"><span class="truncate text-xs font-semibold">{module.name}</span><span class="shrink-0 font-mono text-[10px] text-[#66737d]">{displaySize(module.bytes)}</span></div><p class="mt-1 truncate text-[10px] text-[#7a858e]">{module.packageName}</p></button>)}</div>
          </aside>

          <div class="flex min-w-0 flex-col">
            <div class="flex flex-col gap-2 border-b border-[#d7dde2] bg-[#f8fafb] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"><div class="min-w-0"><p class="truncate text-xs font-semibold">{snapshot?.name ?? 'No report loaded'}</p><p class="mt-0.5 text-[10px] text-[#7a858e]" role="status">{status}</p></div><div class="flex items-center gap-2"><label class="text-xs text-[#6f7b84]">Entry budget <input class="ml-2 w-20 rounded-md border border-[#cbd3d9] bg-white px-2 py-1 text-right font-mono" type="number" min="20" max="5000" value={budgetKb} onInput={(event) => { const value = Number(event.currentTarget.value); setBudgetKb(value); void set('bundle-budget-kb', value) }} /> KiB</label></div></div>
            <div class="min-h-[430px] flex-1"><TreemapView modules={filteredModules} selectedId={selected?.id ?? null} onSelect={setSelected} /></div>
            <div class="border-t border-[#d7dde2]">
              <div class="flex overflow-x-auto bg-[#f6f8f9] p-1">{([{id:'chunks',label:'Chunks'},{id:'duplicates',label:'Duplicates'},{id:'comparison',label:'Comparison'}] as Array<{id:Tab;label:string}>).map((item) => <button class={`min-w-28 rounded px-3 py-2 text-xs font-semibold ${tab === item.id ? 'bg-white text-[#136f63] shadow-sm' : 'text-[#68747e]'}`} type="button" onClick={() => setTab(item.id)}>{item.label}</button>)}</div>
              <div class="thin-scrollbar max-h-56 overflow-auto">
                {tab === 'chunks' ? <table class="w-full min-w-[620px] text-left text-xs"><thead class="sticky top-0 bg-white"><tr>{['Chunk','Kind','Modules','Size'].map((label) => <th class="border-b border-[#d7dde2] px-3 py-2 font-semibold text-[#66737d]">{label}</th>)}</tr></thead><tbody>{[...(snapshot?.chunks ?? [])].sort((a,b)=>b.bytes-a.bytes).map((chunk) => <tr class="hover:bg-[#f2f7f5]"><td class="max-w-72 truncate border-b border-[#edf0f2] px-3 py-2 font-mono">{chunk.name}</td><td class="border-b border-[#edf0f2] px-3 py-2">{chunk.kind}</td><td class="border-b border-[#edf0f2] px-3 py-2">{chunk.modules}</td><td class="border-b border-[#edf0f2] px-3 py-2 font-mono">{displaySize(chunk.bytes)}</td></tr>)}</tbody></table> : null}
                {tab === 'duplicates' ? <div class="divide-y divide-[#e2e7ea]">{duplicates.map((duplicate) => <div class="p-3"><div class="flex items-start justify-between gap-3"><div class="min-w-0"><p class="truncate font-mono text-xs font-semibold">{duplicate.path}</p><p class="mt-1 text-xs text-[#74808a]">{duplicate.chunks.length} chunks · {duplicate.packageName}</p></div><span class="shrink-0 rounded bg-[#fff0d2] px-2 py-1 font-mono text-xs text-[#8d5c00]">{displaySize(duplicate.bytes)}</span></div></div>)}{duplicates.length === 0 ? <p class="p-8 text-center text-sm text-[#77838c]">No repeated vendor modules detected.</p> : null}</div> : null}
                {tab === 'comparison' ? comparison ? <div class="grid grid-cols-2 gap-2 p-3 sm:grid-cols-5">{[['Total',comparison.totalDelta],['JavaScript',comparison.jsDelta],['CSS',comparison.cssDelta],['Modules',comparison.moduleDelta],['Chunks',comparison.chunkDelta]].map(([label,value]) => { const numeric=Number(value); return <div class="rounded-md border border-[#dce2e6] p-3"><div class="flex items-center gap-1 text-xs text-[#74808a]">{numeric > 0 ? <ArrowUp size={13} class="text-[#c84f42]" /> : <ArrowDown size={13} class="text-[#25836d]" />}{label as string}</div><p class={`mt-2 font-mono text-sm font-semibold ${numeric > 0 ? 'text-[#b4473d]' : 'text-[#197460]'}`}>{label === 'Modules' || label === 'Chunks' ? `${numeric > 0 ? '+' : ''}${numeric}` : `${numeric > 0 ? '+' : ''}${displaySize(numeric)}`}</p></div>})}</div> : <p class="p-8 text-center text-sm text-[#77838c]">Load a baseline report to calculate regressions.</p> : null}
              </div>
            </div>
          </div>

          <aside class="border-t border-[#d7dde2] bg-[#f8fafb] xl:border-l xl:border-t-0"><div class="border-b border-[#d7dde2] p-4"><h2 class="text-sm font-semibold">Module inspector</h2></div>{selected ? <div class="space-y-4 p-4"><div><p class="text-xs font-semibold text-[#137564]">{selected.group}</p><h3 class="mt-1 break-all text-sm font-semibold">{selected.name}</h3><p class="mt-2 break-all font-mono text-[10px] leading-4 text-[#74808a]">{selected.path}</p></div><div class="grid grid-cols-2 gap-2">{[['Contribution',displaySize(selected.bytes)],['Package',selected.packageName],['Chunk type',selected.chunk.endsWith('.css')?'CSS':'JavaScript'],['Share',`${metrics?.total ? (selected.bytes/metrics.total*100).toFixed(1) : 0}%`]].map(([label,value]) => <div class="rounded-md border border-[#dce2e6] bg-white p-3"><p class="text-xs text-[#77838c]">{label}</p><p class="mt-1 break-all text-xs font-semibold">{value}</p></div>)}</div><div><p class="mb-2 text-xs font-semibold">Containing chunk</p><p class="break-all rounded-md bg-[#252a31] p-3 font-mono text-[10px] leading-4 text-[#dfe7ec]">{selected.chunk}</p></div></div> : <p class="p-8 text-center text-sm text-[#77838c]">Select a treemap tile or module.</p>}</aside>
        </section>
      </section>
    </main>
  )
}
