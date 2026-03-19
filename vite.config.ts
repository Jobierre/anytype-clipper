import { defineConfig } from 'vite';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, readdirSync, existsSync } from 'fs';

const rootDir = resolve(__dirname);
const srcDir = resolve(rootDir, 'src');
const distDir = resolve(rootDir, 'dist');

export default defineConfig({
  // root: src/ pour que Vite calcule les chemins HTML relatifs a src/
  // Ainsi popup/popup.html sort dans dist/popup/popup.html (pas dist/src/popup/)
  root: srcDir,
  // base vide = chemins relatifs dans le HTML (best practice extensions Chrome)
  base: '',
  build: {
    outDir: distDir,
    emptyOutDir: true,
    target: 'es2020',
    rollupOptions: {
      input: {
        background: resolve(srcDir, 'background.ts'),
        content: resolve(srcDir, 'content.ts'),
        'popup/popup': resolve(srcDir, 'popup/popup.html'),
        'settings/settings': resolve(srcDir, 'settings/settings.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
  plugins: [
    {
      name: 'copy-extension-files',
      closeBundle() {
        // Copier manifest.json
        copyFileSync(
          resolve(rootDir, 'manifest.json'),
          resolve(distDir, 'manifest.json')
        );

        // Copier les icones
        const iconsDir = resolve(rootDir, 'icons');
        const distIconsDir = resolve(distDir, 'icons');
        if (existsSync(iconsDir)) {
          mkdirSync(distIconsDir, { recursive: true });
          for (const file of readdirSync(iconsDir)) {
            copyFileSync(
              resolve(iconsDir, file),
              resolve(distIconsDir, file)
            );
          }
        }
      },
    },
  ],
});
