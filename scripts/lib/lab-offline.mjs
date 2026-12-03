import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
export async function buildLabOffline(output) {
  const files = await readdir(output, { recursive: true });
  const paths = [
    '/performance-lab.html',
    ...files
      .filter(
        (p) =>
          /^assets[\\/](tools|styles|scripts|fonts)[\\/]/.test(p) && /\.(js|css|woff2?)$/.test(p),
      )
      .map((p) => '/' + p.replaceAll('\\', '/')),
    '/assets/images/favicon.png',
    ...files
      .filter((p) => /^assets[\\/]images[\\/]logo-original[^\\/]*\.(webp|jpe?g|png)$/.test(p))
      .map((p) => '/' + p.replaceAll('\\', '/')),
  ];
  const html = await readFile(join(output, 'performance-lab.html'), 'utf8');
  const name =
    'viveconuve-lab-' +
    createHash('sha256')
      .update(html + paths.join())
      .digest('hex')
      .slice(0, 12);
  const source = `const NAME=${JSON.stringify(name)},FILES=${JSON.stringify(paths)},ALLOWED=new Set(FILES);
self.addEventListener('install',event=>event.waitUntil(caches.open(NAME).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('viveconuve-lab-')&&k!==NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||!ALLOWED.has(url.pathname))return;
event.respondWith(caches.open(NAME).then(async cache=>{if(url.pathname==='/performance-lab.html'){try{return await fetch(event.request);}catch{return cache.match('/performance-lab.html');}}return (await cache.match(url.pathname))||fetch(event.request);}));});
`;
  await writeFile(join(output, 'performance-lab-sw.js'), source);
}
