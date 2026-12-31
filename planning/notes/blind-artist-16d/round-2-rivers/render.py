from common import *
from weather import *
import sys,time
def wblur1(a):return resize(blur(resize(a,128,256),4),1024,2048)
def main(lon=0,lat=8,SS=2,Wp=1024,tag='',clouds=True,cseed=11,cutbox=None):
    t=time.time();m=np.load('map.npz');v=View(Wp,SS)
    a,b=np.radians(lon),np.radians(lat)
    f=vec(lon,lat);e=np.array([np.cos(a),0,-np.sin(a)],F);n=np.cross(f,e).astype(F)
    M=np.stack([e,n,f]).astype(F)                       # rows: view axes in world space
    Pw=(v.P@M);H,W=m['h'].shape
    X=((np.arctan2(Pw[...,0],Pw[...,2])/np.pi+1)/2*W-.5);Y=(np.pi/2-np.arcsin(np.clip(Pw[...,1],-1,1)))/np.pi*H-.5
    wr=lambda a:np.concatenate([a[:,-2:],a,a[:,:2]],1)
    S=lambda a:bil(wr(a.astype(F)),X+2,Y)
    alb=S(m['alb']);wat=ss(.25,.75,S(m['water']));h=S(m['h'])
    # surface shade from true heights: about 1.6 km a unit on a 5900 km globe, doubled only for the hidden finer slopes
    g=(perlin(Pw,170.,3)+.6*perlin(Pw,330.,4))
    alb=alb*(1+.05*g*(1-wat))[...,None]
    hk=h*1.5/5900*3.0*(1+.05*g)
    N=v.normals(hk);mu0=np.maximum((N*L).sum(-1),0);ms=np.maximum(v.mu0,0)
    lam=np.where(wat>.5,ms,mix(ms,mu0,1.))
    S_,Tv,Ts=atmosphere(v,8.5/5900,[.030,.070,.155],.03,n=None)
    sky=np.array([.025,.045,.08],F)*ss(-.12,.5,v.mu0)[...,None]
    surf=alb*(lam[...,None]*Ts+sky)
    # sunlight off the water: rough facets, broad and soft
    Hh=norm(L+np.array([0,0,1],F));c=np.clip((v.P*Hh).sum(-1),0,1);tan2=(1-c*c)/np.maximum(c*c,1e-4)
    gust=1+.35*fbm(Pw@rot(2),7,3,5);s2=.034*gust
    ch=float(Hh[2]);fr=.02+.98*(1-ch)**5;gl=fr*np.exp(-tan2/s2)/(np.pi*s2)/(4*np.maximum(v.mu,.12))/np.maximum(c**4,.1)
    surf+=(gl*wat*(v.mu0>0))[...,None]*Ts*c3(1,.97,.9)*3.1*.55
    fres=.02+.98*(1-np.clip(v.mu,0,1))**5;surf+=(fres*wat*ss(0,.5,v.mu0))[...,None]*c3(.10,.16,.24)
    cl=np.zeros(v.r.shape,F)
    if clouds:
        wv=np.random.RandomState(cseed);cen=[]
        for k in range(9):
            la_=wv.choice([-1,1])*wv.uniform(33,60);cen.append((vec(wv.uniform(-180,180),la_),wv.uniform(.10,.24),1 if la_>0 else -1,wv.uniform(.5,1)))
        def psi(G):
            y=G[...,1];z=.030*np.cos(6*np.arcsin(np.clip(y,-1,1)))
            z=z+.040*fbm(G,2.0,2,cseed,.35)
            for c_,rad,sg,am in cen:z=z-sg*am*rad*rad*1.6*vortex(G,c_,rad)
            return z
        wind=Wind(psi,180)
        class V2:pass
        vv=V2();vv.n=v.n;vv.P=Pw
        Q=traces(vv,wind,[.05,.16,.45,1.1],4,8)
        big=cascade(Q[2:],2.0,3,cseed+1,.6);midc=cascade(Q[1:],6.,5,cseed+2,.62);fi=cascade(Q[:3],24.,6,cseed+3,.78)*1.15
        la=np.degrees(np.arcsin(np.clip(Pw[...,1],-1,1)))
        moist=blur(S(np.clip(m['rain'],0,1)),10*SS);sw=S(wblur1(m['water'])) ;al=np.abs(la)
        cover=.55*np.exp(-((la-4)/9)**2)+.50*ss(26,46,al)-.35*np.exp(-((al-21)/8)**2)+.55*(moist-.2)+.22*sw
        swirl=sum(am*vortex(Pw,c_,rad*1.1) for c_,rad,sg,am in cen)
        large=.62*big+.62*midc+.72*cover+.35*swirl+.05                 # where the weather is
        D=large+.34*fi                                                    # and its broken edge
        cl=1-np.exp(-2.6*ss(.05,1.5,D)**1.25)
        th=ss(.2,1.6,D)
        cu=ss(.62,1.25,fi*.9+.25*midc+.55*cover)*.65*ss(-.75,.1,large)    # fields of small fair-weather cloud
        cl=1-(1-cl)*(1-cu)
        ci=ss(.1,1.5,cascade(Q[2:],5.,5,cseed+20,.6)+.5*big)*.20;cl=1-(1-cl)*(1-ci)
        print('cloud cover over disk',float((cl>.3)[v.inside].mean()))
        # shade: thicker toward the sun is darker behind, plus the faint shadow on the ground
        px=8.0/5900*v.R*3.0                     # a little lengthened
        Yg,Xg=np.mgrid[0:v.n,0:v.n].astype(F);den=np.maximum(ms+.25,.25)
        shx=px*(-L[0])/den*.55;shy=px*L[1]/den*.55
        shd=bil(blur(cl,.8*SS/2),Xg-shx,Yg-shy)
        surf*=(1-.55*np.clip(shd-.15,0,1)*(1-cl))[...,None]
        rel=(blur(cl,1.6*SS)-bil(blur(cl,2.*SS),Xg-shx*1.6,Yg-shy*1.6))
        lum=(.62+.16*th+.9*np.clip(rel,-.25,.25))*(ms**.92)
        cc=(lum[...,None]*Ts**.6+sky*1.2)*c3(1,1,1.0)
        surf=mix(surf,cc,np.clip(cl,0,1)[...,None])
    lin=(surf*Tv+S_*(.55+.3*np.clip(v.r,0,1)[...,None]**8))*1.0;cov=v.cover()
    out=np.where((v.r<1)[...,None],lin,S_)
    out=mix(S_,lin,cov)
    g_=out.mean(-1,keepdims=True);out=np.maximum(g_+(out-g_)*1.14,0)
    x=out*1.85;lum=x.max(-1,keepdims=True);x=x/(lum+1e-6)*np.where(lum<.6,lum,.6+.4*(1-np.exp(-(lum-.6)/.4)))
    name=('clouds' if clouds else 'clear')+tag+'.png';v.save(x,name,.003);print(name,round(time.time()-t,1),'s',flush=True)
if __name__=='__main__':
    if sys.argv[1]=='sheet':
        ims=[]
        ck=len(sys.argv)>3
        for k,lo in enumerate(([0,90,180,270] if len(sys.argv)<3 else [float(sys.argv[2])+x for x in(0,90,180,270)])):
            main(lo,8,1,512,f'_s{k}',ck);ims.append(np.asarray(Image.open(('clouds' if ck else 'clear')+f'_s{k}.png'))[40:472,40:472])
        Image.fromarray(np.vstack([np.hstack(ims[:2]),np.hstack(ims[2:])])).save('sheet.png')
    else:
        lo,la=float(sys.argv[1]),float(sys.argv[2])
        for c in ([False,True] if len(sys.argv)<4 else [sys.argv[3]=='1']):main(lo,la,clouds=c)
