from land import *
import pickle
def colour(r):
    P=G[1];S=r['S'];h=r['h'];U=r['U'];sea=r['sea'];wv=r['wv'];d=r['d'];A=r['A'];en=r['en'];rain=r['rain'];X=r['P2']
    n=r['nodes'];lat=np.abs(np.arcsin(P[...,1]))*57.3
    land=1-sea.astype(F);hl=np.maximum(h,0)
    rel=(hl-wblur(hl,5))/(.12+wblur(U,5)*2.2);rel=np.clip(rel,-1.5,1.5)
    r1=np.clip((hl-wblur(hl,1.5))/(.05+wblur(U,3)*.9),-1.3,1.3)     # ridge + / valley -
    rel2=np.clip((hl-wblur(hl,20))*.8,-1,1)
    low=1-ss(.05,.22,wblur(U,3))                                            # sediment plain
    old=ss(-.1,.5,fb(1.9,3,S+200,w=wv))                                     # shield / basin country
    red=ss(.0,.9,fb(2.6,3,S+210,w=wv));pal=ss(.1,.9,fb(3.4,3,S+220,w=wv))
    fine=fb(48,3,S+230,.65);med=fb(11,4,S+240,.62,w=wv*.6)
    # rocks laid in tilted layers: a table of beds read by height plus a slow tilt
    rn=np.random.RandomState(S+3);nb=64
    beds=np.array([[.25,.19,.13],[.33,.25,.165],[.18,.142,.108],[.29,.185,.115],[.37,.31,.22],[.21,.16,.12]],F)[rn.randint(0,6,nb)]*rn.uniform(.85,1.12,(nb,1)).astype(F)
    e=np.cumsum(rn.gamma(1.2,1,nb));tab=np.empty((512,3),F);k=np.searchsorted(e/e[-1],np.arange(512)/512);tab=beds[np.minimum(k,nb-1)]
    lay=(hl*.085+.20*fb(1.6,3,S+250,w=wv)+.012*med+.5)%1
    rock=bil(np.stack([tab,tab]),lay*510,np.zeros_like(lay))
    shield=mix(c3(.195,.155,.115),c3(.092,.076,.061),ss(-.6,.6,med)[...,None])
    calm=ss(-.2,.8,fb(2.2,3,S+255,w=wv));rock=mix(rock,c3(.262,.200,.138),(.25+.6*calm)[...,None]);rock=mix(rock,shield,(old*.85)[...,None])
    rock=mix(rock,c3(.29,.165,.10),(red*.4*(1-old*.6))[...,None])
    rock*=(1-(.22*rel+.15*r1*ss(2.5,.8,wblur(hl,4)))*(1-low*.45)-.14*rel2)[...,None]                         # varnished ridges, pale valley fill
    sand=mix(c3(.36,.265,.17),c3(.40,.32,.22),pal[...,None]);sand=mix(sand,c3(.36,.225,.118),(red*.75)[...,None])
    gravel=mix(c3(.285,.225,.155),c3(.23,.185,.135),ss(-.6,.6,med)[...,None])
    plain=mix(gravel,rock,.35)
    dry=1-ss(.10,.30,rain)
    erg=low*dry*ss(.05,.55,fb(4.2,4,S+260,.5,w=wv)+.35*en-.6*rel2)          # sand seas in dry low ground
    lon=np.arctan2(P[...,0],P[...,2])
    # streaks along the wind
    B=c3(.35,.9,.28);B=B/np.sqrt((B*B).sum());al=(P@B);Q=P+wv*.35;st=perlin(np.stack([Q[...,0]*30,al*110,Q[...,2]*30],-1),1.,S%97)
    sand*=(1+.09*st)[...,None]
    base=mix(rock,plain,(low*.6)[...,None])
    # floors of the big valleys: pale silt, wider where the ground is soft
    floor=np.clip(A**.36/6.5,0,1)*np.exp(-(d/(1.2+.35*A**.3))**2)*(A>5)
    base=mix(base,sand,erg[...,None])
    base=mix(base,c3(.36,.30,.215),(floor*(.30+.32*ss(-.7,.7,fb(5,2,S+290)))*(1-erg*.7))[...,None])
    # salt pans at the ends of closed rivers
    pan=np.zeros((H,W),F);wet=np.zeros((H,W),F)
    for c in n['sink']:
        R=np.clip(n['A'][c]**.42*.24,1.2,6.5)*rn.uniform(.5,1.15);y0=int(n['iy'][c]);cc=max(np.sin((y0+.5)/H*np.pi),.05);ry=int(R*4)+3;rx=min(int(ry/cc),W//2-1)
        ys=np.arange(max(0,y0-ry),min(H,y0+ry));xs=(int(n['ix'][c])+np.arange(-rx,rx))%W;w=np.ix_(ys,xs)
        dd=np.sqrt(((X[w]-n['X'][c])**2).sum(-1))/PX/R+.8*np.abs(med[w])+.30*fine[w]+.9*np.maximum(rel[w],-.2)
        pan[w]=np.maximum(pan[w],ss(1.25,.55,dd));wet[w]=np.maximum(wet[w],ss(.32,.1,dd)*(n['Q'][c]>900))
    base=mix(base,mix(c3(.34,.28,.20),c3(.50,.46,.385),ss(.3,1,pan)[...,None]),(pan*.75)[...,None])
    # volcanoes: a few, with dark flows that run down the valleys
    lava=np.zeros((H,W),F)
    ok=np.nonzero((n['nU']>.15)&(n['nU']<.6)&(np.abs(n['X'][:,1])<.8)&(n['z']>.3))[0];ok=rn.permutation(ok)[:7]
    for c in ok:
        a=n['X'][c];R=rn.uniform(5,17)
        for j in range(rn.randint(1,5)):
            q=norm(a+rn.normal(size=3)*PX*R*.8);e=(X-q);dd=np.sqrt((e*e).sum(-1))/PX/(R*rn.uniform(.4,1))
            lava=np.maximum(lava,ss(1.05,.75,dd+.42*med+.16*fine+.35*rel))
    base=mix(base,mix(c3(.075,.066,.058),c3(.12,.10,.082),ss(-.5,.7,fine)[...,None]),(lava*.85)[...,None])
    # plants: rain, then what the valleys gather
    Qp=n['Q'][r['sid']]*(A>0)
    wk=rain+.075*med+.03*fine-.15*rel*ss(.05,.3,rain)+.06*rel2*(rain>.12)-.10*en-.05*erg
    cor=np.clip((Qp/260)**.45,0,1.3)*np.exp(-(d/(.75+.10*np.maximum(Qp,0)**.33))**2)*(Qp>45)
    veg=ss(.12,.58,wk);gr=mix(c3(.185,.150,.082),c3(.078,.084,.036),ss(.28,.66,wk)[...,None])
    gr=mix(gr,c3(.042,.060,.026),ss(.6,.95,wk)[...,None])
    base=mix(base,gr,(veg*.95*(1-.7*lava))[...,None])
    ex=ss(.30,.62,r['delta']+.10*fine)*ss(.5,.1,h);cor=np.maximum(cor,ex*.8)
    base=mix(base,mix(c3(.11,.125,.055),c3(.060,.080,.034),ss(.25,.9,cor)[...,None]),(np.clip(cor,0,1)*.72)[...,None])
    base*=(1+.055*fine)[...,None]*mix(.86,1.12,ss(-.8,.8,fb(2.1,3,S+300,w=wv)))[...,None]
    # ---- sea: depth from the distance to land, the broad plan and what the rivers bring
    s=sea.astype(F);n1=wblur(s,2.2);n2=wblur(s,9)
    shelf=ss(-.45,.8,fb(3.0,4,S+270,.62)-3*wblur(U*land,12))                 # how wide the shallows are here
    near=ss(.95,.5,n1);mid=ss(.99,.55,n2);bank=fb(19,4,S+280,.62,w=wv*.5)
    dep=np.exp(np.minimum(r['C'],0)/(.035+.13*shelf))                           # shallow where the broad plan shelves gently
    sh=np.clip(dep*(.25+.75*mid),0,1)*shelf;tur=np.clip(near*(.10+.6*shelf)+sh*ss(-.35,.9,bank+.5*sh),0,1)
    wat=mix(c3(.0035,.0105,.030),c3(.007,.031,.062),np.clip(.85*sh+.25*mid*shelf,0,1)[...,None])
    wat=mix(wat,c3(.042,.130,.140),(tur**1.5*.8)[...,None])
    di=np.clip(r['dirt']*(.55+.55*med),0,1)*near**.5;wat=mix(wat,c3(.105,.105,.070),(di*.6)[...,None])
    wat=mix(wat,c3(.02,.05,.06),wet[...,None])
    q=np.where(sea,np.clip(h,-.12,-.03),np.clip(np.where(h>0,h,.12),.03,.12));cv=0    # part-covered pixels along the shore
    for oy in(-.375,-.125,.125,.375):
        a=q*(1-abs(oy))+np.roll(q,int(np.sign(oy)),0)*abs(oy)
        for ox in(-.375,-.125,.125,.375):cv=cv+((a*(1-abs(ox))+np.roll(a,int(np.sign(ox)),1)*abs(ox))<0)
    cov=np.maximum(cv/16.,wet)
    # shore line softened to a pixel: beach only where sediment is
    return dict(alb=mix(base,wat,cov[...,None]).astype(F),water=cov.astype(F),h=hl*(1-s),veg=veg)
def srgb(f):f=np.clip(f,0,1);return (np.where(f<=.0031308,12.92*f,1.055*np.maximum(f,1e-9)**(1/2.4)-.055)*255+.5).astype(np.uint8)
if __name__=='__main__':
    r=pickle.load(open('land.pkl','rb')) if len(sys.argv)<2 else make(int(sys.argv[1]))
    tick('land');c=colour(r);tick('colour');np.savez('map.npz',alb=c['alb'],water=c['water'],h=c['h'],U=r['U'],rain=r['rain'])
    Image.fromarray(srgb(c['alb']*1.5)).save('map.png');print('noise full-res octaves',NOISE[0],'sea',frac(c['water']))
