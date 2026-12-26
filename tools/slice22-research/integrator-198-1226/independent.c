// independent.c <mode 0 no push | 1 JPL push | 2 known-bad sign | 3 no relativity> <tolerance> <shard> <of>
// Written apart from the burn: Dormand-Prince 8(5,3), cubic Hermite planets from Night A's own pull, no large asteroids.
// Comets use the Marsden g(r) with JPL's delay DT: the push at t is taken at the distance the body had at t - DT.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define NP 9
#define NR 1044
static const double AU=149597870.7,DAY=86400.,CL=299792.458; static double GMS=132712440041.27942;
static const double GM[NP]={22031.868551400003,324858.592,398600.435507,4902.80011845755,42828.3758157561,126712764.09999998,37940584.8418,5794556.3999999985,6836527.100580399};
static double *P[NP],ST[NP]; static long N[NP]; static double A[12][12],C[12],B[12],E3[13],E5[13]; static double ng[6]; static int useng,gr; static double mind[NP],mint[NP]; static int rec; static double sgn=1;
static void planet(int k,double t,double*o){double h=ST[k]*DAY,x=t/h;long i=(long)floor(x);if(i<0)i=0;if(i>N[k]-2)i=N[k]-2;double s=x-i;const double*a=P[k]+6*i,*b=a+6;double s2=s*s,s3=s2*s;double h0=2*s3-3*s2+1,h1=s3-2*s2+s,h2=-2*s3+3*s2,h3=s3-s2;for(int j=0;j<3;j++)o[j]=h0*a[j]+h1*h*a[j+3]+h2*b[j]+h3*h*b[j+3];}
static double rback(const double*y,double dt){int n=60;double h=-dt/n,w[6];memcpy(w,y,48);for(int s=0;s<n;s++){double a[4][6],u[6];for(int q=0;q<4;q++){double c=q==0?0:q==3?h:h/2;for(int i=0;i<6;i++)u[i]=w[i]+(q?c*a[q-1][i]:0);double r=sqrt(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]),m=-GMS/(r*r*r);for(int j=0;j<3;j++){a[q][j]=u[j+3];a[q][j+3]=m*u[j];}}for(int i=0;i<6;i++)w[i]+=h/6*(a[0][i]+2*a[1][i]+2*a[2][i]+a[3][i]);}return sqrt(w[0]*w[0]+w[1]*w[1]+w[2]*w[2]);}
static void f(double t,const double*y,double*d){double r2=y[0]*y[0]+y[1]*y[1]+y[2]*y[2],r=sqrt(r2),m=-GMS/(r2*r);for(int j=0;j<3;j++){d[j]=y[j+3];d[j+3]=m*y[j];}
 double q[NP][3];for(int k=0;k<NP;k++)planet(k,t,q[k]);for(int j=0;j<3;j++)q[3][j]+=q[2][j];
 for(int k=0;k<NP;k++){double e[3],a=0,b=0;for(int j=0;j<3;j++){e[j]=q[k][j]-y[j];a+=e[j]*e[j];b+=q[k][j]*q[k][j];}double da=sqrt(a);if(rec&&da<mind[k]){mind[k]=da;mint[k]=t;}a*=da;b*=sqrt(b);for(int j=0;j<3;j++)d[j+3]+=GM[k]*(e[j]/a-sgn*q[k][j]/b);}
 if(gr){double v2=y[3]*y[3]+y[4]*y[4]+y[5]*y[5],rv=y[0]*y[3]+y[1]*y[4]+y[2]*y[5],c=GMS/(CL*CL*r2*r);for(int j=0;j<3;j++)d[j+3]+=c*((4*GMS/r-v2)*y[j]+4*rv*y[j+3]);}
 if(useng&&(ng[0]||ng[1]||ng[2])){double rr=r/AU,g;if(ng[3]){double z=(ng[4]!=0?rback(y,ng[4]*DAY)/AU:rr)/2.808;g=0.1112620426*pow(z,-2.15)*pow(1+pow(z,5.093),-4.6142);}else g=1/(rr*rr);
  double n[3]={y[1]*y[5]-y[2]*y[4],y[2]*y[3]-y[0]*y[5],y[0]*y[4]-y[1]*y[3]},nn=sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]),R[3],T[3];for(int j=0;j<3;j++){R[j]=y[j]/r;n[j]/=nn;}T[0]=n[1]*R[2]-n[2]*R[1];T[1]=n[2]*R[0]-n[0]*R[2];T[2]=n[0]*R[1]-n[1]*R[0];
  double u=g*AU/(DAY*DAY);for(int j=0;j<3;j++)d[j+3]+=u*(ng[0]*R[j]+ng[1]*T[j]+ng[2]*n[j]);}}
