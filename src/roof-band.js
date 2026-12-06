// The ceiling is the circles' own world, continued overhead.
//
// Both round windows show a Poincaré disk. The ceiling shows the very same live frame
// (same scene, same drops, same snow) in the band model of the same hyperbolic plane:
// z = tanh(w / 2) maps the strip |Im w| < π/2 onto the unit disk. The ceiling's middle
// column is the window's vertical diameter; its two ends run out to the window's rim,
// the edge at infinity, toward the front and back circles. Nothing is redrawn by hand,
// so whatever scene the circles rotate to, the roof follows it frame by frame.

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;
varying vec2 uv;uniform sampler2D img;uniform float aspect;uniform float t;
vec2 ctanh(vec2 w){ // tanh(a+ib) = (sinh 2a + i sin 2b) / (cosh 2a + cos 2b)
  float a=clamp(2.*w.x,-20.,20.),b=2.*w.y;
  float e=exp(a),ie=1./e,d=.5*(e+ie)+cos(b);
  return vec2(.5*(e-ie),sin(b))/d;}
void main(){
  vec2 q=vec2(uv.x-.5,.5-uv.y);                       // y down, like the window frame
  vec2 w=vec2(q.x*aspect*3.14159265,q.y*3.14159265);  // the band |Im w| < π/2
  vec2 z=ctanh(w*.5);
  float r=length(z);
  vec2 s=.5+.5*z*.975;                                 // stay inside the window's rim
  vec3 c=texture2D(img,vec2(s.x,s.y)).rgb;
  // A soft glass ridge where the two slopes of the roof meet, and night toward infinity.
  float ridge=exp(-pow(q.y*28.,2.))*.06;
  c=c*(1.-.35*smoothstep(.86,1.,r))+ridge;
  gl_FragColor=vec4(c,1.);}`;

export function createRoofBand(canvas) {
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
  const uAspect = gl.getUniformLocation(prog, 'aspect');
  return {
    draw(source) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uAspect, canvas.width / canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
