import ctypes,sys,time,subprocess,os
from common import *
from PIL import ImageDraw,ImageFont
here=os.path.dirname(os.path.abspath(__file__))
if not os.path.exists(here+'/belts.so') or os.path.getmtime(here+'/belts.so')<os.path.getmtime(here+'/belts.c'):
    subprocess.check_call(['gcc','-O2','-march=native','-ffast-math','-shared','-fPIC','-o',here+'/belts.so',here+'/belts.c','-lm'])
lib=ctypes.CDLL(here+'/belts.so');fp=ctypes.POINTER(ctypes.c_float)
def ptr(a):return a.ctypes.data_as(fp)
RKM=6371.
def spline(ctrl,step=70):
    """lon/lat control points -> evenly spaced points on the sphere (Catmull-Rom)"""
    p=np.array([vec(*c) for c in ctrl]);p=np.concatenate([[2*p[0]-p[1]],p,[2*p[-1]-p[-2]]]);o=[]
    for i in range(1,len(p)-2):
        t=np.linspace(0,1,60,endpoint=False)[:,None];a,b,c,d=p[i-1:i+3]
        o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o=norm(np.concatenate(o+[p[-2:-1]]));s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))]
    n=min(127,int(s[-1]*RKM/step)+2);q=np.linspace(0,s[-1],n)
    return norm(np.stack([np.interp(q,s,o[:,k]) for k in range(3)],-1)).astype(F).copy()
# control points: right-hand side of the direction of travel is the steep front
COLL=[(-63,27),(-55,25),(-46,21),(-36,20),(-29,25)]
COAST=[(-3,-24),(3,-14),(2,-3),(-4,6),(-13,12)]
OLD=[(-52,-22),(-46,-14),(-38,-10),(-34,-7)]
def world():
    lib.clear_belts()
    def add(c,wL,wR,H,age,pl,lam,kind,seed):
        p=spline(c);lib.add_belt(len(p),ptr(p),*[ctypes.c_float(v) for v in(wL,wR,H,age,pl,lam)],kind,seed)
    add(COLL,620,240,5.2,.0,1.,165,0,3)
    add(COAST,290,190,4.3,.1,.55,135,1,8)
    add(OLD,200,190,1.5,1.,0.,135,2,5)
def lowland(P):
    """stand-in plains and sea; the game has its own"""
    n=fbm(P,2.2,5,3);m=fbm(P,9,4,9);w=ss(-.1,.7,fbm(P,3,3,21)+.2)[...,None]
    c=mix(c3(.36,.255,.15),c3(.26,.165,.088),ss(-.5,.7,m)[...,None]);c=mix(c,c3(.13,.125,.055),w*.6)*(1+.07*m[...,None])
    # sea east of the coastal belt
    pc=spline([(-9,-52),(-6,-36)]+COAST[:1]+COAST[1:]+[(-10,28),(2,50)]);lat=np.degrees(np.arcsin(np.clip(P[...,1],-1,1)));lon=np.degrees(np.arctan2(P[...,0],P[...,2]))
    la=np.degrees(np.arcsin(pc[:,1]));lo=np.degrees(np.arctan2(pc[:,0],pc[:,2]));edge=np.interp(lat,la,lo)+2.4+9*ss(-26,-50,lat)
    e=(lon-edge)*np.cos(np.radians(lat))*111+90*n+50*fbm(P,14,4,77);sea=ss(-12,12,e)
    e2=-(lon+78+10*n)*111;sea=np.maximum(sea,ss(-12,12,e2))
    deep=ss(0,450,np.maximum(e,e2))[...,None];c=mix(c,mix(c3(.030,.085,.115),c3(.008,.028,.065),deep),sea[...,None])
    return c.astype(F),sea.astype(F)
def grid(W):
    H=W//2;lo=(np.arange(W)+.5)/W*2*np.pi-np.pi;la=np.pi/2-(np.arange(H)+.5)/H*np.pi
    lo,la=np.meshgrid(lo,la);P=np.stack([np.sin(lo)*np.cos(la),np.sin(la),np.cos(lo)*np.cos(la)],-1).astype(F).copy()
    return P,la.astype(F).copy(),lo.astype(F).copy()
