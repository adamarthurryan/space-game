// Mountain belts: every point is worked out on its own from (belt lines, seed). gcc -O2 -ffast-math -shared -fPIC
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef unsigned u32;
#define RKM 6371.f
#define TAU 6.2831853f
#define MB 32
#define MS 128
typedef struct{int n;float p[MS][3],t[MS][3],c[MS][3];/*point, along, across (left)*/float s[MS],len,mid[3],rad,wL,wR,H,age,plat,lam;int kind,seed;}Belt;
static Belt B[MB];static int NB=0;
static inline u32 hs(u32 a,u32 b,u32 c){u32 h=a*0x9E3779B1u^b*0x85EBCA77u^c*0xC2B2AE3Du;h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;return h^h>>15;}
static inline float u01(u32 h){return (h>>8)*(1.f/16777216);}
static inline float cl(float x){return x<0?0:x>1?1:x;}
static inline float ss(float a,float b,float x){float t=cl((x-a)/(b-a));return t*t*(3-2*t);}
static inline float mx(float a,float b,float t){return a+(b-a)*t;}
static inline float si1(float x){x-=floorf(x+.5f);x=8*x-16*x*fabsf(x);return x+.225f*(x*fabsf(x)-x);} // sine of x turns, error < .001
static inline float dot(const float*a,const float*b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static inline float grd(u32 h,float x,float y,float z){h&=15;float u=h<8?x:y,v=h<4?y:(h==12||h==14)?x:z;return((h&1)?-u:u)+((h&2)?-v:v);}
static float noise(float x,float y,float z,u32 sd){ // 3-D gradient noise, about -1..1
 float fx=floorf(x),fy=floorf(y),fz=floorf(z);int i=fx,j=fy,k=fz;x-=fx;y-=fy;z-=fz;
 float u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10),r=0;
 for(int a=0;a<8;a++){int dx=a&1,dy=a>>1&1,dz=a>>2;r+=(dx?u:1-u)*(dy?v:1-v)*(dz?w:1-w)*grd(hs(i+dx,(j+dy)*7919+sd,k+dz),x-dx,y-dy,z-dz);}
 return r;}
static inline float nk(const float*P,float km,u32 sd){float f=RKM/km;return noise(P[0]*f+31.7f,P[1]*f+11.3f,P[2]*f+57.1f,sd);}
void clear_belts(){NB=0;}
void add_belt(int n,const float*pts,float wL,float wR,float H,float age,float plat,float lam,int kind,int seed){
 Belt*b=&B[NB++];b->n=n;memcpy(b->p,pts,n*12);b->wL=wL;b->wR=wR;b->H=H;b->age=age;b->plat=plat;b->lam=lam;b->kind=kind;b->seed=seed;b->s[0]=0;
 for(int i=0;i<n;i++){int a=i?i-1:0,c=i<n-1?i+1:i;float t[3];for(int k=0;k<3;k++)t[k]=b->p[c][k]-b->p[a][k];float q=dot(t,b->p[i]);for(int k=0;k<3;k++)t[k]-=q*b->p[i][k];
  q=1/sqrtf(dot(t,t));for(int k=0;k<3;k++)b->t[i][k]=t[k]*q;float*P=b->p[i],*T=b->t[i],*C=b->c[i];C[0]=P[1]*T[2]-P[2]*T[1];C[1]=P[2]*T[0]-P[0]*T[2];C[2]=P[0]*T[1]-P[1]*T[0];
  if(i){float e=0;for(int k=0;k<3;k++){float d=b->p[i][k]-b->p[i-1][k];e+=d*d;}b->s[i]=b->s[i-1]+sqrtf(e)*RKM;}}
 b->len=b->s[n-1];float*m=b->mid;m[0]=m[1]=m[2]=0;for(int i=0;i<n;i++)for(int k=0;k<3;k++)m[k]+=b->p[i][k];float q=1/sqrtf(dot(m,m));for(int k=0;k<3;k++)m[k]*=q;b->rad=0;
 for(int i=0;i<n;i++){float e=0;for(int k=0;k<3;k++){float d=b->p[i][k]-m[k];e+=d*d;}b->rad=fmaxf(b->rad,sqrtf(e));}}
