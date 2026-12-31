"""Rivers first, land after. Whole-sphere map, longitude by latitude. No simulation, no settling."""
from common import *
import heapq,time,sys
W=2048;H=1024;PX=2*np.pi/W           # one map pixel at the equator, radians
T0=time.time()
def tick(s):print(f'{time.time()-T0:6.1f}s {s}',flush=True)
def grid(w,h):
    lo=((np.arange(w)+.5)/w*2-1)*np.pi;la=np.pi/2-(np.arange(h)+.5)/h*np.pi
    lo,la=np.meshgrid(lo,la);return np.stack([np.sin(lo)*np.cos(la),np.sin(la),np.cos(lo)*np.cos(la)],-1).astype(F)
G={k:grid(W//k,H//k) for k in(1,2,4,8)}
def up(a,k):
    if k==1:return a
    p=4;b=np.concatenate([a[:,-p:],a,a[:,:p]],1);b=np.concatenate([b[:p][::-1],b,b[-p:][::-1]])
    r=resize(b,b.shape[0]*k,b.shape[1]*k);return r[p*k:-p*k,p*k:-p*k]
NOISE=[0.]
def octv(f,seed,w=None):
    """one octave made only as finely as it needs, then enlarged"""
    k=8 if f<9 else 4 if f<20 else 2 if f<45 else 1
    Q=G[k];NOISE[0]+=1/k**2
    if w is not None:Q=Q+w[::k,::k]
    return up(perlin(Q,f,seed),k)
def fb(f,o,seed,gain=.5,kind=None,w=None):
    r=0;a=1.;t=0
    for i in range(o):
        n=octv(f*2.03**i,seed+31*i,w)
        if kind=='r':n=1-2*np.abs(n)
        r=r+a*n;t+=a*a;a*=gain
    return r/np.sqrt(t)
def wblur(a,s):
    """blur on the map, wrapped round, done small when wide"""
    k=1
    while s/k>5 and k<16:k*=2
    b=a.reshape(H//k,k,W//k,k).mean((1,3)) if k>1 else a
    p=int(4*s/k)+3;b=np.concatenate([b[:,-p:],b,b[:,:p]],1)
    return up(blur(b.astype(F),s/k)[:,p:-p],k)
def quant(a,q):
    s=a[::4,::4].ravel();w=np.repeat(np.cos(np.pi/2-(np.arange(H//4)+.5)/(H//4)*np.pi-0)*0+np.sin((np.arange(H//4)+.5)/(H//4)*np.pi),W//4)
    o=np.argsort(s);c=np.cumsum(w[o]);return s[o][np.searchsorted(c,q*c[-1])]
AREA=np.sin((np.arange(H)+.5)/H*np.pi)[:,None]*np.ones((1,W))
frac=lambda m:float((m*AREA).sum()/AREA.sum())

def make(seed=5,N=220000,SEA=.22,verbose=True):
    P=G[1];rn=np.random.default_rng(seed);S=seed*1000
    # ---------- 1. broad plan: basins, belts, swells
    wv=np.stack([fb(1.6,3,S+i) for i in range(3)],-1)*.22          # bends everything together
    C=fb(1.05,4,S+10,.62,w=wv*1.6)*1.1
    PW=norm(P+wv)
    for i in range(6):                                             # long rifts: straight-sided narrow seas
        a=norm(rn.normal(size=3));b=norm(np.cross(a,rn.normal(size=3)));c=np.cross(a,b)
        wd=rn.uniform(.035,.10);ln=rn.uniform(.35,.8)
        al=np.arctan2(PW@b,PW@a);C=C-rn.uniform(.7,1.25)*np.exp(-((PW@c)/wd)**2-(al/ln)**4)
    for i in range(2):                                             # round, deep, old basins
        a=norm(rn.normal(size=3));r=rn.uniform(.16,.36);C=C-rn.uniform(.5,1.)*ss(1.25,.5,np.arccos(np.clip(PW@a,-1,1))/r)
    rough=ss(-.5,.7,fb(2.2,2,S+40))                                # where coasts are broken, where plain
    C=C+(fb(5.5,5,S+20,.58,w=wv*.5))*(.05+.20*rough)
    t=quant(C,SEA*.80)
    land0=C-t
    # (islands: the belts go on under the sea as broken chains)
    # mountain belts: narrow crests of folded noise, only along part of their length, plus broad old swells
    b1=octv(1.5,S+60,wv*1.3)+.25*octv(4.1,S+61,wv);belt=np.exp(-(b1/.10)**2)*ss(-.15,.45,fb(1.3,2,S+62))
    nz=fb(17,4,S+65,.62,w=wv*.5);off=ss(.02,-.12,land0)
    land0=np.where(land0<0,land0+off*(1.5*belt+.35*ss(.4,1.1,fb(3.1,2,S+66)))*ss(.35,1.0,nz),land0)
    swell=ss(.15,1.1,fb(2.3,3,S+63,w=wv))
    hum=.5+.5*np.clip(fb(9,3,S+64),-1,1)
    U=(.035+.8*belt*(.5+hum*.8)+.30*swell*(.3+hum))*ss(-.05,.25,land0)+.012
    # ---------- 2. climate: moisture from the seas upwind, belts of latitude
    sea0=(land0<0).astype(F);lat=np.arcsin(P[...,1]);la=np.abs(lat)*57.3
    m=.40*wblur(sea0,18)+.95*wblur(sea0,60)
    sh=np.where(la<28,1,-1)                                        # easterlies, then westerlies
    m=np.where(sh>0,np.roll(m,-22,1),np.roll(m,22,1))*ss(0,6,np.abs(la-28))+m*(1-ss(0,6,np.abs(la-28)))
    band=.75*np.exp(-(la/11)**2)+.55*ss(34,52,la)+.10
    rain=np.clip(m*(.35+1.25*band)*1.15+.36*band+.55*wblur(U,6)*(.25+m+.5*band)+.17*fb(2.6,5,S+70,.6,w=wv)-.15,0,1.2)
    tick('fields')
    # ---------- 3. points on a jittered spiral; neighbours are at Fibonacci steps in the index
    i=np.arange(N);z=1-(2*i+1)/N;ph=i*np.pi*(3-np.sqrt(5));r=np.sqrt(1-z*z)
    X=np.stack([np.sin(ph)*r,z,np.cos(ph)*r],-1);sp=np.sqrt(4*np.pi/N)
    X=norm(X+rn.normal(size=X.shape)*sp*.30).astype(F)
    fibs=[1,2,3,5,8,13,21,34,55,89,144,233,377,610,987,1597,2584,4181]
    cand=np.stack([(i+s*f)%N for f in fibs for s in(1,-1)],1);bad=np.stack([((i+s*f)<0)|((i+s*f)>=N) for f in fibs for s in(1,-1)],1)
    D=np.stack([((X[cand[:,k]]-X)**2).sum(-1) for k in range(cand.shape[1])],1);D[bad]=9
    o=np.argpartition(D,8,1)[:,:8];nb=np.take_along_axis(cand,o,1);nd=np.sqrt(np.take_along_axis(D,o,1))/PX
    ix=((np.arctan2(X[:,0],X[:,2])/np.pi+1)/2*W-.5);iy=((np.pi/2-np.arcsin(X[:,1]))/np.pi*H-.5)
    at=lambda a:bil(a,ix%W,iy)
    nC=at(land0);nU=at(U);nR=at(rain)
    # ---------- 4. grow rivers inland from the sea and from dry sinks: one ordered pass
    broad=np.clip(nC,-.2,1.2)*.8+1.1*at(wblur(U,9))+.22*at(fb(7,5,S+80,.7))+rn.normal(size=N)*.06
    isl=nC>0
    parent=np.full(N,-1,np.int64);order=[];sink=np.zeros(N,bool)
    # dry sinks: low, dry, far from the sea
    farsea=at(wblur(sea0,30));score=broad+rn.normal(size=N)*.05+3*farsea+1.2*nR
    cs=np.nonzero(isl&(farsea<.02))[0];cs=cs[np.argsort(score[cs])];chosen=[]
    for c in cs:
        if len(chosen)>=22:break
        if all((X[c]@X[d])<np.cos(rn.uniform(.10,.3)) for d in chosen):chosen.append(c)
    hp=[];state=np.zeros(N,np.int8)
    shore=np.nonzero(~isl&isl[nb].any(1))[0]
    for c in shore:hp.append((float(broad[c]),int(c)))
    for c in chosen:hp.append((float(broad[c])-.0,int(c)));sink[c]=True
    heapq.heapify(hp);state[~isl]=1
    for _,c in hp:state[c]=1
    bl=broad.tolist();nbl=nb.tolist();st=state.tolist();par=parent.tolist();ndl=nd.tolist()
    while hp:
        k,c=heapq.heappop(hp);order.append(c)
        for j,d in zip(nbl[c],ndl[c]):
            if not st[j]:
                st[j]=1;par[j]=c;heapq.heappush(hp,(max(k+.0025*d,bl[j]),j))
    parent=np.array(par);tick(f'network {len(order)} nodes, {len(chosen)} sinks')
    # ---------- 5. count what drains through each branch
    q=(.05+nR).tolist();A=np.ones(N).tolist();Q=list(q);pl=par
    for c in reversed(order):
        p=pl[c]
        if p>=0:A[p]+=A[c];Q[p]+=Q[c]*(.985 if nR[c]<.15 else 1.)
    A=np.array(A)*130000/N;Q=np.array(Q)*130000/N
    # ---------- 6. height along the channels: steep and dense at the heads, flat on the trunks
    jj=np.maximum(parent,0);dl=np.linalg.norm(X-X[jj],axis=1)/PX;dl[parent<0]=0
    slope=nU*(A/3.)**-.52*dl
    z=np.zeros(N)
    root=np.zeros(N,np.int64)
    zl=z.tolist();sl=slope.tolist();rl=list(range(N))
    base=(.35*np.clip(broad,0,2)).tolist()
    for c in order:
        p=pl[c]
        if p>=0:zl[c]=zl[p]+sl[c];rl[c]=rl[p]
        elif sink[c]:zl[c]=base[c]*1.6+.15
    z=np.array(zl);z=7*(1-np.exp(-z/7));root=np.array(rl);endo=sink[root]
    tick('heights')
    # ---------- 7. draw the land: at each pixel the lowest of the valley sides that reach it
    seg=np.nonzero(parent>=0)[0]
    P2=norm(P+np.stack([fb(38,3,S+90+k,.6) for k in range(3)],-1)*PX*1.5)  # bends the straight reaches
    P2f=P2.reshape(-1,3)
    a=X[seg];b=X[parent[seg]];za=z[seg];zb=z[parent[seg]];As=A[seg];ab=b-a;L2=(ab*ab).sum(-1)
    mid=norm(a+b);mx=((np.arctan2(mid[:,0],mid[:,2])/np.pi+1)/2*W).astype(np.int64);my=((np.pi/2-np.arcsin(mid[:,1]))/np.pi*H).astype(np.int64)
    flat=1-ss(.05,.30,nU[seg])
    wf=np.clip((As**.36-1.8)*.26,0,3.6)*(.35+.65*flat)                 # half-width of the valley floor
    hs=(nU[seg]*1.05+.01)
    key=np.full(W*H,np.iinfo(np.int64).max);ops=0
    cl=np.maximum(np.cos(np.pi/2-(my+.5)/H*np.pi),.02)*0+np.maximum(np.sin((my+.5)/H*np.pi),.012)
    hw=5;edges=[1.01,.8,.6,.45,.33,.22,.14,.08,.045,.02,0]
    def cone(s,pi):
        q=P2f[pi];u=np.clip(((q-a[s])*ab[s]).sum(-1)/L2[s],0,1);e=q-a[s]-u[:,None]*ab[s]
        d=np.sqrt((e*e).sum(-1))/PX
        return za[s]+(zb[s]-za[s])*u+hs[s]*np.maximum(d-wf[s],0)**.85+.03*d+.10*np.maximum(d-wf[s]*.5-2.6,0)**2,d,u
    for hi,lo in zip(edges[:-1],edges[1:]):
        s=np.nonzero((cl<=hi)&(cl>lo))[0]
        if len(s)==0:continue
        k=int(np.ceil(hw/max(lo,.012)))
        for dy in range(-hw,hw+1):
            y=my[s]+dy;ok=(y>=0)&(y<H);sy=s[ok];yy=y[ok]*W
            for dx in range(-k,k+1):
                pi=yy+(mx[sy]+dx)%W
                h,_,_=cone(sy,pi);ops+=len(sy)
                np.minimum.at(key,pi,((h*65536).astype(np.int64)<<20)|sy)
    none=key==np.iinfo(np.int64).max;ids=(key&((1<<20)-1));ids[none]=0
    h,d,u=cone(ids,np.arange(W*H));h[none]=-9
    n1=np.minimum(P2f.shape[0],1)
    RS=lambda v:v.reshape(H,W).astype(F)
    h=RS(h);d=RS(d);end=np.where(u<.62,seg[ids],parent[seg[ids]]);sid=end.reshape(H,W);Apx=RS(A[end]*(~none));en=RS(endo[seg][ids]*(~none))   # which node's water runs here
    tick(f'raster {ops/1e6:.0f}M cone samples')
    # ---------- 8. sea level: the same height field decides the coast
    cap=np.where(land0>0,land0*9.,land0*2.5)
    h=np.where(h<-5,np.minimum(cap,2.),np.minimum(h,cap))
    soft=(1-ss(.03,.12,wblur(U,4)))*(1-rough*.7)
    h=h+(wblur(np.clip(h,-.6,2),2.2)-h)*soft*ss(1.2,.4,h)
    tilt=fb(3.6,3,S+97,w=wv);h=h-.42*np.clip(tilt,-1,1)*ss(1.6,.2,h)*(h>0)     # some shores have sunk, some risen
    hh=np.where(en>.5,np.maximum(h,3),h)                           # closed basins stay dry
    lev=quant(hh,SEA)
    # mouths, sized by what drains through them
    zt=z-.42*np.clip(at(tilt),-1,1)*ss(1.6,.2,z)*(z>0);nh=np.where(endo,9,zt);mo=np.nonzero((parent>=0)&(nh>lev)&(np.where(parent>=0,zt[jj],0)<=lev))[0]
    wetn=at(wblur(((hh<lev)).astype(F),4));mo=mo[wetn[mo]>.10];mo=mo[np.argsort(-A[mo])][:40]
    dirt=np.zeros((H,W),F);dl2=np.zeros((H,W),F)
    for k,c in enumerate(mo):
        R=np.clip(A[c]**.40*.42,1.5,14)*(1.25 if k<14 else .7);y0=int(iy[c]);cc=max(np.sin((y0+.5)/H*np.pi),.05)
        ry=int(R*4)+2;rx=min(int(ry/cc),W//2-1);ys=np.arange(max(0,y0-ry),min(H,y0+ry));xs=(int(ix[c])+np.arange(-rx,rx))%W
        q=P2[np.ix_(ys,xs)];dd=np.sqrt(((q-X[c])**2).sum(-1))/PX/R
        if k<16:dl2[np.ix_(ys,xs)]=np.maximum(dl2[np.ix_(ys,xs)],ss(1.6,.2,dd))
        dirt[np.ix_(ys,xs)]=np.maximum(dirt[np.ix_(ys,xs)],np.exp(-(dd/1.5)**2)*min(1,A[c]/700))
    lob=.62+.75*fb(30,4,S+95,.65)
    h=np.where((dl2*lob>.36)&(h<lev+.02),lev+.02,h)
    sea=(h<lev)&(en<.5)
    tick('coast')
    return dict(C=land0,U=U,rain=rain,h=h-lev,sea=sea,d=d,A=Apx,en=en,sid=sid,dirt=dirt,rough=rough,belt=belt,swell=swell,wv=wv,S=S,
      nodes=dict(X=X,A=A,Q=Q,parent=parent,nU=nU,nR=nR,z=z-lev,ix=ix,iy=iy,endo=endo,sink=np.array(chosen),order=np.array(order)),P2=P2,delta=dl2*lob,mouths=mo)
if __name__=='__main__':
    sd=int(sys.argv[1]) if len(sys.argv)>1 else 5
    r=make(sd);print('sea',frac(r['sea']),'h max',r['h'].max(),np.percentile(r['h'],[25,50,75,90,99]),'noise full-res octaves',NOISE[0])
    import pickle;pickle.dump(r,open('land.pkl','wb'))
    hh=r['h'];sh=np.clip(.5+(hh-np.roll(hh,1,1))*.6,0,1);v=np.clip(hh/np.percentile(hh,99),0,1)**.6
    im=np.stack([v*.6+sh*.4]*3,-1);im[r['sea']]=[.1,.2,.4]
    im[(r['A']>400)&(r['d']<.8)&~r['sea']]=[.2,.9,.9];im[...,0]+=.0
    Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(f'dbg{sd}.png')
