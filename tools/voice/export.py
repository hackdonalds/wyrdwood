# 1. MakoraTTS as two networks for the browser, checked against the original. See README.md here.
import math,sys,torch,numpy as np,torch.nn as nn,torch.nn.functional as F
sys.path.insert(0,'mk');from run_tts import MakoraTTS
torch.set_grad_enabled(False);T=MakoraTTS(threads=4,voice_prompt='v/bill_boerst.wav');M=T.model;lm=M.flow_lm.float().eval();mi=M.mimi.float().eval()
def rope(x,pos,D): # x: [T,H,D]
    fr=torch.exp(torch.arange(D//2,dtype=torch.float32)*(-math.log(10000.)*2/D));a=(pos.float()[:,None]*fr[None])[:,None];x=x.reshape(x.shape[0],x.shape[1],D//2,2);r,i=x[...,0],x[...,1];c,s=torch.cos(a),torch.sin(a);return torch.stack([r*c-i*s,r*s+i*c],-1).flatten(2)
def attn(L,x,past,pos,H,D,ctx,first=None): # past: [2,P,H,D]
    n=x.shape[0];p=L.self_attn.in_proj(x);q,k,v=p[:,:H*D].reshape(n,H,D),p[:,H*D:2*H*D].reshape(n,H,D),p[:,2*H*D:].reshape(n,H,D);q=rope(q,pos,D);k=rope(k,pos,D);kv=torch.cat([past,torch.stack([k,v])],1);K,V=kv[0].transpose(0,1),kv[1].transpose(0,1)
    m=kv.shape[1];pk=torch.arange(m)-m+n;pq=torch.arange(n);d=pq[:,None]-pk[None];ok=(d>=0)&(d<ctx);ok=ok if first is None else ok&((pk+first)>=0)[None];a=(q.transpose(0,1)@K.transpose(1,2))/math.sqrt(D);a=a.masked_fill(~ok[None],-1e9).softmax(-1);return L.self_attn.out_proj((a@V).transpose(0,1).reshape(n,H*D)),kv
class LM(nn.Module):
    def __init__(s): super().__init__();s.l=lm
    def forward(s,emb,past,noise,other,push):
        x=emb;pos=torch.arange(emb.shape[0])+past.shape[0];out=[]
        for i,L in enumerate(s.l.transformer.layers):
            a,kv=attn(L,L.norm1(x),past[:,i].transpose(0,1),pos,8,64,10**6);x=x+a;x=x+L.linear2(F.gelu(L.linear1(L.norm2(x)),approximate='tanh'));out.append(kv[:,-emb.shape[0]:])
        z=s.l.z_proj(s.l.out_norm(x)[-1:]);return s.l.flow_net(other+push*(z-other),noise),s.l.out_eos(z),torch.stack(out).permute(2,0,1,3,4),z
C=49 # what the decoder remembers of each of its layers
class Dec(nn.Module):
    def __init__(s): super().__init__();s.q=mi.quantizer;s.up=mi.upsample.convtr;s.t=mi.decoder_transformer;s.d=mi.decoder;s.std=nn.Parameter(lm.emb_std);s.mean=nn.Parameter(lm.emb_mean)
    def forward(s,lat,pos,kv,*st):
        st=list(st);new=[]
        def conv(m,x):
            p=st.pop(0) if m._effective_kernel_size>m._stride else None
            if p is not None: x=torch.cat([p,x],-1);new.append(x[...,-(m._effective_kernel_size-m._stride):])
            return m.conv(x)
        def tr(m,x):
            p=st.pop(0);y=m.convtr(x);n=p.shape[-1];b=m.convtr.bias;y=torch.cat([y[...,:n]+p,y[...,n:]],-1);t=y[...,-n:];new.append(t-b[:,None] if b is not None else t);return y[...,:-n]
        x=s.q((lat*s.std+s.mean).T[None]);x=tr(s.up,x);x=x[0].T;t=s.t
        if t.input_proj is not None: x=t.input_proj(x)
        P=torch.arange(x.shape[0])+pos;K=[]
        for i,L in enumerate(t.transformer.layers): a,k=attn(L,L.norm1(x),kv[i],P,4,32,50,pos);x=x+L.layer_scale_1(a);x=x+L.layer_scale_2(L.linear2(F.gelu(L.linear1(L.norm2(x)),approximate='tanh')));K.append(k[:,-C:])
        x=t.output_projs[0](x).T[None]
        for m in s.d.model:
            n=type(m).__name__
            if n=='StreamingConv1d': x=conv(m,x)
            elif n=='StreamingConvTranspose1d': x=tr(m,x)
            elif n=='SEANetResnetBlock':
                v=x
                for q in m.block: v=conv(q,v) if type(q).__name__=='StreamingConv1d' else q(v)
                x=x+v
            else: x=m(x)
        return (x[0,0],torch.stack(K),*new)
def states():
    from pocket_tts.modules.stateful_module import init_states
    S=init_states(mi,1,8);names=[];
    order=[mi.upsample.convtr]
    for m in mi.decoder.model:
        for q in ([m] if hasattr(m,'init_state') else [b for b in getattr(m,'block',[]) if hasattr(b,'init_state')]): order.append(q)
    r=[]
    for q in order:
        d=q.init_state(1,1);x=d.get('partial',d.get('previous'))
        if x is not None and x.shape[-1]>0: r.append(torch.zeros_like(x))
    return r
if __name__=='__main__':
    # same as the original?
    A,D=LM().eval(),Dec().eval();st=states();print('states',[tuple(x.shape) for x in st]);lat=torch.randn(9,32)*.5
    from pocket_tts.modules.stateful_module import init_states
    ref=mi.decode_from_latent((lat*lm.emb_std+lm.emb_mean)[None],init_states(mi,1,9*16))[0,0]
    kv=torch.zeros(12,2,C,4,32);o=[];pos=0;s2=st
    for c in(1,3,5): y,kv,*s2=D(lat[pos:pos+c],torch.tensor(pos*16),kv,*s2);o.append(y);pos+=c
    print('decoder differs by',float((torch.cat(o)-ref).abs().max()),'of',float(ref.abs().max()))
    emb=torch.randn(7,512)*.3;S=init_states(lm,1,7);n=torch.randn(1,32);x=lm.transformer(emb[None],S);z=lm.z_proj(lm.out_norm(x)[:,-1]);r=lm.flow_net(z,n);p=torch.zeros(0,8,2,8,64);O=torch.zeros(1,64);o=torch.ones(1);a,e,k,_=A(emb[:4],p,n,O,o);a,e,k,_=A(emb[4:],k,n,O,o);print('language model differs by',float((a-r).abs().max()))
    torch.onnx.export(A,(emb[:4],torch.zeros(5,8,2,8,64),n,O,o),'mo/lm.onnx',input_names=['emb','past','noise','other','push'],output_names=['latent','eos','kv','cond'],dynamic_axes={'emb':{0:'t'},'past':{0:'p'},'kv':{0:'t'}},opset_version=17,dynamo=False)
    nm=['s%d'%i for i in range(len(st))];torch.onnx.export(D,(lat[:3],torch.tensor(0),torch.zeros(12,2,C,4,32),*st),'mo/dec.onnx',input_names=['lat','pos','kv']+nm,output_names=['wav','kv_']+[x+'_' for x in nm],dynamic_axes={'lat':{0:'n'},'wav':{0:'w'}},opset_version=17,dynamo=False)
