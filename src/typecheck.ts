import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { API, formatDiagnosticsWithColorAndContext, ModuleKind, ModuleResolutionKind, ScriptTarget } from 'typescript/sync'

export interface TypecheckResult {
  ok: boolean
  messages: string[]
}

export function typecheck(files: string[]): TypecheckResult {
  const api = new API()
  try {
    // Only look for tsconfig.json in the exact CWD (no upward walk).
    // This matches the user's expectation: run lit-md from the project root,
    // and if a tsconfig.json is there, it will be used.
    const tsConfigPath = join(process.cwd(), 'tsconfig.json')
    let compilerOptions

    if (existsSync(tsConfigPath)) {
      const parsed = api.parseConfigFile(tsConfigPath)
      if (parsed.errors.length) {
        return { ok: false, messages: [formatDiagnosticsWithColorAndContext(parsed.errors, api)] }
      }
      compilerOptions = { ...parsed.options, noEmit: true }
    } else {
      // Sensible defaults when no tsconfig.json is present
      compilerOptions = {
        strict: true,
        noEmit: true,
        module: ModuleKind.NodeNext,
        moduleResolution: ModuleResolutionKind.NodeNext,
        target: ScriptTarget.ESNext,
        allowImportingTsExtensions: true,
        types: ['node'],
      }
    }

    const program = api.createProgram(files, compilerOptions)
    try {
      const diagnostics = [
        ...program.getGlobalDiagnostics(),
        ...program.getProgramDiagnostics(),
        ...program.getSyntacticDiagnostics(),
        ...program.getSemanticDiagnostics(),
      ]

      if (!diagnostics.length) return { ok: true, messages: [] }

      // Use TypeScript's built-in formatting with colors and context for better readability
      const formatted = formatDiagnosticsWithColorAndContext(diagnostics, api)
      return { ok: false, messages: [formatted] }
    } finally {
      program.dispose()
    }
  } finally {
    api.close()
  }
}

