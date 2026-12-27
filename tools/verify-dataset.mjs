import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const load=key=>readFile(new URL('../src/data/'+key+'.ts',import.meta.url));
const identity=createHash('sha256').update(await load('matter')).update(Buffer.from([0])).update(await load('periodic')).digest('hex');
if(!(await load('provenance')).toString().includes("const DATASET_SHA256 = '"+identity+"'"))throw Error('Dataset changed. Review the bundled source files before updating their SHA-256.');
