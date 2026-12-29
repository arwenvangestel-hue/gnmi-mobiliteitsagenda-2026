import fs from 'node:fs';
import path from 'node:path';

const config = JSON.parse(fs.readFileSync('site-quality.json', 'utf8'));
const root = path.resolve(config.output || '.');
const origin = new URL(config.origin).origin;
const errors = [];
const warnings = [];
const warn = (page, message) => warnings.push(`${page}: ${message}`);
const titles = new Set();
const descriptions = new Set();
const fail = (page, message) => errors.push(`${page}: ${message}`);
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1].toLowerCase(), m[2] ?? m[3]]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => attrs(m[0]));
const normalize = url => new URL(url).href;
const pages = new Map(config.pages.map(p => [new URL(p.url, origin).pathname, p]));
for (const page of config.pages) {
  const file = path.join(root, page.file);
  if (!fs.existsSync(file)) { fail(page.url, 'HTML ontbreekt'); continue; }
  const html = fs.readFileSync(file, 'utf8');
  if (!tags(html, 'html').some(t => t.lang)) fail(page.url, 'hoofdtaal ontbreekt');
  const meta = tags(html, 'meta');
  const robots = meta.find(m => m.name?.toLowerCase() === 'robots')?.content || '';
  if (page.private) {
    if (!/noindex/i.test(robots)) fail(page.url, 'private pagina mist noindex');
    continue;
  }
  if (/noindex/i.test(robots)) fail(page.url, 'publieke pagina heeft noindex');
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const desc = meta.find(m => m.name?.toLowerCase() === 'description')?.content?.trim();
  if (!title) fail(page.url, 'titel ontbreekt');
  else if (titles.has(title)) fail(page.url, 'dubbele titel');
  else titles.add(title);
  if (!desc) (config.requireDescription === false ? warn : fail)(page.url, 'omschrijving ontbreekt');
  else if (descriptions.has(desc)) fail(page.url, 'dubbele omschrijving');
  else descriptions.add(desc);
  if ((html.match(/<h1\b/gi) || []).length !== 1) warn(page.url, 'controleer de hoofdheadingstructuur');
  const canonical = tags(html, 'link').filter(l => l.rel?.toLowerCase() === 'canonical');
  if (canonical.length !== 1 || !canonical[0].href || normalize(canonical[0].href) !== normalize(new URL(page.url, origin))) fail(page.url, 'canonical ontbreekt of verwijst naar andere pagina');
  for (const property of ['og:title', 'og:description', 'og:url']) {
    if (!meta.some(m => m.property?.toLowerCase() === property && m.content)) (config.requireOpenGraph === false ? warn : fail)(page.url, `${property} ontbreekt`);
  }
  const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (config.requireSchema && !scripts.length) fail(page.url, 'structured data ontbreekt');
  for (const script of scripts) {
    try { JSON.parse(script[1]); } catch { fail(page.url, 'ongeldige JSON-LD'); }
  }
  for (const tag of tags(html, 'img')) if (!Object.hasOwn(tag, 'alt')) fail(page.url, 'afbeelding zonder alt-attribuut');
  for (const link of tags(html, 'a')) {
    const href = link.href;
    if (!href || href.startsWith('#') || /^(mailto:|tel:)/i.test(href)) continue;
    if (/^javascript:/i.test(href)) { fail(page.url, 'javascript-link gevonden'); continue; }
    let url; try { url = new URL(href.replaceAll('&amp;', '&'), new URL(page.url, origin)); } catch { fail(page.url, 'ongeldige link'); continue; }
    if (url.origin !== origin || /\.(pdf|png|jpe?g|webp|svg|mp3|mp4|zip|csv|json|txt|mjs|woff2?|ttf)$/i.test(url.pathname)) continue;
    if (!pages.has(url.pathname) && !config.additionalPaths?.includes(url.pathname)) fail(page.url, `interne route niet in opleverregister: ${url.pathname}`);
  }
}
if (config.sitemap) {
  const file = path.join(root, config.sitemap);
  if (!fs.existsSync(file)) fail('sitemap', 'bestand ontbreekt');
  else {
    const urls = [...fs.readFileSync(file, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => normalize(m[1]));
    const expected = config.pages.filter(p => !p.private).map(p => normalize(new URL(p.url, origin)));
    if (urls.length !== new Set(urls).size) fail('sitemap', 'dubbele URLs');
    for (const url of expected) if (!urls.includes(url)) fail('sitemap', `publieke pagina ontbreekt: ${url}`);
    for (const url of urls) if (!expected.includes(url)) fail('sitemap', `onbekende of private pagina: ${url}`);
  }
}

if (config.robots) {
  const file=path.join(root,config.robots);
  if (!fs.existsSync(file)) fail('robots','bestand ontbreekt');
  else {
    const text=fs.readFileSync(file,'utf8');
    const groups=[];let group={agents:[],rules:[]};let hadRule=false;
    for (const raw of text.split(/\r?\n/)) {
      const line=raw.split('#')[0].trim(),split=line.indexOf(':');if(split<0)continue;
      const key=line.slice(0,split).trim().toLowerCase(),value=line.slice(split+1).trim();
      if(key==='user-agent'){
        if(hadRule){groups.push(group);group={agents:[],rules:[]};hadRule=false;}
        group.agents.push(value.toLowerCase());
      } else if(['allow','disallow'].includes(key)&&group.agents.length){hadRule=true;if(value)group.rules.push({key,value});}
    }
    if(group.agents.length)groups.push(group);
    function allows(agent,urlPath){
      let chosen=[],specific=-1;
      for(const g of groups){const scores=g.agents.filter(a=>a==='*'||agent.toLowerCase().includes(a)).map(a=>a==='*'?0:a.length);if(!scores.length)continue;const score=Math.max(...scores);if(score>specific){specific=score;chosen=[...g.rules];}else if(score===specific)chosen.push(...g.rules);}
      let length=-1,permit=true;
      for(const rule of chosen){const end=rule.value.endsWith('$'),v=end?rule.value.slice(0,-1):rule.value;const expression='^'+v.split('*').map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*')+(end?'$':'');if(!new RegExp(expression).test(urlPath))continue;const size=v.replaceAll('*','').length;if(size>length||(size===length&&rule.key==='allow')){length=size;permit=rule.key==='allow';}}
      return permit;
    }
    for(const page of config.pages.filter(p=>!p.private))for(const agent of ['Googlebot','bingbot','OAI-SearchBot','Claude-SearchBot'])if(!allows(agent,new URL(page.url,origin).pathname))fail(page.url,`robots blokkeert ${agent}`);
    if(!text.split(/\r?\n/).some(line=>line.toLowerCase().startsWith('sitemap:')&&line.slice(line.indexOf(':')+1).trim()===origin+'/sitemap.xml'))fail('robots','primaire sitemap ontbreekt');
  }
}
console.log(JSON.stringify({ origin, checkedPages: config.pages.length, failures: errors, warnings }, null, 2));
if (errors.length) process.exitCode = 1;
