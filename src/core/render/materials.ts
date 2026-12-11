import { AdditiveBlending, Color, FrontSide, MeshPhysicalMaterial, ShaderMaterial, type ColorRepresentation } from 'three';

/** Shared colour palette. Keep anatomical colour conventions consistent across modules. */
export const PALETTE = {
  oxygenated: '#d7263d',
  deoxygenated: '#2f5fd0',
  portal: '#7a4fc9',
  myocardium: '#a8434a',
  valve: '#f3e6c8',
  septum: '#c98a7e',
  coronaryArtery: '#ff5a3c',
  coronaryVein: '#4b6fd6',
  lung: '#f2a7b5',
  bone: '#e8e0cc',
  nerve: '#f5d04c',
  lymph: '#7fd17a',
  skin: '#8fb8ff',
} as const;

/** Wet-tissue look for organs & vessels. */
export function tissue(color: ColorRepresentation, opts: { opacity?: number; roughness?: number } = {}): MeshPhysicalMaterial {
  const opacity = opts.opacity ?? 1;
  return new MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.42,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.35,
    sheen: 0.4,
    sheenColor: new Color(color).lerp(new Color('#ffffff'), 0.4),
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  });
}

/** Fresnel "x-ray" shell used for the body outline and other context geometry. */
export function ghost(color: ColorRepresentation, strength = 1, base = 0.03): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(color) },
      uStrength: { value: strength },
      uBase: { value: base },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uStrength; uniform float uBase;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
        gl_FragColor = vec4(uColor, (uBase + f * 0.55) * uStrength);
      }`,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    blending: AdditiveBlending,
  });
}
