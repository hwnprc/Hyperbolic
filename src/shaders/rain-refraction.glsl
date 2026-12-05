// Rain refraction from Heartfelt by Martijn Steinrucken (BigWings), 2017.
// SPDX-License-Identifier: CC-BY-NC-SA-3.0
// Hyperbolic adaptation: pane UVs, plaza refraction, and moving reflections.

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
uniform float uDispersion;
uniform float uGlint;
uniform bool uSmallDrops;
varying vec2 vPaneUV;
varying vec3 vPanePosition;
varying vec3 vPaneU;
varying vec3 vPaneV;

void main() {
  vec2 uv = vPaneUV * uPaneSize / uFieldUnit + uSeed * vec2(.312, .475);
  float t = uTime * uRunoff / (.75 * uFieldUnit);
  float staticDrops = uSmallDrops ? .98 : 1.55;
  const float layer1 = .92;
  const float layer2 = .76;

  vec2 pixelX = dFdx(uv);
  vec2 pixelY = dFdy(uv);
  vec2 size = uDropSize;
  float pixelCoverage = 1.0;
  if (uSmallDrops) {
    // Give subpixel roof beads a bounded raster footprint and compensate
    // with lower coverage when the footprint is larger than the profile.
    float pixel = max(length(pixelX), length(pixelY));
    size = clamp(pixel * vec2(14.0, 58.0), uDropSize, uDropSize * 1.55);
    pixelCoverage = min(uDropSize.x / size.x, uDropSize.y / size.y);
  }
  vec2 c = Drops(uv, t, staticDrops, layer1, layer2, size);
  vec2 screenX = normalize(pixelX);
  vec2 screenY = normalize(pixelY);
  if (c.x < .012) discard;

  // Heartfelt's original finite-difference normal. Project it into the
  // live camera before sampling the scene, since pane UVs can be tilted.
  vec2 e = vec2(.001, 0.);
  float cx = Drops(uv+e, t, staticDrops, layer1, layer2, size).x;
  float cy = Drops(uv+e.yx, t, staticDrops, layer1, layer2, size).x;
  vec2 n = vec2(cx-c.x, cy-c.x);
  vec2 cameraNormal = vec2(dot(n, screenX), dot(n, screenY));

  float shortSide = min(uCaptureSize.x, uCaptureSize.y);
  vec2 UV = (gl_FragCoord.xy - uCaptureOrigin) / uCaptureSize;
  vec2 offset = cameraNormal * (uBend * shortSide) / uCaptureSize;
  vec3 col = vec3(
    texture2D(uPlaza, UV + offset * (1.0 - uDispersion)).r,
    texture2D(uPlaza, UV + offset).g,
    texture2D(uPlaza, UV + offset * (1.0 + uDispersion)).b
  );
  float edge = smoothstep(.035, .20, length(n));
  if (uSmallDrops) {
    // A small reflected sky highlight and its shaded rim make the original
    // drop profile readable even over an otherwise uniform blue sky.
    vec2 normalDir = cameraNormal / max(length(cameraNormal), .001);
    float highlight = smoothstep(-.05, .83, dot(normalDir, vec2(.55, -.83)));
    col *= 1.0 - .25 * edge * (1.0 - highlight);
    col = mix(col, vec3(.88, .95, 1.0), .55 * edge * highlight);
  } else {
    col *= 1.0 - .22 * edge;
  }

  vec3 view = normalize(cameraPosition - vPanePosition);
  vec3 paneNormal = cross(vPaneU, vPaneV);
  if (dot(paneNormal, view) < 0.0) paneNormal = -paneNormal;
  vec3 lensNormal = normalize(paneNormal - 9.0 * (n.x * vPaneU + n.y * vPaneV));
  vec3 reflected = ornamentReflections(vPanePosition, view, lensNormal, uTime);
  float peak = max(reflected.r, max(reflected.g, reflected.b));
  col = mix(col, reflected / max(peak, .001), .88 * (1.0 - exp2(-peak * uGlint)));

  gl_FragColor = vec4(col, smoothstep(.012, .12, c.x) * pixelCoverage);
}
