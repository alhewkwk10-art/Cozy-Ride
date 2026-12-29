import * as THREE from "three";

export function createTraffic(scene,curve,count=12){
  const bodyMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.48,metalness:.12});
  const glassMat=new THREE.MeshStandardMaterial({color:0x34535b,roughness:.28,metalness:.18});
  const tireMat=new THREE.MeshStandardMaterial({color:0x171a1b,roughness:.9});
  const body=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.72,1),bodyMat,count);
  const cabin=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.58,1),glassMat,count);
  const wheelGeo=new THREE.CylinderGeometry(.30,.30,.16,10);wheelGeo.rotateZ(Math.PI/2);
  const wheels=new THREE.InstancedMesh(wheelGeo,tireMat,count*4);
  body.frustumCulled=false;cabin.frustumCulled=false;wheels.frustumCulled=false;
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
      dummy.position.set(center.x,.58,center.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1.78,1,3.65);dummy.updateMatrix();body.setMatrixAt(i,dummy.matrix);
      dummy.position.set(center.x,1.16,center.z-.12);dummy.scale.set(1.43,1,1.78);dummy.updateMatrix();cabin.setMatrixAt(i,dummy.matrix);
      let w=0;
      for(const x of [-.88,.88])for(const z of [-1.18,1.18]){
        const local=new THREE.Vector3(x,.31,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
        dummy.position.set(center.x+local.x,local.y,center.z+local.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();wheels.setMatrixAt(i*4+w++,dummy.matrix);
      }
    });
    body.instanceMatrix.needsUpdate=true;cabin.instanceMatrix.needsUpdate=true;wheels.instanceMatrix.needsUpdate=true;
  }
  scene.add(body,cabin,wheels);
  update(0);
  return {update};
}
