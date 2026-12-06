// The ceiling is the circles' own world, continued overhead.
//
// Every style below samples the very same live frame the round windows show (same scene,
// same drops, same snow, no fog), so whatever variant the circles rotate to, the roof follows.
// Pick one with ?roofstyle=1..6 (default 1):
//   1 Band        the Poincaré disk redrawn in the band model, z = tanh(w/2): the middle of the
//                 roof is the window's centre, both ends run out to its rim (infinity).
//   2 Drift       the band, slowly translated along its axis: the world flows from the front
//                 window toward the back one and returns (a hyperbolic translation).
//   3 Unrolled    the window's rim unrolled along the roof: hyperbolic distance from the centre
//                 grows toward both eaves, so the street lines the edges and crowds to infinity.
//   4 Frieze      the window tiled in the half-plane model: every row toward the eaves holds
//                 copies half the size, twice as many (the binary tiling).
//   5 Drop lenses dark glass overhead; every raindrop sliding down the two slopes holds the
//                 whole window, inverted, like a lens.
//   6 Chain       a chain of round windows along the ridge, each smaller toward the ends and
//                 mirrored across the one before, like reflections across geodesics.

export const roofStyles = ['Band', 'Drift', 'Unrolled', 'Frieze', 'Drop lenses', 'Chain'];

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;uv.y=1.-uv.y;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;
varying vec2 uv;uniform sampler2D img;uniform float aspect,t,style;
const float PI=3.14159265;
float atanh_(float x){return .5*log((1.+x)/(1.-x));}
float tanh_(float x){float e=exp(2.*clamp(x,-10.,10.));return (e-1.)/(e+1.);}
vec2 ctanh(vec2 w){float a=clamp(2.*w.x,-20.,20.),b=2.*w.y;float e=exp(a),ie=1./e,d=.5*(e+ie)+cos(b);return vec2(.5*(e-ie),sin(b))/d;}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// Sample the window at a point z of the unit disk (y down, like the frame).
vec3 disk(vec2 z){return texture2D(img,.5+.5*z*.975).rgb;}
vec3 diskSoft(vec2 z){vec3 c=vec3(0.);for(int i=0;i<5;i++){float a=float(i)*1.2566;c+=disk(z+.035*vec2(cos(a),sin(a)));}return c/5.;}
uniform float flatSrc;
uniform float bend;
vec2 gentleBand(vec2 q,float shift){
  float k=clamp(bend,.18,1.);
  vec2 w=vec2(q.x*aspect*PI*.56*k-shift,q.y*PI*.82*k);
  vec2 z=ctanh(w*.5);
  float sx=tanh_(aspect*PI*.14*k);
  float sy=tan(PI*.205*k);
  return vec2(z.x/max(sx,.05),z.y/max(sy,.05))*.91;
}
vec3 band(vec2 q,float shift){
  if(flatSrc>.5){   // a scene's own flat roof view, with a soft warm bloom around its lights
    vec2 uv0=clamp(q+vec2(shift/(aspect*PI),0.)+.5,0.,1.);
    vec3 base=texture2D(img,uv0).rgb,glow=vec3(0.);
    for(int i=0;i<12;i++){float a=float(i)*.5236,rr=(i<6?.012:.03);
      vec3 sm=texture2D(img,clamp(uv0+rr*vec2(cos(a)/aspect,sin(a)),0.,1.)).rgb;glow+=max(sm-.58,0.);}
    return mix(base,base+glow/12.*vec3(1.3,.85,.5)*1.5,1.)*1.;
  }
  if(bend<.98){
    vec2 z=gentleBand(q,shift);
    return texture2D(img,clamp(.5+.5*z,.002,.998)).rgb*(1.-.18*smoothstep(.75,1.15,length(z)));
  }
  // Gently curved glass-dome projection: relaxed conformal band so streets & houses read wide, clean, and less stretched.
  vec2 w=vec2(q.x*aspect*PI*.62-shift,q.y*PI*.88);
  vec2 z=ctanh(w*.5);
  return disk(z)*(1.-.3*smoothstep(.88,1.,length(z)));
}
// Train-Window raindrop concept falling vertically along the scene's own hyperbolic lens curves:
// straight down at center, curving gracefully inward/outward like looking through a hyperbolic lens,
// combining slow clinging beads + brisk downward runner drops with sinuous glistening wet trails.
uniform float drops;
uniform float dropMode;
vec2 roofHyperU(vec2 q){
  if(flatSrc>.5)return vec2(q.x*aspect,q.y)*.82;
  if(bend<.98){
    float k=clamp(bend,.18,1.);
    vec2 w=vec2(q.x*aspect*PI*.56*k,q.y*PI*.82*k);
    vec2 z=ctanh(w*.5);
    float sy=tan(PI*.205*k);
    return z/max(sy,.05)*.62;
  }
  vec2 w=vec2(q.x*aspect*PI*.62,q.y*PI*.88);
  vec2 z=ctanh(w*.5);
  float r=length(z);
  if(r<1e-4)return z;
  return z*(atanh_(min(r,.94))/r*.72);
}
vec3 shadeRoofDrop(vec3 c,vec2 d,float dl,vec2 q,float edge){
  vec2 n=d/max(dl,1e-4);
  float w=mix(dl,atanh_(min(dl,.96))/2.2,.6);
  vec3 o=band(q-vec2(n.x/aspect,n.y)*w*.055,0.)*1.36;
  vec3 nn=vec3(d,sqrt(max(0.,1.-dl*dl)));
  o*=.68+.32*smoothstep(1.,.45,dl);
  o+=vec3(1.,.98,.94)*pow(max(0.,dot(nn,normalize(vec3(-.4,.55,.75)))),36.)*.9;
  o+=vec3(.5,.62,.85)*.08*smoothstep(.65,1.,dl);
  o+=vec3(1.,.6,.26)*.38*pow(max(0.,-nn.y),2.5)*smoothstep(.45,1.,dl);
  float a=smoothstep(1.,1.-edge,dl);
  return mix(c,o,a*.88);
}
vec3 hyperBeads(vec3 c,vec2 q,vec2 u,float sc,float sp,float sd,float rmax,float dens){
  vec2 drift=vec2(sin(t*.3+sd)*.12,-t*sp);
  vec2 g=u*sc+drift;
  vec2 baseId=floor(g),baseF=fract(g)-.5;
  vec4 best=vec4(0.,0.,9.,0.);
  for(int oy=-1;oy<=1;oy++)for(int ox=-1;ox<=1;ox++){
    vec2 nb=vec2(float(ox),float(oy));
    vec2 id=baseId+nb;
    float h=h1(id+sd);
    if(h>dens)continue;
    float rr=rmax*(.45+.55*h1(id+sd+11.3));
    vec2 off=(vec2(h1(id+sd+3.1),h1(id+sd+7.7))-.5)*.82;
    vec2 v=baseF-nb-off;
    float L=length(v)/rr;
    if(L<best.z)best=vec4(v/rr,L,1.);
  }
  if(best.w>.5&&best.z<1.){
    c=shadeRoofDrop(c,best.xy,best.z,q,.10);
  } else if(best.w>.5&&best.z<1.18){
    c*=1.-.10*smoothstep(1.18,1.,best.z);
  }
  return c;
}
vec3 hyperStreaks(vec3 c,vec2 q,vec2 u,float sc,float sp,float sd,float rmax,float dens){
  // Vertical hyperbolic runner lanes: drops slide briskly downward along the curved lens meridians,
  // each pulling a gently wiggling glistening wet trail behind it (Train Window concept).
  vec2 g=vec2(u.x*sc,u.y*sc/3.4);
  float baseIx=floor(g.x);
  for(int ox=-1;ox<=1;ox++){
    float cid=baseIx+float(ox);
    float laneSp=sp*(.68+.64*h1(vec2(cid,sd)));
    float laneOff=h1(vec2(cid,sd+1.7))*9.;
    float gy=g.y-t*laneSp/3.4+laneOff;
    float baseIy=floor(gy);
    for(int oy=-1;oy<=1;oy++){
      float iy=baseIy+float(oy);
      vec2 id=vec2(cid,iy);
      float h=h1(id+sd);
      if(h>dens)continue;
      float rr=rmax*(.55+.45*h1(id+sd+4.2));
      float oxOff=(h1(id+sd+2.3)-.5)*(1.-2.*rr)*.72;
      vec2 v=vec2(g.x-(cid+.5+oxOff),(gy-(iy+.68))*3.4);
      // Wet trail stretches upward (v.y < 0) behind the falling drop head
      float ty=-v.y;
      if(ty>0.&&ty<2.2){
        float wd=rr*.42*(1.-ty/2.4)+.004;
        float wig=sin(ty*9.+h*30.)*.014;
        float tr=smoothstep(wd,wd*.28,abs(v.x+wig))*(1.-ty/2.2);
        if(tr>.005){
          vec3 wet=band(q+vec2(.008,-.018),0.)*1.26+vec3(.06,.08,.11);
          c=mix(c,wet,tr*.65);
        }
      }
      // Teardrop runner head
      vec2 dv=vec2(v.x,v.y*mix(1.,.80,step(v.y,0.)))/rr;
      float dl=length(dv);
      if(dl<1.){
        c=shadeRoofDrop(c,dv,dl,q,.10);
      }
    }
  }
  return c;
}
// Top-down falling-to-the-ground rain (for bird's-eye scenes 04 Puddle Mirror, 09 Ice Rink, 10 Train Window):
// drops plunge straight down toward the ground as gleaming lens beads, then splash into expanding circular ripples.
vec3 groundDrops(vec2 q,float shift){
  vec2 P=vec2(q.x*aspect,q.y);
  vec2 gs=vec2(0.);
  float crest=0.;
  vec4 hitDrop=vec4(0.,0.,9.,0.);
  vec2 hitPos=vec2(0.);
  float hitFade=0.;
  for(int L=0;L<2;L++){
    float fl=float(L);
    float cell=L==0?.27:.19;
    float rate=L==0?.28:.36;
    float AIR=.26;
    vec2 g=P/cell+vec2(fl*13.7,fl*7.1);
    vec2 baseId=floor(g);
    for(int oy=-1;oy<=1;oy++)for(int ox=-1;ox<=1;ox++){
      vec2 id=baseId+vec2(float(ox),float(oy));
      vec2 key=id+vec2(fl*31.3,fl*19.7);
      float h=h1(key);
      if(h>.72*drops)continue;
      float ph=fract(t*rate+h1(key+5.7));
      float cyc=floor(t*rate+h1(key+5.7));
      vec2 subKey=key+vec2(cyc*11.3,cyc*7.9);
      vec2 landP=(id+.5+(vec2(h1(subKey+2.1),h1(subKey+8.3))-.5)*.78-vec2(fl*13.7,fl*7.1))*cell;
      if(ph<AIR){
        // Falling through the air toward the ground (perspective shrinks smoothly toward landing spot)
        float pg=ph/AIR;
        float sc=mix(1.52,1.0,pg*pg);
        vec2 pos=landP*mix(1.0,sc,.16);
        float rad=(L==0?.015:.011)*(.75+.5*h1(subKey+4.4))*sc;
        vec2 v=(P-pos)/rad;
        float dl=length(v);
        if(dl<1.&&dl<hitDrop.z){
          hitDrop=vec4(v,dl,1.);
          hitPos=vec2(pos.x/aspect,pos.y);
          hitFade=smoothstep(0.,.18,pg);
        }
      } else {
        // Impact splash + expanding concentric water ripples on the ground
        float a=(ph-AIR)/(1.-AIR);
        vec2 dv=P-landP;
        float dist=length(dv);
        float x=dist-a*.13;
        float env=exp(-x*x/(.00018+a*.00095))*pow(1.-a,1.85)/(1.+dist*14.);
        float k=135.;
        gs+=dv/(dist+1e-4)*cos(x*k)*env;
        crest+=max(0.,sin(x*k))*env;
        // Brief bright splash crown right at impact
        crest+=exp(-dist*dist/.00008)*exp(-a*14.)*1.25;
      }
    }
  }
  vec2 rq=q+vec2(gs.x/aspect,gs.y)*.016;
  vec3 c=band(rq,shift);
  // Warm sodium-gold glints along the ripple crests & impact crowns
  vec3 nn=normalize(vec3(-gs*.55,1.));
  float sp=pow(max(0.,dot(nn,normalize(vec3(.35,.45,.82)))),50.);
  c+=vec3(1.,.78,.48)*(crest*.34+sp*.42);
  c+=vec3(1.,.82,.58)*smoothstep(0.,.25,length(gs))*.08;
  // Falling drop lens drawn crisp on top
  if(hitDrop.w>.5&&hitDrop.z<1.){
    vec3 dropCol=shadeRoofDrop(c,hitDrop.xy,hitDrop.z,hitPos,.10);
    c=mix(c,dropCol,hitFade);
  }
  return c;
}
vec3 roofDrops(vec3 c,vec2 q){
  if(drops<=.01)return c;
  vec2 u=roofHyperU(q);
  // 1) Slow clinging glass beads (fine + medium)
  c=hyperBeads(c,q,u,13.5,.045,1.7,.135,.40*drops);
  c=hyperBeads(c,q,u,7.8,.075,5.3,.145,.34*drops);
  // 2) Brisk vertical hyperbolic-curved runner drops with sinuous glistening trails
  c=hyperStreaks(c,q,u,9.5,.95,9.1,.125,.42*drops);
  c=hyperStreaks(c,q,u,5.6,1.35,13.7,.135,.34*drops);
  return c;
}
void main(){
  vec2 q=uv-.5;                     // q.y < 0: the slope toward the front eave
  vec2 P=vec2(uv.x*aspect,uv.y);   // roof pixels, height 1
  float s=abs(q.y)*2.;             // 0 on the ridge, 1 at the eaves
  vec3 c;
  if(style<1.5){c=dropMode>.5?groundDrops(q,0.):roofDrops(band(q,0.),q);}
  else if(style<2.5){float sh=1.3*sin(t*.06);c=dropMode>.5?groundDrops(q,sh):roofDrops(band(q,sh),q);}
  else if(style<3.5){
    float th=2.*PI*uv.x+(q.y<0.?PI:0.)+PI*.5;
    float r=tanh_(mix(atanh_(.18),atanh_(.985),s));
    c=disk(r*vec2(cos(th),sin(th)));
    c*=1.-.3*smoothstep(.85,1.,s);}
  else if(style<4.5){
    float n=min(floor(-log2(max(1.-s,1e-4))),7.),hgt=exp2(-(n+1.)),y0=1.-exp2(-n);
    float size=hgt*.5;float v=(s-y0)/hgt;
    float u=fract(P.x/size+n*.37);
    vec2 z=(vec2(u,v)-.5)*2./.92;
    float m=1.-smoothstep(.96,1.,length(z));
    vec3 bg=band(q,0.)*.18;
    c=mix(bg,disk(z),m);
    c*=1.-.25*n/7.;}
  else if(style<5.5){
    vec3 bg=diskSoft(ctanh(vec2(q.x*aspect*PI,q.y*PI)*.5))*.22+vec3(.01,.015,.03);
    c=bg;
    for(int layer=0;layer<3;layer++){
      float L=float(layer),cell=.26-.07*L;
      float sp=.018+.01*L;
      vec2 g=vec2(P.x/cell,(s*.5-t*sp)/cell);
      vec2 baseId=floor(g),baseF=fract(g)-.5;
      for(int oy=-1;oy<=1;oy++)for(int ox=-1;ox<=1;ox++){
        vec2 nb=vec2(float(ox),float(oy));
        vec2 id=baseId+nb;
        float rnd=h1(id+L*17.);
        if(rnd<.55)continue;
        vec2 ctr=(vec2(h1(id+3.1+L),h1(id+7.7+L))-.5)*.85;
        float rad=(.10+.09*h1(id+11.+L))*(1.-.3*s);
        vec2 d=(baseF-nb-ctr)/rad;float dl=length(d);
        if(dl<1.){vec2 z=-d*.98*(q.y<0.?vec2(1.,-1.):vec2(1.));
          vec3 lens=disk(z*(.6+.4*dl));
          c=lens*(.85+.25*(1.-dl))+vec3(1.)*.5*pow(max(0.,1.-length(d-vec2(-.35,-.4))*2.2),3.);
          c*=1.-.45*smoothstep(.8,1.,dl);}
      }
    }}
  else{
    vec3 bg=band(q,0.)*.12;c=bg;
    float x=P.x-aspect*.5,ax=abs(x);
    float r=.44,cx=0.,k=.62;float flip=1.;
    for(int i=0;i<9;i++){
      vec2 z=vec2((ax-cx)*flip,q.y)/r;
      if(length(z)<1.){c=disk(z)*(1.-.12*float(i));break;}
      float nr=r*k;cx+=r+nr+.012;r=nr;flip=-flip;}
  }
  gl_FragColor=vec4(c,1.);}`;

export function createRoofBand(canvas, style = 1) {
  const gl = canvas.getContext('webgl', { alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  let prog, uAspect, uTime, uStyle, uDrops, uDropMode, uFlat, uBend, tex;
  const start = performance.now();

  function setup() {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const u = (name) => gl.getUniformLocation(prog, name);
    uAspect = u('aspect');
    uTime = u('t');
    uStyle = u('style');
    uDrops = u('drops');
    uDropMode = u('dropMode');
    uFlat = u('flatSrc');
    uBend = u('bend');
  }

  setup();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', () => {
    try { setup(); } catch (err) { console.error('roof-band restore failed', err); }
  });

  return {
    style,
    // flat: the source is already laid out for the ceiling (a scene's own roof view).
    // topDown: bird's-eye scene (04, 09, 10) where drops fall straight down into ground ripples.
    draw(source, flat = false, topDown = false, bend = 1) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1f(uAspect, canvas.width / canvas.height);
      gl.uniform1f(uTime, (performance.now() - start) / 1000);
      gl.uniform1f(uStyle, this.style);
      // topDown === 'own': the scene paints its own rain, so the roof adds no drops of its own.
      gl.uniform1f(uDrops, topDown === 'own' ? 0 : (this.drops ?? 1));
      gl.uniform1f(uDropMode, topDown === true ? 1 : 0);
      gl.uniform1f(uFlat, flat ? 1 : 0);
      gl.uniform1f(uBend, bend);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
