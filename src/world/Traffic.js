import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function createTraffic(scene,curve,count=12){
  const bodyMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.48,metalness:.12});
  const glassMat=new THREE.MeshStandardMaterial({color:0x34535b,roughness:.28,metalness:.18});
  const tireMat=new THREE.MeshStandardMaterial({color:0x171a1b,roughness:.9});
  const body=new THREE.InstancedMesh(new RoundedBoxGeometry(1.78,.72,3.65,3,.12),bodyMat,count);
  const cabin=new THREE.InstancedMesh(new RoundedBoxGeometry(1.43,.58,1.78,3,.10),glassMat,count);
  const wheelGeo=new THREE.CylinderGeometry(.30,.30,.16,10);wheelGeo.rotateZ(Math.PI/2);
  const wheels=new THREE.InstancedMesh(wheelGeo,tireMat,count*4);
  const headlampMat=new THREE.MeshStandardMaterial({color:0xfff1cf,emissive:0x8a7448,emissiveIntensity:.42,roughness:.25});
  const taillampMat=new THREE.MeshStandardMaterial({color:0xc72e25,emissive:0x57100c,emissiveIntensity:.32,roughness:.3});
  const bumperMat=new THREE.MeshStandardMaterial({color:0x22292b,roughness:.62,metalness:.12});
  const headlamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.22,.13,.07),headlampMat,count*2);
  const taillamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.25,.15,.07),taillampMat,count*2);
  const frontBumpers=new THREE.InstancedMesh(new THREE.BoxGeometry(1.45,.16,.12),bumperMat,count);
  const rearBumpers=new THREE.InstancedMesh(new THREE.BoxGeometry(1.45,.16,.12),bumperMat,count);
  const mirrors=new THREE.InstancedMesh(new THREE.BoxGeometry(.16,.12,.28),bumperMat,count*2);
  for(const mesh of [body,cabin,wheels,headlamps,taillamps,frontBumpers,rearBumpers,mirrors])mesh.frustumCulled=false;
  const colors=[0xe5e3dc,0x26343b,0x9a3028,0xb6b9b5,0x273f58,0xd1b16d,0x477451];
  const cars=[];
  for(let i=0;i<count;i++){
    const direction=i%2===0?1:-1;
    cars.push({progress:(.025+i/count*.88)%1,lane:direction===1?-2.55:2.55,direction,speed:4.2+(i%4)*.65});
    body.setColorAt(i,new THREE.Color(colors[i%colors.length]));
  }
  const dummy=new THREE.Object3D();
  function update(dt){
    const length=curve.getLength();
    cars.forEach((car,i)=>{
      car.progress=(car.progress+car.direction*car.speed*dt/length+1)%1;
      const p=curve.getPointAt(car.progress),tan=curve.getTangentAt(car.progress).normalize();
      const side=new THREE.Vector3(-tan.z,0,tan.x),yaw=Math.atan2(tan.x,tan.z)+(car.direction<0?Math.PI:0);
      const center=p.clone().addScaledVector(side,car.lane);
      dummy.position.set(center.x,.58,center.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();body.setMatrixAt(i,dummy.matrix);
      dummy.position.set(center.x,1.16,center.z-.12);dummy.scale.set(1,1,1);dummy.updateMatrix();cabin.setMatrixAt(i,dummy.matrix);
      // Front/rear bumpers, paired lamps and mirrors make traffic read as cars rather than boxes.
      const front=new THREE.Vector3(0,.50,1.78).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
      const rear=new THREE.Vector3(0,.50,-1.78).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
      dummy.position.set(center.x+front.x,.50,center.z+front.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();frontBumpers.setMatrixAt(i,dummy.matrix);
      dummy.position.set(center.x+rear.x,.50,center.z+rear.z);dummy.updateMatrix();rearBumpers.setMatrixAt(i,dummy.matrix);
      for(let sideIndex=0;sideIndex<2;sideIndex++){
        const side=sideIndex===0?-1:1;
        const hf=new THREE.Vector3(side*.62,.63,1.72).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
        const tr=new THREE.Vector3(side*.62,.63,-1.72).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
        dummy.position.set(center.x+hf.x,hf.y,center.z+hf.z);dummy.updateMatrix();headlamps.setMatrixAt(i*2+sideIndex,dummy.matrix);
        dummy.position.set(center.x+tr.x,tr.y,center.z+tr.z);dummy.updateMatrix();taillamps.setMatrixAt(i*2+sideIndex,dummy.matrix);
        const mirror=new THREE.Vector3(side*.78,1.37,.82).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
        dummy.position.set(center.x+mirror.x,mirror.y,center.z+mirror.z);dummy.scale.set(1,1,1);dummy.updateMatrix();mirrors.setMatrixAt(i*2+sideIndex,dummy.matrix);
      }
      let w=0;
      for(const x of [-.88,.88])for(const z of [-1.18,1.18]){
        const local=new THREE.Vector3(x,.31,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
        dummy.position.set(center.x+local.x,local.y,center.z+local.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();wheels.setMatrixAt(i*4+w++,dummy.matrix);
      }
    });
    for(const mesh of [body,cabin,wheels,headlamps,taillamps,frontBumpers,rearBumpers,mirrors])mesh.instanceMatrix.needsUpdate=true;
  }
  scene.add(body,cabin,wheels,headlamps,taillamps,frontBumpers,rearBumpers,mirrors);
  update(0);
  return {update};
}
