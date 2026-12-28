from common import *
import w3a
v=View(180,1);P=v.P;ims=[]
for S in range(1,29):
    Pw=warp(P,1.6,.16,4,41);b=fbm(Pw,1.15,5,S,.56);belt=fbm(warp(P,1.3,.22,4,61),1.5,4,S+9,.5,'ridge');old=ss(.05,1.1,belt)*ss(-.9,.5,b)
    h=b*.55+.35*old+.06*fbm(P,12,3,5);w=1/np.maximum(P[...,2],.05)*v.inside;o=np.argsort(h.ravel());c=np.cumsum(w.ravel()[o]);t=h.ravel()[o][np.searchsorted(c,.24*c[-1])]
    im=np.where((h<t)[...,None],c3(.1,.2,.5),c3(.7,.6,.4)*(.6+old[...,None]*.6))*v.inside[...,None];im[:6,:S*4]=1;ims.append(im)
r=[np.concatenate(ims[i:i+7],1) for i in range(0,28,7)]
Image.fromarray((np.clip(np.concatenate(r),0,1)*255).astype(np.uint8)).save('seeds.png')
