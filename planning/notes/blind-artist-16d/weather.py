from common import *
class Wind:
    """equirect grid of tangent velocity made from a stream function"""
    def __init__(s,psi,n=360):
        lat=(np.arange(n)+.5)/n*np.pi-np.pi/2;lon=(np.arange(2*n)+.5)/n*np.pi-np.pi
        lo,la=np.meshgrid(lon,lat);G=np.stack([np.sin(lo)*np.cos(la),np.sin(la),np.cos(lo)*np.cos(la)],-1).astype(F)
        e=.004;b=psi(G);g=np.stack([(psi(norm(G+e*np.eye(3,dtype=F)[k]))-b)/e for k in range(3)],-1)
        s.v=np.cross(G,g).astype(F);s.v=np.concatenate([s.v,s.v[:,:1]],1);s.n=n
    def __call__(s,P):
        lo=np.arctan2(P[...,0],P[...,2]);la=np.arcsin(np.clip(P[...,1],-1,1))
        X=((lo+np.pi)/np.pi*s.n-.5)%(2*s.n);return bil(s.v,X,(la+np.pi/2)/np.pi*s.n-.5)
def vortex(P,c,rad):
    d=1-(P@c);return np.exp(-d/(rad*rad/2))
def traces(v,wind,times,div=4,steps=12):
    """coordinates each pixel's air came from, at rising times; traced coarse then enlarged"""
    n=v.n//div;P=norm(resize(v.P,n));out=[];Q=P;t0=0
    for t in times:
        Q=advect(Q,wind,t-t0,steps);t0=t
        out.append(norm(v.P+resize(Q-P,v.n)).astype(F))
    return out
def rot(k):
    q,_=np.linalg.qr(np.random.RandomState(k+5).normal(size=(3,3)));return q.astype(F)
def cascade(Q,f,octs,seed,gain=.55,kinds=None):
    """fractal noise whose large eddies have been stirred longest: Q runs from least to most stirred"""
    r=0;a=1;t=0
    for k in range(octs):
        q=Q[max(0,len(Q)-1-k*len(Q)//octs)]
        x=perlin(q@rot(k),f*2.03**k,seed+13*k);kd=kinds[k] if kinds else None
        if kd=='b':x=.6-2*np.abs(x)
        elif kd=='r':x=2*np.abs(x)-.6
        r=r+a*x;t+=a*a;a*=gain
    return r/np.sqrt(t)
