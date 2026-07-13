export type BundleFormat = 'esbuild' | 'webpack'

export type ModuleRecord = {
  id: string
  path: string
  name: string
  packageName: string
  group: 'application' | 'vendor' | 'styles' | 'assets'
  bytes: number
  chunk: string
}

export type ChunkRecord = {
  name: string
  bytes: number
  entry: boolean
  kind: 'js' | 'css' | 'asset'
  imports: string[]
  modules: number
}

export type BundleSnapshot = {
  name: string
  format: BundleFormat
  modules: ModuleRecord[]
  chunks: ChunkRecord[]
}

export type DuplicateGroup = {
  path: string
  packageName: string
  bytes: number
  chunks: string[]
}
