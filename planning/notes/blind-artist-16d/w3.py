import sys,time;from weather import *
W=int(sys.argv[1]);S=int(sys.argv[2]);out=sys.argv[3];t0=time.time()
v=View(W,S,1.06);P=v.P;m=np.load('w3map.npz');N=m['h'].shape[0];HW=1.08
q=np.sqrt(2/(1+P[...,2]))/(HW*np.sqrt(2))
MX=(P[...,0]*q+1)/2*N-.5;MY=(1-P[...,1]*q)/2*N-.5
g=lambda a:bil(a.astype(F),MX,MY)
mh=m['h'];land_m=(mh>=0).astype(F);A=m['A']
wide=N/1024
rough=blur(np.abs(mh-blur(mh,4*wide)),7*wide)
coast_near=blur(land_m,2.2*wide);inland=blur(land_m,55*wide);inl2=blur(land_m,16*wide)
big=ss(np.log(500),np.log(30000),np.log(A+1))*land_m
riv=np.minimum(1,blur(big,1.0)*1.9);rivw=np.minimum(1,blur(big,3.2*wide)*5.5)
h=g(mh);sea=ss(.004,-.004,g(np.where(mh<0,-.02,np.minimum(mh+.004,.02))))
low=np.exp(-np.maximum(g(blur(mh,3)),0)/.16)
plain=ss(.030,.006,g(rough))
inland=g(inland);inl2=g(inl2);riv=g(riv);rivw=g(rivw);old=g(m['old']);delta=g(m['delta'])
lat=P[...,1]
rel=g(mh-blur(mh,5*wide));rel=np.clip(rel/.035,-1.5,1.5)*(1-sea)
# ---------- climate
n1=fbm(warp(P,2,.12,3,7),1.9,5,21,.55);n2=fbm(P,9,5,22,.6);n3=fbm(P,34,5,23,.75)
n0=fbm(warp(P,1.2,.2,3,75),1.5,5,76,.55);wlat=lat+.26*n0
wet=.12+.52*np.exp(-((wlat+.03)/.15)**2)+.6*ss(.55,.95,np.abs(lat))-.55*np.exp(-((np.abs(lat)-.42)/.16)**2)
wet=wet+.75*(1-inland)*1.2+.42*n1+.14*n2+.42*ss(.3,1.0,h)-.18*np.maximum(rel,-.8)-.34
veg=ss(.02,.95,wet+.10*n3+.10*low)
veg=np.maximum(veg,rivw*ss(-.9,.35,wet+.35+.2*n2)*.80);veg=np.maximum(veg,riv*.65*ss(-1.0,-.1,wet+.3))
veg=np.maximum(veg,ss(.80,.35,inl2)*ss(-.5,.4,wet+.15*n2+.1)*.75)
veg=np.maximum(veg,ss(.2,.9,delta+.35*n3)*.5*ss(-.9,.1,wet+.4));veg*=1-.55*ss(.45,1.0,h+.1*n2)*(wet<1)
# ---------- ground colour
pr=fbm(warp(P,2.4,.20,4,71),2.6,6,31,.55);pr2=fbm(warp(P,3.,.15,4,72),4.2,6,32,.55)
sand=c3(.47,.36,.20);ochre=c3(.39,.225,.11);rock=c3(.205,.165,.125);pale=c3(.50,.42,.31);dk=c3(.155,.125,.105)
col=mix(sand,ochre,ss(-.15,.75,pr)[...,None])
col=mix(col,rock,(ss(.12,.75,old+.18*n2)*.8)[...,None])
col=mix(col,dk,(ss(.35,.95,pr2+.35*old)*.55)[...,None])
col=mix(col,pale,(plain*low*ss(-.5,.6,-pr2+.2*n2)*.65)[...,None])
col=mix(col,c3(.60,.56,.48),(ss(.01,.06,g(m['fill']))*ss(.6,.2,veg)*.7)[...,None]) # dry lake floors
col=col*np.clip(1+.12*n2+.15*n3*(1-.5*plain)+.20*rel,.35,2)[...,None]
dune=fbm(np.stack([P[...,0]*1.1+P[...,1]*.5,(P[...,1]-.35*P[...,0])*7,P[...,2]*1.5],-1),6,5,51,.6)
col*=(1+.12*dune*plain*(1-veg))[...,None]
savanna=c3(.205,.175,.085);green=c3(.098,.118,.045);forest=c3(.042,.064,.024)
vc=mix(savanna,green,ss(.25,.7,veg)[...,None]);vc=mix(vc,forest,ss(.62,1.,veg+.12*n3)[...,None])
col=mix(col,vc,ss(.04,.5,veg+.06*n3)[...,None])
# ---------- volcanoes: shields with dark flows
hs=h*1.
vs=[(vec(7,27),.060),(vec(13,33),.045),(vec(3,20),.03),(vec(22,-6),.055),(vec(-14,-38),.04)]
for k,(c,a) in enumerate(vs):
    d=P-c;r=np.sqrt((d*d).sum(-1))/a;t=norm(np.cross([0,1,0],c)[None])[0].astype(F);b=np.cross(c,t).astype(F);th=np.arctan2(d@b,d@t)
    fl=fbm(P,1.1/a,6,400+k,.68)
    lava=ss(.22,-.10,r-.62-.60*fl)*(1-sea);hs=hs+.42*(a/.06)*np.exp(-(r/.42)**1.2)*(1-sea)-.22*(a/.06)*ss(.085,.05,r)
    hs+=.05*fl*lava*ss(.05,.3,r)
    ld=c3(.052,.046,.043)*(1+.5*fl+.35*n3)[...,None]
    col=mix(col,np.maximum(ld,.015),(lava*(.93-.35*ss(.3,1.1,r)))[...,None])
