import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(path.join(dist, 'src'), { recursive: true });
await Promise.all([
  fs.copyFile(path.join(root, 'index.html'), path.join(dist, 'index.html')),
  fs.copyFile(path.join(root, 'src', 'main.js'), path.join(dist, 'src', 'main.js')),
  fs.copyFile(path.join(root, 'src', 'styles.css'), path.join(dist, 'src', 'styles.css'))
]);

console.log('Built static app into dist/');
