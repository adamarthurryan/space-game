#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <time.h>
#include <stdint.h>
static double now(){struct timespec t;clock_gettime(CLOCK_PROCESS_CPUTIME_ID,&t);return t.tv_sec+t.tv_nsec*1e-9;}
static int perm[8192];static float gr[4096][4];
static inline float pn(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);float a=x-i,b=y-j,c=z-k;
#define S(t) ((t)*(t)*(t)*((t)*((t)*6-15)+10))
 float u=S(a),v=S(b),w=S(c),r=0;i&=4095;j&=4095;k&=4095;
 for(int p=0;p<2;p++){int h=perm[(i+p)&4095];float wx=p?u:1-u;for(int q=0;q<2;q++){int g=perm[(h+j+q)&4095];float wy=wx*(q?v:1-v);
 for(int s=0;s<2;s++){float*e=gr[perm[(g+k+s)&4095]];r+=wy*(s?w:1-w)*(e[0]*(a-p)+e[1]*(b-q)+e[2]*(c-s));}}}return r;}
int main(){int W=2048,H=1024;srand(1);for(int i=0;i<8192;i++)perm[i]=rand()&4095;for(int i=0;i<4096;i++)for(int k=0;k<3;k++)gr[i][k]=rand()/(float)RAND_MAX-.5f;
 float*P=malloc(W*H*12),*o=calloc(W*H,4);for(int y=0;y<H;y++)for(int x=0;x<W;x++){float a=(x/(float)W*2-1)*M_PI,b=M_PI/2-y/(float)H*M_PI,*p=P+3*(y*W+x);p[0]=sinf(a)*cosf(b);p[1]=sinf(b);p[2]=cosf(a)*cosf(b);}
 double t=now();for(int r=0;r<4;r++)for(int i=0;i<W*H;i++)o[i]+=pn(P[3*i]*40+300,P[3*i+1]*40+300,P[3*i+2]*40+300);
 printf("noise octave, full size: %.3f s\n",(now()-t)/4);
 int N=189000;float(*A)[8]=malloc(N*32);int*px=malloc(N*4);float*Z=malloc(W*H*4);int*I=malloc(W*H*4);
 for(int i=0;i<W*H;i++)Z[i]=1e9;for(int i=0;i<N;i++){int y=6+rand()%(H-12),x=rand()%W;px[i]=y*W+x;float*q=P+3*px[i];for(int k=0;k<3;k++){A[i][k]=q[k];A[i][k+3]=(rand()/(float)RAND_MAX-.5f)*.012f;}A[i][6]=rand()/(float)RAND_MAX;A[i][7]=.3f;}
 t=now();long n=0;for(int s=0;s<N;s++){float*a=A[s];float L=1/(a[3]*a[3]+a[4]*a[4]+a[5]*a[5]);for(int dy=-5;dy<=5;dy++)for(int dx=-10;dx<=10;dx++){int i=px[s]+dy*W+dx;if(i<0||i>=W*H)continue;float*q=P+3*i;float x=q[0]-a[0],y=q[1]-a[1],z=q[2]-a[2];float u=(x*a[3]+y*a[4]+z*a[5])*L;u=u<0?0:u>1?1:u;x-=u*a[3];y-=u*a[4];z-=u*a[5];float d=sqrtf(x*x+y*y+z*z)*326,e=d>3?d-3:0;float h=a[6]*(1+u)+a[7]*d+.1f*e*e;if(h<Z[i]){Z[i]=h;I[i]=s;}n++;}}
 printf("%.0fM valley-side samples: %.3f s\n",n/1e6,now()-t);double z=0;for(int i=0;i<W*H;i+=99)z+=o[i]+Z[i]+I[i];printf("%f\n",z);}
