import sys,time;from weather import *
W=int(sys.argv[1]);S=int(sys.argv[2]);out=sys.argv[3];t0=time.time()
v=View(W,S,1.07);P=v.P;lat=P[...,1]
# ---------- the sea: eddies stir plankton and drifting ice
eddies=Wind(lambda G:.0050*fbm(G@rot(1),7,3,11,.6)+.022*fbm(G@rot(2),2.6,2,12,.5))
E=traces(v,eddies,[.12,.3,.7,1.5],2,10);print('sea',time.time()-t0)
C2=lambda f,o,s,gn=.55,k=None:cascade([P]+E,f,o,s,gn,k)
big=fbm(P,1.6,4,21,.55)
bl=C2(5,8,31,.68);fil=C2(8,7,32,.7,'r'*7)
region=ss(.05,.6,fbm(warp(P,2,.2,3,22),2.0,3,29,.5)+.35*np.exp(-((lat+.45)/.22)**2)+.2*np.exp(-((lat-.55)/.15)**2)+.16)*ss(.12,.4,v.mu0)
plank=region*ss(-.25,.95,bl+.5*fil)
water=c3(.0045,.017,.050)*(1+.30*big+.10*bl)[...,None]
water=mix(water,c3(.022,.098,.070),(np.minimum(plank*.8,.7))[...,None])
# ---------- ice: edge near the terminator, filaments, floes, sheet
edge=C2(3.2,9,41,.66)
cold=(.30-v.mu0)/.17+.42*edge+.18*big      # 0 at the first ice, 1 solid
ice=np.zeros(P.shape[:2],F);alb=np.zeros(P.shape[:2],F)
k=np.nonzero((cold>-.6)&(v.r<1.0)&(v.mu0>-.4));p=P[k];cc=cold[k]
pw=warp(warp(p,7,.030,4,50),30,.0065,4,51)
ex=np.zeros(len(p),F);al=ex.copy();hi=ex.copy()
_,g1,i1=worley(pw,13,1);_,g2,i2=worley(pw,34,2);_,g3,i3=worley(pw,85,3)
u1=ss(.006,.030,g1)*(i1*1.05<cc*.9-.35);u2=ss(.012,.07,g2)*(i2<cc*1.05-.02);u3=ss(.02,.16,g3)*(i3<cc*1.0+.22)
sheet=ss(.70,1.15,cc);wl=np.clip(fbm(p,5,4,66)+.1,0,1)*2
leads=1-.65*np.minimum(np.exp(-(g1/(.004+.010*wl))**2)*wl,1)*ss(2.0,1.0,cc)
brash=ss(-.35,.55,cc+.55*fbm(p,60,4,61,.7)-.05)*.42*ss(-.5,.0,cc)
new=ss(.05,.8,cc)*.42*(.8+.4*fbm(p,9,4,62))       # thin grey-blue new ice between floes
f=np.maximum.reduce([u1*(.72+.2*i1),u2*(.60+.3*i2),u3*(.42+.36*i3),brash,new]);f=np.maximum(f,sheet*.93)*leads
f=np.clip(f*(1+.05*fbm(p,30,4,63,.6)),0,1);ice[k]=f
snow=fbm(P,4,6,64,.6);ridge=fbm(P,28,4,65,.6,'ridge')
icol=mix(c3(.13,.22,.29),c3(.82,.89,.97),ss(.25,.85,ice)[...,None])*(1+.05*snow+.035*ridge)[...,None]
print('ice',time.time()-t0)
# ---------- weather: air rises under the star, flows out aloft and is bent into a jet toward the cold side
s0=L/np.linalg.norm(L);c0=norm((s0+c3(-.02,.05,-.03))[None])[0]
turb=Wind(lambda G:.036*fbm(G@rot(5),2.6,4,301,.55)+.012*fbm(G@rot(6),8,2,303,.5)-.055*G[...,1]*np.exp(-(G[...,1]/.45)**2)*2
      -.055*vortex(G,vec(-6,46),.30)+.050*vortex(G,vec(-10,-42),.30)-.03*vortex(G,vec(30,36),.2)+.035*vortex(G,vec(24,-46),.22))
class Out:
    def __call__(s,Q):
        c=np.clip(Q@s0,-1,1)[...,None];rad=(Q*c-s0);sn=np.sqrt(np.maximum(1-c*c,1e-6));rad=rad/sn
        return turb(Q)+rad*.42*np.minimum(sn*2,1)*ss(-.6,.4,c)
wnd=Out();T=traces(v,wnd,[.03,.07,.11,.16,.22,.29,.37,.46,.56,.67,.79,.92,1.06],2,6);print('wind',time.time()-t0)
C=lambda f,o,s,gn=.55,k=None:cascade([P]+T,f,o,s,gn,k)
rs=np.arccos(np.clip(P@c0,-1,1))
def bank(Q,sd,w=.40):
    d=np.arccos(np.clip(Q@c0,-1,1));return ss(1.0,.25,d/w+.42*fbm(Q@rot(sd),3.1,5,sd,.6))