// belt coordinates: s km along, d km across (+ = left of the line), and the two directions there
static int coords(const Belt*b,const float*P,float reach,float*s,float*d,float*T,float*C){
 {float e=0,q=b->rad+(reach+400)/RKM;for(int k=0;k<3;k++){float x=P[k]-b->mid[k];e+=x*x;}if(e>q*q)return 0;}
 float best=9;int bi=0;for(int i=0;i<b->n;i++){float x=P[0]-b->p[i][0],y=P[1]-b->p[i][1],z=P[2]-b->p[i][2],e=x*x+y*y+z*z;if(e<best){best=e;bi=i;}}
 float r=(reach+120)/RKM;if(best>r*r)return 0;
 // smooth projection: the parameter where the interpolated tangent is square to the offset
 int i=bi;float q[3];for(int k=0;k<3;k++)q[k]=P[k]-b->p[i][k];
 if((dot(q,b->t[i])<0&&i>0)||i==b->n-1)i--;
 float g0=0,g1=0;for(int k=0;k<3;k++){g0+=(P[k]-b->p[i][k])*b->t[i][k];g1+=(P[k]-b->p[i+1][k])*b->t[i+1][k];}
 float t=fabsf(g0-g1)>1e-7f?g0/(g0-g1):0;int e0=i==0,e1=i==b->n-2;t=t<0&&!e0?0:t>1&&!e1?1:t;if(t<-6)t=-6;if(t>7)t=7;
 float h[3];float tt=t<0?0:t>1?1:t;for(int k=0;k<3;k++){h[k]=mx(b->p[i][k],b->p[i+1][k],t);T[k]=mx(b->t[i][k],b->t[i+1][k],tt);C[k]=mx(b->c[i][k],b->c[i+1][k],tt);}
 *s=b->s[i]+t*(b->s[i+1]-b->s[i]);*d=0;for(int k=0;k<3;k++)*d+=(P[k]-h[k])*C[k];*d*=RKM;return 1;}
// ---- wave noise on the sphere: jittered points in latitude rows, each carries a wave along 'dir'
typedef struct{float km;int rows;int*off,*nc;float*pt;}Grid;
static Grid G[4];
static void mkgrid(Grid*g,float km,u32 sd){g->km=km;g->rows=(int)floorf(3.14159265f*RKM/km);g->off=malloc(4*(g->rows+1));g->nc=malloc(4*g->rows);int t=0;
 for(int j=0;j<g->rows;j++){float a=3.14159265f*j/g->rows-1.5707963f,b=3.14159265f*(j+1)/g->rows-1.5707963f;float c=fminf(cosf(a),cosf(b));int n=(int)(TAU*RKM*c/km);if(n<1)n=1;g->off[j]=t;g->nc[j]=n;t+=n;}
 g->pt=malloc(16*t);for(int j=0;j<g->rows;j++)for(int i=0;i<g->nc[j];i++){u32 h=hs(i,j,sd);float la=(j+u01(h))/g->rows*3.14159265f-1.5707963f,lo=(i+u01(hs(h,1,2)))/g->nc[j]*TAU;float*p=g->pt+4*(g->off[j]+i);
  p[0]=sinf(lo)*cosf(la);p[1]=sinf(la);p[2]=cosf(lo)*cosf(la);p[3]=u01(hs(h,5,9));}}
static void waves(const Grid*g,const float*P,float lat,float lon,const float*dir,float lam,float*co,float*si){
 float C=0,S=0,W=0;int j0=(int)((lat+1.5707963f)/3.14159265f*g->rows);float ir=RKM/g->km;
 for(int j=j0-1;j<=j0+1;j++){if(j<0||j>=g->rows)continue;int n=g->nc[j];int i0=(int)floorf(lon/TAU*n);
  for(int i=i0-1;i<=i0+1;i++){int m=((i%n)+n)%n;const float*p=g->pt+4*(g->off[j]+m);float x=P[0]-p[0],y=P[1]-p[1],z=P[2]-p[2];float r=(x*x+y*y+z*z)*ir*ir;if(r>=1)continue;
   float w=(1-r);w*=w;w*=w*(.5f+p[3]);float ph=(x*dir[0]+y*dir[1]+z*dir[2])*RKM/lam*(.8f+.4f*p[3]);C+=w*si1(ph+.25f);S+=w*si1(ph);W+=w;}}
 float M=sqrtf(C*C+S*S);M=1/fmaxf(M,.25f*W+1e-6f);*co=C*M;*si=S*M;}