static long nst;
static void go(double t0,double t1,double*y,double*hp,double tol){double t=t0,h=*hp,k[13][6],w[6],z[6];f(t,y,k[0]);while(t<t1){if(t+h>t1)h=t1-t;for(int s=1;s<12;s++){for(int i=0;i<6;i++){double a=0;for(int j=0;j<s;j++)a+=A[s][j]*k[j][i];w[i]=y[i]+h*a;}f(t+C[s]*h,w,k[s]);}
  for(int i=0;i<6;i++){double a=0;for(int j=0;j<12;j++)a+=B[j]*k[j][i];z[i]=y[i]+h*a;}rec=1;f(t+h,z,k[12]);rec=0;nst++;
  double sp=tol*sqrt(z[0]*z[0]+z[1]*z[1]+z[2]*z[2]),sv=tol*sqrt(z[3]*z[3]+z[4]*z[4]+z[5]*z[5]),e5=0,e3=0;for(int i=0;i<6;i++){double a=0,b=0;for(int j=0;j<13;j++){a+=E5[j]*k[j][i];b+=E3[j]*k[j][i];}double s=i<3?sp:sv;e5+=a*a/s/s;e3+=b*b/s/s;}
  double er=e5==0?0:fabs(h)*e5/sqrt((e5+.01*e3)*6);double fac=er==0?5:.9*pow(er,-.125);if(fac>5)fac=5;if(fac<.2)fac=.2;
  if(er<=1){int clip=(t+h>=t1);t=clip?t1:t+h;memcpy(y,z,48);memcpy(k[0],k[12],48);if(!clip||fac<1)*hp=h*fac;h=h*fac;if(clip)break;}else{h*=fac;*hp=h;}}}
static void*rdf(const char*n,long*c){FILE*g=fopen(n,"rb");fseek(g,0,2);*c=ftell(g)/8;rewind(g);double*a=malloc(*c*8);if(fread(a,8,*c,g)!=(size_t)*c)exit(2);fclose(g);return a;}
int main(int ac,char**av){long c;double*a=rdf("rk.bin",&c);memcpy(A,a,144*8);memcpy(C,a+144,96);memcpy(B,a+156,96);memcpy(E3,a+168,104);memcpy(E5,a+181,104);if(c!=194){fprintf(stderr,"rk %ld\n",c);return 3;}
 for(int k=0;k<NP;k++){char n[9];sprintf(n,"p%d.bin",k);double*p=rdf(n,&c);N[k]=(long)p[0];ST[k]=p[1];P[k]=p+2;}
 int mode=atoi(av[1]);double tol=atof(av[2]);gr=mode!=3;useng=mode==1;if(mode==2)sgn=-1;if(ac>5)GMS=atof(av[5]);int sh=atoi(av[3]),of=atoi(av[4]);
 double*b=rdf("b.bin",&c);long rl=6+6*NR,nb=c/rl;for(long i=sh;i<nb;i+=of){double*r=b+i*rl;memcpy(ng,r,48);double*T=r+6,y[6];memcpy(y,T,48);double h=3600,mx=0;int at=0;double y1=0,y5=0,e=0;for(int k=0;k<NP;k++){mind[k]=1e30;mint[k]=0;}
  for(int n=1;n<NR;n++){go((n-1)*7*DAY,n*7*DAY,y,&h,tol);double*u=T+6*n;e=sqrt((y[0]-u[0])*(y[0]-u[0])+(y[1]-u[1])*(y[1]-u[1])+(y[2]-u[2])*(y[2]-u[2]));if(e>mx){mx=e;at=n;}if(n==52)y1=e;if(n==261)y5=e;}
  printf("%ld\t%.3f\t%d\t%.3f\t%.3f\t%.3f",i,mx,at,y1,y5,e);for(int k=0;k<NP;k++)printf("\t%.0f\t%.2f",mind[k],mint[k]/DAY);printf("\n");}
 fprintf(stderr,"steps %ld\n",nst);}
