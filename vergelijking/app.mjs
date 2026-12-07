import {readDocxXml,MAX_DOCUMENT_TEXT} from './document-limits.mjs';
import {report,labels,scan,updateUpload} from './engine.mjs?v=3';
import {makePDF} from './pdf.mjs?v=3';
import {overview,numberParts} from './presentation.mjs?v=3';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=2)=>Number(x).toLocaleString('nl-NL',{maximumFractionDigits:d});
let data,current,currentReport,busy=false;
const fail=s=>{$('form-error').textContent=s;$('form-error').hidden=false;$('form-status').textContent='';$('chooser').open=true;};
const status=s=>{$('form-error').hidden=true;$('form-status').textContent=s;};
const member=()=>document.querySelector('input[name=member]:checked').value==='yes';
document.querySelectorAll('input[name=member]').forEach(x=>x.addEventListener('change',()=>{$('member-route').hidden=!member();$('upload-route').hidden=member();$('municipality').required=member();$('form-error').hidden=true;$('result').hidden=true;}));
$('municipality').addEventListener('change',()=>{$('result').hidden=true;});
$('choose-form').addEventListener('submit',e=>{e.preventDefault();if(!data||!member())return;const m=data.municipalities.find(m=>m.name===$('municipality').value);if(!m){$('upload-name').value=$('municipality').value;document.querySelector('input[value=no]').click();status('Voor deze gemeente ontbreekt een inhoudelijk akkoord in het onderzoek. Upload een akkoord voor een indicatieve scan.');return;}current=m;const u=new URL(location.href);u.searchParams.set('gemeente',m.name);history.replaceState({},'',u);render(true);status('Uw gemeentespiegel is klaar.');});
function evidenceHTML(e,file){return `<blockquote class="quote"><p>“${esc(e.text)}”</p><cite>${esc(file)} · ${e.page?'PDF/tekstdeel '+esc(e.page):'tekst zonder paginering'} · ${esc(e.id)}${e.csv?` · <a href="data_csv/${encodeURIComponent(e.csv)}" target="_blank" rel="noopener">bewijsdata ↗</a>`:''}</cite></blockquote>`;}
function scoreHTML(value,denominator=''){
 const p=numberParts(value);
 return `${esc(p.integer)}${p.decimal?`<span class="score-decimal">${esc(p.decimal)}</span>`:''}${denominator?`<span class="score-denominator">/${denominator}</span>`:''}`;
}
function render(focus=false){
 const r=currentReport=report(data,current,'all'),v=overview(r);
 $('result').hidden=false;$('intro').hidden=true;$('chooser').open=false;$('chooser-summary').textContent='Andere gemeente kiezen';
 $('result-title').textContent=current.name;$('result-kind').textContent=current.upload?'Uw gemeentespiegel · indicatieve scan':'Uw gemeentespiegel · GNMI-onderzoek 2026–2030';
 $('reference-note').textContent=v.reference;
 $('result-source').textContent=`Bron: ${current.file}${current.upload?' · eigen upload':' · onderzoek 17 september 2026'}`;
 $('upload-notice').hidden=!current.upload;$('copy-link').hidden=!!current.upload;
 $('download-pdf').textContent='Download overzicht · 1 A4 ↓';
 $('scores').innerHTML=[
  {value:scoreHTML(current.total,30),label:current.upload?'Totaalscore* · indicatief':'Totaalscore*'},
  {value:scoreHTML(r.rank),label:v.rankLabel},
  {value:scoreHTML(r.mean,30),label:v.averageLabel},
  {value:scoreHTML(r.breadth,10),label:'Mobiliteitsthema’s aanwezig'}
 ].map(c=>`<article class="score-card"><span class="score-value">${c.value}</span><span class="score-label">${esc(c.label)}</span></article>`).join('');
 $('score-footnote').textContent=v.footnote;
 $('personal-summary').textContent=v.profile;
 const bins={};$('distribution').innerHTML=r.peers.map(m=>{const bucket=Math.round(m.total),stack=bins[bucket]||0;bins[bucket]=stack+1;return `<span class="dist-dot" style="left:${2+m.total/30*96}%;bottom:${4+stack*7}px" title="${esc(m.name)}: ${fmt(m.total)}"></span>`;}).join('')+`<span class="dist-marker" style="left:${2+current.total/30*96}%"><span style="transform:translateX(${current.total>24?-100:current.total<6?0:-50}%)">Uw score · ${fmt(current.total)}</span></span>`;
 $('distribution').style.height=Math.max(70,12+Math.max(...Object.values(bins))*7)+'px';
 $('theme-chart').innerHTML=v.themes.map(t=>`<div class="theme-row" data-theme="${t.code}"><strong class="theme-title">${esc(t.short)}</strong><div class="intensity"><div class="tracks"><div class="track" role="img" aria-label="Uw gemeente: ${t.level} van 3"><span style="width:${t.level/3*100}%"></span></div><div class="track reference" role="img" title="${esc(v.averageLabel)}: ${fmt(t.mean)} van 3" aria-label="${esc(v.averageLabel)}: ${fmt(t.mean)} van 3"><span style="width:${t.mean/3*100}%"></span></div></div><span class="intensity-value" aria-label="Uw score ${t.level} van 3">${t.level}/3</span></div><div class="prevalence" aria-label="Genoemd in ${t.count} van ${v.n} andere akkoorden"><strong>${Math.round(t.percent)}%</strong><small>${t.count}/${v.n}</small></div></div>`).join('');
 $('own-evidence').innerHTML=r.themes.map(t=>`<article class="evidence-block"><h3>${esc(t.short)}</h3>${t.own.length?t.own.map(e=>evidenceHTML(e,current.file)).join(''):'<p class="small">Geen passage aangetroffen in de gebruikte akkoordtekst.</p>'}</article>`).join('');
 $('opportunities').innerHTML=v.priorities.length?v.priorities.map(t=>`<article class="opportunity"><span class="badge">${esc(t.status)}<br>Wel in ${esc(t.presence)}</span><h3>${esc(t.short)}</h3><p>${esc(t.description)}</p><p class="question">${esc(t.question)}</p><a href="${t.groupInfo.url}" target="_blank" rel="noopener">Verken dit bij ${t.groupInfo.name} ↗</a></article>`).join(''):'<p class="notice">Alle tien thema’s zijn uitgewerkt in maatregelen of een programma. Bespreek mogelijke vervolgstappen met GNMI.</p>';
 $('network').innerHTML=v.network.map(g=>`<a class="network-chip" href="${g.url}" target="_blank" rel="noopener">${g.name} ↗</a>`).join('');
 $('scan-review').hidden=!current.upload;
 if(current.upload){$('review-controls').innerHTML=r.themes.map(t=>`<div class="review-row"><label for="review-${t.code}">${esc(t.short)}</label><select id="review-${t.code}" data-code="${t.code}">${labels.map((l,i)=>`<option value="${i}" ${i===t.level?'selected':''}>${i} · ${l}</option>`).join('')}</select></div>`).join('');$('review-controls').querySelectorAll('select').forEach(s=>s.addEventListener('change',()=>{const id=s.id;updateUpload(current,s.dataset.code,Number(s.value));render();$('scan-review').open=true;$(id).focus();}));}
 if(focus){$('result-title').focus({preventScroll:true});$('result').scrollIntoView({behavior:'smooth',block:'start'});}
}
$('copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);$('copy-link').textContent='Link gekopieerd ✓';}catch{$('copy-link').textContent='Kopieer de URL uit uw adresbalk';}});
$('download-pdf').addEventListener('click',async()=>{const button=$('download-pdf');button.disabled=true;button.textContent='PDF wordt gemaakt…';try{if(!window.PDFLib||!window.fontkit)throw new Error('De PDF-module is niet geladen. Vernieuw de pagina.');const resources=await Promise.all(['assets/gnmi-logo.jpg','assets/fonts/OpenSans-400.ttf','assets/fonts/OpenSans-700.ttf'].map(async path=>{const response=await fetch(path);if(!response.ok)throw new Error('De huisstijl kon niet worden geladen.');return new Uint8Array(await response.arrayBuffer());}));const bytes=await makePDF(currentReport,window.PDFLib,resources[0],{fontkit:window.fontkit,regular:resources[1],bold:resources[2]});const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download='GNMI-Gemeentespiegel-'+current.name.replace(/[^\p{L}\p{N}-]/gu,'-')+(current.upload?'-indicatief':'')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);button.textContent='PDF gedownload · 1 A4 ↓';}catch(e){button.textContent='PDF mislukt · probeer opnieuw';fail('De PDF kon niet worden gemaakt: '+e.message);}finally{button.disabled=false;}});
$('scan-document').addEventListener('click',async()=>{
 if(busy||!data)return;const name=$('upload-name').value.trim(),file=$('document').files[0],pasted=$('paste-text').value.trim();if(!name){fail('Vul de naam van uw gemeente in.');return;}if(!file&&!pasted){fail('Selecteer een coalitieprogramma of plak de akkoordtekst.');return;}if(file&&file.size>15*1024*1024){fail('Dit bestand is groter dan 15 MB. Verklein het bestand of plak de relevante akkoordtekst.');return;}
 busy=true;$('scan-document').disabled=true;status('Uw akkoord wordt lokaal gelezen…');try{let pages=[],textLength=0;const addPage=(page,text)=>{textLength+=text.length;if(textLength>MAX_DOCUMENT_TEXT)throw new Error('De tekst is te groot. Gebruik alleen het coalitieprogramma.');pages.push({page,text});};
  if(file){const ext=file.name.split('.').pop().toLowerCase();if(ext==='pdf'){const pdfjs=await import('./vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',import.meta.url).href;const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,stopAtErrors:true,useSystemFonts:true}).promise;try{if(pdf.numPages>400)throw new Error('Deze PDF heeft meer dan 400 pagina’s. Upload alleen het coalitieprogramma.');for(let i=1;i<=pdf.numPages;i++){status(`Pagina ${i} van ${pdf.numPages} lezen…`);const page=await pdf.getPage(i),content=await page.getTextContent();addPage(String(i),content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join(''));}}finally{await pdf.destroy();}}
   else if(ext==='txt')addPage('',await file.text());
   else if(ext==='docx'){const zip=await window.JSZip.loadAsync(await file.arrayBuffer());const xml=await readDocxXml(zip.file('word/document.xml'));const dom=new DOMParser().parseFromString(xml,'application/xml');if(dom.querySelector('parsererror'))throw new Error('De documenttekst kan niet worden gelezen. Gebruik een PDF of TXT.');addPage('',[...dom.getElementsByTagNameNS('*','p')].map(p=>p.textContent).join('\n'));}
   else throw new Error('Gebruik een PDF, DOCX of TXT.');
  }else addPage('',pasted);
  const count=pages.reduce((s,p)=>s+p.text.trim().length,0);if(count<300)throw new Error('Er is te weinig leesbare tekst gevonden (minimaal 300 tekens). Een gescande PDF heeft eerst OCR nodig; u kunt ook de akkoordtekst plakken.');if(count>1500000)throw new Error('De tekst is te groot. Gebruik alleen het coalitieprogramma.');
  current=scan(name,pages,file?.name||'Geplakte akkoordtekst');const u=new URL(location.href);u.searchParams.delete('gemeente');history.replaceState({},'',u);render(true);status('Uw indicatieve scan is klaar. Controleer de passages en de voorgestelde scores.');
 }catch(e){fail(e.name==='PasswordException'?'De PDF is beveiligd. Upload een leesbare versie zonder wachtwoord.':e.message||'Het bestand kan niet worden gelezen.');}finally{busy=false;$('scan-document').disabled=false;}
});
try {
 const response = await fetch(new URL('./onderzoek.json', import.meta.url));
 if (!response.ok) throw new Error('data');
 data = await response.json();

 const select = $('municipality');
 const names = [...data.municipalities.map(m => m.name), ...data.missing];
 for (const name of names.sort((a, b) => a.localeCompare(b, 'nl'))) {
  let label = name;
  if (data.missing.includes(name)) {
   label += name === 'Leiden' ? ' · geen inhoudelijk akkoord' : ' · akkoord ontbreekt';
  }
  select.add(new Option(label, name));
 }
 select.disabled = false;
 $('show-profile').disabled = false;

 const requestedName = new URL(location.href).searchParams.get('gemeente');
 const municipality = data.municipalities.find(m => m.name === requestedName);
 if (municipality) {
  select.value = municipality.name;
  current = municipality;
  render();
 }
} catch {
 fail('De onderzoeksgegevens konden niet worden geladen. Vernieuw de pagina en controleer uw internetverbinding.');
}