// the same wave, but its cells are long along the belt: finite, overlapping, forking folds
static void folds(u32 sd,float s,float d,float lam,float Ls,float jit,float*co,float*si){
 float Ld=lam*1.5f;float C=0,S=0,W=0;int j0=(int)floorf(d/Ld);
 for(int j=j0-1;j<=j0+1;j++){float sh=s/Ls+u01(hs(j,77,sd));int i0=(int)floorf(sh);
  for(int i=i0-1;i<=i0+1;i++){u32 h=hs(i,j,sd);float a=sh-(i+u01(h)),dj=u01(hs(h,3,1)),b=d/Ld-(j+dj);float r=a*a+b*b;if(r>=1)continue;float w=1-r;w*=w;
   float tilt=(u01(hs(h,8,4))-.5f)*.30f; // each fold lies a little askew
   float ph=(b*Ld/lam+tilt*a*Ls/lam*.35f)*(.85f+.3f*u01(hs(h,6,6)))+jit*dj;C+=w*si1(ph+.25f);S+=w*si1(ph);W+=w;}}
 float M=1/fmaxf(sqrtf(C*C+S*S),.25f*W+1e-6f);*co=C*M;*si=S*M;}
// cross-section. x: -1 at the front (right) edge .. 0 crest line .. +1 at the back edge
static float section(const Belt*b,float x,float pl,float*high){
 float y;*high=0;
 if(b->kind==2){float a=1-x*x;y=a>0?a*(.75f+.25f*a):0;return y;}
 if(x<0){float a=cl(1+x);y=a*a*(3-2*a);y=mx(a,y,.6f);}
 else{float a=cl(1-x);float slope=a*sqrtf(a);float flat=ss(0,.30f,a)*(.80f+.2f*(1-ss(0,.25f,x)));y=mx(slope,flat,pl);*high=pl*ss(.16f,.34f,x)*ss(.12f,.32f,a);}
 return y;}
static inline float ridge(float c,float sharp){ // cosine to roof: straight slopes, sharp crest and valley (acos approximated, error < .01)
 float a=fabsf(c);a=a>1?1:a;float q=sqrtf(1-a+1e-4f)*(1.5707f+a*(-.2121f+a*.0743f));float r=1-q*.63662f;return mx(c,c<0?-r:r,sharp);}
static inline float tri1(float x,u32 sd,float*side,float*id){ // distance (0..1) to nearest jittered line in 1-D
 int i0=(int)floorf(x);float b=9;for(int i=i0-1;i<=i0+1;i++){float q=x-(i+.5f+.7f*(u01(hs(i,sd,5))-.5f));if(fabsf(q)<fabsf(b)){b=q;*id=i;}}*side=b<0?-1:1;return fmin(1,2*fabsf(b));}
