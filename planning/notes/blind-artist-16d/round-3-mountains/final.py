from render import *
im=Image.fromarray
def L_(a,t):
    i=im(a);label(i,t);return i
if __name__=='__main__':
    world();h,c,s,o=makemap(2048);h1,c1,_,_=makemap(1024);globe(h,c)
    Image.fromarray((np.clip(h/9,0,1)*65535).astype(np.uint16)).save('height.png');im(enc(tone(c*1.6,1.25,3))).save('colour.png')
    rows=[]
    for k,t in(('coll','YOUNG COLLISION'),('coast','YOUNG COAST'),('old','OLD')):
        lo,la,sp={'coll':(-45.5,23.5,3300),'coast':(-1,-5,4400),'old':(-43,-14,2300)}[k];H=600 if k!='coast' else 1000
        big=L_(close(h,c,lo,la,sp,1000,H),f'{t}: 2048 x 1024 map (20 km a pixel), enlarged; {sp} km wide; sun 18 deg up in the north-west')
        n=int(sp/19.5);big.paste(im(close(h,c,lo,la,sp,n,int(n*H/1000))),(1000-n-6,6));rows.append([big])
    sheet(rows,'belts.png')
    # trials
    rows=[]
    for m,t in((0,'A even ridged noise (the leather)'),(1,'B noise stretched along the belt'),(2,'C valley tree from 1-D cells'),(3,'D folds: waves in long cells, no spurs'),(4,'E folds + spurs steered by slope (chosen)')):
        a,b,_,_=makemap(2048,m);r=[]
        for q in((-46,22.5,2200),(1.5,-6,1900),(-43,-13.5,2100)):r.append(L_(close(a,b,*q,460,330),t if not r else ''))
        rows.append(r)
    sheet(rows,'techniques.png')
    # low and high sun, half size, meeting belts
    q=(-46,22.5,2200);A=[]
    for sun,t in(((300,60),'sun 60 deg up'),((300,30),'30'),((300,8),'8, north-west'),((110,8),'8, east')):A.append(L_(close(h,c,*q,470,340,sun=sun),t))
    B=[L_(close(h,c,*q,470,340),'2048 map'),L_(close(h1,c1,*q,470,340),'1024 map'),L_(direct(*q,470,340),'worked out per picture pixel (4.7 km)')]
    lib.clear_belts()
    def add(pts,w,k,sd):p=spline(pts);lib.add_belt(len(p),ptr(p),*[ctypes.c_float(v) for v in w],k,sd)
    add([(-62,27),(-52,23),(-42,24),(-30,28)],(560,230,5.2,0,1,165),0,3);add([(-44,2),(-41,10),(-43,18),(-45,30)],(290,190,4.3,.1,.55,135),1,8)
    h,c,s,o=makemap(2048);B.append(L_(close(h,c,-43,20,2600,470,340),'two belts crossing'))
    sheet([A,B],'extras.png')
