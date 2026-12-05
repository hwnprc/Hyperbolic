// Virtual light reflections for the Hyperbolic adaptation of Heartfelt.
// SPDX-License-Identifier: CC-BY-NC-SA-3.0

vec3 ornamentLight(vec3 position, vec3 view, vec3 normal, vec3 emitter, vec3 color, float power) {
  vec3 towardLight = emitter - position;
  float distanceSquared = dot(towardLight, towardLight);
  vec3 halfway = normalize(view + normalize(towardLight));
  float alignment = max(dot(normal, halfway), 0.0);
  float reflection = .82 * pow(alignment, 20.0);
  float glint = 1.35 * pow(alignment, 90.0);
  float attenuation = power / (1.0 + .075 * distanceSquared);
  return (color * reflection + mix(color, vec3(1.0), .36) * glint) * attenuation;
}

vec3 ornamentReflections(vec3 position, vec3 view, vec3 normal, float seconds) {
  // World-space emitters are visible only through their reflections on drops.
  // Integer harmonics of 64 seconds stay continuous when the shader clock wraps.
  float phase = seconds * .09817477;
  float amberPhase = phase * 2.0;
  float cyanPhase = phase * 3.0 + 2.1;
  float rosePhase = phase * 4.0 + 4.3;
  vec3 amber = vec3(2.75 * sin(amberPhase), 2.35 + .77 * cos(phase), 2.50 * cos(amberPhase));
  vec3 cyan = vec3(3.10 * cos(cyanPhase), 2.90 + .65 * sin(phase * 2.0), 2.25 * sin(cyanPhase));
  vec3 rose = vec3(2.40 * sin(rosePhase), 1.48 + .83 * cos(phase * 3.0), 2.85 * cos(rosePhase));

  return ornamentLight(position, view, normal, amber, vec3(1.00, .54, .13), 1.05)
       + ornamentLight(position, view, normal, cyan, vec3(.14, .76, 1.00), .96)
       + ornamentLight(position, view, normal, rose, vec3(1.00, .16, .58), .90);
}
