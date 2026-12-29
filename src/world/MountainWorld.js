import * as THREE from "three";

export const terrainHeight=(x,z)=>{
  const base=2.4*Math.sin(x*.018+z*.006)+3.8*Math.sin(z*.012)+1.5*Math.cos(x*.035-z*.01);
  const peak=(cx,cz,rx,rz,h)=>h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
  return base+peak(-230,-360,145,190,27)+peak(230,-510,175,210,34)+peak(-420,-650,190,170,43)+peak(410,-220,160,180,25);
};

export function buildMountain(scene){
  const size=1500,div=220,g=new THREE.PlaneGeometry(size,size,div,div),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setZ(i,terrainHeight(x,z));}
  g.rotateX(-Math.PI/2);g.computeVertexNormals();
  const terrainMat=new THREE.MeshStandardMaterial({color:0x7c9868,roughness:1});
  const terrain=new THREE.Mesh(g,terrainMat);terrain.position.y=-.05;terrain.receiveShadow=true;scene.add(terrain);

  // Layered pine silhouettes create fuller forest crowns without adding many draw calls.
  const trunkMat=new THREE.MeshStandardMaterial({color:0x604a35});
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.15,.24,2.9,7),trunkMat,672);
  const foliage=[
    new THREE.InstancedMesh(new THREE.ConeGeometry(1.7,3.1,8),new THREE.MeshStandardMaterial({color:0x315f3c,roughness:1}),672),
    new THREE.InstancedMesh(new THREE.ConeGeometry(1.42,2.8,8),new THREE.MeshStandardMaterial({color:0x3d7044,roughness:1}),672),
    new THREE.InstancedMesh(new THREE.ConeGeometry(1.12,2.4,8),new THREE.MeshStandardMaterial({color:0x477b4b,roughness:1}),672)
  ];
  const o=new THREE.Object3D();let n=0;
  for(let x=-350;x<=350;x+=25)for(let z=-650;z<=-30;z+=26){
    if(Math.abs(x)<17)continue;
    const xx=x+Math.sin(z*.04)*9,yy=terrainHeight(xx,z),scale=.78+(n%6)*.07;
    o.position.set(xx,yy+1.45,z);o.scale.set(scale,scale,scale);o.rotation.set(0,(n%7)*.17,0);o.updateMatrix();trunks.setMatrixAt(n,o.matrix);
    const layerY=[yy+2.55,yy+3.8,yy+4.95],layerScale=[scale,scale*.82,scale*.66];
    for(let layer=0;layer<3;layer++){
      o.position.set(xx,layerY[layer],z);o.scale.set(layerScale[layer],layerScale[layer],layerScale[layer]);o.updateMatrix();foliage[layer].setMatrixAt(n,o.matrix);
    }
    n++;
  }
  trunks.count=n;trunks.instanceMatrix.needsUpdate=true;trunks.computeBoundingSphere();scene.add(trunks);
  foliage.forEach(mesh=>{mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});

  // Natural rock clusters at the forest edge.
  const rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0x77796e,roughness:1}),180);
  for(let i=0;i<180;i++){
    const wave=Math.sin(i*12.9898),x=Math.sign(wave)*(130+Math.abs(wave)*160),z=-25-(i*3.45%620),y=terrainHeight(x,z);
    o.position.set(x,y+.25,z);o.rotation.set(i*.13,i*.41,i*.08);
    o.scale.set(.45+(i%4)*.18,.3+(i%3)*.12,.4+(i%5)*.13);o.updateMatrix();rocks.setMatrixAt(i,o.matrix);
  }
  rocks.instanceMatrix.needsUpdate=true;rocks.computeBoundingSphere();scene.add(rocks);
}
