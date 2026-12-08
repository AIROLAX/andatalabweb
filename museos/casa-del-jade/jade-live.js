/* JADE en vivo — raymarching GLSL en tiempo real. Andata Lab para Casa del Jade.
   Cada escena es el mismo jade del dossier, calculado cuadro por cuadro en el navegador.
   Si el equipo no puede con el shader, quedan las imagenes fijas (media/jade/sN.webp). */

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT; uniform vec2 uM; uniform float uP; uniform int uMode; uniform int uZ;
uniform vec3 uCam; uniform float uFade;
out vec4 outCol;
const float PI=3.14159265;
float gA; vec3 LB;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
mat2 R0, R1, R2, R3; /* giros de la escena: se calculan una vez por pixel en main(), no en cada paso del rayo */
float hash1(float n){ return fract(sin(n)*43758.5453123); }
float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
float hash(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat3 M3=mat3(0.00,0.80,0.60,-0.80,0.36,-0.48,-0.60,-0.48,0.64);
float fbm3(vec3 p){ float a=.5, s=0.; for(int i=uZ;i<3;i++){ s+=a*noise(p); p=M3*p*2.03+vec3(4.1,2.2,7.3); a*=.5; } return s; }
float fbm4(vec3 p){ float a=.5, s=0.; for(int i=uZ;i<4;i++){ s+=a*noise(p); p=M3*p*2.02+vec3(1.7,9.2,3.1); a*=.5; } return s; }
float noise2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
float fbm2(vec2 p){ float a=.5, s=0.; for(int i=uZ;i<3;i++){ s+=a*noise2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,1.7); a*=.5; } return s; }
float sdEll(vec3 p, vec3 r){ float k0=length(p/r); float k1=length(p/(r*r)); return k0*(k0-1.0)/k1; }
float sdBox(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float sdRBox(vec3 p, vec3 b, float r){ return sdBox(p,b-r)-r; }
float sdTorus(vec3 p, vec2 t){ vec2 q=vec2(length(p.xz)-t.x,p.y); return length(q)-t.y; }
float sdCyl(vec3 p, float r, float h){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float sdCaps(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
struct Hit { float d; float m; float k; };
Hit U(Hit a, Hit b){ if(a.d<b.d) return a; return b; }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
`;

const SCENES = `
#if SCENE==0
const vec3 RO=vec3(-0.1,1.3,4.9), TA=vec3(-0.9,1.12,0.); const float FOV=1.42; const vec3 OC=vec3(0.72,1.22,0.);
const vec3 LB0=vec3(.35,.25,-1.); const vec3 LBc=vec3(.75,1.,.85)*2.3;
const vec3 BC=vec3(.72,1.15,0.); const float BR=1.85;
#define BND
vec3 toObj(vec3 p){ vec3 q=p-OC; q.xz=R0*q.xz; q.yz=R1*q.yz; return q; }
Hit map(vec3 p){
  vec3 q=toObj(p); vec3 c=q.xzy; float r=length(c.xz);
  float d=sdCyl(c,1.06,.085)-.045;
  d=smax(d,-(r-.26),.05);
  d+=.012*smoothstep(.05,.0,abs(r-.74))+.010*smoothstep(.04,.0,abs(r-.47));
  Hit h=Hit(d*.8,1.,1.);
  vec3 b=p-vec3(OC.x,.0,0.); b.xz=R0*b.xz;
  float st=sdRBox(b-vec3(0.,.07,0.),vec3(.34,.07,.2),.02);
  st=smax(st,-(sdBox(b-vec3(0.,.16,0.),vec3(.5,.06,.075))),.01);
  return U(h,Hit(st,5.,0.));
}
#endif
#if SCENE==1
const vec3 RO=vec3(-0.2,1.55,5.1), TA=vec3(-0.9,.85,0.); const float FOV=1.4; const vec3 OC=vec3(.5,.98,0.);
const vec3 LB0=vec3(.1,-.75,-.4); const vec3 LBc=vec3(.7,1.,.82)*2.4;
const vec3 BC=vec3(.5,.98,0.); const float BR=2.2;
#define BND
vec3 toObj(vec3 p){ vec3 q=p-OC; q.xz=R0*q.xz; return q; }
Hit map(vec3 p){
  float bd=length(p-OC)-1.62; if(bd>.25) return Hit(bd,3.,1.);
  vec3 q=toObj(p);
  float body=sdEll(q,vec3(1.2,.98,1.05))+(fbm3(q*1.4+2.)-.5)*.5;
  vec3 w=q+.3*(vec3(noise(q*1.5+4.),noise(q*1.5+8.),noise(q*1.5+1.))-.5);
  float pw=.75+uP*1.1;
  float c1=abs(dot(w,vec3(.891,.346,-.297))-.02)-(.012+.11*smoothstep(.2,.75,noise(q*1.7+3.)))*pw;
  float c2=abs(dot(w,vec3(-.303,.808,.505))-.12)-(.006+.07*smoothstep(.3,.8,noise(q*2.1+7.)))*pw;
  float cr=min(c1,c2);
  Hit h=Hit(smax(body,-cr,.035)*.55,3.,max(cr,0.));
  return U(h,Hit((body+.085)*.55,1.,1.));
}
#endif
#if SCENE==2
const vec3 RO=vec3(-0.4,1.6,5.2), TA=vec3(-0.95,.98,0.); const float FOV=1.42; const vec3 OC=vec3(.75,0.,-.2);
const vec3 LB0=vec3(.5,.3,-1.); const vec3 LBc=vec3(.75,1.,.85)*1.6;
const vec3 BC=vec3(.75,.6,-.2); const float BR=2.25;
#define BND
vec3 toObj(vec3 p){ vec3 q=p-OC; q.xz=R0*q.xz; return q; }
Hit map(vec3 p){
  vec3 q=toObj(p);
  float d=1e5;
  for(int i=uZ;i<7;i++){ float fi=float(i); d=min(d,sdBox(q-vec3(0.,.1+fi*.2,0.),vec3(1.05-fi*.12,.1,1.05-fi*.12))-.004); }
  vec2 a=abs(q.xz); vec3 s=vec3(min(a.x,a.y),q.y,max(a.x,a.y));
  float ys=floor(s.y/.05)*.05+.05; float zl=1.27-(ys/1.4)*.92;
  d=min(d,max(max(s.x-.19,s.z-zl),max(-s.y,s.y-1.4))*.6);
  float tb=sdBox(q-vec3(0.,1.55,0.),vec3(.27,.15,.21));
  tb=max(tb,-sdBox(q-vec3(0.,1.5,.2),vec3(.075,.105,.2)));
  tb=max(tb,-sdBox(q-vec3(.2,1.5,0.),vec3(.2,.105,.075)));
  tb=min(tb,sdBox(q-vec3(0.,1.735,0.),vec3(.31,.035,.25)));
  tb=min(tb,sdBox(q-vec3(0.,1.87,-.04),vec3(.2,.1,.06)));
  Hit h=Hit(min(d,tb),1.,-1.);
  return U(h,Hit(sdBox(q-vec3(0.,1.5,0.),vec3(.12,.1,.12)),8.,0.));
}
#endif
#if SCENE==3
const vec3 RO=vec3(-0.2,1.5,5.2), TA=vec3(-0.9,.62,0.); const float FOV=1.4; const vec3 OC=vec3(.8,.5,0.);
const vec3 LB0=vec3(.75,.2,-.8); const vec3 LBc=vec3(.75,1.,.85)*2.4;
const vec3 CA=vec3(-.62,.56,-.55), CB=vec3(.5,.45,.05), CC=vec3(1.36,.31,.8);
const vec3 BC=vec3(.15,.45,-.05); const float BR=2.45;
#define BND
vec3 oa(vec3 p){ vec3 a=p-CA; a.xz=R0*a.xz; return a; }
vec3 ob(vec3 p){ vec3 b=p-CB; b.xz=R1*b.xz; return b; }
vec3 toObj(vec3 p){ float la=length(p-CA), lb=length(p-CB), lc=length(p-CC)+.3;
  if(la<lb&&la<lc) return oa(p); if(lb<lc) return ob(p)+3.; vec3 c=p-CC; c.xz=R2*c.xz; return c+7.; }
Hit map(vec3 p){
  float la=length(p-CA); Hit h=Hit(la-.92,1.,0.);
  if(la<1.12){ vec3 a=oa(p); h=Hit((sdEll(a,vec3(.66,.54,.58))+(fbm3(a*2.2+3.)-.5)*.38+abs(noise(a*5.)-.5)*.10)*.58,1.,0.); }
  float lb=length(p-CB); Hit hb=Hit(lb-.86,1.,0.);
  if(lb<1.06){ vec3 b=ob(p); float cut=b.z-.1;
    hb=Hit(max((sdEll(b,vec3(.62,.46,.5))+(fbm3(b*2.4+8.)-.5)*.32)*.58,cut),1.,smoothstep(.02,.0,abs(cut))); }
  h=U(h,hb);
  return U(h,Hit(sdEll(p-CC,vec3(.36,.31,.36)),1.,2.));
}
#endif
#if SCENE==5
const vec3 RO=vec3(-0.3,1.75,5.3), TA=vec3(-0.9,1.2,0.); const float FOV=1.42; const vec3 OC=vec3(.34,0.,0.);
const vec3 LB0=vec3(.3,.45,-1.); const vec3 LBc=vec3(.75,1.,.85)*2.2;
const float SC=1.5;
vec3 toObj(vec3 p){ vec3 q=(p-OC)/SC; q.xz=R0*(q.xz-vec2(0.,.15))+vec2(0.,.15); return q; }
Hit map(vec3 p){
  vec3 q=toObj(p);
  Hit h=Hit(sdCyl(q-vec3(-.62,.2,.3),.25,.2)-.008,5.,1.);
  h=U(h,Hit(sdCyl(q-vec3(0.,.34,-.2),.25,.34)-.008,5.,1.));
  h=U(h,Hit(sdCyl(q-vec3(.64,.13,.42),.27,.13)-.008,5.,1.));
  vec3 r=q-vec3(-.62,.63,.3); r.xz=R1*r.xz;
  float band=sdTorus(r.xzy,vec2(.2,.026));
  band=smin(band,sdCyl(r-vec3(0.,.215,0.),.1,.018)-.012,.03);
  h=U(h,Hit(band,4.,0.));
  h=U(h,Hit(sdEll(r-vec3(0.,.275,0.),vec3(.115,.085,.115)),1.,1.15));
  vec3 t=q-vec3(0.,1.2,-.2); t.xz=R2*t.xz;
  float drop=smin(length(t-vec3(0.,-.05,0.))-.2,sdCaps(t,vec3(0.,.05,0.),vec3(0.,.36,0.),.035),.22);
  drop=smax(drop,-(length(t.xy-vec2(0.,.31))-.022),.01);
  h=U(h,Hit(drop*.85,1.,1.));
  h=U(h,Hit(sdCaps(t,vec3(0.,.33,0.),vec3(0.,3.,0.),.005),4.,0.));
  h=U(h,Hit(sdTorus((t-vec3(0.,.33,0.)).xzy,vec2(.035,.007)),4.,0.));
  vec3 b=q-vec3(.64,.58,.42); b.xz=R3*b.xz;
  h=U(h,Hit(sdTorus(b.xzy,vec2(.25,.07)),1.,1.25));
  h.d*=SC; return h;
}
#endif
#if SCENE==6
const vec3 RO=vec3(0.,1.3,3.7), TA=vec3(0.,.84,0.); const float FOV=1.5; const vec3 OC=vec3(0.,.88,0.);
const vec3 LB0=vec3(.3,.45,-1.); const vec3 LBc=vec3(.75,1.,.85)*2.2;
const vec3 BC=vec3(0.,.88,0.); const float BR=1.5;
#define BND
vec3 toObj(vec3 p){ vec3 q=p-OC; q.xz=R0*q.xz; q.xy=R1*q.xy; return q; }
Hit map(vec3 p){
  vec3 q=toObj(p); float r=length(q); float d=r-.85;
  float th=acos(clamp(q.y/r,-1.,1.)); float ph=atan(q.z,q.x);
  float sp=abs(fract(th*2.9+ph/(2.*PI))-.5);
  d+=.035*smoothstep(.13,.0,sp)*smoothstep(.2,.55,th)*smoothstep(PI-.2,PI-.55,th);
  d=smax(d,-(length(q.xz)-.15),.05);
  return Hit(d*.75,1.,1.);
}
#endif
`;

const LIGHT = `
#if SCENE!=4
const vec3 LK=vec3(-.493,.717,.493); const vec3 LKc=vec3(1.,.97,.92)*1.7;
#ifdef BND
/* el rayo toca la esfera que envuelve la pieza (con margen para halo y penumbra)? si no, no hay nada que recorrer */
bool sph(vec3 o, vec3 d){ vec3 oc=o-BC; float b=dot(oc,d), c=dot(oc,oc)-BR*BR; return c<0.||(b<0.&&b*b>c); }
#endif
vec3 env(vec3 rd){
  vec3 c=vec3(.004,.007,.006);
  c+=vec3(1.,.98,.95)*pow(max(rd.y,0.),5.)*.9;
  c+=vec3(.95,1.,.97)*smoothstep(.90,.985,dot(rd,vec3(-.848,.399,.349)))*3.4;
  c+=vec3(.55,1.,.78)*smoothstep(.88,.99,dot(rd,LB))*2.6;
  c+=vec3(1.)*smoothstep(.95,.995,dot(rd,vec3(.3,.1,.949)))*1.2;
  return c;
}
vec3 calcN(vec3 p){ vec3 n=vec3(0.);
  for(int i=uZ;i<4;i++){ vec3 e=.5773*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.); n+=e*map(p+.0014*e).d; }
  return normalize(n); }
float shadow(vec3 ro, vec3 rd){ float r=1., t=.03;
  for(int i=uZ;i<18;i++){ float h=map(ro+rd*t).d; r=min(r,9.*h/t); t+=clamp(h,.03,.3); if(r<.01||t>6.) break; }
  return clamp(r,0.,1.); }
float ao(vec3 p, vec3 n){ float s=0., w=1.;
  for(int i=uZ;i<3;i++){ float h=.06+.08*float(i); s+=(h-map(p+n*h).d)*w; w*=.65; } return clamp(1.-1.7*s,0.,1.); }
vec3 jadeAlb(vec3 p, float k){
  vec3 w=p+.38*vec3(noise(p*2.3+3.1),noise(p*2.3+11.7),noise(p*2.3+7.3));
  float n=fbm4(w*2.1+1.3);
  float vein=1.-abs(2.*fbm3(w*3.2+n*1.8)-1.);
  vec3 c=mix(vec3(.004,.070,.036),vec3(.030,.30,.15),smoothstep(.30,.70,n));
  c=mix(c,vec3(.24,.58,.38),pow(vein,7.)*.55);
  c=mix(c,vec3(.002,.028,.016),smoothstep(.60,.72,noise(w*7.))*.45);
  return c*clamp(k,.25,1.4);
}
vec3 shade(vec3 p, vec3 rd, Hit h, float sh, out vec3 n){
  n=calcN(p); vec3 po=toObj(p);
  float occ=ao(p,n);
  float raw=0., pol=1., gro=0., kk=h.k;
  #if SCENE==3
  pol=clamp(h.k-1.,0.,1.); raw=1.-clamp(h.k,0.,1.);
  #endif
  if(h.m>1.5&&h.m<3.5) raw=1.;
  if(raw>0.) n=normalize(n+(vec3(noise(po*15.),noise(po*15.+5.),noise(po*15.+9.))-.5)*.45*raw);
  float dif=max(dot(n,LK),0.)*sh;
  vec3 r=reflect(rd,n); float fr=pow(1.-max(dot(n,-rd),0.),5.);
  vec3 hv=normalize(LK-rd); float ndh=max(dot(n,hv),0.);
  if(uMode==2){ return (vec3(.82)*(dif*1.5+.22*occ+.25*max(dot(n,LB),0.)))*occ; }
  vec3 col;
  if(h.m<1.5){
    #if SCENE==2
    vec3 tq=toObj(p-n*.02); vec3 nr=n; nr.xz=R0*nr.xz;
    vec3 cs=vec3(.14,.10,.14); vec3 tid=floor(tq/cs);
    vec2 tuv=abs(nr.y)>.6?tq.xz/cs.xz:(abs(nr.x)>abs(nr.z)?tq.zy/cs.zy:tq.xy/cs.xy);
    vec2 te=abs(fract(tuv)-.5);
    gro=smoothstep(.462,.495,max(te.x,te.y))*.75;
    kk=.62+.7*hash(tid*1.37+2.)+.5*uP*pow(.5+.5*sin(uT*1.3+tid.y*.9+tid.x*.5),6.);
    #endif
    vec3 alb=jadeAlb(po,kk);
    #if SCENE==3
    float rn=fbm3(po*3.1+7.);
    alb=mix(alb,mix(vec3(.095,.066,.038),vec3(.03,.042,.03),smoothstep(.35,.7,rn)),raw*smoothstep(.38,.6,rn+raw*.25));
    #endif
    vec3 sig=vec3(9.,2.2,5.); vec3 tr=vec3(0.);
    #if SCENE!=1
    for(int j=uZ;j<2;j++){ vec3 l=j==0?LB:LK; float t=.035; vec3 q=p-n*.01;
      for(int i=uZ;i<7;i++){ float d=map(q+l*t).d; if(d>0.) break; t+=max(-d,.04); }
      tr+=exp(-sig*(t-.035)*(j==0?2.2:2.64))*(j==0?LBc:LKc*.22); }
    tr*=mix(vec3(.10,.80,.42),alb*3.,.4)*(1.-raw*.9)*(1.-gro);
    #endif
    col=alb*(dif*LKc*.9+(.5+.5*n.y)*.07*occ+max(dot(n,LB),0.)*LBc*.10)+tr*.28;
    float gl=mix(.25,1.,pol)*(1.-raw*.92)*(1.-gro);
    #if SCENE==2
    gl*=.35;
    #endif
    col+=env(r)*(.06+.94*fr)*gl*occ*1.5;
    col+=LKc*pow(ndh,mix(60.,900.,pol))*sh*gl*mix(.5,2.4,pol);
    col*=mix(1.,.3,gro);
    #if SCENE==1
    col=alb*(2.6+1.6*fbm3(po*6.+uT*.15))*(.55+.75*uP)+vec3(.01,.16,.08)+env(r)*(.06+.94*fr)*.5;
    #endif
  } else if(h.m<3.5){
    vec3 alb=mix(vec3(.022,.024,.026),vec3(.085,.085,.08),fbm4(po*5.));
    col=alb*(dif*LKc+.05*occ);
    #if SCENE==1
    col+=(alb*vec3(.30,1.,.60)*exp(-h.k*7.)*5.*occ+vec3(.02,.32,.17)*exp(-h.k*26.)*.7)*(.45+.9*uP);
    #endif
    col+=env(r)*(.02+.3*fr)*.3*occ+LKc*pow(ndh,40.)*sh*.06;
  } else if(h.m<4.5){
    vec3 g=vec3(1.,.74,.32);
    col=g*env(r)*1.2*occ+g*LKc*pow(ndh,220.)*sh*1.5+g*.04*dif;
  } else if(h.m<5.5){
    float top=smoothstep(.6,.95,n.y);
    col=vec3(.022,.026,.025)*(dif*LKc*.9+.08*occ)+env(r)*(.02+.5*fr)*.12*occ+vec3(.025,.03,.028)*top*dif;
  } else {
    col=vec3(1.,.70,.28)*(2.6+3.4*uP)*(.9+.1*sin(uT*9.));
  }
  return col;
}
vec3 render(vec3 ro, vec3 rd, vec2 uv){
  vec3 bg=vec3(.0028,.0045,.0038)+vec3(.0,.022,.013)*pow(max(1.-length(uv-vec2(.45,.05))*.75,0.),2.5);
  float t=0., glow=0., tp=-1.; Hit h=Hit(1e5,0.,0.); bool hit=false, refl=false, go=true; vec3 o=ro, d=rd;
  #ifdef BND
  if(!sph(ro,rd)){ go=false;
    if(rd.y<0.){ float f=-ro.y/rd.y; if(f<14.){ tp=f; o=ro+rd*tp; d=vec3(rd.x,-rd.y,rd.z); t=.004; refl=true; go=sph(o,d); } } }
  #endif
  if(go) for(int i=uZ;i<84;i++){
    vec3 p=o+d*t;
    if(!refl&&p.y<0.){ tp=-ro.y/rd.y; o=ro+rd*tp; d=vec3(rd.x,-rd.y,rd.z); t=.004; refl=true; continue; }
    Hit m=map(p);
    if(m.m<1.5||m.m>7.5) glow+=exp(-max(m.d,0.)*9.)*.0028*step(.004,m.d);
    if(m.d<.001*t+.0005){ h=m; hit=true; break; }
    t+=m.d; if(t>14.) break;
  }
  /* el rayo se quedo sin pasos antes de llegar al piso: el piso se resuelve exacto (sin esto quedaban dientes oscuros en el horizonte) */
  if(!hit&&!refl&&rd.y<0.){ float f=-ro.y/rd.y; if(f<14.){ tp=f; o=ro+rd*tp; d=vec3(rd.x,-rd.y,rd.z); t=15.; refl=true; } }
  vec3 hp=o+d*t; vec3 n=vec3(0.,1.,0.);
  if(uMode==1){
    if(refl){ vec2 g=abs(fract(o.xz*2.)-.5); float w=.012+tp*.004; float ln=smoothstep(w,0.,min(g.x,g.y));
      return vec3(.012,.02,.016)+vec3(.2,.9,.6)*ln*.22*exp(-tp*.14); }
    if(!hit) return bg;
    n=calcN(hp); float w=.05+t*.012;
    float ln=smoothstep(w*1.2,.0,abs(fract(hp.y*26.)-.5));
    float ln2=smoothstep(w*1.2,.0,abs(fract(hp.x*26.)-.5))*.35;
    float rim=pow(1.-max(dot(n,-d),0.),2.5);
    return vec3(.012,.02,.016)+vec3(.25,.95,.62)*(ln+ln2)*(.35+.65*max(dot(n,-d),0.))+vec3(.2,.9,.6)*rim*.35;
  }
  float sh=1.;
  if(refl){
    #ifdef BND
    if(sph(o,LK))
    #endif
    sh=shadow(o+vec3(0.,.01,0.),LK);
  } else if(hit) sh=shadow(hp-d*.02,LK);
  vec3 sc=vec3(0.);
  if(hit) sc=shade(hp,d,h,refl?1.:sh,n);
  vec3 col=bg;
  if(!refl){ if(hit) col=sc; }
  else {
    float dm=map(o).d;
    if(uMode==2) return vec3(.5)*(LK.y*sh*1.2+.12)*smoothstep(0.,.5,dm+.25)*exp(-tp*.06);
    vec3 base=vec3(.016,.020,.018)*(LK.y*sh*LKc*.55+.12);
    base+=vec3(.03,.42,.24)*exp(-dm*2.6)*.2+vec3(.02,.2,.12)*exp(-dm*.9)*.05;
    vec3 rc=hit?sc*exp(-t*.35):env(d)*.25;
    rc+=glow*vec3(.15,1.,.6)*.3;
    float fr=.07+.75*pow(1.-max(-rd.y,0.),4.);
    col=mix(bg,base+rc*fr,exp(-tp*tp*.014));
  }
  if(!refl) col+=glow*vec3(.12,1.,.58);
  return col;
}
#else
const vec3 RO=vec3(-1.5,3.5,6.6), TA=vec3(-1.0,.0,0.); const float FOV=1.5; const vec3 LB0=vec3(0.,1.,0.);
float gZ;
float riverX(float z){ return 1.15+.55*sin(z*.55+.6)+.22*sin(z*1.3+2.); }
float terr(vec2 p){ p.y+=gZ;
  float d=abs(p.x-riverX(p.y)); float v=smoothstep(.02,1.9,d);
  float r=fbm2(p*.55+vec2(2.,7.)); float rg=1.-abs(2.*fbm2(p*.4+11.)-1.);
  return (r*.95+rg*.55)*v*v*(.45+.75*smoothstep(.5,3.4,d))+.02*v; }
vec2 dep(float f){ float z=(f+.5)*1.55; float sx=mod(f,2.)<.5?1.:-1.; return vec2(riverX(z)+sx*(.42+.3*hash1(f*7.3)), z-gZ); }
vec3 render(vec3 ro, vec3 rd, vec2 uv){
  gZ=uT*.2+uM.x*1.6;
  vec3 col=vec3(.005,.009,.008)+vec3(.0,.03,.02)*pow(max(1.-length(uv-vec2(.35,.25)),0.),2.);
  float t=30.; bool hit=false;
  if(rd.y<-.01){ t=max((ro.y-1.75)/(-rd.y),.5);
    for(int i=uZ;i<110;i++){ vec3 p=ro+rd*t; float h=p.y-terr(p.xz); if(h<.002*t){ hit=true; break; } t+=h*.4; if(t>28.) break; } }
  if(hit){
    vec3 p=ro+rd*t; float h=terr(p.xz); vec2 e=vec2(.05,0.);
    vec3 n=normalize(vec3(terr(p.xz-e.xy)-terr(p.xz+e.xy),2.*e.x,terr(p.xz-e.yx)-terr(p.xz+e.yx)));
    float dif=max(dot(n,vec3(-.609,.669,.426)),0.);
    float zw=p.z+gZ; float dr=abs(p.x-riverX(zw));
    vec3 c=vec3(.010,.022,.018)*(.35+1.6*dif)+vec3(.0,.02,.012)*n.y;
    float w=.022+t*.006; float f=h*13.;
    float ln=smoothstep(w,.0,abs(fract(f)-.5)); float ln5=smoothstep(w*1.4,.0,abs(fract(f/5.)-.5)*5.);
    vec3 lc=mix(vec3(.10,.85,.55),vec3(.55,1.,.82),smoothstep(.0,1.6,h));
    c+=lc*(ln*.42+ln5*.7)*(.10+.90*smoothstep(3.4,.0,dr));
    vec2 gf=abs(fract(vec2(p.x,zw)/.22)-.5); float dt_=smoothstep(.11+t*.006,.03,length(gf));
    float scan=.6+.9*pow(.5+.5*sin(zw*1.2-uT*1.6),8.);
    c+=vec3(.35,1.,.72)*dt_*.30*n.y*n.y*(.05+.95*smoothstep(2.4,.2,dr))*scan;
    c+=vec3(.55,1.,.85)*(exp(-dr*26.)*1.9+exp(-dr*4.5)*.20)*(.8+.3*sin(zw*3.-uT*2.5));
    float f0=floor(zw/1.55);
    for(int j=uZ;j<3;j++){ vec2 dd=dep(f0+float(j)-1.); float r=length(p.xz-dd);
      float ph=fract(uT*.3+hash1(f0+float(j))*3.); float ww=.02+t*.004;
      float ring=smoothstep(ww,.0,abs(r-.16))+smoothstep(ww,.0,abs(r-.34))*.55+smoothstep(ww*1.5,.0,abs(r-ph*.85))*(1.-ph)*.8;
      c+=vec3(1.,.78,.36)*ring*.9+vec3(1.,.8,.4)*exp(-r*16.)*1.2; }
    col=mix(col,c,exp(-t*t*.0042));
  }
  float fb=floor((gZ-7.5)/1.55);
  for(int i=uZ;i<9;i++){ vec2 dd=dep(fb+float(i));
    vec2 a=ro.xz-dd; vec2 b=rd.xz; float tt=-dot(a,b)/dot(b,b);
    if(tt>0.&&(!hit||tt<t+.3)){ vec3 q=ro+rd*tt; float ds=length(q.xz-dd); float hh=q.y-.06;
      float m=smoothstep(.0,.05,hh)*exp(-hh*1.5);
      col+=vec3(1.,.8,.4)*(exp(-ds*90.)*1.3+exp(-ds*14.)*.10)*m*exp(-tt*tt*.004); } }
  return col;
}
#endif
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y; uv=uv*uCam.z+uCam.xy;
  #if SCENE==0
  gA=sin(uT*.3)*.4+uM.x*.5;
  #elif SCENE==2
  gA=sin(uT*.22)*.32+uM.x*.45;
  #elif SCENE==5
  gA=sin(uT*.25)*.4+uM.x*.5;
  #else
  gA=uT*.18+uM.x*.9;
  #endif
  #if SCENE==0
  R0=rot(.42+gA); R1=rot(-.06);
  #elif SCENE==1
  R0=rot(-.3+gA);
  #elif SCENE==2
  R0=rot(.62+gA);
  #elif SCENE==3
  R0=rot(.4+gA*.6); R1=rot(-.42+sin(gA*.8)*.4); R2=rot(gA);
  #elif SCENE==5
  R0=rot(gA); R1=rot(.75+uT*.35); R2=rot(uT*.5); R3=rot(.5-uT*.3);
  #elif SCENE==6
  R0=rot(.5+gA); R1=rot(.28);
  #endif
  LB=normalize(LB0+vec3(uM.x*.55,-uM.y*.35,0.));
  vec3 ro=RO+vec3(uM.x*.2,-uM.y*.1,0.);
  vec3 ww=normalize(TA-ro), uu=normalize(cross(ww,vec3(0.,1.,0.))), vv=cross(uu,ww);
  vec3 rd=normalize(uv.x*uu+uv.y*vv+FOV*ww);
  vec3 col=render(ro,rd,uv);
  if(uMode==0){ for(int i=uZ;i<3;i++){ float fi=float(i); float sc=26.+fi*19.; vec2 g=uv*sc+fi*7.3+vec2(uT*.05,uT*(.09+fi*.03)); vec2 id=floor(g);
      float r=hash2(id+fi*3.1); vec2 c=vec2(hash2(id+1.7),hash2(id+5.2))*.7+.15;
      col+=vec3(.45,1.,.75)*smoothstep(.05,.0,length(fract(g)-c))*step(.93,r)*.10*(1.-fi*.25); } }
  col*=1.-.32*dot(uv*vec2(.62,1.),uv*vec2(.62,1.));
  col=pow(aces(col*1.15),vec3(1./2.2))*uFade;
  col+=(hash2(gl_FragCoord.xy+fract(uT)*61.)-.5)/200.;
  outCol=vec4(col,1.);
}
`;

const VS = `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0.,1.); }`;

/* suavizado de bordes (FXAA) sobre el cuadro recien calculado: quita el escalon de los contornos antes de ampliar */
const FXAA = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uPx; out vec4 outCol;
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  vec2 uv=gl_FragCoord.xy*uPx;
  vec3 cC=texture(uTex,uv).rgb; float lC=L(cC);
  float lD=L(textureOffset(uTex,uv,ivec2(0,-1)).rgb), lU=L(textureOffset(uTex,uv,ivec2(0,1)).rgb);
  float lL=L(textureOffset(uTex,uv,ivec2(-1,0)).rgb), lR=L(textureOffset(uTex,uv,ivec2(1,0)).rgb);
  float lMin=min(lC,min(min(lD,lU),min(lL,lR))), lMax=max(lC,max(max(lD,lU),max(lL,lR))), range=lMax-lMin;
  if(range<max(.02,lMax*.125)){ outCol=vec4(cC,1.); return; }
  float lDL=L(textureOffset(uTex,uv,ivec2(-1,-1)).rgb), lUR=L(textureOffset(uTex,uv,ivec2(1,1)).rgb);
  float lUL=L(textureOffset(uTex,uv,ivec2(-1,1)).rgb), lDR=L(textureOffset(uTex,uv,ivec2(1,-1)).rgb);
  float lDU=lD+lU, lLR=lL+lR, lLC=lDL+lUL, lDC=lDL+lDR, lRC=lDR+lUR, lUC=lUR+lUL;
  float eH=abs(-2.*lL+lLC)+abs(-2.*lC+lDU)*2.+abs(-2.*lR+lRC);
  float eV=abs(-2.*lU+lUC)+abs(-2.*lC+lLR)*2.+abs(-2.*lD+lDC);
  bool hor=eH>=eV;
  float l1=hor?lD:lL, l2=hor?lU:lR, g1=l1-lC, g2=l2-lC;
  bool st1=abs(g1)>=abs(g2);
  float gS=.25*max(abs(g1),abs(g2)), sl=hor?uPx.y:uPx.x, lA;
  if(st1){ sl=-sl; lA=.5*(l1+lC); } else lA=.5*(l2+lC);
  vec2 cu=uv; if(hor) cu.y+=sl*.5; else cu.x+=sl*.5;
  vec2 off=hor?vec2(uPx.x,0.):vec2(0.,uPx.y);
  vec2 u1=cu-off, u2=cu+off;
  float e1=L(texture(uTex,u1).rgb)-lA, e2=L(texture(uTex,u2).rgb)-lA;
  bool r1=abs(e1)>=gS, r2=abs(e2)>=gS;
  for(int i=0;i<10;i++){
    if(r1&&r2) break;
    float q=i<3?1.:(i<5?1.5:(i<8?2.:4.));
    if(!r1){ u1-=off*q; e1=L(texture(uTex,u1).rgb)-lA; r1=abs(e1)>=gS; }
    if(!r2){ u2+=off*q; e2=L(texture(uTex,u2).rgb)-lA; r2=abs(e2)>=gS; }
  }
  float d1=hor?uv.x-u1.x:uv.y-u1.y, d2=hor?u2.x-uv.x:u2.y-uv.y;
  float po=-min(d1,d2)/(d1+d2)+.5;
  bool okv=((d1<d2?e1:e2)<0.)!=(lC<lA);
  float fo=okv?po:0.;
  float s1=clamp(abs((1./12.)*(2.*(lDU+lLR)+lLC+lRC)-lC)/range,0.,1.), s2=(-2.*s1+3.)*s1*s1;
  fo=max(fo,s2*s2*.5);
  vec2 fu=uv; if(hor) fu.y+=fo*sl; else fu.x+=fo*sl;
  outCol=vec4(texture(uTex,fu).rgb,1.);
}`;

