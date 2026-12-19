"""Python 3 + curl. Read-only Monad archive RPC. No wallet or transactions."""
import json,subprocess,datetime
URL='https://rpc.monad.xyz'
POOL='0x80f00661b13cc5f6ccd3885be7b4c9c67545d585'
W='0x3bd359c1119da7da1d913d1c4d2b7c461115433a'
U='0x754704bc059f8c67012fed69bc8a327a5aafb603'
STABLE={U,'0x00000000efe302beaa2b3e6e1b18d08d69a9012a','0xe7cd86e13ac4309349f30b3435a9d337750fc82d'}
TOPIC='0xe413a321e8681d831f4dbccbca790d2952b56f977908e45be37335533e005286'
TX=['0xd3c59143cee0999e3a66e1a0d868ab95e7d0d991df6e5087419eb57b2921d84d','0xe492eb4f8e7c840544e2131f204e221e66b8d22e01afb8513dbe57e6c6d01d47','0xe9b34d9938634b9df2562c9dbf1e17b1b9a755ef6bd63e8c60b15c7e13e1d5c1','0x4edf51d55dd36665c6376fb7285ce1e2ad172b5cd70d3f931b4f6ed689770b33']
def batch(arr):
    req=[dict(jsonrpc='2.0',method=m,params=p,id=i) for i,(m,p) in enumerate(arr)]
    raw=subprocess.check_output(['curl','-fsS','--retry','2','--max-time','45','-H','Content-Type: application/json','-d',json.dumps(req),URL])
    v=json.loads(raw)
    if not isinstance(v,list) or len(v)!=len(req): raise ValueError('Incomplete batch')
    r=sorted(v,key=lambda x:x['id'])
    for i,x in enumerate(r):
        if i!=x['id'] or 'result' not in x:raise ValueError(x)
    return [x['result'] for x in r]
def addr(t):return '0x'+t[-40:].lower()
def call(to,sel,a,b):
    return ('eth_call',[dict(to=to,data='0x'+sel+a[2:].zfill(64)),hex(b)])
def words(v):return [int(v[j:j+64],16) for j in range(2,len(v),64)]
def main():
    logs=[]
    for start in (127985700,127988700):
        logs+=sum(batch([('eth_getLogs',[dict(address=POOL,fromBlock=hex(j),toBlock=hex(j+99),topics=[TOPIC])]) for j in range(start,start+3000,100)]),[])
    assert len(logs)==len(set((x['transactionHash'],x['logIndex']) for x in logs))
    stable=[x for x in logs if addr(x['topics'][1])==W and addr(x['topics'][2]) in STABLE]
    cases=[]
    for tx in TX:
        x,=[x for x in stable if x['transactionHash']==tx and addr(x['topics'][2])==U]
        cases.append((x,int(x['blockNumber'],16),addr(x['topics'][3])))
    out=dict(same_block=127986932,chain=143,pool=POOL,blocks=[127985700,127991699],events=len(logs),wmon_stable=len(stable),addresses=len(set(x['topics'][3] for x in stable)),cases=[])
    res=batch([('eth_chainId',[])]+[call(POOL,sel,a,b-k) for x,b,u in cases for k in (100,1,b-127986932) for sel,a in [('35ea6a75',U),('35ea6a75',W),('bf92857c',u),('4417a583',u)]])
    assert int(res.pop(0),16)==143
    queries=[]
    for x,b,u in cases:
        case=dict(account_suffix=u[-8:],tx=x['transactionHash'],block=b,logIndex=int(x['logIndex'],16),utc=datetime.datetime.fromtimestamp(int(x['blockTimestamp'],16),datetime.timezone.utc).isoformat(),liquidated_USDC=words(x['data'])[0]/1e6,observations=[])
        out['cases'].append(case)
        for k in (100,1,b-127986932):
            usd,w,acct,cfg=[words(res.pop(0)) for _ in range(4)]
            assert cfg[0]==(1<<(2*usd[7]))+(2<<(2*w[7]))
            assert (usd[0]>>48)&255==6
            debtToken='0x'+format(usd[10],'040x')
            queries.extend([call(debtToken,'70a08231',u,b-k),('eth_getBlockByNumber',[hex(b-k),False])])
            case['observations'].append(dict(block=b-k,hf18=acct[5],debt_token=debtToken,LT_bps=(w[0]>>16)&65535,bonus_bps=((w[0]>>32)&65535)-10000))
    res=batch(queries)
    for (x,b,u),case in zip(cases,out['cases']):
        for obs in case['observations']:
            debt=int(res.pop(0),16)
            assert debt>0
            h=obs['hf18']//10**14
            r=((11000-h)*debt+10999)//11000 if 10000<=h<10500 else 0
            obs.update(seconds_before=int(x['blockTimestamp'],16)-int(res.pop(0)['timestamp'],16),debt_USDC=debt/1e6,HF=obs['hf18']/1e18,model_R_USDC=r/1e6,model_outflow_USDC=(r+r//200)/1e6)
    print(json.dumps(out,indent=2))
if __name__=='__main__':main()
