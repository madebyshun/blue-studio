export async function post<T=any>(action:string,body:object={}):Promise<T>{
  const r=await fetch('/api/account/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);
  if(!r)throw new Error('No connection. Try again.');
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'Something went wrong. Try again.');
  return data;
}
