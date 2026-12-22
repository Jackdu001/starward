// Shared by the Earth and planet zones: full-screen passes that trace one exact ray per pixel, so globes stay sharp at any distance.
import * as THREE from 'three';
import { DEG } from '../core/math.js';

export const RAY_VERT = `uniform mat4 uInv; uniform mat3 uRot; out vec3 vRay;
void main(){ vec4 v = uInv * vec4(position.xy, 0.5, 1.0); vRay = uRot * (v.xyz / v.w); gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const NOISE = `
float hash13(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

/** A pass material. Output is premultiplied: rgb is added light, alpha is how much of what is behind gets covered. */
export function rayMaterial(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: RAY_VERT, fragmentShader: 'precision highp float; precision highp sampler2D; in vec3 vRay; out vec4 frag;\n' + fragmentShader,
    uniforms: { uInv: { value: new THREE.Matrix4() }, uRot: { value: new THREE.Matrix3() }, uPix: { value: 1e-3 }, ...uniforms },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}

/** Points the material's rays through this moment's camera. basis: rows [X,Y,Z] of the local frame the shader works in (world axes if omitted).
 *  steady: leave out the moment's sub-pixel shift. On something that moves, the shifts would make uneven gaps between the moments: thin false rims. */
export function aim(material, ctx, basis, turn, steady) {
  const c = ctx.camera(0.1, 10), u = material.uniforms;
  if (steady) { c.setViewOffset(ctx.width, ctx.height, 0, 0, ctx.width, ctx.height); c.updateProjectionMatrix(); }
  u.uInv.value.copy(c.projectionMatrixInverse); u.uRot.value.setFromMatrix4(c.matrixWorld);
  if (turn) u.uRot.value.premultiply(new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...turn))));
  if (basis) { const [X, Y, Z] = basis, m = new THREE.Matrix3().set(X[0], X[1], X[2], Y[0], Y[1], Y[2], Z[0], Z[1], Z[2]); u.uRot.value.premultiply(m); }
  u.uPix.value = 2 * Math.tan(ctx.fov * DEG / 2) / ctx.height;
}

const loader = new THREE.TextureLoader();
export async function texture(url, { colour = false, red = false, wrap = true } = {}) {
  const t = await loader.loadAsync(url);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (red) t.format = THREE.RedFormat;
  t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 16;
  return t;
}
