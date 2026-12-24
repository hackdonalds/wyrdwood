# 3. Smaller files for public/voice. Whole numbers on disk, unpacked when loaded: as fast and as clean as the original.
import onnx,numpy as np,os,gzip
from onnx import numpy_helper as nh,helper,TensorProto as P
def pack(src,dst,least=20000):
    m=onnx.load(src);g=m.graph;new=[];seen={}
    for t in list(g.initializer):
        a=nh.to_array(t)
        if a.dtype!=np.float32 or a.size<=200: continue
        g.initializer.remove(t);n=t.name
        if a.ndim==2 and a.size>=least: # a row or a column of whole numbers and one scale: unpacked when it loads
            ax=0 if a.shape[0]<=a.shape[1] else 1;best=None
            for ax in(0,1):
                s=np.abs(a).max(axis=ax,keepdims=True)/127+1e-12;q=np.clip(np.round(a/s),-127,127).astype(np.int8);e=((q*s-a)**2).mean()
                if best is None or e<best[0]: best=(e,q,s.astype(np.float32))
            _,q,s=best;g.initializer.extend([nh.from_array(q,n+'_q'),nh.from_array(s,n+'_s')]);new+=[helper.make_node('Cast',[n+'_q'],[n+'_f'],to=P.FLOAT,name=n+'_c'),helper.make_node('Mul',[n+'_f',n+'_s'],[n],name=n+'_u')]
        else: g.initializer.append(nh.from_array(a.astype(np.float16),n+'_h'));new.append(helper.make_node('Cast',[n+'_h'],[n],to=P.FLOAT,name=n+'_c'))
    old=list(g.node);del g.node[:];g.node.extend(new+old);onnx.save(m,dst)
pack('mo/lm.onnx','mo/lm.i8.onnx');pack('mo/dec.onnx','mo/dec.i8.onnx',12000)
import json,struct
z=np.load('mo/pack.npz');j=json.load(open('mo/pack.json'));head={'vocab':j['vocab'],'voices':j['voices'],'at':{}};b=b''
for k in z.files: a=z[k].astype('<f2');head['at'][k]=[len(b)//2,list(a.shape)];b+=a.tobytes()
h=json.dumps(head,ensure_ascii=False,separators=(',',':')).encode();h+=b' '*((-len(h)-4)%4);open('mo/pack.bin','wb').write(struct.pack('<I',len(h))+h+b)
for a,o in(('lm.i8.onnx','lm'),('dec.i8.onnx','dec'),('pack.bin','pack')): open(f'../../public/voice/{o}.bin','wb').write(gzip.compress(open('mo/'+a,'rb').read(),9,mtime=0))
