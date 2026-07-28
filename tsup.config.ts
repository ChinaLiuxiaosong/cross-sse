import { defineConfig } from 'tsup'

export default defineConfig({
    entry: {
        index: 'src/index.ts',
        'weapp-entry': 'src/weapp-entry.ts',
        manual: 'src/manual.ts',
        parser: 'src/parser.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    clean: true,
    sourcemap: true,
    splitting: false,
    target: 'es2020',
    external: ['@microsoft/fetch-event-source'],
    outExtension({ format }) {
        return {
            js: format === 'cjs' ? '.cjs' : '.mjs',
        }
    },
})
