import sys,time;from weather import *
W=int(sys.argv[1]);S=int(sys.argv[2]);out=sys.argv[3];t0=time.time()
v=View(W,S,1.07);P=v.P;px=1/v.R;U=1/410.   # U: one final pixel at 1024
# ---------- crust: plates broken again and again. Warping keeps the breaks from being straight
def crk(g,w):return np.exp(-(g/np.maximum(w,1e-5))**2)
big=fbm(P,1.4,4,3,.5);act=fbm(warp(P,1.8,.25,3,5),2.1,5,7,.55)     # where the crust is being pulled apart
P1=warp(warp(P,2.2,.07,2,11),16,.012,5,12);P2=warp(P,18,.009,5,13);P3=warp(P,40,.005,3,14)
_,g1,i1=worley(P1,3.1,1);_,g2,i2=worley(P1*.6+P2*.4,8.5,2);_,g3,i3=worley(P2,22,3);_,g4,i4=worley(P3,58,4)
g1/=3.1;g2/=8.5;g3/=22;g4/=58;print('plates',time.time()-t0)
frag=ss(-.35,.75,act+.35*fbm(P,5,4,15))       # broken-up belts against whole old slabs
gate=lambda f,s,lo:ss(lo,lo+.45,fbm(P,f,4,s,.55)+.55*(frag-.4)*2)
o1=ss(-.35,.35,fbm(P,4,4,20,.6)+.3);o2=gate(6,21,-.05)*ss(.15,.4,i2);o3=gate(11,22,.12);o4=gate(20,23,.28)
sub2=(i1>.42)*ss(-.55,.05,fbm(P,7,4,191));sub3=(i2>.62)*sub2*ss(-.3,.2,fbm(P,12,4,192))
wn=np.clip(1+.9*fbm(P,18,4,24,.65),.12,3)
# broken belts: loose rafts of every size on open melt, thinning out toward the lakes
raft=np.clip(1.25-1.05*frag+.35*fbm(P,9,5,26,.6)-.0,0,1.3)
_,g5,i5=worley(warp(P,60,.0035,3,16),120,5);g5/=120
rf=np.maximum.reduce([ss(U*.5,U*1.8,g2)*(i2<raft*.95),ss(U*.35,U*1.3,g3)*(i3<raft*.95),ss(U*.2,U*1.1,g4)*(i4<raft+.12),ss(.05,.5,raft)*.45])
belt=ss(.50,.85,frag+.12*fbm(P,14,4,27))
# melt fraction seen in each crack; the crack is widest where plates part, shut where they are pressed together
part=np.clip(.55+1.1*fbm(P,2.6,3,25),.05,1.6)
m1=crk(g1,U*1.35*wn*part*(1+1.6*ss(.15,.9,fbm(P,5,4,28))))*o1;m2=crk(g2,U*.62*wn)*o2;m3=(1-rf)*belt;m4=m3*0
# ---------- lava lakes: ragged shores, thin dark skins that crack and drift
lk=fbm(warp(P,3,.08,5,31),2.7,8,32,.62)+.25*act
for c,a in[(vec(42,-13),.21),(vec(58,27),.17),(vec(30,33),.12),(vec(-6,-33),.17),(vec(-40,20),.13),(vec(52,-45),.14)]:
    lk=lk+1.35*np.exp(-((np.arccos(np.clip(P@c,-1,1))/a)**2))*(1+.25*lk)
