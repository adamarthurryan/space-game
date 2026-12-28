import os
os.environ.setdefault("OMP_NUM_THREADS","1");os.environ.setdefault("OPENBLAS_NUM_THREADS","1")
import numpy as np
from PIL import Image
F=np.float32
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t):return a+(b-a)*t
def c3(*v):return np.array(v,F)
def norm(v):return v/np.maximum(np.sqrt((v*v).sum(-1,keepdims=True)),1e-9)
_a=np.radians(50);_e=np.radians(10)
L=np.array([-np.sin(_a)*np.cos(_e),np.sin(_e),np.cos(_a)*np.cos(_e)],F)
class View:
    """orthographic square around the globe; x right, y up, z to viewer"""
    def __init__(s,W=1024,SS=2,margin=1.10):
        s.W=W;s.SS=SS;s.R=0.4*W*SS;s.n=int(2*s.R*margin/2)*2
        g=(np.arange(s.n)+.5-s.n/2)/s.R
        s.x,s.y=np.meshgrid(g,-g);s.x=s.x.astype(F);s.y=s.y.astype(F)
        s.r=np.hypot(s.x,s.y);s.inside=s.r<1
        k=np.minimum(1,0.99999/np.maximum(s.r,1e-6))
        X=s.x*k;Y=s.y*k
        s.P=np.stack([X,Y,np.sqrt(np.maximum(1-X*X-Y*Y,1e-9))],-1).astype(F)
        s.mu0=(s.P*L).sum(-1);s.mu=s.P[...,2]
    def px(s,X,Y):return X*s.R+s.n/2-.5,-Y*s.R+s.n/2-.5
    def save(s,lin,name,noise=.004,seed=0):
        """lin: display-linear rgb 0..1, coverage applied"""
        full=np.zeros((s.W*s.SS,s.W*s.SS,3),F);o=(s.W*s.SS-s.n)//2
        full[o:o+s.n,o:o+s.n]=lin
        k=s.SS;f=full.reshape(s.W,k,s.W,k,3).mean((1,3))
        f=np.clip(f,0,1);g=np.where(f<=.0031308,12.92*f,1.055*np.maximum(f,1e-9)**(1/2.4)-.055)
        rn=np.random.default_rng(seed);lum=g.mean(-1,keepdims=True)
        g=g+rn.normal(0,1,g.shape[:2]+(1,))*noise*np.sqrt(lum)
        Image.fromarray((np.clip(g,0,1)*255+.5).astype(np.uint8)).save(name)
    def cover(s):return np.clip((1-s.r)*s.R+.5,0,1)[...,None]
    def normals(s,h):
        """true normal of the displaced sphere"""
        Q=s.P*(1+h[...,None]);dx=np.gradient(Q,axis=1);dy=-np.gradient(Q,axis=0)
        n=norm(np.cross(dx,dy));bad=(n[...,2]<0)|(s.r>.997);n[bad]=s.P[bad];return n
    def shadow(s,h,hmax,steps=70,soft=.0012):
        """march each point toward the sun over the height field"""
        Q=s.P*(1+h[...,None]);lit=np.ones(h.shape,F)
        for t in np.geomspace(1.5/s.R,.45,steps):
            q=Q+t*L;rr=np.sqrt((q*q).sum(-1))
            todo=(rr<1+hmax)&(lit>0)&s.inside
            idx=np.nonzero(todo)
            if len(idx[0])==0:break
            a=q[idx];X,Y=s.px(a[:,0]/rr[idx],a[:,1]/rr[idx])
            d=rr[idx]-1-bil(h,X,Y);d[a[:,2]<0]=1
            lit[idx]=np.minimum(lit[idx],np.clip(1+d/(soft*(.2+t*4)),0,1))
        return lit
def bil(a,X,Y):
    H,W=a.shape[:2];X=np.clip(X,0,W-1.001);Y=np.clip(Y,0,H-1.001)
    i=X.astype(np.int32);j=Y.astype(np.int32);u=(X-i).astype(F);v=(Y-j).astype(F)
    if a.ndim==3:u=u[...,None];v=v[...,None]
    return (a[j,i]*(1-u)+a[j,i+1]*u)*(1-v)+(a[j+1,i]*(1-u)+a[j+1,i+1]*u)*v
