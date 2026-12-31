#include <stdio.h>
#include <math.h>
#include <time.h>
#include <stdlib.h>
static int pm[8192];static float gr[8192][3];
static inline float per(float x,float y,float z){int i=(int)x,j=(int)y,k=(int)z;float u=x-i,v=y-j,w=z-k;i&=4095;j&=4095;k&=4095;
float a=u*u*u*(u*(u*6-15)+10),b=v*v*v*(v*(v*6-15)+10),c=w*w*w*(w*(w*6-15)+10),r=0;
for(int d=0;d<2;d++){int h=pm[(i+d)&4095];float wa=d?a:1-a;for(int e=0;e<2;e++){int g=pm[(h+j+e)&4095];float wb=wa*(e?b:1-b);for(int f=0;f<2;f++){float*q=gr[pm[(g+k+f)&4095]];r+=wb*(f?c:1-c)*(q[0]*(u-d)+q[1]*(v-e)+q[2]*(w-f));}}}return r;}
int main(){for(int i=0;i<8192;i++){pm[i]=i<4096?rand()&4095:pm[i-4096];for(int k=0;k<3;k++)gr[i][k]=rand()/(float)RAND_MAX-.5f;}
clock_t t=clock();float s=0;for(int j=0;j<1024;j++){float la=j*.00307f-1.57f,c=cosf(la),y=sinf(la);for(int i=0;i<2048;i++){float lo=i*.00307f;s+=per(300+17*c*sinf(lo),300+17*y,300+17*c*cosf(lo));}}
printf("%f s per octave %f\n",(clock()-t)/(double)CLOCKS_PER_SEC,s);}
