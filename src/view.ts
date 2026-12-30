import * as THREE from 'three';
// What the main camera can see this frame. Cars and people outside it are not drawn (their shadows still are when they are near).
const f = new THREE.Frustum(), m = new THREE.Matrix4(), s = new THREE.Sphere();
export const VIEW = {
  on: false,
  set(cam: THREE.PerspectiveCamera | null) { this.on = !!cam; if (!cam) return; cam.updateMatrixWorld(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); },
  sees(x: number, y: number, z: number, r: number) { if (!this.on) return true; s.center.set(x, y, z); s.radius = r; return f.intersectsSphere(s); },
};