lake=ss(1.10,1.22,lk);shore=crk(lk-1.16,.05)*1.
swirl=Wind(lambda G:.007*fbm(G@rot(1),6,3,33,.5));Q=traces(v,swirl,[.3,.8],2,8)
_,gs,is_=worley(warp(Q[1],16,.009,3,34),24,5);_,gt,it=worley(warp(Q[0],40,.004,2,35),50,6);gs/=24;gt/=50
skin=ss(.0,U*3,gs)*ss(-.6,.5,fbm(Q[1]@rot(3),8,5,36,.6)+.4)*(.55+.45*it)
print('lakes',time.time()-t0)
# ---------- volcanoes with ash and flows drawn out along the wind
wind_c=vec(-60,62)     # the wind blows around this pole
h=np.zeros(P.shape[:2],F);ash=h.copy();vent=h.copy();flows=h.copy()
for k,(c,a) in enumerate([(vec(-16,10),.095),(vec(12,-20),.08),(vec(-36,-16),.065),(vec(24,9),.060),(vec(0,45),.070),(vec(49,7),.055)]):
    t=np.cross(wind_c,c).astype(F);t/=np.linalg.norm(t);b=np.cross(c,t).astype(F);d=P-c;x=d@t;y=d@b;front=(P@c)>0
    y=y-.35*x*x*np.sign(k%2-.5);r=np.hypot(x,y)/a;nn=fbm(np.stack([x*2.2,y*9,x*0+k],-1).astype(F)/a*.16,3,6,40+k,.62);n5=fbm(P,2/a,5,60+k,.65)
    xx=np.maximum(x+a*.35,0)/a;sp=a*(.42+.24*xx)
    pl=np.exp(-(y/sp)**2*(1+.55*nn))*np.exp(-xx/(6.2+2.4*nn))*ss(-.45*a,.3*a,x)*front
    ash=np.maximum(ash,np.clip(pl*(1.7+.8*nn),0,1));ash=np.maximum(ash,ss(1.15,.25,r+.28*n5)*.9*front)
    fr=ss(.25,-.05,np.hypot((x-a*.55)/1.75,y)/a-.75-.5*n5)*front;flows=np.maximum(flows,fr*(.5+.5*ss(-.2,.6,n5)))
    h+=(.0062*np.exp(-(r/.55)**1.2)-.0024*ss(.15,.09,r+.015*n5))*a/.06*front
    vent=np.maximum(vent,ss(.06,.02,r+.06*n5)*front*.45)
    # breakout rivers down the lee flank
    th=np.arctan2(y,x);riv=0
    for q in range(4):
        t1=np.random.RandomState(k*9+q).normal()*.75;riv=np.maximum(riv,crk((((th-t1-.35*fbm(P,1.3/a,4,70+q+9*k,.6)*np.minimum(r,1.4))+np.pi)%(2*np.pi)-np.pi)*np.maximum(r,.05)*a,U*.75)*ss(1.1+.3*q,.3,r)*ss(.12,.3,r)*ss(-.1,.6,n5)*.6)
    vent=np.maximum(vent,riv*.22*front)
cover_ash=np.clip(ash*.95+flows*.6,0,1)
melt=np.maximum.reduce([m1,m2*.95,m3*.8,m4*.62])*(1-.93*ss(.12,.6,cover_ash))
print('volcanoes',time.time()-t0)
pah=fbm(warp(P,9,.03,4,92),7,7,93,.68)
# ---------- shape of the crust: plates ride at their own levels, tilt, buckle at their edges
buck=np.sin((g1/U)*.75+3*fbm(P,16,3,80))*np.exp(-g1/(U*9))*ss(.1,-.3,part-.75)
h+=(i1-.5)*.0011*ss(0,U*4,g1)+(i2-.5)*.0008*ss(0,U*3,g2)*(i1>.42)+(i3-.5)*.00035*ss(0,U*2,g3)*o3+buck*.0005
h+=.0010*ss(.1,-.05,part-.7)*np.exp(-g1/(U*5))+(.0004+.0007*i1)*fbm(P,16,6,81,.56)+.0006*pah+.0008*fbm(P,3,3,82)
h-=.0012*np.clip(m1+m2*.7+m3*.4,0,1)
h=h*(1-lake)+(-.0012)*lake
n=v.normals(h);sd=v.shadow(h,.009,45);D=np.clip((n*L).sum(-1),0,1)*sd;print('shade',time.time()-t0)
# ---------- charcoal
tone1=.046+.025*(i1-.5)+.022*(i2-.5)*(i1>.42)+.016*(i3-.5)*(i2>.62)*(i1>.42)+.013*fbm(P,2.4,6,90,.6)+.006*fbm(P,24,5,91,.65)
strk=fbm(np.stack([P@np.cross(wind_c,L).astype(F)*2,(P@wind_c)*13,P[...,2]*2],-1).astype(F),2,5,95,.6);tone1=tone1+.005*strk
tone1=mix(tone1,.0085+.003*strk,cover_ash*.96);tone1=mix(tone1,.040+.02*(it-.5),lake)
tone1=tone1*(1-.6*np.maximum.reduce([crk(g1,U*1.3)*(1-o1*.4)*ss(-.6,.1,fbm(P,6,3,190)),crk(g2,U*.75*np.clip(wn,.5,1.4))*.8*sub2,crk(g3,U*.55)*.7*sub3]))
tone1=tone1*np.clip(1+.22*pah*(1-.6*cover_ash)+.10*fbm(P,75,3,94,.7),.3,2)
hue=fbm(P,2.0,5,96,.55);col=np.maximum(tone1,.006)[...,None]*c3(1.03,.98,.94);col=col*(1+hue[...,None]*c3(.10,.0,-.09))
# ---------- its own light: blackbody colour from temperature, steeply brighter when hotter
def glow(T):
    T=np.maximum(T,300)[...,None];lam=c3(.612,.549,.465);e=np.exp(-14388/lam*(1/T-1/1500.))*c3(1.,.235,.022)
    return e
