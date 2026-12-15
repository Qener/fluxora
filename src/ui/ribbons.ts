// Tło ekranu startowego: płynne wstęgi liczone w jednym lekkim shaderze, w obniżonej rozdzielczości.
// Bez WebGL zostaje gradient z arkusza stylów.

const FRAG = `precision highp float;
uniform vec2 R;uniform float T,G,S,K,A;uniform vec2 B;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 sheet(vec2 p,float ang,float off,float amp,float fr,float ph,float th,vec3 a,vec3 b){
  p=rot(ang)*p;p.y-=off;
  float x=p.x,c=amp*sin(x*fr+ph+T*.62)+amp*.5*sin(x*fr*2.3-T*.47+ph*1.7)+amp*.22*sin(x*fr*4.1+T*.9);
  float w=th*(.04+pow(.5+.5*sin(x*fr*1.15+ph*2.1+T*.4),1.8));
  float s=(c-p.y)/w,u=clamp(s,0.,1.);
  vec3 col=mix(a,b,smoothstep(-.7,.7,sin(x*2.2+ph+T*.3)+u*.5));
  float in1=smoothstep(-.02,.03,s)*smoothstep(1.,.2,s),pin=min(1.9,sqrt(.07/w));
  float v=in1*pin*(.05+.42*exp(-u*5.));
  float f=.5+.5*sin(u*9.+1.7*sin(x*4.2+ph+T*.5)+x*2.+T*.35);
  v+=in1*pin*(pow(f,9.)*.3+pow(1.-f,14.)*.2)*(1.-u);
  float e=abs(c-p.y);
  v+=(.0019/(e+.0016)*.75+.12*exp(-e*26.))*smoothstep(.3,.0,e)*pin;
  return col*v*(.6+.5*sin(x*2.1+ph*3.+T*.28));
}
// wstęgi opływające przycisk: zamknięte fale, które falują i krążą w przeciwne strony
vec3 orbit(vec2 q,vec3 cy,vec3 bl,vec3 vi,vec3 mg){
  float d=length(q),a=atan(q.y,q.x);vec3 c=vec3(0.);
  for(int i=0;i<4;i++){
    float f=float(i),sg=mod(f,2.)<.5?1.:-1.,w=T*(.75+.16*f)*sg+f*1.9;
    float r=K*(1.34+.26*f),am=K*(.1+.055*f)*(1.+1.5*A);
    float e=d-r-am*(sin(a*3.+w)+.55*sin(a*2.-w*1.4+f)+.3*sin(a*5.+w*1.9));
    float th=K*(.1+.16*(.5+.5*sin(a*2.-w*.9+f*2.)));
    float body=smoothstep(-th,0.,e)*smoothstep(.004,-.004,e)*.34;
    float v=.0021/(abs(e)+.0021)*.85+exp(-abs(e)*34.)*.13+body;
    vec3 k=mix(mix(cy,bl,.5+.5*sin(a+w*.6)),mix(mg,vi,.5+.5*sin(a*2.-w)),.5+.5*sin(a-w*.5+f*1.3));
    c+=k*v*(1.-.15*f)*(.62+.38*sin(a*2.+w*1.2))*(.8+1.3*A);
  }
  return c*smoothstep(K*.98,K*1.12,d)*smoothstep(K*3.1,K*2.,d);
}
void main(){
  float m=min(R.x,R.y);vec2 p=(gl_FragCoord.xy-.5*R)/m;
  vec2 q=p-B;float d=length(q);
  float ring=G*2.4,wave=G>0.?exp(-abs(d-ring)*(14.-9.*G))*(1.-G):0.;
  p+=q/max(d,.001)*wave*.06;
  vec3 cy=vec3(.0,.72,1.),bl=vec3(.03,.2,1.),vi=vec3(.36,.05,1.),mg=vec3(1.,.08,.85);
  float h=.5*R.y/m,l=.5*R.x/m;
  vec3 c=vec3(0.);
  c+=sheet(p,.36,h*.74,.09,2.6,.3,.24,bl,cy);
  c+=sheet(p,1.5,l*.9,.1,2.3,2.1,.26,mg,vi);
  c+=sheet(p,-1.72,l*.84,.1,2.5,4.4,.26,cy,bl);
  c+=sheet(p,-.75,-h*.6-l*.1,.11,2.4,5.6,.26,bl,mg);
  c+=sheet(p,.2,-h*.84,.08,3.,1.2,.28,mg,bl);
  c+=sheet(p,-.3,h*1.02,.1,2.2,3.3,.3,vi,mg)*.8;
  float mid=smoothstep(.3,.85,length(p*vec2(.5/max(l,.5),.62/max(h,.5))*1.5));
  c*=mix(.12,1.,mid)*(1.+.7*A);
  c+=orbit(q,cy,bl,vi,mg);
  c+=mix(cy,mg,.5+.5*sin(atan(q.y,q.x)+T*.2))*wave*.9;
  c+=vec3(.004,.008,.028);
  c*=S;
  gl_FragColor=vec4(1.-exp(-c*1.7),1.);
}`;

