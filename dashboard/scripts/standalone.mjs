import {build} from 'esbuild';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {basename} from 'node:path';

const base64=file=>readFileSync(file).toString('base64');
const {outputFiles}=await build({
 stdin:{contents:'import {createRoot} from "react-dom/client"; import Page from "./app/page"; createRoot(document.getElementById("app")).render(<Page />);',loader:"tsx",resolveDir:process.cwd()},
 bundle:true,minify:true,write:false,platform:"browser",target:"es2020",jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'},
});
const logo='data:image/svg+xml;base64,'+base64('public/mark.svg');
const script=outputFiles[0].text.replaceAll('"/mark.svg"',JSON.stringify(logo)).replaceAll(/<\/script/gi,'<\\/script');
const styles=readdirSync('out/_next/static/css').filter(f=>f.endsWith('.css')).map(f=>
 readFileSync("out/_next/static/css/"+f,"utf8")
 .replace(/url\(([^)]*?\.woff2)\)/g,(_,url)=>'url(data:font/woff2;base64,'+base64('out/_next/static/media/'+basename(url))+')')
).join('\n');
const license=readFileSync('node_modules/@fontsource-variable/geist/LICENSE','utf8').replaceAll('--','—');
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<title>Kafka - TitanStream</title><link rel="icon" href="'+logo+'"><style>'+styles+
 '</style></head><body><div id="app"></div><script type="application/octet-stream" id="recording">'+base64('public/orders.bin')+
 '</script><script>'+script+'</script><!-- Geist and Geist Mono font license: '+license+' --></body></html>';
mkdirSync('share',{recursive:true});
writeFileSync("share/TitanStream-Interview.html", html);
writeFileSync("out/TitanStream-Interview.html", html);
console.log("Wrote share/TitanStream-Interview.html");
