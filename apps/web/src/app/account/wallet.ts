/**
 * Paying from a wallet in the browser, with nothing installed on our side: wallets announce themselves (EIP-6963) and take
 * plain requests (EIP-1193). The wallet shows the amount and the person agrees there. Blew never sees a key and cannot move money.
 */
export type Provider={request:(a:{method:string;params?:unknown[]})=>Promise<unknown>};
export type Wallet={id:string;name:string;icon?:string;provider:Provider};
export type Ask={intent:string;amount:string;address:string;network:string;chain_id:number;token:string;credits:number;expires_at:string};

const ADDRESS=/^0x[0-9a-fA-F]{40}$/,CHAINS:Record<number,{chainName:string;rpcUrls:string[];blockExplorerUrls:string[]}>={
  8453:{chainName:'Base',rpcUrls:['https://mainnet.base.org'],blockExplorerUrls:['https://basescan.org']},
  84532:{chainName:'Base Sepolia',rpcUrls:['https://sepolia.base.org'],blockExplorerUrls:['https://sepolia.basescan.org']}
};
/** The call that sends exactly this much USDC to this address: transfer(address,uint256). USDC has six decimals. */
export function transferData(ask:Pick<Ask,'address'|'amount'>){
  if(!ADDRESS.test(ask.address)||!/^\d{1,4}\.\d{6}$/.test(ask.amount))throw new Error('This payment request is not readable. Start again.');
  return '0xa9059cbb'+ask.address.slice(2).toLowerCase().padStart(64,'0')+BigInt(ask.amount.replace('.','')).toString(16).padStart(64,'0');
}
class Said extends Error{}
const codeOf=(e:unknown)=>{const x=e as {code?:number;data?:{originalError?:{code?:number}}}|null;return x?.data?.originalError?.code??x?.code;};
/** Says what went wrong in words. Nothing left the wallet in any of these cases. */
function plain(e:unknown){
  if(e instanceof Said)return e;
  const code=codeOf(e),text=String((e as Error)?.message??'');
  if(code===4001||code===5000||/reject|denied|cancel/i.test(text))return new Error('You closed the request in your wallet. Nothing was sent.');
  if(code===-32002)return new Error('Your wallet is already asking you something. Open it and answer there.');
  if(/insufficient|exceeds balance/i.test(text))return new Error('This wallet does not hold enough. You need the USDC, and a little ETH on Base for the network fee.');
  return new Error('Your wallet could not send the payment. Nothing was charged.');
}
/** Asks the wallet to send the payment. Comes back once the wallet has sent it, which is not yet proof that it arrived. */
export async function payFrom(provider:Provider,ask:Ask){
  const net=CHAINS[ask.chain_id],chainId='0x'+ask.chain_id.toString(16),data=transferData(ask);
  if(!net||!ADDRESS.test(ask.token))throw new Error('This payment request is not readable. Start again.');
  const on=async()=>String(await provider.request({method:'eth_chainId'})).toLowerCase()===chainId;
  try{
    const from=(await provider.request({method:'eth_requestAccounts'}) as string[])?.[0];
    if(!ADDRESS.test(from??''))throw new Error('no account');
    if(!await on()){
      try{await provider.request({method:'wallet_switchEthereumChain',params:[{chainId}]});}
      catch(e){
        if(codeOf(e)!==4902)throw e;
        await provider.request({method:'wallet_addEthereumChain',params:[{chainId,...net,nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18}}]});
      }
      // The same token address can mean something else on another chain, so nothing is sent until the wallet says it has switched.
      if(!await on())throw new Said(`Switch your wallet to ${net.chainName}, then try again. Nothing was sent.`);
    }
    await provider.request({method:'eth_sendTransaction',params:[{from,to:ask.token,value:'0x0',data}]});
  }catch(e){throw plain(e);}
}
/** Collects the wallets in this browser and calls back each time one more shows up. Returns how to stop. */
export function findWallets(found:(all:Wallet[])=>void){
  const all=new Map<string,Wallet>();
  const hear=(e:Event)=>{
    const d=(e as CustomEvent<{info?:{rdns?:string;uuid?:string;name?:string;icon?:string};provider?:Provider}>).detail,id=d?.info?.rdns||d?.info?.uuid;
    if(!id||typeof d.provider?.request!=='function')return;
    all.delete('browser');
    all.set(id,{id,name:String(d.info?.name||'your wallet').slice(0,40),icon:/^data:image\//.test(d.info?.icon??'')?d.info!.icon:undefined,provider:d.provider});
    found([...all.values()].slice(0,5));
  };
  window.addEventListener('eip6963:announceProvider',hear);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  // Browsers inside wallet apps, and older wallets, only set window.ethereum.
  const t=setTimeout(()=>{const old=(window as {ethereum?:Provider}).ethereum;if(!all.size&&typeof old?.request==='function'){all.set('browser',{id:'browser',name:'your wallet',provider:old});found([...all.values()]);}},300);
  return ()=>{clearTimeout(t);window.removeEventListener('eip6963:announceProvider',hear);};
}
