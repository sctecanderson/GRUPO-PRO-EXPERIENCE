// Extrai as imagens base64 do protótipo (somente leitura da REFERENCIA-ORIGINAL)
import fs from 'node:fs'; import path from 'node:path';
const src = path.resolve('../REFERENCIA-ORIGINAL/index.html');
const out = path.resolve('assets/src/proto'); fs.mkdirSync(out,{recursive:true});
const html = fs.readFileSync(src,'utf8');
const re = /data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/=]+)/g; let m,i=0;
while((m=re.exec(html))){ const before = html.slice(Math.max(0,m.index-220), m.index).replace(/\s+/g,' ');
  const ctx = (before.match(/<[a-z]+[^<]*$/i)||[''])[0].slice(0,160);
  const f = `b64-${String(i).padStart(2,'0')}.${m[1]==='jpeg'?'jpg':m[1]}`;
  fs.writeFileSync(path.join(out,f), Buffer.from(m[2],'base64')); console.log(f, m[2].length, '|', ctx); i++; }
for (const f of fs.readdirSync('../REFERENCIA-ORIGINAL/assets')) fs.copyFileSync(path.join('../REFERENCIA-ORIGINAL/assets',f), path.join(out,f));
