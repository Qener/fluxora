// Shadery GLSL ES 3.00. Prędkość w "wysokościach ekranu" na sekundę; uA = proporcje ekranu.
const H = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 v;out vec4 o;uniform vec2 px;uniform float dt,uA,T;`;
const SEG = `float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;float h=clamp(dot(q,d)/(dot(d,d)+1e-9),0.,1.);return length(q-d*h);}`;
export const N_SPLAT = 16;

export const SH: Record<string, string> = {
  vert: `#version 300 es
in vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
  copy: H + `uniform sampler2D s;void main(){o=texture(s,v);}`,
  advect:
    H +
    `uniform sampler2D u,s;uniform float k;void main(){vec2 c=v-dt*texture(u,v).xy*vec2(1./uA,1.);o=texture(s,c)*k;}`,
  // siły: wypór od barwnika, wirowość, szum turbulencji
  force:
    H +
    `uniform sampler2D u,w,d;uniform float curl,buoy,turb;
void main(){float L=texture(w,v-vec2(px.x,0)).x,R=texture(w,v+vec2(px.x,0)).x,B=texture(w,v-vec2(0,px.y)).x,U=texture(w,v+vec2(0,px.y)).x,C=texture(w,v).x;
vec2 f=.5*vec2(abs(U)-abs(B),abs(R)-abs(L));f/=length(f)+1e-4;f*=curl*C*vec2(1,-1);
vec3 c=texture(d,v).rgb;float m=dot(c,vec3(.4));vec2 q=texture(u,v).xy+f*dt*.06;
q.y+=buoy*min(m,1.5)*dt;vec2 z=vec2(v.x*uA,v.y)*5.;q+=turb*min(m,1.)*dt*vec2(sin(z.y*1.7+T*.7)+sin(z.y*3.1-T),cos(z.x*1.9-T*.6)+sin(z.x*2.7+T*.9));
float l=length(q);if(l>6.)q*=6./l;o=vec4(q,0,1);}`,
  curl:
    H +
    `uniform sampler2D u;void main(){float a=texture(u,v-vec2(px.x,0)).y,b=texture(u,v+vec2(px.x,0)).y,c=texture(u,v-vec2(0,px.y)).x,d=texture(u,v+vec2(0,px.y)).x;o=vec4(.5*(b-a-d+c)*10.,0,0,1);}`,
  div:
    H +
    `uniform sampler2D u;void main(){vec2 c=texture(u,v).xy;float a=texture(u,v-vec2(px.x,0)).x,b=texture(u,v+vec2(px.x,0)).x,d=texture(u,v-vec2(0,px.y)).y,e=texture(u,v+vec2(0,px.y)).y;
if(v.x<px.x)a=-c.x;if(v.x>1.-px.x)b=-c.x;if(v.y<px.y)d=-c.y;if(v.y>1.-px.y)e=-c.y;o=vec4(.5*(b-a+e-d),0,0,1);}`,
  pres:
    H +
    `uniform sampler2D s,d;void main(){o=vec4(.25*(texture(s,v-vec2(px.x,0)).x+texture(s,v+vec2(px.x,0)).x+texture(s,v-vec2(0,px.y)).x+texture(s,v+vec2(0,px.y)).x-texture(d,v).x),0,0,1);}`,
  grad:
    H +
    `uniform sampler2D s,u;void main(){vec2 q=texture(u,v).xy-.5*vec2(texture(s,v+vec2(px.x,0)).x-texture(s,v-vec2(px.x,0)).x,texture(s,v+vec2(0,px.y)).x-texture(s,v-vec2(0,px.y)).x);o=vec4(q,0,1);}`,
  splatV:
    H +
    SEG +
    `uniform sampler2D s;uniform int n;uniform vec4 P[${N_SPLAT}],F[${N_SPLAT}];uniform float R[${N_SPLAT}];
void main(){vec2 q=texture(s,v).xy,a=vec2(uA,1),p=v*a;for(int i=0;i<n;i++){float d=seg(p,P[i].xy*a,P[i].zw*a),g=exp(-d*d/(R[i]*R[i]));vec2 r=p-P[i].xy*a;float l=length(r)+1e-4,w=exp(-l*l/(R[i]*R[i]*6.));
q=mix(q,F[i].xy,g*min(1.,length(F[i].xy)*2.));q+=(vec2(-r.y,r.x)*F[i].z-r*F[i].w)/l*w*min(1.,l/R[i]);}o=vec4(q,0,1);}`,
  splatD:
    H +
    SEG +
    `uniform sampler2D s;uniform int n;uniform vec4 P[${N_SPLAT}],C[${N_SPLAT}];
void main(){vec3 c=texture(s,v).rgb;vec2 a=vec2(uA,1),p=v*a;for(int i=0;i<n;i++){float d=seg(p,P[i].xy*a,P[i].zw*a);float g=exp(-d*d/(C[i].w*C[i].w));{float m=max(c.r,max(c.g,c.b));vec3 k=C[i].rgb*g;c=mix(c,c*.82,min(1.,g*.25))+k*max(.04,1.-m/1.7);}}o=vec4(c,1);}`,
  // równanie falowe: każdy głos jest źródłem drgań, fale wielu palców interferują
  wave:
    H +
    SEG +
    `uniform sampler2D s;uniform int n;uniform vec4 P[${N_SPLAT}];uniform float A[${N_SPLAT}];uniform float damp;
void main(){vec2 h=texture(s,v).xy;float l=texture(s,v-vec2(px.x,0)).x+texture(s,v+vec2(px.x,0)).x+texture(s,v-vec2(0,px.y)).x+texture(s,v+vec2(0,px.y)).x-4.*h.x;
float q=(2.*h.x-h.y+.25*l)*damp;vec2 a=vec2(uA,1),p=v*a;for(int i=0;i<n;i++){float d=length(p-P[i].xy*a)/(px.y*2.2);q+=A[i]*exp(-d*d);}o=vec4(clamp(q,-4.,4.),h.x*damp,0,1);}`,
  partU:
    H +
    `uniform sampler2D s,u,w;uniform int n;uniform vec4 P[${N_SPLAT}],C[${N_SPLAT}];uniform float jit,seed;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec4 q=texture(s,v);vec2 vel=texture(u,q.xy).xy;float g=texture(w,q.xy).x;
float a=h(v+seed),b=h(v.yx+seed*1.3);vec2 j=vec2(a-.5,b-.5)*jit*(.4+abs(g));q.xy+=dt*(vel+j)*vec2(1./uA,1);q.z-=dt*(.25+.5*q.w);
if(q.z<=0.&&n>0){int i=int(h(v+seed*2.1)*float(n));float e=h(v*1.7+seed);if(e<C[i].w){float r=.05*sqrt(a),t=b*6.283;q.xy=mix(P[i].xy,P[i].zw,e)+vec2(cos(t)/uA,sin(t))*r;q.z=1.;}}
if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1))))q.z=min(q.z,0.);o=q;}`,
  partV: `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D s,d;uniform int W;uniform float size,lv;out vec3 c;out float a;
void main(){ivec2 t=ivec2(gl_VertexID%W,gl_VertexID/W);vec4 q=texelFetch(s,t,0);vec3 k=texture(d,q.xy).rgb;float l=max(k.r,max(k.g,k.b));c=mix(vec3(1),k/(l+.05),.6);
a=q.z<=0.?0.:smoothstep(0.,.35,q.z)*smoothstep(1.,.85,q.z)*(.25+.75*min(l,1.));gl_Position=q.z<=0.?vec4(2,2,0,1):vec4(q.xy*2.-1.,0,1);gl_PointSize=size*(.45+1.7*pow(q.w,7.))*(1.+lv);}`,
  partF: `#version 300 es
precision highp float;in vec3 c;in float a;out vec4 o;uniform float gain;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(c*a*gain*smoothstep(1.,.1,d),0);}`,
  scene:
    H +
    `uniform sampler2D d,h,u;uniform vec3 bg,p1,p2;uniform vec3 lv;uniform float wave,disp,metal,ink,stars,grid;
float hs(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float star(vec2 p,float k){vec2 i=floor(p),f=fract(p)-.5;float r=hs(i);vec2 c=vec2(hs(i+3.1),hs(i+7.7))-.5;float b=step(k,r);return b*exp(-dot(f-c*.6,f-c*.6)*260.)*(.35+.65*sin(T*(.5+r*2.)+r*40.)*.5+.3);}
void main(){vec2 g=vec2(texture(h,v+vec2(px.x,0)).x-texture(h,v-vec2(px.x,0)).x,texture(h,v+vec2(0,px.y)).x-texture(h,v-vec2(0,px.y)).x)*wave;float H0=texture(h,v).x*wave;
vec2 q=v-g*.05;vec2 vl=texture(u,v).xy,off=(g*.05+vl*.011)*disp;
vec3 c=vec3(texture(d,q+off).r,texture(d,q).g,texture(d,q-off).b);float L=dot(c,vec3(.3,.45,.25));
vec2 e=vec2(.006/uA,.006);float a1=dot(texture(d,q+vec2(e.x,0)).rgb,vec3(.33)),a2=dot(texture(d,q-vec2(e.x,0)).rgb,vec3(.33)),a3=dot(texture(d,q+vec2(0,e.y)).rgb,vec3(.33)),a4=dot(texture(d,q-vec2(0,e.y)).rgb,vec3(.33));
vec2 n=vec2(a1-a2,a3-a4);
vec2 a=vec2(uA,1);vec3 b=bg*(1.35-.7*length((v-vec2(.5,.45))*vec2(min(uA,1.),1.)*1.3));b+=mix(p1,p2,v.y)*(.012+.03*lv.x)*(1.-length(v-.5));
if(stars>0.){vec2 s=(q+vl*.01)*a;float z=star(s*16.,.8)+.6*star(s*31.+9.,.84)+.4*star(s*57.+4.,.86);b+=stars*z*mix(vec3(.75,.85,1),p2,.3)*(.7+lv.z*1.6);}
if(grid>0.){vec2 s=(q-.5)*a*14.+n*1.5;vec2 f=abs(fract(s)-.5);float w=.5-max(f.x,f.y);float l=exp(-w*w*900.);b+=grid*l*mix(p1,p2,v.x)*(.05+.1*lv.x+min(L,1.)*.8+abs(H0)*.35);}
vec3 m=normalize(vec3(-n*3.-g*1.6,.35)).xyz;float sp=pow(max(dot(m,normalize(vec3(-.4,.65,.6))),0.),22.);
c+=c*(sp*.9)*(1.-ink)+(p2*.5+.5)*max(0.,dot(g,vec2(-.5,.8)))*.22*(.25+min(L*2.,1.));
if(metal>0.){float k=m.y*.5+.5,r=.5+.5*sin(k*9.+m.x*4.+1.2),r2=smoothstep(.35,.75,r);vec3 t=mix(vec3(.02,.025,.035),vec3(.78,.83,.9),r2*k)+vec3(1.,.8,.6)*.25*pow(max(m.x,0.),2.)+sp*1.6;t*=mix(vec3(1),c/(L+.2),.35);c=mix(c,t*smoothstep(.03,.28,L),metal);}
if(ink>0.){float z=L*5.5-T*.12,f=abs(fract(z)-.5)*2.,fw=fwidth(z)*2.+.02;float ln=smoothstep(1.-fw*2.2,1.,f);float st=floor(z)/5.5;vec3 fl=c/(L+.12)*clamp(.25+fract(st*2.7)*.9,0.,1.2);c=mix(c,(fl*.75+c/(L+.12)*ln*1.3)*smoothstep(.04,.16,L),ink);}
o=vec4(b*(1.-min(L*.6,.75))+c,1);}`,
  pre:
    H +
    `uniform sampler2D s;void main(){vec3 c=texture(s,v).rgb;float m=max(c.r,max(c.g,c.b));o=vec4(min(c*smoothstep(.35,1.1,m),vec3(6)),1);}`,
  down:
    H +
    `uniform sampler2D s;void main(){o=(texture(s,v)*4.+texture(s,v+px)+texture(s,v-px)+texture(s,v+vec2(px.x,-px.y))+texture(s,v-vec2(px.x,-px.y)))/8.;}`,
  up:
    H +
    `uniform sampler2D s;uniform float k;void main(){vec2 a=px*1.2;o=k*(texture(s,v)*4.+2.*(texture(s,v+vec2(a.x,0))+texture(s,v-vec2(a.x,0))+texture(s,v+vec2(0,a.y))+texture(s,v-vec2(0,a.y)))+texture(s,v+a)+texture(s,v-a)+texture(s,v+vec2(a.x,-a.y))+texture(s,v-vec2(a.x,-a.y)))/16.;}`,
  final:
    H +
    `uniform sampler2D s,b;uniform float bloom,fade;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture(s,v).rgb+texture(b,v).rgb*bloom;c=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.18),0.);float m=max(c.r,max(c.g,c.b))+1e-5,t=1.-exp(-m*1.15);c=c/m*t;c=mix(c,vec3(t),smoothstep(1.1,4.5,m)*.8);vec2 q=v-.5;c*=1.-dot(q,q)*.55;c+=(h(gl_FragCoord.xy+fract(T))-.5)/200.;o=vec4(max(c,0.)*fade,1);}`
};
