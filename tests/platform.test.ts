import test from 'node:test';
import assert from 'node:assert/strict';
import {createApiKey,getAuthStatus,isValidBaseAddress,verifyApiKey} from '../packages/platform/auth';
import {assertSafeExternalUrl,getStorageStatus,signAssetAccess,verifyAssetAccess} from '../packages/platform/storage';
import {BASE_MAINNET_CHAIN_ID,buildX402PaymentRequired,estimateUnitEconomics,getBillingStatus} from '../packages/platform/billing';

test('agent API key creation and constant-time verification work safely',()=>{
  const key=createApiKey('bsk_live');
  assert.ok(key.token.startsWith('bsk_live_'));
  assert.equal(verifyApiKey(key.token,key.hash),true);
  assert.equal(verifyApiKey(key.token+'x',key.hash),false);
  assert.equal(verifyApiKey('','invalid'),false);
});

test('signed object URLs validate signature and enforce expiry',()=>{
  const secret='blue-studio-test-signing-secret-012345';
  const now=1_765_000_000_000;
  const signed=signAssetAccess('a'.repeat(32),'owner1',secret,60,now);
  assert.equal(verifyAssetAccess('a'.repeat(32),'owner1',signed.exp,signed.sig,secret,now+30_000),true);
  assert.equal(verifyAssetAccess('a'.repeat(32),'owner2',signed.exp,signed.sig,secret,now+30_000),false);
  assert.equal(verifyAssetAccess('a'.repeat(32),'owner1',signed.exp,signed.sig,secret,now+90_000),false);
});

test('SSRF URL guard blocks private/loopback/non-HTTPS URLs and allows HTTPS public URLs',()=>{
  assert.throws(()=>assertSafeExternalUrl('http://example.com/a.png'),/HTTPS/);
  for(const bad of ['https://localhost/a.png','https://127.0.0.1/a.png','https://169.254.169.254/latest','https://10.0.0.5/x.png','https://192.168.1.1/x.png','https://172.16.0.2/x.png']){
    assert.throws(()=>assertSafeExternalUrl(bad),/blocked/);
  }
  const ok=assertSafeExternalUrl('https://tryblue.studio/brand/bloom-original.png');
  assert.equal(ok.hostname,'tryblue.studio');
});

test('Base x402 payment requirements validate address, chainId 8453, and unit economics margin',()=>{
  const addr='0x1111111111111111111111111111111111111111';
  assert.equal(isValidBaseAddress(addr),true);
  assert.equal(isValidBaseAddress('0x123'),false);
  const req=buildX402PaymentRequired({payTo:addr,amountMicros:50_000,resource:'/api/quote'});
  assert.equal(req.chainId,BASE_MAINNET_CHAIN_ID);
  assert.equal(req.network,'base');
  assert.equal(req.asset,'USDC');
  assert.throws(()=>buildX402PaymentRequired({payTo:'invalid',amountMicros:50_000,resource:'/api/quote'}),/Base payTo/);
  const econ=estimateUnitEconomics({netRevenueUsd:10,providerAiUsd:3,infraUsd:1,feesAndRefundsUsd:1});
  assert.equal(econ.marginPct,50);
  assert.equal(econ.meetsTarget,true);
});

test('launch gate status accurately reflects missing production env vars',()=>{
  const emptyEnv={NODE_ENV:'test'} as NodeJS.ProcessEnv;
  const auth=getAuthStatus(emptyEnv);
  const storage=getStorageStatus(emptyEnv);
  const billing=getBillingStatus(emptyEnv);
  assert.equal(auth.productionReady,false);
  assert.equal(storage.productionReady,false);
  assert.equal(billing.web2CardReady,false);
  assert.equal(billing.baseX402Ready,false);
});
