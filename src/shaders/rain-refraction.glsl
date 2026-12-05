// Rain refraction from Heartfelt by Martijn Steinrucken (BigWings), 2017.
// SPDX-License-Identifier: CC-BY-NC-SA-3.0
// Hyperbolic adaptation: pane UVs, rendered plaza input, and unblurred sampling.

uniform sampler2D uPlaza;
uniform vec2 uCaptureOrigin;
uniform vec2 uCaptureSize;
uniform vec2 uPaneSize;
uniform vec2 uDropSize;
uniform float uFieldUnit;
uniform float uTime;
uniform float uSeed;
uniform float uRunoff;
uniform float uBend;
varying vec2 vPaneUV;

void main() {
  vec2 uv = vPaneUV * uPaneSize / uFieldUnit + uSeed * vec2(.312, .475);
  float t = uTime * uRunoff / (.75 * uFieldUnit);
  const float staticDrops = 1.55;
  const float layer1 = .92;
  const float layer2 = .76;

  vec2 c = Drops(uv, t, staticDrops, layer1, layer2, uDropSize);
  vec2 screenX = normalize(dFdx(uv));
  vec2 screenY = normalize(dFdy(uv));
  if (c.x < .012) discard;

  // Heartfelt's original finite-difference normal. Project it into the
  // live camera before sampling the scene, since pane UVs can be tilted.
  vec2 e = vec2(.001, 0.);
  float cx = Drops(uv+e, t, staticDrops, layer1, layer2, uDropSize).x;
  float cy = Drops(uv+e.yx, t, staticDrops, layer1, layer2, uDropSize).x;
  vec2 n = vec2(cx-c.x, cy-c.x);
  vec2 cameraNormal = vec2(dot(n, screenX), dot(n, screenY));

  float shortSide = min(uCaptureSize.x, uCaptureSize.y);
  vec2 UV = (gl_FragCoord.xy - uCaptureOrigin) / uCaptureSize;
  vec2 offset = cameraNormal * (uBend * shortSide) / uCaptureSize;
  vec3 col = texture2D(uPlaza, UV + offset).rgb;
  gl_FragColor = vec4(col, smoothstep(.012, .12, c.x));
}
