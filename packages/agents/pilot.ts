import {z} from 'zod';
const receipt=z.strictObject({
  agentId:z.string().regex(/^[a-zA-Z0-9_-]{3,80}$/),
  orderId:z.string().min(1),
  tx:z.string().regex(/^0x[\da-fA-F]{64}$/),
  network:z.enum(['eip155:8453','eip155:84532']),
  at:z.iso.datetime({offset:true}),
  status:z.enum(['settled','refunded','pending']),
  usdcMicros:z.number().int().positive(),
  delivered:z.boolean(),
  internal:z.boolean()
});
export function pilot(input:unknown,now=Date.now()){
  const rows=z.array(receipt).parse(input);
  const txs=new Set<string>(),orders=new Set<string>();
  const groups=new Map<string,number[]>();
  let revenue=0;
  for(const row of rows){
    if(row.network!=='eip155:8453'||row.internal)continue;
    const tx=row.tx.toLowerCase();
    if(txs.has(tx)||orders.has(row.orderId))throw Error('Duplicate settlement or order. Reconcile export first.');
    txs.add(tx);orders.add(row.orderId);
    if(!row.delivered||row.status!=='settled')continue;
    const at=Date.parse(row.at);
    if(at>now)throw Error('Future settlement');
    const times=groups.get(row.agentId)??[];
    times.push(at);groups.set(row.agentId,times);
    revenue+=row.usdcMicros;
    if(!Number.isSafeInteger(revenue))throw Error('Amount overflow');
  }
  const day=86400000;
  let retained=0,pending=0;
  for(const times of groups.values()){
    times.sort((a,b)=>a-b);
    if(times.some(t=>t-times[0]>=day&&t-times[0]<=7*day))retained++;
    else if(now<times[0]+7*day)pending++;
  }
  return {target:10,paidAgents:groups.size,retained,pending,missed:groups.size-retained-pending,
    remaining:Math.max(0,10-retained),deliveredUsdcMicros:revenue};
}
