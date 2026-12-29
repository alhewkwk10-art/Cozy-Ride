import * as THREE from "three";
export const terrainHeight=(x,z)=>2.4*Math.sin(x*.018+z*.006)+3.8*Math.sin(z*.012)+1.5*Math.cos(x*.035-z*.01);
export function buildMountain(scene) {
  const size=1500,div=180,g=new THREE.PlaneGeometry(size,size,div,div),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setZ(i,terrainHeight(x,z));}
  g.rotateX(-Math.PI/2);g.computeVertexNormals();
  const terrain=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x6e9661,roughness:1}));terrain.position.y=-.05;terrain.receiveShadow=true;scene.add(terrain);
  const trunkMat=new THREE.MeshStandardMaterial({color:0x604a35}),leafMat=new THREE.MeshStandardMaterial({color:0x315f3c,roughness:1});
  const count=600,trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.24,2.8,6),trunkMat,count),crowns=new THREE.InstancedMesh(new THREE.ConeGeometry(1.65,5.2,7),leafMat,count),o=new THREE.Object3D();let n=0;
  for(let x=-250;x<=250;x+=20)for(let z=-650;z<=-30;z+=26){if(Math.abs(x)<17)continue;const xx=x+Math.sin(z*.04)*9,yy=terrainHeight(xx,z);o.position.set(xx,yy+1.4,z);o.scale.setScalar(.8+(n%5)*.09);o.updateMatrix();trunks.setMatrixAt(n,o.matrix);o.position.y=yy+4;o.scale.setScalar(.8+(n%5)*.09);o.updateMatrix();crowns.setMatrixAt(n,o.matrix);n++;}
  trunks.count=n;crowns.count=n;scene.add(trunks,crowns);
}