def resize(a,n,m=None):
    m=m or n
    if a.ndim==3:return np.stack([resize(a[...,k],n,m) for k in range(a.shape[2])],-1)
    return np.asarray(Image.fromarray(a.astype(F)).resize((m,n),Image.BICUBIC))
def blur(a,s,passes=3):
    """gaussian-ish blur by box passes, edge padded"""
    if s<.4:return a
    w=max(1,int(round((np.sqrt(12*s*s/passes+1)-1)/2)))
    for _ in range(passes):
        for ax in(0,1):
            pad=[(0,0)]*a.ndim;pad[ax]=(w+1,w)
            c=np.cumsum(np.pad(a,pad,mode='edge').astype(np.float64),axis=ax)
            n=a.shape[ax]
            hi=np.take(c,np.arange(2*w+1,2*w+1+n),axis=ax);lo=np.take(c,np.arange(0,n),axis=ax)
            a=((hi-lo)/(2*w+1)).astype(F)
    return a
_rs=np.random.RandomState(7)
_perm=np.concatenate([_rs.permutation(4096)]*2).astype(np.int32)
_g=_rs.normal(size=(4096,3));_g/=np.linalg.norm(_g,axis=1)[:,None];_g=_g.astype(F)
_g=np.concatenate([_g,_g])
def perlin(P,f=1.,seed=0):
    """3-D gradient noise, about -1..1"""
    sh=P.shape[:-1];Q=P.reshape(-1,3);o=np.empty(len(Q),F);B=60000
    off=np.random.RandomState(seed+1000).rand(3)*200+300
    for b in range(0,len(Q),B):
        p=Q[b:b+B]*f+off;i=np.floor(p).astype(np.int32);q=(p-i).astype(F);i&=4095
        w=q*q*q*(q*(q*6-15)+10);r=0
        for dx in(0,1):
            wx=w[:,0] if dx else 1-w[:,0];hx=_perm[(i[:,0]+dx)&4095]
            for dy in(0,1):
                wy=wx*(w[:,1] if dy else 1-w[:,1]);hy=_perm[(hx+i[:,1]+dy)&4095]
                for dz in(0,1):
                    g=_g[_perm[(hy+i[:,2]+dz)&4095]]
                    r=r+wy*(w[:,2] if dz else 1-w[:,2])*(g[:,0]*(q[:,0]-dx)+g[:,1]*(q[:,1]-dy)+g[:,2]*(q[:,2]-dz))
        o[b:b+B]=r
    return o.reshape(sh)*1.6
def fbm(P,f,oct,seed=0,gain=.5,kind=None):
    r=0;a=1.;t=0
    for k in range(oct):
        n=perlin(P,f*2.03**k,seed+17*k)
        if kind=='ridge':n=1-2*np.abs(n)
        elif kind=='billow':n=2*np.abs(n)-.6
        r=r+a*n;t+=a*a;a*=gain
    return r/np.sqrt(t)
def warp(P,f,amt,oct=3,seed=0):
    return norm(P+amt*np.stack([fbm(P,f,oct,seed+k*101) for k in range(3)],-1)).astype(F)
def vec(lon,lat):
    a,b=np.radians(lon),np.radians(lat);return np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)],F)
def advect(P,vel,T,steps):
    """trace points backward through vel(P) tangent flow"""
    Q=P;dt=T/steps
    for _ in range(steps):
        v=vel(Q);Q=norm(Q-dt*vel(norm(Q-.5*dt*v)))
    return Q.astype(F)
def curl(P,f,oct,seed):
    """divergence-free flow on the sphere: P x grad(noise)"""
    e=.01/f;b=fbm(P,f,oct,seed)
    g=np.stack([(fbm(P+e*np.eye(3,dtype=F)[k],f,oct,seed)-b)/e for k in range(3)],-1)
    return np.cross(P,g)/f
def chap(mu,X):
    """airmass (in scale heights) looking up at cosine mu; X=R/H"""
    c=np.sqrt(np.pi*X/2);m=np.abs(mu);g=c/((c-1)*m+1)
    return np.where(mu>=0,g,np.minimum(2*c*np.exp(np.clip(X*(1-np.sqrt(np.maximum(1-mu*mu,1e-6))),0,40))-g,1e6))
