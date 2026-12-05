// Heartfelt by Martijn Steinrucken (BigWings), 2017
// Original demonstration: https://www.youtube.com/watch?v=uiF5Tlw22PI
// SPDX-License-Identifier: CC-BY-NC-SA-3.0
// Hyperbolic adaptation: extracted the droplet field and added pane-size controls.

// GLSL leaves smoothstep undefined when its edges are in descending order.
float heartfeltSmooth(float edge0, float edge1, float x) {
    if (edge0 == edge1) return step(edge0, x);
    if (edge0 < edge1) return smoothstep(edge0, edge1, x);
    return 1.0 - smoothstep(edge1, edge0, x);
}

vec3 N13(float p) {
    //  from DAVE HOSKINS
   vec3 p3 = fract(vec3(p) * vec3(.1031,.11369,.13787));
   p3 += dot(p3, p3.yzx + 19.19);
   return fract(vec3((p3.x + p3.y)*p3.z, (p3.x+p3.z)*p3.y, (p3.y+p3.z)*p3.x));
}

float N(float t) {
    return fract(sin(t*12345.564)*7658.76);
}

float Saw(float b, float t) {
    return heartfeltSmooth(0., b, t)*heartfeltSmooth(1., b, t);
}


vec2 DropLayer2(vec2 uv, float t, float headSize) {
    vec2 UV = uv;

    uv.y += t*0.75;
    vec2 a = vec2(6., 1.);
    vec2 grid = a*2.;
    vec2 id = floor(uv*grid);

    float colShift = N(id.x);
    uv.y += colShift;

    id = floor(uv*grid);
    vec3 n = N13(id.x*35.2+id.y*2376.1);
    vec2 st = fract(uv*grid)-vec2(.5, 0);

    float x = n.x-.5;

    float y = UV.y*20.;
    float wiggle = sin(y+sin(y));
    x += wiggle*(.5-abs(x))*(n.z-.5);
    x *= .7;
    float ti = fract(t+n.z);
    y = (Saw(.85, ti)-.5)*.9+.5;
    vec2 p = vec2(x, y);

    float d = length((st-p)*a.yx);

    float mainDrop = heartfeltSmooth(.4 * headSize, .0, d);

    float r = sqrt(heartfeltSmooth(1., y, st.y));
    float cd = abs(st.x-x);
    float trail = heartfeltSmooth(.23*r*headSize, .15*r*r*headSize, cd);
    float trailFront = heartfeltSmooth(-.02, .02, st.y-y);
    trail *= trailFront*r*r;

    y = UV.y;
    y = fract(y*10.)+(st.y-.5);
    float dd = length(st-vec2(x, y));
    float droplets = heartfeltSmooth(.3 * headSize, 0., dd);
    float m = mainDrop+droplets*r*trailFront;

    return vec2(m, trail);
}

float StaticDrops(vec2 uv, float t, float beadSize) {
    uv *= 40.;

    vec2 id = floor(uv);
    uv = fract(uv)-.5;
    vec3 n = N13(id.x*107.45+id.y*3543.654);
    vec2 p = (n.xy-.5)*.7;
    float d = length(uv-p);

    float fade = Saw(.025, fract(t+n.z));
    float c = heartfeltSmooth(.3 * beadSize, 0., d)*fract(n.z*10.)*fade;
    return c;
}

vec2 Drops(vec2 uv, float t, float l0, float l1, float l2, vec2 size) {
    float s = StaticDrops(uv, t, size.y)*l0;
    vec2 m1 = DropLayer2(uv, t, size.x)*l1;
    vec2 m2 = DropLayer2(uv*1.85, t, size.x)*l2;

    float c = s+m1.x+m2.x;
    c = heartfeltSmooth(.3, 1., c);

    return vec2(c, max(m1.y*l0, m2.y*l1));
}