static int inited=0;
enum{OH,OR,OSN,OE,OCR,OCG,OCB,NO};
static float lamA=115,lamB=66,kS=1;void params(float a,float b,float k){lamA=a;lamB=b;kS=k;}
// one point. bg: lowland colour (3) and height; out: height km, ridge -1..1, snow, belt strength, colour
static int point(const float*P,float px,int mode,const float*bg,u32 cand,float*o){
 float E=0,base=0,rel=0,W=0,Cc=0,Sc=0,gx[3]={0,0,0},old=0,high=0,wet=0,arc=0,shp=0,lamR=0,crest=0;float volc=0,gap=0,rgw=0;
 float n1=0,n2=0;int any=0;
 for(int ib=0;ib<NB;ib++){if(!(cand>>ib&1))continue;Belt*b=&B[ib];float s,d,T[3],C[3];if(!coords(b,P,fmaxf(b->wL,b->wR)*1.35f+130,&s,&d,T,C))continue;
  {float u=s/b->len;if(u<-.03f||u>1.03f)continue;float lim=b->kind==2?90:190;if(d<-b->wR*1.15f-lim||d>b->wL*1.5f+lim)continue;}
  if(!any){n1=nk(P,620,11)+.5f*nk(P,300,12);n2=nk(P,170,13);any=1;}
  float u=s/b->len;float fade=ss(-.03f,.26f,u)*ss(-.03f,.26f,1-u);if(fade<=0)continue;
  float vary=.95f+.30f*noise(s/900,b->seed*3.3f,.5f,b->seed);float w0=(.35f+.65f*sqrtf(fade))*vary;
  float n3=nk(P,900,14);float lob=b->kind==2?30*n3:80*n3;
  if(b->kind!=2){float q=sinf(3.14159265f*(s/1150+.37f*b->seed)+.6f*n3);lob+=95*(sqrtf(q*q+.03f)-.6f);} /* festoons: arcs that meet in cusps */float dw=d+lob+(b->kind==2?30:45)*n1+22*n2; // wander of the edges and ranges
  float pl=b->plat*ss(.22f,.42f,u+.05f*n1)*ss(.12f,.34f,1-u+.05f*n1);
  float wr=b->wR*w0,wl=b->wL*w0;if(b->kind==0)wl*=mx(.55f,1,pl);
  float x=dw<0?dw/wr:dw/(wl*(1+.40f*n1+.50f*n2));if(x<-1.02f||x>1.02f)continue;
  float hi,h2,y=section(b,x,pl,&hi),y2=section(b,x+.04f,pl,&h2);if(y<=0)continue;
  float m=ss(0,.22f,y)*fade;float H=b->H*(.22f+.78f*fade)*(.85f+.22f*n1+.25f*noise(s/420,b->seed*7.7f,3.5f,b->seed+5));
  float slope=(y2-y)/(.04f*(dw<0?wr:wl))*H; // km per km, + = rising to the left
  float c,si,k=TAU/b->lam;
  if(mode==4||mode==3)folds(b->seed*131+7,s+60*n1,dw,b->lam,b->kind==2?520:430,.45f,&c,&si);
  else c=1,si=0;
  float zz=0;if(b->kind==2&&mode>=3){ // hard beds cropping out round plunging folds: ridges are level lines of the folded layer
    float S=c*(.50f+.25f*n1)+.55f*noise(s/330,dw/260,2.5f,b->seed+9)+.12f*n2;float q=TAU*1.0f*S;float dS=-si*.5f;c=cosf(q);si=sinf(q)*dS*TAU;zz=1;}
  // rivers that cut right across: jittered along the belt, wandering
  float gs,gi,gq=0;{float per=b->kind==2?300:330;float g=tri1((s+(b->kind==2?110:70)*n2+45*n1+.35f*dw)/per,b->seed+400,&gs,&gi)*per*.5f;float w=(b->kind==2?15:17)+px*.45f;gq=expf(-g*g/(w*w))*(b->kind==2?.80f:.75f*(1-hi))*ss(.15f,.9f,u01(hs((int)gi,b->seed,41))+.25f*n2);}
  float wt=m*m;gap+=wt*gq;E=E+m-E*m;base+=wt*y*H;W+=wt;Cc+=wt*c;Sc+=wt*si;lamR+=wt*b->lam;
  float R=b->kind==2?.55f:mx(1.f,.42f,hi);float rg=b->kind==2?1:1-.62f*ss(.30f,.75f,fabsf(x));rgw+=wt*rg;rel+=wt*R*H*(b->kind==2?.60f:.42f)*(.30f+.70f*ss(0,.5f,y));
  // downhill pull of the belt's own shape + of the ranges (steers the spurs)
  float rs=rg*R*H*(b->kind==2?.55f:.40f)*k*-si*1.0f;for(int q=0;q<3;q++)gx[q]+=wt*(slope*2.f+rs)*C[q];
  old+=wt*(b->kind==2);high+=wt*hi;shp+=wt*(1-b->age);crest+=wt*(1-fabsf(x));
  if(b->kind==1){arc+=wt;wet+=wt*(ss(-.18f,.12f,-x)*1.f);
   float z=s/230;int i0=(int)floorf(z);for(int i=i0-1;i<=i0+1;i++){u32 h=hs(i,b->seed,99);if(u01(hs(h,1,1))<.22f)continue;float a=(z-(i+.2f+.6f*u01(h)))*230,e=dw-wl*.40f-(u01(hs(h,2,2))-.5f)*60;float rr=sqrtf(a*a+e*e)/(26+15*u01(hs(h,4,2)));if(rr<2.2f){float v=expf(-rr*rr*1.1f)*(.6f+.5f*u01(hs(h,7,7)))*fade;if(v>volc)volc=v;}}}
  else if(b->kind==0)wet+=wt*ss(.12f,-.25f,x);else wet+=wt*.8f;
  if(mode<3){ // the trials
   float q=0;if(mode==0){q=(.6f*(1-2*fabsf(nk(P,120,3)))+.4f*(1-2*fabsf(nk(P,62,4))));}
   if(mode==1){float a=s+60*n1;q=.6f*(1-2.4f*fabsf(noise(a/420,dw/95,1.5f,3)))+.45f*(1-2.4f*fabsf(noise(a/190,dw/52,4.5f,4)));}
   if(mode==2){float v=fabsf(dw)*1.f,sd1,sd2,id,id2;float a=tri1((s+30*n1+16*n2)/170,b->seed*2+(dw>0),&sd1,&id);
     float t=tri1((v-a*85*.75f)/78+id*.37f,(u32)(int)(id*7+sd1+50),&sd2,&id2);q=mx(-1,1,a)*.62f+a*(2*t-1)*.45f;}
   Cc+=wt*(q-c);} 
 }
 if(W<=1e-5f){return 0;}
 float iW=1/W;base*=iW;rel*=iW;Cc*=iW;Sc*=iW;old*=iW;high*=iW;wet*=iW;shp*=iW;arc*=iW;gap*=iW;rgw*=iW;lamR*=iW;for(int q=0;q<3;q++)gx[q]*=iW;
 float r,rv;const float lat=asinf(fmaxf(-1,fminf(1,P[1]))),lon=atan2f(P[0],P[2]);
 if(mode<3){r=Cc;rv=r;}
 else{
  float M=1/fmaxf(sqrtf(Cc*Cc+Sc*Sc),.35f);Cc*=M;Sc*=M;
  // passes: along the belt the ranges sag
  float sag=.75f+.5f*n2;float sh=shp*ss(2.5f,7,lamA/px);float r0=ridge(Cc,shp*ss(3,8,lamR/px)*.9f);r=r0;
  if(mode==4){float g=sqrtf(dot(gx,gx))+1e-9f;float dir[3]={(P[1]*gx[2]-P[2]*gx[1])/g,(P[2]*gx[0]-P[0]*gx[2])/g,(P[0]*gx[1]-P[1]*gx[0])/g};
   // spurs A: waves whose crests run straight down the slope; near a crest or valley floor (little slope) keep the parent
   float ca,sa,g0=g;waves(&G[0],P,lat,lon,dir,lamA,&ca,&sa);float f=ss(0,.030f,g)*(1-.25f*old);float k1=TAU/lamA;
   float ra=ridge(ca,sh*.85f);float fA=ss(1.8f,4.2f,lamA/px);f*=fA*(.30f+.70f*fmaxf(ss(.15f,.85f,fabsf(Sc)),1.5f*(1-rgw)));
   r=r0*rgw*mx(1.f,.62f,f)+f*mx(.62f,.25f,old)*ra*kS;
   // the new spurs tilt the slope; spurs B run down that
   for(int q=0;q<3;q++)gx[q]+=f*rel*.6f*k1*-sa*dir[q];
   float fB=ss(2.f,4.6f,lamB/px);if(fB>0){g=sqrtf(dot(gx,gx))+1e-9f;float d2[3]={(P[1]*gx[2]-P[2]*gx[1])/g,(P[2]*gx[0]-P[0]*gx[2])/g,(P[0]*gx[1]-P[1]*gx[0])/g};
    float cb,sb;waves(&G[1],P,lat,lon,d2,lamB,&cb,&sb);float fb=ss(0,.035f,g)*fB*(1-.35f*old);r=r*mx(1,.85f,fb)+fb*mx(.42f,.18f,old)*ridge(cb,shp*ss(3,7,lamB/px)*.85f)*kS;}
  }
  r*=mx(1,sag,.5f);r=mx(r,-.85f,gap);rv=r;base*=1-.22f*gap;
 }
 float h=(base*(old>0?mx(1,.45f,old):1)+rel*(r*1.05f+.15f))*1.f;if(h<0)h*=.15f;
 h*=ss(0,.35f,E);h+=volc*2.4f;
 float hh=h+.0f;
 // snow: high ground, crests first; the line lies lower on the wet side
 float line=4.75f+.5f*n1-.5f*wet*(1-old)+high*.5f+.25f*arc;float sn=ss(-1.f,1.3f,hh+rv*1.0f-line)*(1-.35f*high)*(1-old);sn=fmaxf(sn,ss(.45f,.85f,volc)*.95f);
 // colour, linear
 float rock[3]={.150f,.112f,.082f},dry[3]={.285f,.205f,.128f},plat[3]={.250f,.196f,.140f},forest[3]={.030f,.047f,.020f},silt[3]={.330f,.262f,.180f};
 float up=ss(.6f,3.2f,hh),cr=ss(-.5f,.9f,rv);float fw=wet*(1-ss(1.5f,3.7f,hh+.8f*rv+.7f*n2+.5f*n1))*ss(.1f,.8f,E+.4f*rv*(1-E))*(1-.0f*high);
 if(old>0)fw=mx(fw,.40f+.38f*ss(-.8f,.9f,rv)+.30f*n1+.35f*n2,old); // old: wooded ridges, open valleys
 float c[3];for(int q=0;q<3;q++){float a=mx(dry[q],rock[q],mx(.25f,1,cr)*mx(.55f,1,up));a=mx(a,plat[q]*(1+.10f*n2-.20f*cr),high*.8f);a=mx(a,silt[q],ss(-.35f,-.95f,rv)*.50f*(1-wet*.8f));
  a=mx(a,.055f+.012f*(1-q),ss(.06f,.5f,volc)*.65f);a=mx(a,mx(forest[q],forest[q]*1.5f+.010f,old)*(1.15f-.25f*rv),cl(fw)*.88f);a*=(1+.10f*n1)*(1+.28f*rv*ss(0,.5f,E));a=mx(bg[q],a,ss(0,.30f,E)*ss(.05f,.60f,E+.45f*rv*(1-E))*mx(1,ss(-.35f,.9f,E+.9f*n2+.6f*n1)*(.70f+.30f*ss(-.6f,.6f,rv)),old));a=mx(a,q==0?.78f:q==1?.80f:.84f,sn*.92f);c[q]=a;}
 o[OH]=h;o[OR]=rv;o[OSN]=sn;o[OE]=E;o[OCR]=c[0];o[OCG]=c[1];o[OCB]=c[2];return 1;}
