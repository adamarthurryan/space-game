import sys,time;from common import *
W=int(sys.argv[1]);S=int(sys.argv[2]);out=sys.argv[3]
rn=np.random.default_rng(31);v=View(W,S);P=v.P;KM=1/1700.
VX=1.35
h=fbm(P,1.3,5,3,.5)*1.1*KM*VX
fresh=np.zeros(h.shape,F)      # immature bright ground
def stamp(c,Dkm,age,melt=0,rough=None):
    """one impact: c centre, Dkm rim diameter, age 0 fresh..1 worn"""
    a=Dkm/2*KM;ext=2.6 if age<.6 else 1.9;e=min(a*ext,1.4);s=np.sin(e)
    if c[2]<-s:return
    X,Y=v.px(c[0],c[1]);m=s*v.R+1
    i0,i1=max(0,int(X-m)),min(v.n,int(X+m)+2);j0,j1=max(0,int(Y-m)),min(v.n,int(Y+m)+2)
    if i1-i0<2 or j1-j0<2:return
    p=P[j0:j1,i0:i1];d=p-c;r=np.sqrt((d*d).sum(-1))/a
    big=a*v.R>5
    if big:
        t=np.cross([0,1,0.01],c);t/=np.linalg.norm(t);b=np.cross(c,t)
        th=np.arctan2(d@b.astype(F),d@t.astype(F));wob=0
        for k in(2,3,4,5,6,8,11,15):wob=wob+np.cos(k*th+rn.random()*6.283)*rn.normal()*.030/(k/3)**.7
        r=r*(1+wob)
    H=h[j0:j1,i0:i1];ins=r<1
    base=float(H[r<1.15].mean()) if (r<1.15).any() else 0
    # depth/diameter: bowls below 18 km, flat floored above
    dep=(.19*Dkm if Dkm<18 else 1.25*Dkm**.35 if Dkm<300 else 7.5)*(1-.72*age)
    rim=(.036*Dkm if Dkm<18 else .24*Dkm**.42 if Dkm<300 else 3.6)*(1-.5*age)
    dep*=KM*VX;rim*=KM*VX
    fl=0 if Dkm<18 else min(.72,.25+.13*np.log(Dkm/12.))
    q=np.clip((r-fl)/(1-fl),0,1)
    k=1.9-.5*age
    prof=np.where(ins,-dep+(dep+rim)*q**k,rim*np.maximum(r,1)**-3.2*ss(ext,1.4,r))
    if big and Dkm>30:
        # slumped wall terraces, hummocky floor and peak
        n1=perlin(p,1/a*2.2,rn.integers(1e6));n2=perlin(p,1/a*6,rn.integers(1e6));n3=perlin(p,1/a*13,rn.integers(1e6))
        ter=np.sin(q*15+n1*3.5)*(q>0)*ins*(1-q)*q*4
        prof=prof+dep*.055*ter*(1-age)
        fz=ss(fl+.15,fl-.1,r)
        prof=prof+dep*fz*(.035*n2+.03*n3)*(1.3-age)*(0.25 if melt else 1)
        if Dkm<190:
            pk=np.exp(-(r*(1+.5*n1)/.13)**2)*np.maximum(0,.75+.8*n2)
            prof=prof+dep*.42*pk*(1-.6*age)
        elif Dkm<1000:
            prof=prof+dep*.28*np.exp(-((r-.5+.05*n1)/.05)**2)*np.maximum(0,.4+n2+.4*n3)*(1-.5*age)
        else:
            prof=prof+dep*.2*(np.exp(-((r-.62+.03*n1)/.035)**2)+.7*np.exp(-((r-1.4+.05*n1)/.05)**2))*np.maximum(0,.6+n2+.4*n3)
        # radial ejecta texture
        rad=perlin(np.stack([np.cos(th)*5,np.sin(th)*5,np.log(np.maximum(r,.1))*1.3],-1).astype(F),2.2,rn.integers(1e6))
        prof=prof+rim*.55*rad*ss(.95,1.1,r)*ss(ext,1.2,r)*(1-.8*age)
        prof=prof+rim*.4*n3*np.exp(-((r-1)/.12)**2)
    wipe=np.where(ins,1.-.25*age*q,(1-.6*age)*.8*np.exp(-(np.maximum(r,1)-1)*3.2))
    h[j0:j1,i0:i1]=H*(1-wipe)+base*wipe+prof
    if age<.3 and Dkm<40:
        f=fresh[j0:j1,i0:i1];f*=np.where(ins,.3,1);f+=((.3-age)/.3)**2*rn.random()**2*ss(2.2,.5,r)*.8
    elif big:
        f=fresh[j0:j1,i0:i1];f*=1-.8*ins
