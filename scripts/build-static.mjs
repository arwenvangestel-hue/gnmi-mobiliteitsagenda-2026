import fs from 'node:fs';
const directories=new Set(['assets','data','data_csv','onderzoeksdossier','rapport_tekst','vergelijking','visualisaties']);
fs.rmSync('public',{recursive:true,force:true});fs.mkdirSync('public');
for(const entry of fs.readdirSync('.',{withFileTypes:true})){
 if((entry.isDirectory()&&directories.has(entry.name))||(entry.isFile()&&/\.(html|css|js|svg|png|jpe?g|webp|ico|xml|txt)$/i.test(entry.name))){fs.cpSync(entry.name,'public/'+entry.name,{recursive:true})}
}
