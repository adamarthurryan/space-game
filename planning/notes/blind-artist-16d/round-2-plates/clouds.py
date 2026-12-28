from common import *
from weather import *
def clouds(v,G,M,land,seed=21):
    """G world position of each pixel. returns opacity, brightness, shadow"""
    class V:pass
    w=V();w.P=G;w.n=v.n
    jets=lambda P:.10*np.cos(3*np.arcsin(np.clip(P[...,1],-1,1)))*-1
    rs=np.random.RandomState(seed);cy=[]
    for k in range(16):
        la=rs.choice([-1,1])*rs.uniform(38,62);cy.append((vec(rs.uniform(-180,180),la).astype(F),rs.uniform(.10,.2),np.sign(la)*rs.uniform(.5,1)))
    def psi(P):
        s=jets(P)+.11*fbm(P,2.6,3,seed+1,.5)
        for c,rad,a in cy:s=s+.10*a*rad/.15*vortex(P,c,rad)
        return s
    wind=Wind(psi,180);Q=traces(w,wind,[0,.03,.07,.13,.22],4,10);Q=[G]+Q[1:]
    sl=G[...,1]+.10*fbm(G,2.2,2,seed+3);al=np.abs(np.arcsin(np.clip(sl,-1,1)))
    big=cascade(Q,2.7,6,seed+5,.6);mid=cascade(Q[:4],9,5,seed+9,.68);fine=fbm(Q[1],45,5,seed+11,.75);fil=cascade(Q[1:],6,6,seed+17,.62,['r']*6)
    itcz=np.exp(-((sl-.05)/.13)**2);storm=ss(.50,.80,al);dry=np.exp(-((al-.40)/.15)**2)
    st=np.zeros(sl.shape,F)
    for c,rad,a in cy:st=np.maximum(st,vortex(G,c,rad*1.1)*min(1,abs(a)+.2))
    cov=-.08+.34*itcz+.30*storm+.40*st-.30*dry+.06*(1-land)
    x=.62*big+.22*fil*(.3+.7*storm)+.33*mid+.20*fine
    thick=ss(.02,.62,x+cov);veil=.38*ss(-.15,.5,.7*big+.6*fil+cov+.10)*ss(-.6,.6,fil)
    # fair-weather puffs over warm ground and open sea, in patches
    cu=ss(.42,.95,fbm(Q[1],85,3,seed+23,.7)+.6*ss(-.2,.7,mid))*ss(-.1,.4,fbm(G,4.5,3,seed+25)+.2*itcz)*.65
    A=1-(1-.97*thick**.85)*(1-veil*.8)*(1-cu*(1-thick))
    # light side, shade side from the thickness itself
    T=blur((thick*(.75+.35*mid+.25*fine)).astype(F),1.2*v.R/820);k=v.R/820
    d=lambda o:bil(T,*np.meshgrid(np.arange(v.n)-o,np.arange(v.n)))
    B=.90+np.clip((T-d(3.5*k))*.9,-.28,.20)-.05*fine*thick
    off=(2.0*k)      # about 10 km of height, in pixels at this Sun angle
    sd=blur(d(off)*1.0,1.0*k)
    print('cloud',float((A*(v.r<.95)).sum()/(v.r<.95).sum()))
    return A.astype(F),B.astype(F),np.clip(sd,0,1)
