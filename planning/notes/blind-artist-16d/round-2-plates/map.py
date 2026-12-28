import sys,time,json
from common import *
T0=time.process_time();LOG=[]
def tick(n):
    global T0;t=time.process_time();LOG.append((n,round(t-T0,1)));T0=t
def grid(n):
    lat=np.pi/2-(np.arange(n)+.5)/n*np.pi;lon=(np.arange(2*n)+.5)/n*np.pi-np.pi
    lo,la=np.meshgrid(lon,lat);return np.stack([np.sin(lo)*np.cos(la),np.sin(la),np.cos(lo)*np.cos(la)],-1).astype(F)
def up(a,n):
    """enlarge a coarse map, wrapping in longitude"""
    k=n//a.shape[0]
    if k==1:return a
    if a.ndim==3:return np.stack([up(a[...,i],n) for i in range(a.shape[2])],-1)
    p=np.pad(a,((4,4),(0,0)),mode='edge');p=np.concatenate([p[:,-4:],p,p[:,:4]],1)
    b=np.asarray(Image.fromarray(p.astype(F)).resize((p.shape[1]*k,p.shape[0]*k),Image.BICUBIC));return b[4*k:-4*k,4*k:-4*k]
def samp(a,P):
    n=a.shape[0];lo=np.arctan2(P[...,0],P[...,2]);la=np.arcsin(np.clip(P[...,1],-1,1))
    X=((lo+np.pi)/np.pi*n-.5)%(2*n);b=np.concatenate([a,a[:,:1]],1);return bil(b,X,(np.pi/2-la)/np.pi*n-.5)
def frame(P):
    c=np.maximum(np.hypot(P[...,0],P[...,2]),.02);z=np.zeros(P.shape[:-1],F)
    e=np.stack([P[...,2]/c,z,-P[...,0]/c],-1);return e,np.cross(P,e)   # east, north
def grad(h,P):
    n=h.shape[0];c=np.maximum(np.hypot(P[...,0],P[...,2]),.02);k=n/np.pi/2
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k/c;gy=-np.gradient(h,axis=0)*2*k
    e,nn=frame(P);return gx[...,None]*e+gy[...,None]*nn
def wblur(a,s):
    w=int(4*s)+2;return blur(np.concatenate([a[:,-w:],a,a[:,:w]],1),s)[:,w:-w]
def gully(P,slope,f,octs,seed,gain=.6,fb=1.):
    """branching gullies: patches of stripes laid along the slope, each octave turning to the slope the last one made. 1 on spurs, -1 in gullies"""
    sh=P.shape[:-1];Q=P.reshape(-1,3);S=slope.reshape(-1,3);o=np.empty(len(Q),F);B=60000
    ph=np.random.RandomState(seed).rand(4096).astype(F)*6.283
    for b in range(0,len(Q),B):
        p0=Q[b:b+B];s=S[b:b+B].copy();r=0;tt=0;a=1.
        for k in range(octs):
            fk=f*2.**k;p=p0*fk+200.5+k*7.3;i=np.floor(p).astype(np.int32);q=(p-i).astype(F);i&=4095
            t=np.cross(p0,s);t/=np.maximum(np.sqrt((t*t).sum(-1,keepdims=True)),1e-6);u=(q*t).sum(-1)
            w=q*q*(3-2*q);C=0;D=0
            for dx in(0,1):
                wx=w[:,0] if dx else 1-w[:,0];hx=_perm[(i[:,0]+dx)&4095]
                for dy in(0,1):
                    wy=wx*(w[:,1] if dy else 1-w[:,1]);hy=_perm[(hx+i[:,1]+dy)&4095]
                    for dz in(0,1):
                        ww=wy*(w[:,2] if dz else 1-w[:,2]);x=5.5*(u-dx*t[:,0]-dy*t[:,1]-dz*t[:,2])+ph[_perm[(hy+i[:,2]+dz)&4095]]
                        C=C+ww*np.cos(x);D=D+ww*np.sin(x)
            m=np.maximum(np.sqrt(C*C+D*D),.25);C=C/m;D=D/m
            r=r+a*C;tt+=a;s=s-(fb*a*D)[:,None]*t*np.sqrt((s*s).sum(-1,keepdims=True)).clip(.3,3);a*=gain
        o[b:b+B]=r/tt
    return o.reshape(sh)