t0=time.time()
# ---- the basins first, oldest
def ran():
    z=rn.normal(size=3);z/=np.linalg.norm(z);z[2]=abs(z[2]) if rn.random()<.93 else z[2];return z.astype(F)
B=[(vec(-26,22),1300,.60,1),(vec(38,-38),820,.7,0),(vec(-52,-30),610,.55,1),(vec(12,58),540,.75,0),(vec(20,2),420,.6,1),(vec(-8,-56),460,.7,0),(vec(66,20),700,.6,0),(vec(-70,40),380,.5,1)]
for c,D,ag,ml in B:stamp(c,D,ag,ml)
pmin=1.15/ (v.R*KM)*2   # km, about one sample radius
area=2*np.pi*1700.**2
def population(k,lo,hi,agepow):
    """power law N(>D)=k*area*D^-2 of craters in formation order"""
    N=lambda D:k*area*D**-2.
    n=rn.poisson(N(lo)-N(hi));u=rn.random(n);D=(lo**-2+u*(hi**-2-lo**-2))**-.5
    return D
D=population(.125,pmin,330,1);print(len(D),'craters')
age=np.sort(rn.random(len(D)))[::-1]
# big ones tend to be older: shuffle by weight
o=np.argsort(-(rn.random(len(D))+.10*np.log(D/10)));D=D[o]
for i,(d,ag) in enumerate(zip(D,age)):
    ag=np.clip(.08+.92*ag**.75+rn.normal()*.12,0,1);stamp(ran(),d,ag)
print('stamped',time.time()-t0)
# ---- lava floods low ground inside chosen basins, following the broken topography
mare=np.zeros(h.shape,F);sm=h.copy()
lv=fbm(P,3,4,77)
for (c,D,ag,ml),frac,off in[(B[0],.86,vec(-27,17)),(B[2],.66,None),(B[4],.8,None),(B[7],.7,None)]:
    c2=off if off is not None else c
    r=np.sqrt(((P-c2)**2).sum(-1))/(D/2*KM)*(1+.36*lv)
    zone=r<frac+.5
    pull=.86*ss(frac+.22,frac-.12,r+.25*lv*.5);h[:]=mix(h,h[r<frac].mean()-.0004,pull)
    he=h+np.maximum(r-frac*.72,0)**1.5*.0032+.00022*lv;lev=np.percentile(he[r<frac*.7],[95 if D>1000 else 97])[0]
    f=zone&(h<lev+ (frac-r)*.0004)
    m=ss(-.00012,.00012,lev-he)*ss(frac+.5,frac+.4,r)
    m*=ss(.30,.5,blur(m,.024*v.R))
    h[:]=h*(1-m)+m*np.minimum(h,lev-.00005*0)*.25+m*.75*((h*m).sum()/(m.sum()+1e-6));mare=np.maximum(mare,m)
