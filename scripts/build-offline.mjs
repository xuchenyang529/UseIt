import { readFile, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/client/', import.meta.url);
let html = await readFile(new URL('index.html', dist), 'utf8');
const scripts = [...html.matchAll(/<script type="module" crossorigin src="([^"]+)"><\/script>/g)];
const styles = [...html.matchAll(/<link rel="stylesheet" crossorigin href="([^"]+)">/g)];
if (scripts.length !== 1 || styles.length !== 1) throw new Error('Expected a single Vite script and stylesheet.');
for (const [tag, path] of scripts) {
  const code = await readFile(new URL(path, dist), 'utf8');
  html = html.replace(tag, () => '<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
}
for (const [tag, path] of styles) {
  const css = await readFile(new URL(path, dist), 'utf8');
  html = html.replace(tag, () => '<style>'+css+'</style>');
}
await writeFile(new URL('../履约管理后台.html', import.meta.url), html);
