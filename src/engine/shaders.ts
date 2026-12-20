/**
 * Shader della trasparenza "stacked alpha" (identici al prototipo in produzione).
 * Texture sorgente = fotogramma video 720×2560: metà superiore colore PREMOLTIPLICATO, metà inferiore maschera.
 * uv.y ∈ [0,1] dall'alto: colore in (u, v·0.5), maschera in (u, 0.5 + v·0.5).
 * Il canvas è creato con premultipliedAlpha: true, quindi l'output (rgb già × alfa) si compone senza aloni.
 */
export const VERTEX_SHADER = `
attribute vec2 p;
varying vec2 uv;
void main(){ uv = vec2((p.x+1.0)*0.5, 1.0-(p.y+1.0)*0.5); gl_Position = vec4(p,0.0,1.0); }`;

export const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 uv;
uniform sampler2D a; uniform sampler2D b; uniform float mixAB; uniform float hasB; uniform float fade;
uniform vec3 grade;                                        // bilanciamento del colore per la luce della scena (1,1,1 = neutro)
vec4 px(sampler2D t){
  vec3 c = texture2D(t, vec2(uv.x, uv.y*0.5)).rgb;          // colore premoltiplicato
  float m = texture2D(t, vec2(uv.x, 0.5 + uv.y*0.5)).r;     // maschera
  return vec4(c, m);
}
void main(){
  vec4 ca = px(a);
  vec4 o = ca;
  if (hasB > 0.5) { vec4 cb = px(b); o = mix(cb, ca, mixAB); }
  o.rgb = min(o.rgb * grade, vec3(o.a));                    // resta premoltiplicato: niente aloni sui bordi
  gl_FragColor = o * fade;
}`;
