import * as THREE from "three";

export const terrainHeight=(x,z)=>{
  const broad=2.4*Math.sin(x*.018+z*.006)+3.8*Math.sin(z*.012)+1.5*Math.cos(x*.035-z*.01);
  const fine=0.72*Math.sin(x*.071+z*.043)*Math.cos(z*.058-x*.019)+0.38*Math.sin(x*.13+z*.11);
  const ridge=1.1*Math.pow(Math.abs(Math.sin(x*.009+z*.004)),3);
  const peak=(cx,cz,rx,rz,h)=>h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
  return broad+fine+ridge+peak(-230,-360,145,190,27)+peak(230,-510,175,210,34)+peak(-420,-650,190,170,43)+peak(410,-220,160,180,25);
};

function organicPineLayer(radius,height,seed){
  const geometry=new THREE.ConeGeometry(radius,height,9,3);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const wobble=1+.075*Math.sin(seed+i*1.73)+.035*Math.cos(i*2.41);
    p.setXYZ(i,x*wobble,y,z*wobble);
  }
  p.needsUpdate=true;geometry.computeVertexNormals();return geometry;
}

function makeTerrainTexture(){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext("2d"),img=ctx.createImageData(512,512);
  let seed=81273;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const i=(y*512+x)*4,n=(rand()-.5)*30,patch=Math.sin(x*.035)*4+Math.cos(y*.027)*5;
    img.data[i]=Math.max(0,Math.min(255,104+n+patch));
    img.data[i+1]=Math.max(0,Math.min(255,125+n+patch));
    img.data[i+2]=Math.max(0,Math.min(255,79+n*.65));
    img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  // Fine grass blades and scattered earth flecks.
  for(let i=0;i<5200;i++){
    const x=rand()*512,y=rand()*512;
    ctx.strokeStyle=rand()>.5?"rgba(39,75,42,.22)":"rgba(211,194,143,.18)";
    ctx.lineWidth=.5+rand();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*3,y-1-rand()*4);ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(9,9);texture.anisotropy=4;
  return texture;
}

export function buildMountain(scene,roadCurve=null,roadWidth=8.5){
  const nearRoad=(x,z,clearance=roadWidth*.5+3)=>{
    if(!roadCurve)return false;
    let min=Infinity;
    for(let j=0;j<=120;j++){const p=roadCurve.getPointAt(j/120),dx=x-p.x,dz=z-p.z,d=dx*dx+dz*dz;if(d<min)min=d;}
    return min<clearance*clearance;
  };
  const size=1500,div=220,g=new THREE.PlaneGeometry(size,size,div,div),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setZ(i,terrainHeight(x,z));}
  g.rotateX(-Math.PI/2);g.computeVertexNormals();
  const terrainMat=new THREE.MeshStandardMaterial({map:makeTerrainTexture(),color:0xd4dfc9,roughness:1});
  const terrain=new THREE.Mesh(g,terrainMat);terrain.position.y=-.05;terrain.receiveShadow=true;scene.add(terrain);

  // Layered pine silhouettes create fuller forest crowns without adding many draw calls.
  const trunkMat=new THREE.MeshStandardMaterial({color:0x604a35});
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.15,.24,2.9,7),trunkMat,672);
  const foliage=[
    new THREE.InstancedMesh(organicPineLayer(1.7,3.1,2),new THREE.MeshStandardMaterial({color:0x315f3c,roughness:1}),672),
    new THREE.InstancedMesh(organicPineLayer(1.42,2.8,5),new THREE.MeshStandardMaterial({color:0x3d7044,roughness:1}),672),
    new THREE.InstancedMesh(organicPineLayer(1.12,2.4,8),new THREE.MeshStandardMaterial({color:0x477b4b,roughness:1}),672)
  ];
  const o=new THREE.Object3D();let n=0;
  for(let x=-350;x<=350;x+=25)for(let z=-650;z<=-30;z+=26){
    if(Math.abs(x)<17)continue;
    const xx=x+Math.sin(z*.04)*9;if(nearRoad(xx,z))continue;
    const yy=terrainHeight(xx,z),scale=.78+(n%6)*.07;
    o.position.set(xx,yy+1.45,z);o.scale.set(scale,scale,scale);o.rotation.set(0,(n%7)*.17,0);o.updateMatrix();trunks.setMatrixAt(n,o.matrix);
    const layerY=[yy+2.55,yy+3.8,yy+4.95],layerScale=[scale,scale*.82,scale*.66];
    for(let layer=0;layer<3;layer++){
      o.position.set(xx,layerY[layer],z);o.scale.set(layerScale[layer],layerScale[layer],layerScale[layer]);o.updateMatrix();foliage[layer].setMatrixAt(n,o.matrix);
    }
    n++;
  }
  trunks.count=n;trunks.instanceMatrix.needsUpdate=true;trunks.computeBoundingSphere();scene.add(trunks);
  foliage.forEach(mesh=>{mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});

  // Broadleaf trees break up the pine silhouettes and make the mountain forest feel less uniform.
  const broadTrunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.3,3.8,7),new THREE.MeshStandardMaterial({color:0x66503a}),150);
  const broadCrowns=[
    new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,6),new THREE.MeshStandardMaterial({color:0x456e43,roughness:1}),300),
    new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,6),new THREE.MeshStandardMaterial({color:0x5b804a,roughness:1}),300)
  ];
  const broadCounts=[0,0];let broadN=0;
  for(let i=0;i<150;i++){
    const side=i%2===0?-1:1,x=side*(95+(i*37%245)),z=-35-(i*4.1%590);if(nearRoad(x,z,roadWidth*.5+5))continue;
    const y=terrainHeight(x,z),scale=.8+(i%5)*.12;
    o.position.set(x,y+1.9,z);o.scale.set(scale,scale,scale);o.rotation.set(0,(i%9)*.31,0);o.updateMatrix();broadTrunks.setMatrixAt(broadN++,o.matrix);
    for(let k=0;k<2;k++){
      const ox=(k===0?-.55:.58)*scale,oy=(k===0?3.55:3.95)*scale,oz=(k===0?.1:-.18)*scale;
      o.position.set(x+ox,y+oy,z+oz);o.scale.set(scale*(k===0?1.25:1.05),scale*(k===0?1.05:1.2),scale*(k===0?1.12:1.0));o.updateMatrix();
      broadCrowns[k].setMatrixAt(broadCounts[k]++,o.matrix);
    }
  }
  broadTrunks.instanceMatrix.needsUpdate=true;broadTrunks.computeBoundingSphere();scene.add(broadTrunks);
  broadCrowns.forEach((mesh,i)=>{mesh.count=broadCounts[i];mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});

  // Natural rock clusters at the forest edge.
  const rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0x77796e,roughness:1}),180);
  for(let i=0;i<180;i++){
    const wave=Math.sin(i*12.9898),x=Math.sign(wave)*(130+Math.abs(wave)*160),z=-25-(i*3.45%620);if(nearRoad(x,z,roadWidth*.5+4))continue;
    const y=terrainHeight(x,z);
    o.position.set(x,y+.25,z);o.rotation.set(i*.13,i*.41,i*.08);
    o.scale.set(.45+(i%4)*.18,.3+(i%3)*.12,.4+(i%5)*.13);o.updateMatrix();rocks.setMatrixAt(i,o.matrix);
  }
  rocks.instanceMatrix.needsUpdate=true;rocks.computeBoundingSphere();scene.add(rocks);
}
