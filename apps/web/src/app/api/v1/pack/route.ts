import {checkout} from '../../../../../../../packages/agents/checkout';
export const runtime='nodejs';
export const maxDuration=240;
export const POST=(req:Request)=>checkout(req);