conv=cascade([P]+T[:3],15,6,71,.72,'r'*6);clump=cascade([P]+T[:5],3.2,8,72,.62);tw=fbm(mix(P,T[0],.8)@rot(8),75,4,73,.75)
core=bank(T[1],81)
thick=core*np.clip(.60+.42*clump+.30*conv+.20*tw,0,None)**1.6*8
# anvils and streamers: cloud shed from ragged sources in the bank and carried off, thinning on the way
st=0
for q,t,w in zip(T[1:],[.07,.11,.16,.22,.29,.37,.46,.56,.67,.79,.92,1.06],[.34]*12):
    st=st+w*np.exp(-t*.55)*bank(q,82,.52)*np.clip(fbm(q@rot(20),4.5,4,90,.55)+.10,0,None)**1.3
st*=(1-.88*np.exp(-((P[...,0]+.34)**2+(lat+.02)**2)/.03))*np.clip(1+.55*C(5,9,92,.74)+.24*tw,0,None)
# low broken cloud over open water, cellular in the cold outbreak near the ice
cell=1-np.minimum(worley(warp(mix(P,T[1],.9),22,.012,3,99),105,9)[0],1.);clus=C(2.6,7,93,.6)
low=ss(.12,.75,clus+.22*ss(.6,.2,v.mu0)-.12-.45*np.exp(-((P[...,0]+.36)**2+(lat-.04)**2)/.035))*np.clip(cell*1.4-.62+.45*tw,0,None)*1.7*(1-core)
arcs=np.clip(C(2.2,9,95,.62)-.42+.30*ss(.35,.8,np.abs(lat)),0,None)*2.0*(1-core)*ss(-.15,.3,v.mu0)
tau=thick+st*2.6+low+arcs
al=tau/(tau+1.5);print('cloud',al[v.inside].mean(),time.time()-t0)
hh=(np.minimum(blur(thick,1.*S*W/1024),14)*.00033+.0017*core*blur(conv+clump*1.3+.3*tw,.7*S*W/1024)+.00012*np.minimum(low+arcs+st,3)*(1+tw));hh=np.maximum(hh,0)
cn=v.normals(hh);cD=np.clip((cn*L).sum(-1),0,1);cD=.8*cD+.2*np.clip(v.mu0,0,1)
occ=np.clip((blur(hh,7*S*W/1024)-hh)/.0010,0,1)*.30
off=.0045*v.R;sx=np.arange(v.n)[None,:]+L[0]*off/np.maximum(v.mu0,.18);sy=np.arange(v.n)[:,None]-L[1]*off/np.maximum(v.mu0,.18)
csh=bil(blur(al,1.*S*W/1024),np.broadcast_to(sx,al.shape),np.broadcast_to(sy,al.shape))
# ---------- light
star=c3(1.03,.99,.945)
Sc,Tv,Ts=atmosphere(v,.00135,np.array([.045,.105,.245])*1.25,.030,24,.68)
m0=np.clip(v.mu0,0,1)
sky=(np.clip(v.mu0+.16,0,1)**1.4)[...,None]*c3(.045,.075,.115)
Hv=norm(L+c3(0,0,1));ta=np.tan(np.arccos(np.clip(P@Hv,-1,1)));rg=1+.16*fbm(E[1]@rot(4),4,6,120,.6)
gl=(np.exp(-(ta/(.21*rg))**2)*.62+np.exp(-(ta/.40)**2)*.16)/np.maximum(P[...,2],.2)*.45
fr=.02+.5*(1-np.clip(P[...,2],0,1))**5
Es=(m0*(1-.75*csh))[...,None]*Ts+sky
sea=water*Es+(gl*(1-csh)*ss(0,.15,v.mu0))[...,None]*Ts+sky*fr[...,None]*.6
relief=1+.05*(ridge-blur(ridge,2))*ss(.5,.05,v.mu0)
gr=mix(sea,icol*((m0*(1-.75*csh))[...,None]*Ts**.22*1.08+sky*1.5)*relief[...,None],ice[...,None])
cl=.84*((cD*(1-occ))[...,None]*Ts**.42+sky*1.0)
lin=(mix(gr,cl,al[...,None])*Tv*v.cover()+Sc*1.05)*star*2.05
lin=np.maximum(lin-.013,0)**1.08;lin=lin/(1+lin**2.4)**(1/2.4)
lin=np.maximum(lin+.35*(lin-blur(lin,1.3*S*W/1024)),0)
v.save(blur(lin,.01),out,.008,2);print(time.time()-t0)
