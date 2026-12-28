# terrain for the continental world: stream-power erosion on an equal-area map of the facing hemisphere
import heapq,time,sys;from common import *
HW=1.08
def grid(n):
    g=((np.arange(n)+.5)/n*2-1)*HW*np.sqrt(2);U,V=np.meshgrid(g,-g);q=np.minimum(U*U+V*V,3.9);z=1-q/2;k=np.sqrt(np.maximum(1-q/4,0))
    return norm(np.stack([U*k,V*k,z],-1)).astype(F)
def fill(h,sea,rn):
    """priority flood from seas and map edge, tiny slope toward the outlet"""
    n=h.shape[0];z=h.ravel().tolist();jit=(rn.random(n*n)**3*4e-5+1e-6).tolist();done=bytearray(n*n);hp=[]
    s=sea.ravel().copy().reshape(n,n);s[0]=s[-1]=True;s[:,0]=s[:,-1]=True
    core=s.copy();core[1:-1,1:-1]&=~(s[:-2,1:-1]&s[2:,1:-1]&s[1:-1,:-2]&s[1:-1,2:])
    for i in np.nonzero(s.ravel())[0].tolist():done[i]=1
    hp=[(z[i],i) for i in np.nonzero(core.ravel())[0].tolist()];heapq.heapify(hp)
    nb=(-n-1,-n,-n+1,-1,1,n-1,n,n+1);N=n*n;pop=heapq.heappop;push=heapq.heappush
    while hp:
        a,i=pop(hp)
        for o in nb:
            j=i+o
            if 0<=j<N and not done[j]:
                done[j]=1;b=z[j]
                if b<=a:b=a+jit[j];z[j]=b
                push(hp,(b,j))
    return np.array(z,np.float64).reshape(n,n),s
def flow(f,s,rn):
    n=f.shape[0];best=np.zeros((n,n));rec=np.arange(n*n).reshape(n,n);idx=rec.copy()
    for dy in(-1,0,1):
        for dx in(-1,0,1):
            if dx==dy==0:continue
            g=np.zeros((n,n));A=(slice(max(0,-dy),n-max(0,dy)),slice(max(0,-dx),n-max(0,dx)));B=(slice(max(0,dy),n+min(0,dy)),slice(max(0,dx),n+min(0,dx)))
            g[A]=(f[A]-f[B])/np.hypot(dx,dy)*(1+.25*rn.random(g[A].shape));t=np.zeros((n,n),int);t[A]=idx[B]
            m=g>best;best[m]=g[m];rec[m]=t[m]
    rec[s]=idx[s];return rec.ravel(),best
def accumulate(f,rec,w):
    o=np.argsort(-f.ravel(),kind='stable').tolist();A=w.ravel().tolist();r=rec.tolist()
    for i in o:
        j=r[i]
        if j!=i:A[j]+=A[i]
    return A,o,r
def run():
    rn=np.random.default_rng(5);t0=time.time();h=None;n=256
    for n,its in((256,45),(512,14),(1024,5)):
        P=grid(n);Pw=warp(P,1.6,.16,4,41)
        base=fbm(Pw,1.15,8,SEED,.56);belt=fbm(warp(P,1.3,.22,4,61),1.5,4,SEED+9,.5,'ridge')
        old=ss(.05,1.1,belt)*ss(-.9,.5,base);up=(.15+1.0*old**1.6+.22*np.clip(fbm(P,3,4,83),0,1))
        if h is None:h=base*.55+.35*old+.03*fbm(P,12,5,5,.6)*2;sea0=np.quantile(h[(P[...,2]>0)],.13);h=h-sea0
        else:
            h=resize(h,n)+fbm(P,n/11,3,6)*.02
        h=h.astype(np.float64);rain=np.ones((n,n))*(1024/n)**2*ss(-.9,.6,fbm(P,1.6,3,205)+.2)+.05
        h_scale=1.
        for it in range(its):
            sea=h<0;f,s=fill(h,sea,rn);rec,sl=flow(f,s,rn);A,o,r=accumulate(f,rec,rain)
            dt=1.;h1=np.where(sea,h,f*.6+h*.4 if it<its-1 else f)+np.where(sea,0,.010*up*dt*(45/its if n==256 else .25))
            Aa=np.array(A);Kf=(.045*Aa**.5*dt*(n/1024)).tolist();z=h1.ravel().tolist();sf=s.ravel().tolist()
            for i in reversed(o):
                if not sf[i]:
                    k=Kf[i];b=z[r[i]];b=b if b>0 else 0.
                    if z[i]>b:z[i]=(z[i]+k*b)/(1+k)
            h=np.array(z).reshape(n,n)
            lap=blur(h,.8)-h;h=h+np.where(sea,.6*lap,.22*lap)
        print(n,time.time()-t0,h.max(),(h<0)[P[...,2]>0].mean())
    # sea level again, then deltas at the biggest river mouths
    h=h-np.quantile(h[P[...,2]>0],SEAQ);print('sea',(h<0)[P[...,2]>0].mean())
    sea=h<0;f,s=fill(h,sea,rn);rec,sl=flow(f,s,rn);A,o,r=accumulate(f,rec,rain);A=np.array(A).reshape(n,n)
    ap=A.copy();ap[sea]=0;R=rec.reshape(n,n);mouth=np.argwhere((~sea)&(sea.ravel()[R])&(A>1500)&(P[...,2]>0));mouth=sorted(mouth.tolist(),key=lambda m:-A[m[0],m[1]])[:45]
    yy,xx=np.mgrid[0:n,0:n];wob=fbm(P,45,4,9,.7);delta=np.zeros((n,n))
    for j,i in mouth:
        rad=1.9*(A[j,i]/1500)**.36;d=np.hypot(yy-j,xx-i)/rad;delta=np.maximum(delta,np.exp(-(d*np.maximum(.3,1-.9*wob))**2*.8))
    h=np.where(sea&(delta>.42),.001+.004*(delta-.4),h);
    np.savez('w3map.npz',h=h.astype(F),A=A.astype(F),fill=(f-np.maximum(h,0)).astype(F),delta=delta.astype(F),old=old.astype(F));print(time.time()-t0,'mouths',len(mouth))
    g=np.gradient(h);sh=np.clip(.55+ (g[1]*.7+g[0]*.4)*-1*18,0,1);im=np.stack([sh]*3,-1);im[h<0]=[.1,.2,.4];im[(A>400)&(h>=0)]*=c3(.4,.7,1)
    Image.fromarray((im*255).astype(np.uint8)).save('t3map.png')
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 11;SEAQ=.24
if __name__=='__main__':run()
