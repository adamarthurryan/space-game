from map import *;import sys
lon0=float(sys.argv[1]);lat0=float(sys.argv[2]);W=int(sys.argv[3]);SS=int(sys.argv[4]);cl=len(sys.argv)>5
v=View(W,SS,1.05);z=np.load('land.npz');n=z['h'].shape[0]
a,b=np.radians(lon0),np.radians(lat0)
f=vec(lon0,lat0);e=np.array([np.cos(a),0,-np.sin(a)],F);u=np.cross(f,e);M=np.stack([e,u,f])      # view -> world
G=(v.P@M).astype(F)
def S(a):
    lo=np.arctan2(G[...,0],G[...,2]);la=np.arcsin(np.clip(G[...,1],-1,1));a=np.concatenate([a[:,-1:],a,a[:,:1]],1)
    return bil(a,((lo+np.pi)/np.pi*n-.5)%(2*n)+1,(np.pi/2-la)/np.pi*n-.5)
col=S(z['col']);land=S(z['land']);P=grid(n)
# relief: true slopes (6000 km radius) with a mild gain, nothing more
sl=S(grad(z['h']/6000.,P))@M.T;N=norm(v.P-1.6*sl)
mu=np.clip(v.mu0,0,1);sh=np.clip((N@L),0,1);lit=mix(mu,sh,land)
lit=lit*ss(-.02,.06,v.mu0)
# rough ground is flatter in brightness than a smooth matt ball
lam=lit*(1-.18*(1-mu))*1.02
H_=.0014;S_,Tv,Ts=atmosphere(v,H_,np.array([.036,.088,.20])*.62,.016)
sky=(np.array([.05,.075,.12],F)*np.clip(v.mu0+.12,0,1)[...,None]**.8)
g=(col*(lam[...,None]*Ts*1.0+sky*.9))
# the Sun in the water: rough-sea glitter (wind-slope spread) with Fresnel, broad and dim
h=norm(L+c3(0,0,1));ct=np.clip((v.P*h).sum(-1),.05,1);t2=1/ct**2-1
def glint(s2):
    p=np.exp(-t2/s2)/(np.pi*s2*ct**4);ch=float(L@h);R=.02+.98*(1-ch)**5;return R*p/(4*np.maximum(v.mu,.08))
wq=fbm(G,5,4,77);gl=glint(.030+.012*wq)*.8+glint(.011)*.10
g=g+((1-land)*gl)[...,None]*Ts*c3(1,.93,.80)*.8
if cl:
    from clouds import clouds
    A,B,sd=clouds(v,G,M,land)
    g=g*(1-sd*.38*1)[...,None]
    cc=c3(.86,.87,.89)*(np.clip(B,0,1.2)*(ss(-.05,.12,v.mu0)*(.08+.92*mu**.85)))[...,None]*Ts**.7+sky*.7
    g=mix(g,cc,A[...,None])
out=g*Tv+S_*.8
out=out*v.cover()+S_*.8*(1-v.cover());x=np.maximum(out,0)*2.35;out=x*1.02/(1+.38*x)
v.save(out,sys.argv[5] if cl else 'clear.png')