// map (or picture) of points; two samples a pixel, on alternating diagonals. du,dv: a third of a pixel right and up, as vectors (or NULL)
int run(int n,int wid,const float*P,const float*du,const float*dv,const float*bg,float px,int mode,float*out){
 if(!inited){mkgrid(&G[0],lamA*1.25f,5);mkgrid(&G[1],lamB*1.3f,6);inited=1;}
 int c=0;float t[NO];const int Q=16;int hgt=n/wid;
 for(int by=0;by<hgt;by+=Q)for(int bx=0;bx<wid;bx+=Q){int ey=by+Q<hgt?by+Q:hgt,ex=bx+Q<wid?bx+Q:wid;const float*m=P+3*((by+ey)/2*wid+(bx+ex)/2);u32 cand=0;
 for(int ib=0;ib<NB;ib++){Belt*b=&B[ib];float r=(fmaxf(b->wL,b->wR)*1.35f+260+px*Q*.75f)/RKM;for(int i=0;i<b->n;i++){float e=0;for(int a=0;a<3;a++){float x=m[a]-b->p[i][a];e+=x*x;}if(e<r*r){cand|=1u<<ib;break;}}}
 if(!cand)continue; // most 16 x 16 blocks stop here
 for(int y=by;y<ey;y++)for(int x=bx;x<ex;x++){int i=y*wid+x;float*o=out+NO*i;const float*p=P+3*i;int hit=0;float sg=((i%wid+i/wid)&1)?1:-1;
  for(int k=0;k<(du?2:1);k++){float q[3];float m=du?(k?1:-1):0;for(int a=0;a<3;a++)q[a]=p[a]+(du?m*(du[3*i+a]+sg*dv[3*i+a])*.75f:0);
   if(point(q,px,mode,bg+3*i,cand,t)){float w=du?.5f:1;for(int a=0;a<NO;a++)o[a]+=w*t[a];hit++;}
   else if(k==0&&du){/* the other sample may still hit */}}
  if(hit==1&&du)for(int a=0;a<3;a++)o[OCR+a]+=.5f*bg[3*i+a];
  c+=hit>0;}}
 return c;}
