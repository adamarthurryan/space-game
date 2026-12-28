from render import *
from render import _low
r=np.random.RandomState(4);lib.clear_belts()
for i in range(32):
    lo,la=r.uniform(-180,180),r.uniform(-55,55);a=r.uniform(0,6.28);c=[]
    for k in range(5):c.append((lo,la));a+=r.uniform(-.4,.4);lo+=7.5*np.cos(a)/np.cos(np.radians(la));la=np.clip(la+7.5*np.sin(a),-70,70)
    p=spline(c);k=i%3;w=[(560,230,5.2,0,1,165),(290,190,4.3,.1,.55,135),(200,190,1.5,1,0,135)][k];lib.add_belt(len(p),ptr(p),*[ctypes.c_float(v) for v in w],k,i+20)

P,_,_=grid(1024);_low[1024]=(P*0+.2,P[...,0]*0);P,_,_=grid(2048);_low[2048]=(P*0+.2,P[...,0]*0)
for W in(1024,2048):
    for aa in(0,1):
        for _ in range(2):print('aa',aa,end=' ');makemap(W,4,0,aa)
for m in range(5):makemap(2048,m)