def atmosphere(v,H,tauR,tauM,steps=24,g=.7,n=None):
    """single scattering. returns inscatter rgb, view transmittance rgb, sun transmittance at ground.
    H scale height/radius; tauR rgb vertical Rayleigh depth; tauM vertical haze depth(grey)"""
    X=1/H;top=1+7*H;r2=v.r**2
    a=np.sqrt(np.maximum(top*top-r2,0));z1=np.where(v.r<1,np.sqrt(np.maximum(1-r2,0)),-a)
    cs=L[2]*-1  # light travels -L, view travels +z : cos of scatter angle
    cs=-float(L[2])
    pR=3/4*(1+cs*cs);pM=(1-g*g)/(1+g*g-2*g*cs)**1.5
    tauR=np.asarray(tauR,F);S=np.zeros(v.r.shape+(3,),F);od=np.zeros(v.r.shape,F)
    # sample evenly in optical-ish variable
    u=(np.arange(steps)+.5)/steps
    span=a-z1;w=(u**2.2) if True else u;edges=(np.arange(steps+1)/steps)**2.2
    # beyond the limb use symmetric spacing
    for k in range(steps-1,-1,-1):
        zi=z1+span*(edges[k]+edges[k+1])/2;dz=span*(edges[k+1]-edges[k])
        zb=-a+2*a*(k+.5)/steps;out=v.r>=1
        zi=np.where(out,zb,zi);dz=np.where(out,2*a/steps,dz)
        rr=np.sqrt(r2+zi*zi);hh=np.maximum(rr-1,0);den=np.exp(-hh/H)/H*dz
        mu=(v.x*L[0]+v.y*L[1]+zi*L[2])/rr
        so=chap(mu,X*rr)*np.exp(-hh/H)
        od2=od+den/2
        T=np.exp(-np.clip((od2+so)[...,None]*(tauR+tauM),0,60))
        S+=(den[...,None]*T*(tauR*pR+tauM*.9*pM)/4);od+=den
    S*=(a>0)[...,None]
    Tv=np.exp(-np.clip(od[...,None]*(tauR+tauM),0,60))
    Ts=np.exp(-np.clip(chap(v.mu0,X)[...,None]*(tauR*.6+tauM*.4),0,60))
    return S,Tv,Ts
def tone(x,e=1.,w=4.):
    x=np.maximum(x*e,0);return x*(1+x/(w*w))/(1+x)
def worley(P,f,seed=0,jit=1.):
    """distances to nearest and second cell centre, true gap to the shared border, and a random number per cell"""
    sh=P.shape[:-1];Q=P.reshape(-1,3);n=len(Q);D=np.empty(n,F);G=np.empty(n,F);I=np.empty(n,F);B=60000
    r=np.random.RandomState(seed+50);off=r.rand(3)*100+200;pt=(r.rand(4096,3)*jit+(1-jit)/2).astype(F);idr=r.rand(4096).astype(F)
    for b in range(0,n,B):
        p=(Q[b:b+B]*f+off);i=np.floor(p).astype(np.int32);q=(p-i).astype(F);d1=np.full(len(q),9e9,F);d2=d1.copy();a1=np.zeros((len(q),3),F);a2=a1.copy();c=np.zeros(len(q),np.int32)
        for dx in(-1,0,1):
            hx=_perm[(i[:,0]+dx)&4095]
            for dy in(-1,0,1):
                hy=_perm[(hx+i[:,1]+dy)&4095]
                for dz in(-1,0,1):
                    k=_perm[(hy+i[:,2]+dz)&4095];v=pt[k]+c3(dx,dy,dz)-q;d=(v*v).sum(-1)
                    m=d<d1;m2=(d<d2)&~m
                    d2=np.where(m,d1,np.where(m2,d,d2));a2=np.where(m[:,None],a1,np.where(m2[:,None],v,a2))
                    a1=np.where(m[:,None],v,a1);c=np.where(m,k,c);d1=np.where(m,d,d1)
        e=a2-a1;G[b:b+B]=((a1+a2)/2*e).sum(-1)/np.maximum(np.sqrt((e*e).sum(-1)),1e-6)
        D[b:b+B]=np.sqrt(d1);I[b:b+B]=idr[c]
    return D.reshape(sh),G.reshape(sh),I.reshape(sh)
