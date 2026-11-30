import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const [dir, prefix, out, Ws, Hs, Cs] = process.argv.slice(2); const W=+Ws, H=+Hs, cols=+Cs;
const files = fs.readdirSync(dir).filter(f=>f.startsWith(prefix)).sort();
const tiles=[]; for (const [i,f] of files.entries()){ const img=await sharp(path.join(dir,f)).resize(W,H-18,{fit:'contain',background:'#333'}).toBuffer();
 const lab=Buffer.from(`<svg width="${W}" height="18"><rect width="100%" height="100%" fill="#000"/><text x="4" y="13" font-size="12" fill="#fff" font-family="Arial">${f}</text></svg>`);
 tiles.push({input:img,left:(i%cols)*W,top:Math.floor(i/cols)*H},{input:lab,left:(i%cols)*W,top:Math.floor(i/cols)*H+H-18}); }
await sharp({create:{width:cols*W,height:Math.ceil(files.length/cols)*H,channels:3,background:'#222'}}).composite(tiles).jpeg({quality:82}).toFile(out);
