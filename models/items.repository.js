import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));const file=()=>process.env.DOCTORS_FILE?path.resolve(process.env.DOCTORS_FILE):path.join(root,'data/doctors.json');
export async function readAll(){return JSON.parse(await readFile(file(),'utf8'));}
export async function writeAll(rows){const f=file();await mkdir(path.dirname(f),{recursive:true});const tmp=f+'.tmp';await writeFile(tmp,JSON.stringify(rows,null,2)+'\n');await rename(tmp,f);}
