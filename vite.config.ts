import { defineConfig } from 'vite';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, readdirSync, existsSync } from 'fs';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    rollupOptions: {
      input: {
        background: resolve(__dirname, 'src/background.ts'),
        content: resolve(__dirname, 'src/content.ts'),
        'popup/popup': resolve(__dirname, 'src/popup/popup.html'),
        'settings/settings': resolve(__dirname, 'src/settings/settings.html'),
      },
      output: {
        // Chaque entry produit un fichier JS a la racine de dist/
        entryFileNames: '[name].js',
        // Les chunks partages (si Rollup split du code) vont dans chunks/
        chunkFileNames: 'chunks/[name].js',
        // CSS et autres assets
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
  plugins: [
    // Plugin custom pour copier manifest.json et icons/ dans dist/
    {
      name: 'copy-extension-files',
      closeBundle() {
        // Copier manifest.json
        copyFileSync('manifest.json', resolve(__dirname, 'dist/manifest.json'));

        // Copier les icones
        const iconsDir = resolve(__dirname, 'icons');
        const distIconsDir = resolve(__dirname, 'dist/icons');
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
