import { z } from 'zod'
import type { BundleSnapshot, ChunkRecord, ModuleRecord } from './types'

const esbuildSchema = z.object({
  inputs: z.record(z.string(), z.object({ bytes: z.number().optional() }).passthrough()),
  outputs: z.record(z.string(), z.object({
    bytes: z.number(),
    entryPoint: z.string().optional(),
    imports: z.array(z.object({ path: z.string() }).passthrough()).optional(),
    inputs: z.record(z.string(), z.object({ bytesInOutput: z.number() })).optional(),
  }).passthrough()),
})

const webpackSchema = z.object({
  modules: z.array(z.object({ name: z.string(), size: z.number(), chunks: z.array(z.union([z.string(), z.number()])).optional() }).passthrough()),
  assets: z.array(z.object({ name: z.string(), size: z.number(), chunks: z.array(z.union([z.string(), z.number()])).optional() }).passthrough()).optional(),
}).passthrough()

const packageName = (path: string) => {
  const normalized = path.replaceAll('\\', '/')
  const marker = normalized.lastIndexOf('node_modules/')
  if (marker < 0) return '(application)'
  const rest = normalized.slice(marker + 13).split('/')
  return rest[0]?.startsWith('@') ? `${rest[0]}/${rest[1] ?? ''}` : rest[0] ?? '(vendor)'
}

const groupForPath = (path: string): ModuleRecord['group'] => {
  if (/\.(css|scss|sass|less|styl)$/i.test(path)) return 'styles'
  if (/\.(png|jpe?g|webp|svg|woff2?|ttf|otf)$/i.test(path)) return 'assets'
  if (path.includes('node_modules/')) return 'vendor'
  return 'application'
}

const kindForName = (name: string): ChunkRecord['kind'] => name.endsWith('.css') ? 'css' : /\.(m?js|cjs)$/.test(name) ? 'js' : 'asset'
const leafName = (path: string) => path.replaceAll('\\', '/').split('/').pop() ?? path

function parseEsbuild(input: unknown, name: string): BundleSnapshot | null {
  const parsed = esbuildSchema.safeParse(input)
  if (!parsed.success) return null
  const modules: ModuleRecord[] = []
  const chunks: ChunkRecord[] = []

  for (const [outputName, output] of Object.entries(parsed.data.outputs)) {
    const outputInputs = output.inputs ?? {}
    chunks.push({ name: outputName, bytes: output.bytes, entry: Boolean(output.entryPoint), kind: kindForName(outputName), imports: output.imports?.map((item) => item.path) ?? [], modules: Object.keys(outputInputs).length })
    for (const [path, contribution] of Object.entries(outputInputs)) {
      modules.push({ id: `${outputName}:${path}`, path, name: leafName(path), packageName: packageName(path), group: groupForPath(path), bytes: contribution.bytesInOutput, chunk: outputName })
    }
  }

  return { name, format: 'esbuild', modules, chunks }
}

function parseWebpack(input: unknown, name: string): BundleSnapshot | null {
  const parsed = webpackSchema.safeParse(input)
  if (!parsed.success) return null
  const assets = parsed.data.assets ?? []
  const chunkNames = new Set<string>()
  for (const module of parsed.data.modules) for (const chunk of module.chunks ?? ['main']) chunkNames.add(String(chunk))
  const modules = parsed.data.modules.flatMap((module) => (module.chunks?.length ? module.chunks : ['main']).map((chunk) => ({ id: `${chunk}:${module.name}`, path: module.name, name: leafName(module.name), packageName: packageName(module.name), group: groupForPath(module.name), bytes: module.size, chunk: String(chunk) } satisfies ModuleRecord)))
  const chunks = [...chunkNames].map((chunk) => {
    const matchingAssets = assets.filter((asset) => asset.chunks?.map(String).includes(chunk))
    const chunkModules = modules.filter((module) => module.chunk === chunk)
    return { name: matchingAssets.map((asset) => asset.name).join(', ') || `chunk-${chunk}`, bytes: matchingAssets.reduce((sum, asset) => sum + asset.size, 0) || chunkModules.reduce((sum, module) => sum + module.bytes, 0), entry: chunk === 'main' || chunk === '0', kind: matchingAssets.some((asset) => asset.name.endsWith('.css')) ? 'css' : 'js', imports: [], modules: chunkModules.length } satisfies ChunkRecord
  })
  return { name, format: 'webpack', modules, chunks }
}

export function parseBundle(input: unknown, name: string) {
  const snapshot = parseEsbuild(input, name) ?? parseWebpack(input, name)
  if (!snapshot) throw new Error('Unsupported JSON. Provide an esbuild metafile or Webpack stats file with module details.')
  if (snapshot.modules.length === 0) throw new Error('The bundle report did not contain module contribution data.')
  return snapshot
}
