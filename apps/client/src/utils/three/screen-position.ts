import * as THREE from "three";

export function getScreenPosition(object3D: THREE.Object3D, camera: THREE.Camera) {
	if (!object3D) return new THREE.Vector2();
	const tempPosition = new THREE.Vector3(0, 0, 0);
	object3D.getWorldPosition(tempPosition);
	tempPosition.project(camera);
	return new THREE.Vector2(tempPosition.x, -tempPosition.y);
}
