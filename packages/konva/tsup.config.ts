import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'react/index': 'src/react/index.ts',
  },
  format: ['esm', 'cjs'],
  outExtension: ({ format }) => ({
    js: format === 'esm' ? '.mjs' : '.cjs',
    dts: format === 'esm' ? '.d.ts' : '.d.cts',
  }),
  dts: true,
  sourcemap: true,
  clean: true,
  external: ['@blueheartsworkshop/editable-text-core', 'konva', 'react', 'react-dom'],
});
