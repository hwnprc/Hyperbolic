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
vec3 band(vec2 q,float shift){vec2 w=vec2(q.x*aspect*PI-shift,q.y*PI);vec2 z=ctanh(w*.5);
  return disk(z)*(1.-.35*smoothstep(.86,1.,length(z)));}
// The ceiling's own raindrops. They run from the ridge down both slopes toward the eaves
// (two opposite directions), shrinking hyperbolically as they go, each one a little lens.
uniform float drops;
vec3 roofDrops(vec3 c,vec2 q){
  float ys=abs(q.y),side=sign(q.y+1e-6);
  float Yh=.5*atanh_(min(2.*ys,.995));          // hyperbolic distance from the ridge
  for(int L=0;L<2;L++){
    float fl=float(L),cell=.15-.06*fl,sp=.05+.03*fl;
    vec2 G=vec2(q.x*aspect/cell+fl*7.3+(side>0.?3.7:0.),Yh/cell-t*sp);
    vec2 id=floor(G),f=fract(G)-.5;
    vec2 key=id+vec2(side*13.,fl*31.);
    if(h1(key)>.42*drops)continue;
    vec2 off=(vec2(h1(key+3.1),h1(key+7.7))-.5)*.5;
    float rr=(.16+.16*h1(key+11.))*cell;
    float yc=.5*tanh_(2.*(id.y+.5+off.y+t*sp)*cell);   // centre back on the roof
    float shrink=max(1.-4.*yc*yc,.04);
    vec2 d=vec2((f.x-off.x)*cell,(ys-yc)*1.)/(rr*shrink);
    float dl=length(d);
    if(dl<1.){
      vec2 cq=vec2(q.x-(f.x-off.x)*cell/aspect,side*yc);
      vec3 lens=band(cq-d*rr*shrink*1.6*vec2(1./aspect,side),0.)*1.15;
      float rim=smoothstep(.65,1.,dl);
      lens*=.75+.25*(1.-rim);
      lens+=vec3(1.,.95,.85)*pow(max(0.,1.-length(d-vec2(-.35,-.4*side))*2.4),3.)*.7;
      c=mix(c,lens,smoothstep(1.,.9,dl));
    } else if(dl<1.25){c*=1.-.18*smoothstep(1.25,1.,dl);}
  }
  return c;
}
void main(){
  vec2 q=uv-.5;                     // q.y < 0: the slope toward the front eave
  vec2 P=vec2(uv.x*aspect,uv.y);   // roof pixels, height 1
  float s=abs(q.y)*2.;             // 0 on the ridge, 1 at the eaves
  vec3 c;
  if(style<1.5){c=roofDrops(band(q,0.),q);}
  else if(style<2.5){c=roofDrops(band(q,1.3*sin(t*.06)),q);}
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
      vec2 id=floor(g),f=fract(g)-.5;
      float rnd=h1(id+L*17.);
      if(rnd<.55)continue;
      vec2 ctr=vec2(h1(id+3.1+L)-.5,h1(id+7.7+L)-.5)*.5;
      float rad=(.2+.18*h1(id+11.+L))*(1.-.3*s);
      vec2 d=(f-ctr)/rad;float dl=length(d);
      if(dl<1.){vec2 z=-d*.98*(q.y<0.?vec2(1.,-1.):vec2(1.));
        vec3 lens=disk(z*(.6+.4*dl));
        c=lens*(.85+.25*(1.-dl))+vec3(1.)*.5*pow(max(0.,1.-length(d-vec2(-.35,-.4))*2.2),3.);
        c*=1.-.45*smoothstep(.8,1.,dl);}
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
  c+=exp(-pow(q.y*28.,2.))*.05;      // a soft glass ridge where the two slopes meet
  gl_FragColor=vec4(c,1.);}`;

export function createRoofBand(canvas, style = 1) {
  const gl = canvas.getContext('webgl', { alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const u = (name) => gl.getUniformLocation(prog, name);
  const uAspect = u('aspect'), uTime = u('t'), uStyle = u('style'), uDrops = u('drops');
  const start = performance.now();
  return {
    style,
    draw(source) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uAspect, canvas.width / canvas.height);
      gl.uniform1f(uTime, (performance.now() - start) / 1000);
      gl.uniform1f(uStyle, this.style);
      gl.uniform1f(uDrops, this.drops ?? 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