print('mare fraction',mare[v.inside].mean(), (mare*(1/np.maximum(P[...,2],.05)))[v.inside].sum()/v.R**2/(2*np.pi))
h+=mare*(perlin(P,14,5)*.00006+ss(.75,.95,1-np.abs(perlin(P,6,8)))*.00012)*VX
fresh*=1-.8*mare
for d in population(.0095,pmin,90,1):stamp(ran(),d,np.clip(rn.random()*.7,0,1))
# ---- the young bright craters
ray=np.zeros(h.shape,F)
def young(c,D,nr,reach,amp,skew):
    c=np.asarray(c);stamp(c,D,0.0);a=D/2*KM;t=np.cross([0,1,0.01],c);t/=np.linalg.norm(t);b=np.cross(c,t)
    d=P-c;ang=2*np.arcsin(np.clip(np.sqrt((d*d).sum(-1))/2,0,1));r=ang/a
    th=np.arctan2(d@b.astype(F),d@t.astype(F));q=np.stack([np.cos(th)*2,np.sin(th)*2,np.log(np.maximum(r,.2))*.55],-1).astype(F)
    n=fbm(q,2.2,5,int(D),.65);away=(1+np.cos(th-skew))/2;pat=perlin(P,5/a/6,int(D)+1);fine=fbm(P,70,3,int(D)+9)
    ray[:]=np.maximum(ray,amp*np.exp(-np.maximum(r-1,0)/np.maximum(1.0+1.6*away+1.3*n,.7))*(1+.35*n+.2*fine)*ss(.0,.35,1.3+n-.12*r))
    for _ in range(nr):
        t0=skew+rn.normal()*1.25;ln=reach*rn.random()**1.6*(.35+.65*(1+np.cos(t0-skew))/2)+2.5
        bend=rn.normal()*.03;sr=rn.integers(1e6);start=rn.uniform(.9,2.5)
        dt=(th-t0-bend*(r/ln)+np.pi)%(2*np.pi)-np.pi
        lat=np.sin(np.clip(dt,-1.5,1.5))*np.sin(np.minimum(ang,1.57))/a
        wd=(.05+.11*rn.random()**2)*(1+.10*r)
        mk=np.abs(lat)<wd*4
        mk&=(r<ln*1.15)&(r>.8)
        if not mk.any():continue
        rr=r[mk];pp=P[mk]
        br=fbm(pp,2.0/a,3,sr,.7);w2=wd[mk]*(1+.5*br)
        s=np.exp(-(lat[mk]/np.maximum(w2,.02))**2)*ss(-.5,.4,br+.45-.6*rr/ln)*ss(ln*1.1,ln*.35,rr)*ss(start*.8,start*1.4,rr)
        ray[mk]=np.maximum(ray[mk],0)+s*amp*(.35+.65*rn.random())
    ray[:]=np.minimum(ray,1.15*amp)
young(vec(1,-31),84,130,24,1.0,1.0)
young(vec(-47,8),40,60,20,.75,-2.2)
young(vec(22,37),22,18,12,.5,2.6)
print('rays',time.time()-t0)
h+=(fbm(P,60,4,55,.7)*.10+perlin(P,25,56)*.08)*KM*VX*(1-.75*mare)
# ---- light
n=v.normals(h);sh=v.shadow(h,8*KM*VX);print('shadow',time.time()-t0)
m0=np.clip((n*L).sum(-1),0,1);mu=np.clip(n[...,2],.02,1)
alb=.120+.030*fbm(P,1.8,6,90,.62)+.010*fbm(P,22,4,95,.7)
slope=1-np.clip((n*P).sum(-1),0,1)
alb=mix(alb,(.052+.009*fbm(P,4,4,97,.6)),mare)
alb=alb+.045*np.clip(fresh,0,1.5)+.62*slope*(1-mare)+.16*ray*(.8+.5*fbm(P,45,3,300,.7))*(1-.25*mare)
col=np.stack([alb*1.04,alb*1.0,alb*.94],-1)
red=.5+.5*fbm(P,1.7,4,120);col*=1+np.stack([red*.015,red*0,-red*.015],-1)
col=mix(col,col.mean(-1,keepdims=True)*c3(1.0,1.0,.985),np.clip(ray,0,1)[...,None]*.6)
I=(.62*2*m0/(m0+mu+1e-3)+.42*m0)*sh      # moon dust is flat-lit, not Lambertian
lin=col*(I*c3(1,1,1).max())[...,None]*c3(1.03,1,.955)*3.55*v.cover()
lin=1-np.exp(-lin*1.0);lin=lin**1.25*1.16
b=blur(lin,1.1*S*W/1024*.5) if S>1 else lin
v.save(b,out,.010);print(time.time()-t0)
