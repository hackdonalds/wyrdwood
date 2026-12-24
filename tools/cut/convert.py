# whole-number convolutions back to ordinary ones (fast in a browser); the weights stay small on disk and are unpacked when it loads
import onnx,numpy as np,gzip,sys
from onnx import numpy_helper as nh,helper,TensorProto as P
def build(lv,out):
    m=onnx.load('silueta.onnx');g=m.graph;I={i.name:nh.to_array(i) for i in g.initializer};by={o:n for n in g.node for o in n.output};use={}
    for n in g.node:
        for i in n.input: use.setdefault(i,[]).append(n)
    dead=set();new=[];add=[];ren={}
    for n in g.node:
        if n.op_type!='ConvInteger': continue
        d=by[n.input[0]];w=I[n.input[1]].astype(np.float32);zp=I[n.input[3]].astype(np.float32) if len(n.input)>3 else 0;w=w-(zp.reshape((-1,1,1,1)) if np.ndim(zp) and np.size(zp)>1 else zp)
        c=use[n.output[0]][0];mu=use[c.output[0]][0];sc=[i for i in mu.input if i!=c.output[0]][0];sm=by[sc];sw=[I[i] for i in sm.input if i in I][0].astype(np.float32);W=w*(sw.reshape((-1,1,1,1)) if sw.size>1 else sw)
        k=np.abs(W.reshape(W.shape[0],-1)).max(1).reshape(-1,1,1,1)/lv+1e-12;q=np.clip(np.round(W/k),-lv,lv).astype(np.int8);nm=n.input[1]+'_w';add+=[nh.from_array(q,nm+'q'),nh.from_array(k.astype(np.float32),nm+'s')]
        new+=[(n,[helper.make_node('Cast',[nm+'q'],[nm+'f'],to=P.FLOAT,name=nm+'c'),helper.make_node('Mul',[nm+'f',nm+'s'],[nm],name=nm+'m'),helper.make_node('Conv',[d.input[0],nm],[mu.output[0]],name=nm+'v',**{a.name:helper.get_attribute_value(a) for a in n.attribute})])];dead|={id(n),id(c),id(mu),id(sm),id(d)}
    rep={id(n):l for n,l in new};nodes=[]
    for n in g.node:
        if id(n) in rep: nodes+=rep[id(n)]
        elif id(n) not in dead: nodes.append(n)
    first=g.output[0].name;del g.output[1:];need={first};keep=[]
    for n in reversed(nodes):
        if any(o in need for o in n.output): keep.append(n);need|=set(n.input)
    del g.node[:];g.node.extend(reversed(keep));g.initializer.extend(add);k=[i for i in g.initializer if i.name in need];del g.initializer[:];g.initializer.extend(k);m2=onnx.helper.make_model(g,opset_imports=m.opset_import);m2.ir_version=m.ir_version
    d=m2.SerializeToString();open(out,'wb').write(d);z=gzip.compress(d,9);print('levels',lv,round(len(d)/1e6,1),'MB, zipped',round(len(z)/1e6,1),flush=True)
for lv in map(int,sys.argv[1:]): build(lv,f's{lv}.onnx')
