import {direct} from '../../../../../../../packages/agents/venice-director';
export const runtime='nodejs';
export const maxDuration=180;
export const POST=(req:Request)=>direct(req);