from common import _perm
def srgb(*v):
    v=np.array(v,F)/255;return np.where(v<.04045,v/12.92,((v+.055)/1.055)**2.4).astype(F)

def make(n,seed=3,quick=False):
    R=np.random.RandomState(seed);P=grid(n);q=n//4;Pq=grid(q)
    # ---- plates, on the coarse grid: every pair of neighbours makes one feature along its border ----
    def plates(K,sep,seed,wa):
        c=[]
        while len(c)<K:
            v=R.normal(size=3);v/=np.linalg.norm(v)
            if all(v@w<np.cos(sep) for w in c):c.append(v)
        c=np.array(c,F);om=R.normal(size=(K,3)).astype(F);off=R.uniform(-.09,.09,K).astype(F)
        W=Pq+wa*np.stack([fbm(Pq,1.7,4,seed+k*101,.5) for k in range(3)],-1).astype(F)
        return c,om,off,W,np.stack([W@ci for ci in c],-1)+off
    def pairs(c,om,d):
        K=len(c)
        for i in range(K):
            for j in range(i):
                e=c[i]-c[j];l=np.linalg.norm(e);mx=np.maximum(d[...,i],d[...,j])
                if ((mx>=d.max(-1)-1e-6)&(np.abs(d[...,i]-d[...,j])<.03)).sum()<q*q*.0012:continue
                rest=np.max(np.delete(d,[i,j],-1),-1);lag=np.maximum(rest-mx,0)+np.maximum(rest-np.minimum(d[...,i],d[...,j]),0)*0
                cv=-(np.cross(om[i]-om[j],Pq)@(e/l));yield i,j,((d[...,i]-d[...,j])/l).astype(F),lag.astype(F),cv.astype(F)
    Z=lambda v:np.full((q,2*q),v,F)
    c,om,off,Wq,d=plates(12,.60,seed,.22)
    own=d.argmax(-1);s2=np.sort(d,-1);bmin=s2[...,-1]-s2[...,-2]
    belt=Z(0);fore=Z(0);sea=Z(-1);bc=Z(9);rift=Z(0);wid=1+.55*fbm(Pq,3.5,2,seed+15)
    for i,j,b,lag,cv in pairs(c,om,d):
        t=np.exp(-lag/.05);cl=ss(.05,1.3,cv)*t;sd=1 if R.rand()<.5 else -1;b=b*sd
        w=np.where(b>0,.03+.13*cl,.02+.035*cl)*wid
        belt=np.maximum(belt,cl*np.exp(-(b/w)**2));fore=np.maximum(fore,cl*np.exp(-((b+.03+w*1.9)/.05)**2))
        bc=np.minimum(bc,np.where(cv>.05,np.abs(b)+lag,9))
        kp=R.rand();op=ss(.1,1.6,-cv);rift=np.maximum(rift,op*t*np.exp(-(b/.03)**2))
        if kp<.42:sea=np.maximum(sea,(.02+.24*op)*(.45+.55*wid)-np.abs(b)-lag*.9)
    # old joins, long worn down, that take no notice of today's plates
    c2,om2,_,W2,d2=plates(9,.7,seed+33,.3);obelt=Z(0);bo=Z(9)
    for i,j,b,lag,cv in pairs(c2,om2,d2):
        cl=ss(.1,1.3,cv)*np.exp(-lag/.08);obelt=np.maximum(obelt,cl*np.exp(-(b/(.05*wid))**2));bo=np.minimum(bo,np.where(cv>.1,np.abs(b)+lag,9))
    tick('plates')
    # ---- sagging basins: bowls anywhere, any size ----------
    sag=Z(-1);Ws=Wq+.05*np.stack([fbm(Pq,4.5,2,seed+k*31+7) for k in range(3)],-1).astype(F)
    for k in range(11):
        v=norm(R.normal(size=3)).astype(F);a=norm(np.cross(v,R.normal(size=3))).astype(F);b=np.cross(v,a)
        ra=.05+.27*R.rand()**1.6;rb=ra*R.uniform(.3,.75)
        x=Ws@a;y=Ws@b;z=Ws@v;y=y+R.uniform(-2,2)*x*x
        sag=np.maximum(sag,np.where(z>0,(1-np.sqrt((x/ra)**2+(y/rb)**2))*rb,-1))
    gulf=(fore-.5)*.10
    m=fbm(Pq,2.6,3,seed+61,.5);typ=fbm(Pq,2.6,2,seed+71,.5)
    S=np.logaddexp(np.logaddexp(sea/.025,sag/.025),gulf/.025)*.025
    D=-(S+.05*m)+.12*np.clip(belt,0,1)+.04*obelt
    D,belt,obelt,fore,bc,bo,rift,bmin,m,typ,seaU,sagU=[up(np.asarray(x,F),n) for x in(D,belt,obelt,fore,np.minimum(bc,.8),np.minimum(bo,.8),rift,bmin,m,typ,sea,sag)]
    own=samp(own.astype(F),P).round().astype(int)
    # faulted steps: whole blocks shifted, so rifted coasts run straight and then jog
    _,_,idb=worley(P+.015*np.stack([perlin(P,11,seed+k+300) for k in range(3)],-1),9,seed+4)
    fault=ss(-.12,-.02,seaU)*(seaU>sagU)
    jogv=fault*(idb-.5)*.034
    # fold and fault grain beside the closing edges, old and new
    dv=c3(.41,.77,.49)
    def folds(b,s):
        b=(b+.007*n5+.0007*n6)[...,None]
        return (1-2*np.abs(perlin(P*5+dv*b*55,1,s)))*.5+(1-2*np.abs(perlin(P*22+dv*b*130,1,s+1)))*.5
    n5=fbm(P,6,3,seed+91,.55);n6=fbm(P,34,3 if n>600 else 2,seed+92,.6)
    grain=ss(.30,.06,bc);ograin=ss(.2,.04,bo)*(1-grain);fold=folds(bc,seed+81)*grain+folds(bo,seed+83)*ograin
    typ=typ+.45*belt+.35*obelt-.2;ragged=ss(.0,.35,typ);soft=ss(-.0,-.3,typ)
    D=D+ragged*(.030*n5+.010*n6+.04*(fold-.2*(grain+ograin)))+(1-ragged)*(1-soft)*(.014*n5+.005*n6)+soft*(.010*n5+.0022*n6)
    nc=fbm(P,17,4 if n>600 else 3,seed+95,.62);D=D+nc*.011*(.15+.85*ss(-.25,.6,fbm(P,5,2,seed+97)))
    wgt=np.hypot(P[...,0],P[...,2])
    o=np.argsort(D[::2,::2].ravel());cw=np.cumsum(wgt[::2,::2].ravel()[o]);lev=D[::2,::2].ravel()[o[np.searchsorted(cw,.225*cw[-1])]]
    D=(D-lev).astype(F);Dsm=D;D=(D+jogv).astype(F);print('level',lev)
    tick('coast')
    # ---- height, km ----------------------------------------------------
    inl=np.clip(D,0,.6)
    H=.12+1.2*(1-np.exp(-inl/.12))*(.55+.45*m)+2.6*belt*(.8+.3*n5)+.8*obelt*(.8+.4*n5)+.35*rift*ss(0,.05,D)-.5*fore
    H=np.where(D>0,np.maximum(H,.02)*ss(-.004,.05,D),0).astype(F)
    # ---- wind and rain, on the coarse grid --------------------------------
    c_=lambda a:a.reshape(q,4,2*q,4).mean((1,3)).astype(F)
    eq,nq=frame(Pq);lat=np.arcsin(Pq[...,1]);al=np.abs(lat);sg=np.sign(lat)
    zon=-np.cos(al*3)*ss(1.35,.95,al);mer=-sg*np.sin(al*6)*.45*(al<.52)+sg*.3*ss(.55,.8,al)*ss(1.4,1.1,al)
    st=curl(Pq,1.6,2,seed+121);wv=(zon[...,None]*eq+mer[...,None]*nq+.9*st).astype(F)
    wv/=np.maximum(np.linalg.norm(wv,axis=-1,keepdims=True),.3)
    Dq=c_(D);Hq=c_(H);Q=Pq;sup=ss(.01,-.02,Dq);moist=0;T=np.ones(Dq.shape,F);step=.035
    for k in range(26):
        Q=norm(Q-step*samp(wv,Q)).astype(F);h=samp(Hq,Q)
        moist=moist+T*samp(sup,Q)*step;T=T*np.exp(-step/.42-.10*np.maximum(h-.9,0))
    bandw=.80*np.exp(-(al/.23)**2)+.62*ss(.62,.95,al)+.10
    up_=(-(grad(wblur(Hq,1.5),Pq)*wv).sum(-1))   # descending air is dry, rising air wet
    rain=bandw*(.28+3.2*moist)*np.exp(np.clip(-.05*up_*-1,-1.2,.8))
    rain=wblur(np.minimum(rain,1.3).astype(F),3.2)
    rain=up((rain*np.exp(.75*fbm(Pq,3.3,4,seed+401,.6)+.25)).astype(F),n)*(1+.2*n5);cool=ss(.7,1.2,np.abs(np.arcsin(P[...,1])))
    tick('climate')
    # ---- gullies -------------------------------------------------------
    Hs=H+.6*m+.13*n5;sl=grad(wblur(Hs,2.5*n/512),P)
    g=gully(P,sl/2.,8,4 if n<1000 else 5,seed+5,.68)
    tick('gullies')
    # ---- rocks ---------------------------------------------------------
    old=up(fbm(Pq,3.1,3,seed+141,.55),n)
    shield=ss(.17,.30,bmin+.10*old)*(1-ss(.1,.4,belt+obelt))
    # beds dipping off the shields: bands along the dome, one edge sharp
    tc=(bmin+.07*old+.03*n5+.006*n6)*24;tc=tc+.8*np.sin(tc*.9);ti=np.floor(tc);fr=(tc-ti).astype(F)
    lut=R.rand(512).astype(F);bed=lut[(ti.astype(int)+own*37)&511];scarp=ss(.16,.0,fr)*ss(0,.03,fr)
    ptint=R.rand(12)[own].astype(F)
    tick('beds')
    # dune streaks: noise drawn out along the wind
    w1=up(wv,n);ln=perlin(P,150 if n>600 else 80,seed+151)*.6+perlin(P,60,seed+152)*.6;Q=P;strk=0;ns=14
    for sgn in(-1,1):
        Q=P
        for k in range(ns//2):
            Q=norm(Q+sgn*.007*w1).astype(F);strk=strk+samp(ln.astype(F),Q)
    strk=strk/ns*3.2
    tick('streaks')
    np.savez('fields.npz',D=D,H=H,rain=rain,g=g,shield=shield,bed=bed,scarp=scarp,ptint=ptint,strk=strk,belt=belt,fold=fold,grain=grain,ograin=ograin,obelt=obelt,fault=fault,n5=n5,n6=n6,m=m,old=old,rift=rift,fore=fore,ragged=ragged,Dsm=Dsm,wblk=idb,soft=soft,typ=typ,cool=cool,sl=sl,bmin=bmin,wv=wv)
    print(LOG,sum(t for _,t in LOG));return
if __name__=='__main__':make(int(sys.argv[1]),int(sys.argv[2]))