/* ampliacion bicubica (Catmull-Rom) a la resolucion real de la pantalla + grano fino: la imagen llega nitida, no en bloques */
const UPS = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uSrc; uniform vec2 uOut; uniform float uT; out vec4 outCol;
float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
void main(){
  vec2 sp=gl_FragCoord.xy/uOut*uSrc; vec2 t1=floor(sp-.5)+.5; vec2 f=sp-t1;
  vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f);
  vec2 w12=w1+w2; vec2 t0=(t1-1.)/uSrc, t3=(t1+2.)/uSrc, t12=(t1+w2/w12)/uSrc;
  vec3 c=texture(uTex,vec2(t0.x,t0.y)).rgb*w0.x*w0.y+texture(uTex,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture(uTex,vec2(t3.x,t0.y)).rgb*w3.x*w0.y
        +texture(uTex,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture(uTex,vec2(t12.x,t12.y)).rgb*w12.x*w12.y+texture(uTex,vec2(t3.x,t12.y)).rgb*w3.x*w12.y
        +texture(uTex,vec2(t0.x,t3.y)).rgb*w0.x*w3.y+texture(uTex,vec2(t12.x,t3.y)).rgb*w12.x*w3.y+texture(uTex,vec2(t3.x,t3.y)).rgb*w3.x*w3.y;
  c=max(c,0.)+(hash2(gl_FragCoord.xy+fract(uT)*37.)-.5)/110.;
  outCol=vec4(c,1.);
}`;

/* costo relativo de cada escena en telefono (misma GPU, portada = 1): cada capitulo arranca en la resolucion que le toca */
const COST = [1, 2.4, .8, .8, 1, .8];

class Jade {
  constructor(canvas, budget, opt = {}){
    this.c = canvas; this.budget = budget; this.progs = {}; this.dead = false;
    this.max = opt.max || 1.25; this.floor = opt.floor || .5; this.cost = opt.cost || [];
    /* q = cuanto puede este equipo (1 = el presupuesto de pixeles); sube o baja segun el tiempo real por cuadro */
    this.q = 1; this.off = {}; this.probe = 0; this.fails = 0; this.wait = 2500; this.upAt = 0; this.slow = 0; this.lock = 0;
    this.base = 1; this.cap = 1; this.rw = 0; this.rh = 0; this.fresh = false; this.quiet = 0;
    const gl = this.gl = canvas.getContext('webgl2', { antialias:false, alpha:false, powerPreference:'high-performance', preserveDrawingBuffer:false });
    if(!gl){ this.dead = true; return; }
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(this.vs, VS); gl.compileShader(this.vs);
    canvas.addEventListener('webglcontextlost', e=>{ e.preventDefault(); this.dead = true; });
    this.acc = 0; this.n = 0; this.da = 0; this.dn = 0; this.last = 0; this.fps = 0; this.skip = 30;
    this.fx = this.post(FXAA, ['uTex','uPx']); this.up = this.post(UPS, ['uTex','uSrc','uOut','uT']);
    this.A = this.target(); this.B = this.target();
  }
  post(src, names){
    const gl = this.gl, fs = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fs, src); gl.compileShader(fs);
    const p = gl.createProgram(); gl.attachShader(p, this.vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.warn('[jade] post', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p)); this.dead = true; return null; }
    const u = {}; for(const k of names) u[k] = gl.getUniformLocation(p, k);
    return { p, u };
  }
  target(){
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f };
  }
  want(scene){
    if(this.dead || this.progs[scene]) return;
    const gl = this.gl, fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, COMMON.replace('precision highp float;', 'precision highp float;\n#define SCENE '+scene) + SCENES + LIGHT);
    gl.compileShader(fs);
    const p = gl.createProgram(); gl.attachShader(p, this.vs); gl.attachShader(p, fs); gl.linkProgram(p);
    this.progs[scene] = { p, fs, ok:false, bad:false, t0:performance.now() };
    this.quiet = performance.now() + 2500;
  }
  ready(scene){
    const e = this.progs[scene]; if(!e || this.dead) return false; if(e.ok) return true; if(e.bad) return false;
    const gl = this.gl;
    if(this.par && !gl.getProgramParameter(e.p, this.par.COMPLETION_STATUS_KHR)) return false;
    if(!gl.getProgramParameter(e.p, gl.LINK_STATUS)){ e.bad = true; console.warn('[jade] scene', scene, gl.getShaderInfoLog(e.fs) || gl.getProgramInfoLog(e.p)); return false; }
    e.ok = true; e.ms = Math.round(performance.now()-e.t0); e.u = {};
    for(const k of ['uRes','uT','uM','uP','uMode','uZ','uCam','uFade']) e.u[k] = gl.getUniformLocation(e.p, k);
    return true;
  }
  /* hay un shader compilandose: esos cuadros lentos no cuentan como "equipo lento" */
  busy(){
    if(!this.par) return performance.now() < this.quiet;
    for(const k in this.progs){ const e = this.progs[k]; if(!e.ok && !e.bad && !this.ready(k)) return true; }
    return false;
  }
  can(scene){ return !this.dead && !this.off[scene]; }
  /* escala de calculo respecto al pixel CSS para esta escena */
  eff(scene){
    const lo = Math.min(this.floor, this.base);
    return Math.min(this.cap, Math.max(lo, this.base*Math.min(this.max, Math.sqrt(this.q/(this.cost[scene] || 1)))));
  }
  size(w, h, scene){
    this.cap = Math.max(1, Math.min(devicePixelRatio || 1, 2)); this.base = Math.sqrt(this.budget/(w*h));
    const s = this.eff(scene), d = Math.max(s, Math.min(this.cap, Math.sqrt(2400000/(w*h))));
    const rw = Math.max(2, Math.round(w*s)), rh = Math.max(2, Math.round(h*s)), cw = Math.max(2, Math.round(w*d)), ch = Math.max(2, Math.round(h*d));
    if(this.c.width !== cw || this.c.height !== ch){ this.c.width = cw; this.c.height = ch; this.fresh = true; }
    if(this.rw !== rw || this.rh !== rh){ this.rw = rw; this.rh = rh; this.fresh = true; const gl = this.gl;
      for(const x of [this.A, this.B]){ gl.bindTexture(gl.TEXTURE_2D, x.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } }
  }
  /* ajusta q con el promedio de los ultimos cuadros (ms). Baja tras dos ventanas lentas seguidas, de un solo salto hasta donde el equipo
     vuelve a ~30 fps, y solo si bajar de verdad acelera (una pantalla a 30 Hz no es un equipo lento); cuando va holgado prueba a subir
     y se queda arriba si el ritmo aguanta */
  tune(avg, now){
    const sc = this.sc, C = this.cost[sc] || 1, lo = Math.min(this.floor, this.base), slow = avg > 40;
    const e = this.eff(sc), qe = C*(e/this.base)*(e/this.base); /* el q que corresponde a la escala que hoy se esta usando */
    if(this.probe < 0){ this.probe = 0;
      if(avg > this.before*.9){ this.q = this.pre; this.lock = now + 20000; this.slow = 0; return; } }
    else if(this.probe > 0){ this.probe = 0;
      if(slow || avg > this.before*1.2){ this.q = this.pre; this.fails++; this.wait *= 4; } else this.wait = 2500;
      this.upAt = now + this.wait; this.skip = 6; this.slow = 0; return; }
    this.slow = slow ? this.slow+1 : 0;
    if(this.slow >= 2 && now > this.lock){ this.slow = 0;
      if(e <= lo*1.12){ this.off[sc] = true; return; } /* ni al minimo aguanta: esta escena se queda en imagen fija */
      this.pre = this.q; this.before = avg; this.q = Math.max(qe*Math.max(.3, Math.min(.8, 30/avg)), C*(lo/this.base)*(lo/this.base));
      this.probe = -1; this.skip = 6; this.upAt = now + this.wait; }
    else if(!slow && avg < 37 && this.fails < 3 && now > this.upAt && e < this.cap - .001 && e < this.base*this.max - .001){
      this.pre = this.q; this.before = avg; this.q = Math.max(this.q, qe)/.64; this.probe = 1; this.skip = 6; }
  }
  draw(scene, o){
    const e = this.progs[scene]; if(!e || !e.ok || this.dead || !this.fx || !this.up) return;
    const gl = this.gl, now = performance.now();
    if(this.last && now-this.last < 13 && !this.fresh) return; /* tope ~60 fps: en monitores de 120/144 Hz no calienta de mas */
    this.fresh = false;
    if(!this.upAt) this.upAt = now + 4000;
    if(scene !== this.sc){ this.sc = scene; this.skip = 12; this.acc = 0; this.n = 0; this.probe = 0; this.slow = 0; }
    const dt = this.last ? now-this.last : 999; this.last = now;
    if(dt < 250){ this.da += dt; if(++this.dn >= 20){ this.fps = Math.round(1000*this.dn/this.da); this.da = 0; this.dn = 0; } } /* fps que se muestra */
    if(this.busy()){ this.skip = 10; this.acc = 0; this.n = 0; }
    else if(this.skip > 0) this.skip--;
    else if(dt < 250){ this.acc += dt; this.n++; }
    if(this.n >= 24){ const avg = this.acc/this.n; this.acc = 0; this.n = 0; this.tune(avg, now); }
    /* 1) la escena, a la resolucion que el equipo sostiene */
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.A.f); gl.viewport(0, 0, this.rw, this.rh); gl.useProgram(e.p);
    gl.uniform2f(e.u.uRes, this.rw, this.rh); gl.uniform1f(e.u.uT, o.t); gl.uniform2f(e.u.uM, o.mx, o.my);
    gl.uniform1f(e.u.uP, o.p); gl.uniform1i(e.u.uMode, o.mode|0); gl.uniform1i(e.u.uZ, 0);
    gl.uniform3f(e.u.uCam, o.cx||0, o.cy||0, o.zoom||1); gl.uniform1f(e.u.uFade, o.fade ?? 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* 2) bordes suavizados  3) ampliacion a la pantalla */
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.B.f); gl.useProgram(this.fx.p); gl.bindTexture(gl.TEXTURE_2D, this.A.t);
    gl.uniform1i(this.fx.u.uTex, 0); gl.uniform2f(this.fx.u.uPx, 1/this.rw, 1/this.rh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.c.width, this.c.height); gl.useProgram(this.up.p); gl.bindTexture(gl.TEXTURE_2D, this.B.t);
    gl.uniform1i(this.up.u.uTex, 0); gl.uniform2f(this.up.u.uSrc, this.rw, this.rh); gl.uniform2f(this.up.u.uOut, this.c.width, this.c.height); gl.uniform1f(this.up.u.uT, o.t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

const sstep = (a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const mobile = matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* lo que la pagina lee de la visita (solo en el navegador, no se envia a ningun lado): alimenta el HUD de datos y el data art */
export const stats = { dwell:[0,0,0,0,0], t0:performance.now(), scroll:0, inter:0, lt:0 };

/* ---------- capa principal: una escena por capitulo, ligada al scroll ---------- */
export function mountLayer(){
  const wrap = document.getElementById('jl'), still = document.getElementById('jl-still'), cv = document.getElementById('jl-gl'), hud = document.getElementById('jl-hud');
  const J = reduce ? { dead:true } : new Jade(cv, mobile ? 300000 : 720000, mobile ? { floor:.5, cost:COST } : { floor:.4, max:1 });
  let live = !J.dead, mix = 0, cur = -1, emx = 0, emy = 0, ep = .4, lastMove = 0, pmx = .5, pmy = .5, shown = -1, hudT = 0;
  const pre = new Set(); const loadStill = n=>{ if(pre.has(n)) return; pre.add(n); new Image().src = `../media/jade/s${n}.webp`; };
  loadStill(0); loadStill(1);
  wrap._jade = J; let calls = 0;
  return function update(s, mx, my, t, covered){
    { const dS = stats.lt ? Math.min(.25, Math.max(0, t-stats.lt)) : 0; stats.lt = t; const c = Math.round(s);
      if(c >= 2 && c <= 6) stats.dwell[c-2] += dS; }
    let scene = 0, L = 0, b = 0;
    if(s < .8){ scene = 0; L = b = 1-sstep(.42,.78,s); }
    else if(s > 1.5 && s < 6.6){ const k = Math.min(6, Math.max(2, Math.round(s))); scene = k-1;
      L = sstep(1.55,1.9,s)*(1-sstep(6.22,6.56,s)); b = 1-sstep(.26,.48,Math.abs(s-k)); }
    else if(s > 8.5){ scene = 0; L = b = sstep(8.6,8.95,s); }
    wrap.style.opacity = L.toFixed(3); wrap.style.visibility = L < .002 ? 'hidden' : 'visible';
    if(L < .002 || covered) return covered ? 0 : L;
    /* encuadre: en horizontal el sujeto va a la derecha; en vertical se aleja y se centra (el disco de portada sube sobre el titulo) */
    const W = innerWidth, H = innerHeight, asp = W/H, pt = asp < 1, hero = pt && scene === 0;
    const zoom = hero ? 2.2 : pt ? Math.max(1.22, Math.min(1.75, .8/asp)) : 1 + Math.max(0, Math.min(1, (1.65-asp)/.65))*.22;
    const cx = hero ? .39 : pt ? (scene === 4 ? .1 : .42) : Math.max(0, 1.65-asp)*.25, cy = hero ? -.53 : pt ? (scene === 4 ? .05 : -.2) : 0;
    const key = scene+'|'+W+'|'+H;
    if(key !== shown){ shown = key; still.style.backgroundImage = `url(../media/jade/s${scene}.webp)`; loadStill(Math.min(5, scene+1));
      /* la imagen fija ocupa exactamente el mismo encuadre que el shader, para que el relevo no se note */
      const hi = H/zoom, wi = hi*16/9, st = still.style;
      st.left = (W/2-(.5+cx*9/16)*wi).toFixed(1)+'px'; st.top = (H/2-(.5-cy)*hi).toFixed(1)+'px'; st.width = wi.toFixed(1)+'px'; st.height = hi.toFixed(1)+'px';
      st.webkitMaskImage = st.maskImage = hi < H-2 ? 'linear-gradient(to bottom,transparent,#000 16%,#000 84%,transparent)' : wi < W-2 ? 'linear-gradient(to right,transparent,#000 12%,#000 88%,transparent)' : ''; }
    if(mx !== pmx || my !== pmy){ lastMove = t; pmx = mx; pmy = my; }
    /* sin cursor (movil o en reposo) la escena se mueve sola */
    const auto = mobile || t-lastMove > 2.5, tx = auto ? .5+.32*Math.sin(t*.45) : mx, ty = auto ? .5+.16*Math.sin(t*.33) : my;
    const k = .08; emx += ((tx*2-1)-emx)*k; emy += ((ty*2-1)-emy)*k;
    ep += ((.32+.2*Math.sin(t*.8) + (t-lastMove < 1.2 ? .55 : 0)) - ep)*.05;
    let ok = false;
    /* el shader se compila despues del primer cuadro de la pagina: no alarga la carga; mientras, se ve la imagen fija */
    if(live && ++calls > 2){
      J.want(scene);
      if(scene !== cur){ cur = scene; mix = 0; }
      ok = J.ready(scene) && J.can(scene);
      if(ok){
        J.size(W, H, scene);
        J.draw(scene, { t, mx:emx, my:emy, p:Math.min(1, ep), mode:0, zoom, cx, cy });
        mix = Math.min(1, mix + .04);
        if(scene < 5 && J.ready(scene) && !J.progs[scene+1]) J.want(scene+1);
      }
    }
    still.style.opacity = b.toFixed(3);
    cv.style.opacity = (ok && live ? b*mix : 0).toFixed(3);
    if(t-hudT > .5){ hudT = t; hud.style.opacity = ok && live ? 1 : 0;
      if(ok && live) hud.lastChild.textContent = ` GLSL en tiempo real · ${J.fps || '··'} fps`; }
    return L;
  };
}

/* ---------- "No es un video": la misma piedra en forma, luz y materia ---------- */
export function mountStudy(){
  const cv = document.getElementById('st-gl'); if(!cv) return;
  const btns = [...document.querySelectorAll('[data-mode]')];
  let mode = 0, vis = false, mx = 0, my = 0, emx = 0, emy = 0, J = null, t0 = performance.now();
  btns.forEach(b=>b.addEventListener('click', ()=>{ mode = +b.dataset.mode; btns.forEach(x=>x.classList.toggle('on', x === b)); }));
  cv.addEventListener('pointermove', e=>{ const r = cv.getBoundingClientRect(); mx = (e.clientX-r.left)/r.width*2-1; my = (e.clientY-r.top)/r.height*2-1; });
  function loop(){
    if(!vis) return; requestAnimationFrame(loop);
    if(!J){ J = new Jade(cv, mobile ? 220000 : 420000, { floor:.5, max:mobile ? 1.25 : 1 }); if(J.dead){ cv.classList.add('dead'); vis = false; return; } J.want(6); }
    if(J.dead || !J.can(6)){ cv.classList.add('dead'); vis = false; return; }
    if(!J.ready(6)) return;
    const r = cv.getBoundingClientRect(); J.size(r.width, r.height, 6);
    emx += (mx-emx)*.08; emy += (my-emy)*.08;
    J.draw(6, { t:(performance.now()-t0)/1000, mx:emx*1.6, my:emy, p:.5, mode, zoom:1 });
    cv.classList.add('on');
  }
  if(reduce){ cv.classList.add('dead'); return; }
  new IntersectionObserver(es=>{ const v = es[0].isIntersecting; if(v && !vis){ vis = true; loop(); } else vis = v; }, { rootMargin:'100px' }).observe(cv);
}

/* ---------- data art: corrientes de particulas entre las cinco salas; el cursor es el visitante ---------- */
export function mountData(){
  const cv = document.getElementById('da'); if(!cv) return;
  const ctx = cv.getContext('2d'); const N = mobile ? 700 : 1600;
  const names = ['Origen','Maya','Artesanía','Legado','Diseño'];
  const nodes = [[.10,.66],[.30,.30],[.50,.70],[.70,.28],[.90,.60]];
  const P = Array.from({length:N}, (_,i)=>({ g:i%4, u:Math.random(), o:(Math.random()-.5)*2, v:.0016+Math.random()*.003, x:0, y:0, px:0, py:0, f:Math.random()*6.28 }));
  let W = 0, H = 0, vis = false, mx = -9, my = -9, t = 0;
  const fit = ()=>{ const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio||1, 1.5); W = cv.width = Math.round(r.width*d); H = cv.height = Math.round(r.height*d); ctx.fillStyle = '#040605'; ctx.fillRect(0,0,W,H); P.forEach(p=>p.px = -1); };
  cv.addEventListener('pointermove', e=>{ const r = cv.getBoundingClientRect(); mx = (e.clientX-r.left)/r.width; my = (e.clientY-r.top)/r.height; });
  cv.addEventListener('pointerdown', e=>{ const r = cv.getBoundingClientRect(); mx = (e.clientX-r.left)/r.width; my = (e.clientY-r.top)/r.height; });
  cv.addEventListener('pointerleave', ()=>{ mx = my = -9; });
  function loop(){
    if(!vis) return; requestAnimationFrame(loop); t += .016;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(4,6,5,.06)'; ctx.fillRect(0,0,W,H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = Math.max(1.2, W/850);
    for(const p of P){
      p.u += p.v; if(p.u > 1){ p.u = 0; p.g = (p.g+1)%4; p.o = (Math.random()-.5)*2; p.px = -1; }
      const a = nodes[p.g], b = nodes[p.g+1], e = Math.sin(Math.PI*p.u);
      const dx = b[0]-a[0], dy = b[1]-a[1];
      const wob = p.o*.11 + .035*Math.sin(p.u*9+p.f+t*1.3);
      let x = a[0]+dx*p.u - dy*wob*e*1.6, y = a[1]+dy*p.u + dx*wob*e*1.6;
      const ax = mx-x, ay = (my-y)*(H/W), d2 = ax*ax+ay*ay; let near = 0;
      if(d2 < .05){ near = 1-d2/.05; x += ax*near*.55; y += (my-y)*near*.55; }
      x *= W; y *= H;
      if(p.px >= 0){ ctx.strokeStyle = near > .05 ? `rgba(232,195,106,${(.25+.5*near).toFixed(2)})` : `rgba(63,220,154,${(.16+.4*e).toFixed(2)})`;
        ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(x, y); ctx.stroke(); }
      p.px = x; p.py = y;
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.font = `600 ${Math.round(Math.max(10, W/95))}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center';
    nodes.forEach((n,i)=>{ const x = n[0]*W, y = n[1]*H, r = Math.max(3, W/260)*(1+.25*Math.sin(t*2+i))*(1+Math.min(1.8, stats.dwell[i]/14)); /* cada sala crece con el tiempo que el visitante paso en su capitulo */
      ctx.fillStyle = 'rgba(232,195,106,.95)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.fillText(`${i+1} · ${names[i]}`.toUpperCase(), x, y + (n[1] > .5 ? 1 : -1)*Math.max(20, W/42) + 4); });
    if(mx > -1){ ctx.strokeStyle = 'rgba(232,195,106,.7)'; ctx.beginPath(); ctx.arc(mx*W, my*H, Math.max(10, W/70), 0, 6.283); ctx.stroke(); }
  }
  new ResizeObserver(fit).observe(cv);
  new IntersectionObserver(es=>{ const v = es[0].isIntersecting; if(v && !vis){ vis = true; fit(); if(!reduce) loop(); } else vis = v; }, { rootMargin:'100px' }).observe(cv);
}

/* ---------- HUD de datos de la visita + vista ilustrativa de la app de operacion ---------- */
export function mountStats(){
  const $ = id=>document.getElementById(id), hud = $('hud');
  if(hud){
    const names = ['Origen','Maya','Artesanía','Legado','Diseño'], bars = [...hud.querySelectorAll('.hb')];
    let lastMove = 0, py = scrollY;
    addEventListener('pointerdown', ()=>{ stats.inter++; }, { passive:true });
    addEventListener('pointermove', e=>{ if(e.timeStamp-lastMove > 600) stats.inter++; lastMove = e.timeStamp; }, { passive:true });
    addEventListener('scroll', ()=>{ stats.scroll += Math.abs(scrollY-py); py = scrollY; }, { passive:true });
    const two = n=>String(n).padStart(2,'0');
    const tick = ()=>{
      const el = (performance.now()-stats.t0)/1000, mx = Math.max(...stats.dwell), top = stats.dwell.indexOf(mx);
      $('h-time').textContent = two(Math.floor(el/60))+':'+two(Math.floor(el%60));
      $('h-scroll').textContent = (stats.scroll/Math.max(1, innerHeight)).toFixed(1);
      $('h-int').textContent = stats.inter;
      $('h-fav').textContent = mx > 1 ? names[top] : '··';
      bars.forEach((b,i)=>{ const d = stats.dwell[i]; b.querySelector('u').style.width = (mx > 0 ? Math.max(2, d/mx*100) : 0).toFixed(1)+'%';
        b.querySelector('b').textContent = Math.round(d)+' s'; b.classList.toggle('top', mx > 1 && i === top); });
    };
    tick(); setInterval(tick, 500);
  }
  const app = $('app');
  if(app){
    const rows = [...app.querySelectorAll('.row')], all = $('app-all'), st = $('app-st'), ck = $('app-clock');
    const sync = ()=>{ const n = rows.filter(r=>r.classList.contains('on')).length;
      rows.forEach(r=>{ r.querySelector('em').textContent = r.classList.contains('on') ? 'En vivo' : 'En pausa'; });
      st.textContent = n === rows.length ? 'Museo abierto' : n ? n+' de '+rows.length+' salas' : 'Museo cerrado';
      all.textContent = n ? 'Cerrar museo' : 'Abrir museo'; app.classList.toggle('off', !n); };
    rows.forEach(r=>r.addEventListener('click', ()=>{ r.classList.toggle('on'); sync(); }));
    all.addEventListener('click', ()=>{ const on = !rows.some(r=>r.classList.contains('on')); rows.forEach(r=>r.classList.toggle('on', on)); sync(); });
    const two = n=>String(n).padStart(2,'0'), clock = ()=>{ const d = new Date(); ck.textContent = two(d.getHours())+':'+two(d.getMinutes()); };
    clock(); setInterval(clock, 20000);
  }
}
