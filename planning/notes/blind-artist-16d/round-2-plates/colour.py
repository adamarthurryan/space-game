from map import *
def paint(seed):
    z=np.load('fields.npz');D,H,rain,g,shield,bed,scarp,pt,strk,belt,obelt,fold,grain,og,n5,n6,m,old,rift,fore,ragged,soft,sl,wv,bmin,cool,Dsm=[z[k] for k in 'D H rain g shield bed scarp ptint strk belt obelt fold grain ograin n5 n6 m old rift fore ragged soft sl wv bmin cool Dsm'.split()]
    n=D.shape[0];P=grid(n);R=np.random.RandomState(seed+900);q=256;Pq=grid(q);px=np.pi/n
    pa=up(fbm(Pq,2.3,4,seed+201,.55),n);pb=up(fbm(Pq,3.7,4,seed+211,.55),n);pc=up(fbm(Pq,7,3,seed+221,.55),n)   # provinces
    f1=fbm(P,48,3 if n>600 else 2,seed+231,.65)
    # ---- the few great rivers: drawn lines from deltas up to the wet or high ground, colour only ----
    c4=lambda a:a.reshape(q,n//q,2*q,n//q).mean((1,3)).astype(F)
    Dq=c4(D);Hq=c4(H);wn=fbm(Pq,9,3,seed+241,.6);Gq=grad(wblur(np.minimum(Dq,.5)*1.2+.16*Hq,3)+.012*wn,Pq);Gq/=np.maximum(np.linalg.norm(Gq,axis=-1,keepdims=True),1e-6)
    riv=np.zeros((n,2*n),F);fan=np.zeros((n,2*n),F);plume=fan.copy();mouths=[]
    cand=np.argwhere((np.abs(Dq)<.006)&(np.abs(Pq[...,1])<.85)&(c4(belt)<.25));R.shuffle(cand)
    for y,x in cand:
        p=Pq[y,x]
        if len(mouths)>=16:break
        if any(p@w>np.cos(.22) for w in mouths):continue
        mouths.append(p)
    def run(p,L,hd,w0,depth):
        h=np.zeros(3);N=int(L/(px*.7));th=0;pts=[]
        for k in range(N):
            v=samp(Gq,p[None])[0];h=norm(.93*h+.12*v+.0*hd) if k else norm(v+.8*hd)
            th=.94*th+R.normal()*.16;s=np.cross(p,h);dirn=norm(h+s*th);p=norm(p+dirn*px*.7).astype(F)
            if k>8 and (v@h)<-.1:break
            if k>8 and samp(Dq,p[None])[0]<-.004:break
            pts.append((p,w0*(1-.6*k/N)))
            if depth and k>N*.15 and R.rand()<2.2/N*(1.3 if depth>1 else 1):run(p,(L-k*px*.7)*R.uniform(.35,.8),s*R.choice([-1,1])*1.2,w0*(1-.6*k/N)*.7,depth-1)
        for p,w in pts:
            X=((np.arctan2(p[0],p[2])+np.pi)/np.pi*n-.5);Y=(np.pi/2-np.arcsin(p[1]))/np.pi*n-.5
            i=int(X);j=int(Y);u=X-i;v=Y-j
            for a,b,t in((0,0,(1-u)*(1-v)),(0,1,u*(1-v)),(1,0,(1-u)*v),(1,1,u*v)):
                if 0<=j+a<n:riv[j+a,(i+b)%(2*n)]=max(riv[j+a,(i+b)%(2*n)],min(1,t*1.5)*w)
    for p in mouths:
        run(p,R.uniform(.15,.6),np.zeros(3),R.uniform(.5,1),2)
        r=R.uniform(.010,.026);d=P-p;v=samp(Gq,p[None])[0];al=(d@v);dd=np.sqrt((d*d).sum(-1)+1e-9)
        ang=np.arctan2(d@np.cross(p,v).astype(F),-al);lob=r*(1+.25*np.sin(ang*3+R.rand()*6)+.12*np.sin(ang*7+R.rand()*6))
        fan=np.maximum(fan,np.where(dd<4*r,lob*1.1-dd,-1)) if fan.any() else np.where(dd<4*r,lob*1.1-dd,-1).astype(F)
        plume=np.maximum(plume,np.exp(-(dd/(r*2.2))**2)*R.uniform(.4,1))
    D=np.where(fan>0,np.maximum(D,np.minimum(fan,.01)),D);land=ss(-.6*px,.6*px,D)
    flood=np.minimum(1,wblur(riv,2.2*n/1024)*4+.0)
    # ---- the country's own mottle: rock patches drawn out by a slow stir, all sizes at once ----
    Pw=norm(P+.035*np.stack([pc,pa,pb],-1)).astype(F);tx=fbm(Pw,11,6 if n>600 else 5,seed+301,.68)
    tick('mottle')
    # ---- how rugged, how dry ----
    rug=np.clip(1.1*ss(.12,.55,belt)+.75*ss(.15,.6,obelt)+.55*shield*ss(-.35,.4,pb)+.45*ss(.05,.5,pa)*(1-shield),0,1)
    wet=np.clip(rain+.10*ss(.12,0,D)*ss(.12,.4,rain)+.12*belt,0,1.2)
    arid=ss(.42,.20,wet+.05*n5)
    val=ss(.15,-.75,g)                      # gully floors
    mas=ss(-.02,.16,pb*.9+.30*tx-.10*g+.25*shield-.42)*(1-ss(.1,.5,belt))      # dark massifs, edges cut by gullies
    rug=np.maximum(rug,mas)
    # ---- rock ----
    pal=dict(shA=srgb(158,124,97),shB=srgb(122,98,82),shC=srgb(170,124,90),pale=srgb(206,184,148),tan=srgb(190,162,126),och=srgb(184,143,101),gry=srgb(158,139,114),dk=srgb(106,87,72),bas=srgb(66,58,54),sand=srgb(214,186,144),sandr=srgb(203,157,112),salt=srgb(222,214,200),wadi=srgb(208,182,144))
    e=lambda a:a[...,None]
    base=mix(pal['tan'],pal['och'],e(ss(-.5,.6,pa+.8*(pt-.5))));base=mix(base,pal['gry'],e(.75*ss(-.05,.6,pc*.5-pb*.8)))
    bw=ss(-.25,.35,pb+.35*pc)*(1-shield)           # where beds show at all
    base=base*e(1+bw*(.42*(bed-.5)-.22*scarp));base=mix(base,pal['pale'],e(.55*bw*ss(.65,.95,bed)))
    sh=mix(pal['shA'],pal['shB'],e(ss(-.2,.35,pc+.4*n5)));sh=mix(sh,pal['shC'],e(ss(.35,.8,pt)*.7))
    col=mix(base,sh,e(shield*.85));col=col*e(1+.22*ss(-.5,.5,pc+.5*tx)-.11)
    b2=np.clip(grain*ss(.05,.3,belt)+.8*og*ss(.1,.4,obelt),0,1)
    mt=mix(pal['dk'],pal['gry'],e(ss(-.9,.8,.95*fold+.28*tx-.15*g)));mt=mix(mt,pal['tan'],e(.55*ss(-.1,.5,pc+.3*tx)));mt=mt*e((1+.26*fold)*(1-.12*np.clip(g,-1,1)));col=mix(col,mt,e(.8*b2*ss(-.5,.1,tx+b2)))
    col=mix(col,pal['dk']*e(1+.25*tx),e(.72*mas))
    # varnished uplands, pale sediment in the gullies
    col=col*e(1-.30*rug*ss(-.2,.8,g)*(1-.3*b2));col=mix(col,pal['wadi'],e(.62*np.maximum(rug,.30)*val*arid*(1-.5*b2)))
    col=col*e(np.clip(1+.22*tx*(.7+.6*rug)+.15*f1*(.55+.8*rug)+.05*n6,.5,1.6))
    # ---- sand seas: low, dry, smooth; edges drawn out downwind ----
    low=ss(.95,.45,H+.25*n5);sx=-pa*.7+.55*pc+.35*(1-2*shield)-1.1*rug+.10*strk-.33+.5*fore-.13*g*ss(-.3,.3,pc)+.10*tx
    sand=ss(-.05,.13,sx)*arid*ss(.0,.03,D)*low
    veil=.5*ss(-.6,.0,sx)*ss(-.1,.9,strk)*arid*(1-.7*rug)
    sc=mix(pal['sand'],pal['sandr'],e(ss(-.3,.55,pb+.5*(pt-.5))));sc=sc*e(1+.075*strk+.03*pc+.03*tx)
    col=mix(col,sc,e(np.maximum(sand,veil)))
    # ---- pans in closed low ground ----
    pn=fbm(P,13,4,seed+251,.55);pan=ss(.70,.92,pn+.35*(low-1)-.5*rug+.25*fore+.08*g)*ss(.03,.07,D)*ss(.55,.25,wet)
    col=mix(col,pal['salt'],e(.6*pan))
    # ---- lava ----
    lava=np.zeros((n,2*n),F);sp=np.argwhere((c4(rift)*(Dq>.02)+.45*c4(ss(.15,.4,belt))*(c4(fore)<.2)*(Dq>.02))>.33);R.shuffle(sp);vol=[]
    nl=fbm(P,16,4,seed+261,.6)
    for y,x in sp:
        p=Pq[y,x]
        if len(vol)>=9:break
        if any(p@w>np.cos(.30) for w in vol):continue
        vol.append(p);r=.02+.075*R.rand()**1.5;d=np.sqrt(((P-p)**2).sum(-1));lava=np.maximum(lava,ss(-.12,.12,1-d/r+.75*nl)*np.exp(-(d/(r*2.2))**4)*R.uniform(.6,1))
    col=mix(col,pal['bas']*e(1+.35*nl+.25*g),e(.88*lava*land))
    # ---- plants: water in the air, then water in the ground ----
    wv2=wet+(.20*val-.09*ss(-.2,.8,g))*ss(.12,.3,wet)*(.55+.45*rug)+.13*tx+.05*n5+.03*f1-.10*sand-.12*pan
    v1=ss(.15,.80,wv2);v2=ss(.55,1.05,wv2)
    grass=srgb(148,136,88);wood=srgb(84,96,58);deep=srgb(56,74,46)
    veg=mix(grass,wood,e(ss(.3,.95,v1+.35*tx+.25*val-.12+.10*f1)));veg=mix(veg,deep,e(v2*.8));veg=mix(veg,srgb(104,104,78),e(.5*cool))
    col=mix(col,veg*e(1+.16*tx+.09*f1+.08*g*ss(0,.4,pc+.3)),e(np.clip(v1*1.05,0,.93)*(1-.8*lava)))
    rg=np.clip(riv*1.1+flood*.6,0,1)*ss(.9,.35,v1);col=mix(col,srgb(98,106,62),e(rg*.8));col=mix(col,srgb(92,104,60),e(.65*ss(-.004,.006,fan)*land))
    # ---- shore and sea: shelf width by kind of coast ----
    beach=ss(2.2*px,.4*px,D)*land*soft*arid;col=mix(col,srgb(222,204,168),e(.45*beach))
    shw=.004+.020*soft*ss(-.3,.4,pb)+.030*ss(.2,.6,fore)*soft;dep=np.maximum(-Dsm,0)*ss(0,1.5*px,-D)
    shoal=np.exp(-dep/shw*1.3)*ss(-.8,.6,pc*1.2)
    sea=mix(srgb(10,26,52),srgb(14,40,68),e(ss(.12,.0,dep)));sea=mix(sea,srgb(58,118,128),e(.62*shoal*(.35+.65*soft)))
    sea=mix(sea,srgb(120,122,96),e(.40*plume**1.5*ss(.05,.0,dep)*ss(-.35,.45,pc+.5*tx)))
    tick('paint')
    hs=H+.10*g*rug*(H>0)+.22*fold*b2*(H>0)+.03*n5*(H>0)
    out=np.where(land[...,None]>0,mix(sea,col,e(land)),sea).astype(F)
    np.savez('land.npz',col=out,h=hs.astype(F),land=land.astype(F),wet=wet.astype(F))
    s=np.clip(out,0,1);s=np.where(s<=.0031308,12.92*s,1.055*np.maximum(s,1e-9)**(1/2.4)-.055)
    Image.fromarray((s*255+.5).astype(np.uint8)).save('map.png');print(LOG,'mouths',len(mouths),'lava',len(vol),'sea',float((1-land)[...].mean(1)@np.cos((np.arange(n)+.5)/n*np.pi-np.pi/2)/np.cos((np.arange(n)+.5)/n*np.pi-np.pi/2).sum()))
if __name__=='__main__':paint(int(sys.argv[1]))