export interface Ribbons {
  /** Fala energii od przycisku. */
  burst(): void;
  dispose(): void;
}
export function ribbons(
  cv: HTMLCanvasElement,
  play: () => DOMRect | undefined,
  still: boolean,
  level: () => number = () => 0,
  tier = 3
): Ribbons | null {
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (t: number, s: string) => {
    const x = gl.createShader(t)!;
    gl.shaderSource(x, s);
    gl.compileShader(x);
    gl.attachShader(pr, x);
  };
  const pr = gl.createProgram();
  sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
  sh(gl.FRAGMENT_SHADER, FRAG);
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(pr, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['R', 'T', 'G', 'S', 'B', 'K', 'A'].map((k) => [k, gl.getUniformLocation(pr, k)]));
  // słabszy telefon: mniej pikseli od początku i najwyżej 60 klatek
  let scale = [0.45, 0.6, 0.7, 0.8][tier];
  const gap = tier > 2 ? 0 : tier ? 13 : 28;
  let raf = 0;
  let last = 0;
  let time = 7;
  let avg = 16;
  let go = 0;
  let beat = 0;
  const fit = () => {
    const k = Math.min(devicePixelRatio || 1, 1.5) * scale;
    cv.width = Math.max(2, Math.round(innerWidth * k));
    cv.height = Math.max(2, Math.round(innerHeight * k));
  };
  const draw = (now: number) => {
    const b = play();
    const m = Math.min(innerWidth, innerHeight);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.R, cv.width, cv.height);
    gl.uniform1f(U.T, time);
    gl.uniform1f(U.G, go ? Math.min(1, (now - go) / 480) : 0);
    gl.uniform1f(U.S, 1);
    gl.uniform1f(U.K, (b ? b.width / 2 : 48) / m);
    beat += (level() - beat) * 0.22;
    gl.uniform1f(U.A, beat);
    gl.uniform2f(
      U.B,
      b ? (b.x + b.width / 2 - innerWidth / 2) / m : 0,
      b ? (innerHeight / 2 - b.y - b.height / 2) / m : 0
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now: number) => {
    if (gap && last && now - last < gap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = last ? now - last : 16;
    last = now;
    time += Math.min(dt, 120) / 1000;
    // telefon nie nadąża: mniej pikseli, ten sam ruch
    avg += (Math.min(dt, 120) - avg) * 0.08;
    if (avg > Math.max(24, gap * 1.5) && scale > 0.4) {
      scale *= 0.75;
      avg = 16;
      fit();
    }
    draw(now);
    raf = requestAnimationFrame(frame);
  };
  const size = () => {
    fit();
    if (still) draw(performance.now());
  };
  const visible = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (!document.hidden && !still) raf = requestAnimationFrame(frame);
  };
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', visible);
  size();
  visible();
  return {
    burst() {
      if (!still) go = performance.now();
    },
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      document.removeEventListener('visibilitychange', visible);
      // bez wymuszania utraty kontekstu: na części telefonów zamykało to cały proces grafiki
      gl.deleteProgram(pr);
      cv.width = cv.height = 1;
    }
  };
}