_low={}
def makemap(W,mode=4,quiet=0,aa=1):
    P,la,lo=grid(W)
    if W not in _low:
        c,s=lowland(P if W<=2048 else P);_low[W]=c,s
    bg,sea=_low[W];bg=np.ascontiguousarray(bg);out=np.zeros(P.shape[:2]+(7,),F)
    k=np.pi/(W//2)/3;du=(np.stack([np.cos(lo),0*lo,-np.sin(lo)],-1)*np.cos(la)[...,None]*k).astype(F).copy();dv=(np.stack([-np.sin(lo)*np.sin(la),np.cos(la),-np.cos(lo)*np.sin(la)],-1)*k).astype(F).copy()
    t=time.time();n=lib.run(P.shape[0]*P.shape[1],W,ptr(P),ptr(du) if aa else None,ptr(dv) if aa else None,ptr(bg),ctypes.c_float(20015/(W/2)),mode,ptr(out));t=time.time()-t
    if not quiet:print(f'map {W} mode {mode}: {t*1e3:.0f} ms, {n} belt px ({100*n/P.shape[0]/P.shape[1]:.1f}%), {t/max(n,1)*1e9:.0f} ns per belt px')
    m=out[...,3:4]>0;h=out[...,0]*(1-sea);land=np.where(m,out[...,4:7],bg);land=mix(land,bg,sea[...,None]);return h,land.astype(F),sea,out
def samp(a,P,cubic=1):
    H,W=a.shape[:2];x=(np.arctan2(P[...,0],P[...,2])+np.pi)/(2*np.pi)*W-.5;y=(np.pi/2-np.arcsin(np.clip(P[...,1],-1,1)))/np.pi*H-.5
    if not cubic:return bil(a,x%W,y)
    i=np.floor(x).astype(int);j=np.floor(y).astype(int);u=(x-i).astype(F);v=(y-j).astype(F)
    k=lambda t:(-.5*t**3+t*t-.5*t,1.5*t**3-2.5*t*t+1,-1.5*t**3+2*t*t+.5*t,.5*t**3-.5*t*t)
    A=k(u);C=k(v);o=0
    for q in range(4):
        for p in range(4):
            w=A[p]*C[q];w=w[...,None] if a.ndim==3 else w
            o=o+w*a[np.clip(j+q-1,0,H-1),(i+p-1)%W]
    return o.astype(F)
def patch(lon,lat,span,n,m=None):
    m=m or n;z=vec(lon,lat);e=norm(np.cross(c3(0,1,0),z));no=np.cross(z,e)
    x,y=np.meshgrid((np.arange(n)+.5-n/2)*span/n/RKM,-(np.arange(m)+.5-m/2)*span/n/RKM)
    return norm(z+x[...,None]*e+y[...,None]*no).astype(F)
def light(hh,c,k,sun=(300,18),ex=2.,haze=.03):
    gx=np.gradient(hh,axis=1)/k*ex;gy=-np.gradient(hh,axis=0)/k*ex
    a,b=np.radians(sun[0]),np.radians(sun[1]);l=c3(np.sin(a)*np.cos(b),np.cos(a)*np.cos(b),np.sin(b))
    li=np.maximum((-gx*l[0]-gy*l[1]+l[2])/np.sqrt(gx*gx+gy*gy+1),0)/max(l[2],.35)
    f=c*(np.minimum(li,3)[...,None]*.95+c3(.05,.06,.08))*1.6+c3(.4,.6,1)*haze
    return enc(tone(f,1.25,3))
def close(h,col,lon,lat,span,n,m=None,**k):
    """straight-down view of a map: n px across 'span' km; sun = compass bearing, height"""
    P=patch(lon,lat,span,n,m);return light(samp(h,P),samp(col,P),span/n,**k)
def direct(lon,lat,span,n,m=None,mode=4,px=None,**k):
    """the same view worked out at every picture point (no map in between)"""
    P=np.ascontiguousarray(patch(lon,lat,span,n,m));bg,sea=lowland(P);bg=np.ascontiguousarray(bg)
    out=np.zeros(P.shape[:2]+(7,),F);lib.run(P[...,0].size,n,ptr(P),None,None,ptr(bg),ctypes.c_float(px or span/n),mode,ptr(out))
    c=np.where(out[...,3:4]>0,out[...,4:7],bg);c=mix(c,bg,sea[...,None]);return light(out[...,0]*(1-sea),c,span/n,**k)
def enc(f):
    f=np.clip(f,0,1);return(np.where(f<=.0031308,12.92*f,1.055*np.maximum(f,1e-9)**(1/2.4)-.055)*255+.5).astype(np.uint8)
def label(im,t,xy=(6,4)):
    d=ImageDraw.Draw(im);d.text((xy[0]+1,xy[1]+1),t,fill=(0,0,0));d.text(xy,t,fill=(255,255,255))
def sheet(rows,name,pad=6):
    W=max(sum(i.size[0]+pad for i in r) for r in rows);H=sum(max(i.size[1] for i in r)+pad for r in rows)
    o=Image.new('RGB',(W,H),(20,20,20));y=0
    for r in rows:
        x=0
        for i in r:o.paste(i,(x,y));x+=i.size[0]+pad
        y+=max(i.size[1] for i in r)+pad
    o.save(name)
SP=dict(coll=(-43,25,3600),coast=(-1,-6,4300),old=(-43,-14,2300))
Z=dict(coll=(-43,21,1700),coast=(2,-6,1700),old=(-43,-13,1700))
def globe(h,col,W=1024,name='globe.png',ex=2.):
    v=View(W,2);hh=samp(h,v.P)/RKM*ex;c=samp(col,v.P,0);n=v.normals(hh)
    d=np.maximum((n*L).sum(-1),0);sh=v.shadow(hh,.003,40);day=ss(-.02,.05,v.mu0)
    S,Tv,Ts=atmosphere(v,.0016,(.028,.066,.15),.015,20)
    f=c*(d*sh)[...,None]*Ts+c*c3(.05,.07,.10)*day[...,None]*.5
    f=f*Tv*v.inside[...,None]
    f=f*v.cover()+S*1.
    v.save(tone(f,2.6,2.2),name)
if __name__=='__main__':
    world();h,col,sea,o=makemap(2048)
    print('height km max',h.max())
    im=Image.fromarray;A=[];C=[];D=[]
    for k in SP:A.append(im(direct(*Z[k],640,480)));C.append(im(close(h,col,*Z[k],640,480)));D.append(im(close(h,col,*SP[k],640,480)))
    sheet([A,C,D],'try.png');globe(h,col)
