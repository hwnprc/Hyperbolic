// Rain refraction from Heartfelt by Martijn Steinrucken (BigWings), 2017.
// SPDX-License-Identifier: CC-BY-NC-SA-3.0
// Hyperbolic adaptation: pane UVs, plaza refraction, moving reflections,
// and an optional fogged-glass layer that visitors wipe clear (uWipe, uFog).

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
uniform sampler2D uWipe;
uniform float uFog;
varying vec2 vPaneUV;
varying vec3 vPanePosition;
varying vec3 vPaneU;
varying vec3 vPaneV;

// Condensation seen through: a soft blur of the scene, lifted toward the
// cool grey of fogged glass.
vec3 fogColor(vec2 UV) {
  float shortSide = min(uCaptureSize.x, uCaptureSize.y);
  vec2 r = vec2(.026 * shortSide) / uCaptureSize;
  vec3 sum = texture2D(uPlaza, UV).rgb * 2.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7854;
    sum += texture2D(uPlaza, UV + r * vec2(cos(a), sin(a))).rgb;
    sum += texture2D(uPlaza, UV + r * 2.6 * vec2(cos(a + .39), sin(a + .39))).rgb * .5;
  }
  vec3 blur = sum / 14.0;
  return mix(blur * 1.12, vec3(.56, .64, .69), .42);
}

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

  // Wiped glass: the visitor's stroke pushes drops and condensation aside,
  // leaving a thin bright ridge of water along its edge.
  vec2 UV = (gl_FragCoord.xy - uCaptureOrigin) / uCaptureSize;
  float wiped = texture2D(uWipe, UV).r;
  c.x *= 1.0 - smoothstep(.12, .8, wiped);
  float ridge = smoothstep(.04, .3, wiped) * (1.0 - smoothstep(.3, .65, wiped));
  float fog = uFog * (1.0 - smoothstep(.0, .85, wiped));
  fog *= .84 + .16 * sin(uv.x * 1.7 + 2.0 * sin(uv.y * 1.3));
  fog = clamp(fog + ridge * .22 * uFog, 0.0, 1.0);
  vec3 fogged = fog > .002 ? fogColor(UV) + ridge * .09 : vec3(0.0);

  if (c.x < .012) {
    if (fog < .004) discard;
    gl_FragColor = vec4(fogged, fog);
    return;
  }

  // Heartfelt's original finite-difference normal. Project it into the
  // live camera before sampling the scene, since pane UVs can be tilted.
  vec2 e = vec2(.001, 0.);
  float cx = Drops(uv+e, t, staticDrops, layer1, layer2, size).x;
  float cy = Drops(uv+e.yx, t, staticDrops, layer1, layer2, size).x;
  vec2 n = vec2(cx-c.x, cy-c.x);
  vec2 cameraNormal = vec2(dot(n, screenX), dot(n, screenY));

  float shortSide = min(uCaptureSize.x, uCaptureSize.y);
  vec2 offset = cameraNormal * (uBend * shortSide) / uCaptureSize;
  vec3 col = vec3(
    texture2D(uPlaza, UV + offset * (1.0 - uDispersion)).r,
    texture2D(uPlaza, UV + offset).g,
    texture2D(uPlaza, UV + offset * (1.0 + uDispersion)).b
  );
  float edge = smoothstep(.035, .20, length(n));
  if (uSmallDrops) {
    // Crisp sky-blue highlight + soft shaded rim so every droplet sparkles over both sky and emerald boughs.
    vec2 normalDir = cameraNormal / max(length(cameraNormal), .001);
    float highlight = smoothstep(-.05, .82, dot(normalDir, vec2(.55, -.83)));
    col *= 1.0 - .22 * edge * (1.0 - highlight);
    col = mix(col, vec3(.90, .96, 1.0), .62 * edge * highlight);
  } else {
    col *= 1.0 - .16 * edge;
  }

  vec3 view = normalize(cameraPosition - vPanePosition);
  vec3 paneNormal = cross(vPaneU, vPaneV);
  if (dot(paneNormal, view) < 0.0) paneNormal = -paneNormal;
  vec3 lensNormal = normalize(paneNormal - 9.0 * (n.x * vPaneU + n.y * vPaneV));
  vec3 reflected = ornamentReflections(vPanePosition, view, lensNormal, uTime);
  float peak = max(reflected.r, max(reflected.g, reflected.b));
  col = mix(col, reflected / max(peak, .001), .88 * (1.0 - exp2(-peak * uGlint)));

  float dropAlpha = smoothstep(.012, .12, c.x) * pixelCoverage;
  // Drops sit on top of any condensation around them.
  float alpha = 1.0 - (1.0 - dropAlpha) * (1.0 - fog);
  vec3 outColor = (col * dropAlpha + fogged * fog * (1.0 - dropAlpha)) / max(alpha, .001);
  gl_FragColor = vec4(outColor, alpha);
}