melt_l=np.maximum(crk(gs,U*1.15*np.maximum(.3,1+1.1*fbm(P,16,3,37)))*.95,crk(gt,U*.55)*.55*ss(.2,.8,it));open_=ss(.25,1.0,fbm(Q[1]@rot(4),7,4,38,.5)+.2*lk-.05)
tv=70*fbm(P,9,4,97,.6)+50*fbm(P,40,3,98)
Tm=1395+tv*1.1
def self_lit(w,T):return w[...,None]*glow(T)
em=self_lit(np.clip(melt,0,1)**1.3,Tm)+self_lit(np.clip(vent,0,1),1470+tv)
em+=self_lit(lake*melt_l,1430+tv)+self_lit(lake*open_*.8,1400+1.5*tv)+self_lit(lake*(1-skin)*.35,1300+tv)+self_lit(lake,1105+90*(is_-.5)+tv)
em+=self_lit(shore*(1-cover_ash)*.35*ss(-.2,.6,fbm(P,30,3,99)),1380+tv)
# faint heat of the thinnest plates between cracks
em+=self_lit((1-lake)*(1-cover_ash)*np.clip(frag,0,1),960+120*(i3-.5)*o3+110*np.exp(-np.minimum(np.minimum(g1/1.6,g2),g3*1.3)/(U*2.2))*frag)
em*=(.45*ss(1.001,.985,v.r))[...,None]
# ---------- thin rock-vapour haze: scatters sun faintly, and glow from below
mist=Wind(lambda G:.05*fbm(G@rot(7),2.2,4,111,.55)-.05*G@wind_c);M=traces(v,mist,[.2,.5,1.0],4,8)
fog=ss(-.25,1.05,cascade([P]+M,2.2,8,112,.6)+.55*ss(.55,1.0,v.r)-.30)
Hz=.0040;Sc,Tv,Ts=atmosphere(v,Hz,np.array([.010,.013,.017]),.040,20,.6)
br=em*v.inside[...,None];k0=W*S/1024
gl=.16*blur(br,2.5*k0)+.20*blur(br,8*k0)+.17*blur(br,24*k0)
hz_s=np.clip(v.mu0+.05,0,1)[...,None]*c3(.135,.118,.100)
lin=col*(D[...,None]*Ts+np.clip(v.mu0+.1,0,1)[...,None]*.03)*2.35
lin=lin+em
a=(fog*.30)[...,None];lin=lin*(1-a)+a*(hz_s*.75)+gl*(1+2.2*fog)[...,None]*(1+.8*ss(.7,1,v.r))[...,None]
lin=lin*Tv*v.cover()+Sc*c3(1.05,.95,.83)*.55
rim=np.exp(-np.maximum(v.r-1,0)/Hz*.8)*(v.r>=1);
lin+=gl*rim[...,None]*.8
lin=lin*1.55
# film: bright colour rolls off toward yellow, never to flat clipped red
over=np.maximum(lin-.8,0);lin=lin+c3(0,.10,.0)*over[...,:1]*2.6
lin=lin/(1+lin**1.8)**(1/1.8)
lin=np.maximum(lin+.3*(lin-blur(lin,1.3*k0)),0)
v.save(blur(lin,.01),out,.010,4);print(time.time()-t0)
