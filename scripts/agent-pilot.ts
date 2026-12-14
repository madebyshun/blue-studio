import {readFileSync} from 'node:fs';
import {pilot} from '../packages/agents/pilot';
if(!process.argv[2])throw Error('Pass a reconciled JSON export. Never use sample data for reporting.');
console.log(JSON.stringify(pilot(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2));