# ---------- water
near=g(blur(land_m,3.*wide));sh=ss(.03,.60,near+.10*n3*near)*ss(-1.1,.5,n1+.4)
deep=c3(.006,.018,.052);shal=c3(.045,.15,.165);silt=c3(.16,.15,.10)
wcol=mix(deep*(1+.35*n1)[...,None],c3(.010,.045,.085),ss(.0,.35,g(blur(land_m,9*wide)))[...,None])
wcol=mix(wcol,shal,(sh*.75)[...,None]);wcol=mix(wcol,silt,(ss(.06,.4,g(blur(m['delta'],3)))*ss(.05,.5,near)*.6)[...,None])
beach=ss(.55,.9,g(blur(1-land_m,1.1))*2)*(1-sea)*plain
col=mix(col,c3(.50,.43,.32),(beach*.35*(1-veg))[...,None])
print('ground',time.time()-t0)
# ---------- light on the ground
VX=.0055
hr=np.maximum(hs,0)*VX+(1-sea)*n3*.00004*(1-plain);n=v.normals(hr);sd=v.shadow(hr,hr.max()+1e-4,40)
D=np.clip((n*L).sum(-1),0,1)*sd
Hv=norm(L+c3(0,0,1));ang=np.arccos(np.clip(P@Hv,-1,1));gl=np.exp(-(np.tan(ang)/.235)**2)/(np.maximum(P[...,2],.15))*.105*(1+.25*fbm(P,5,5,88,.6))
fres=.02+.98*(1-np.clip(P[...,2],0,1))**5*.35
# ---------- weather
cyc=[(vec(33,-40),.27,-1.),(vec(-28,45),.25,1.),(vec(-44,-46),.23,-1.),(vec(50,44),.22,1.)]
def psi(G):
    y=G[...,1];r=-.10*np.cos(6*y)+.045*fbm(G@rot(3),2.4,4,301,.5)
    for c,a,s in cyc:r=r+s*.115*(a/.25)**1.6*vortex(G,c,a)*1.
    return r
wd=Wind(psi);T=traces(v,wd,[.03,.08,.17,.34,.6,.95],4,10);print('wind',time.time()-t0)
C=lambda f,o,s,gn=.55,k=None:cascade([P]+T,f,o,s,gn,k)
cov=.42*np.exp(-((lat+.02)/.13)**2)+.42*ss(.42,.75,np.abs(lat))-.32*np.exp(-((np.abs(lat)-.33)/.15)**2)
for c,a,s in cyc:cov=cov+.55*vortex(P,c,a*1.0)*(1-0.*lat)
front=C(1.9,8,501,.60);bands=C(3.4,7,502,.62);PW=mix(P,T[1],.8);PW=PW@rot(9);puff=fbm(PW,95,3,503,.75);cell=fbm(PW,38,4,504,.65,'billow');clus=C(7,5,509,.65)
mid=front*.75+.35*bands+cov-.30
thick=np.clip(mid+.10*puff-.10*cell*(mid<.35),0,None)**1.35*9
# fair-weather cumulus: small broken cells, over damp land and in sheets on the cool seas
cu=ss(.0,.5,C(3.0,5,505)+.35*ss(.1,.7,veg)*(1-sea)+.15*sea+.32*clus-.30)
thick=thick+cu*np.clip(puff+.35*cell-.12,0,None)*3.8
cir=np.clip(C(2.5,8,506,.72)+.5*cov-.42,0,None)*1.1
tau=thick+cir
al=tau/(tau+1.55);print('cloud frac',al[v.inside].mean(),(al>.3)[v.inside].mean())
top=np.minimum(blur(thick,1.2*S*W/1024),7)*.00042+.0002*puff*np.minimum(thick,1)
cn=v.normals(top);cD=np.clip((cn*L).sum(-1),0,1);cD=.75*cD+.25*np.clip(v.mu0,0,1)
off=.0045*v.R;sx=np.arange(v.n)[None,:]+L[0]*off/np.maximum(v.mu0,.2);sy=np.arange(v.n)[:,None]-L[1]*off/np.maximum(v.mu0,.2)
csh=bil(blur(al,.8*S*W/1024),np.broadcast_to(sx,al.shape),np.broadcast_to(sy,al.shape))
# ---------- air
Sc,Tv,Ts=atmosphere(v,.00145,np.array([.045,.105,.245])*.62,.010,20);print('air',time.time()-t0)
sky=np.clip(v.mu0+.12,0,1)[...,None]*c3(.035,.06,.10)
E=(D*(1-.72*csh))[...,None]*Ts+sky
ground=mix(col*E,wcol*((np.clip(v.mu0,0,1)*(1-.72*csh))[...,None]*Ts+sky)+(gl*(1-csh)*np.clip(v.mu0*6,0,1))[...,None]*Ts*.55+sky*fres[...,None]*.5,sea[...,None])
cl=c3(.80,.80,.80)*(cD[...,None]*Ts**.8+sky*.9)
lin=mix(ground,cl,al[...,None])*Tv*v.cover()+Sc*1.05
lin=lin*c3(1.0,.985,.96)*2.15
lin=np.maximum(lin-.012,0)
lin=lin**1.12
lin=lin/(1+lin**2.2)**(1/2.2)
gy=lin.mean(-1,keepdims=True);lin=np.maximum(gy+(lin-gy)*1.13,0);lin=np.maximum(lin+.45*(lin-blur(lin,1.3*S*W/1024)),0)
v.save(blur(lin,.01),out,.008);print(time.time()-t0)
