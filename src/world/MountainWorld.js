import * as THREE from "three";

export const terrainHeight=(x,z)=>{
  const broad=3.6*Math.sin(x*.010+z*.004)+5.2*Math.sin(z*.008)+2.2*Math.cos(x*.019-z*.006);
  const fine=1.15*Math.sin(x*.043+z*.031)*Math.cos(z*.037-x*.017)+.62*Math.sin(x*.091+z*.073);
  const micro=.22*Math.sin(x*.23+z*.19)*Math.cos(z*.17-x*.11);
  const ridgeLine=Math.sin(x*.0065+z*.0028+1.2);
  const ridge=4.2*Math.pow(Math.max(0,Math.abs(ridgeLine)-.58),2)*3.0;
  const peak=(cx,cz,rx,rz,h)=>h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
  return broad+fine+micro+ridge+peak(-230,-360,145,190,35)+peak(230,-510,175,210,43)+peak(-420,-650,190,170,54)+peak(410,-220,160,180,32);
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
    const i=(y*512+x)*4,n=(rand()-.5)*34,patch=Math.sin(x*.021+y*.013)*9+Math.cos(y*.031-x*.009)*7;
    const soil=rand()>.94?14:0;
    img.data[i]=Math.max(0,Math.min(255,91+n+patch+soil));
    img.data[i+1]=Math.max(0,Math.min(255,111+n+patch));
    img.data[i+2]=Math.max(0,Math.min(255,68+n*.7+patch*.42));
    img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  // Fine grass blades and scattered earth flecks.
  for(let i=0;i<10500;i++){
    const x=rand()*512,y=rand()*512;
    ctx.strokeStyle=rand()>.5?"rgba(39,75,42,.22)":"rgba(211,194,143,.18)";
    ctx.lineWidth=.5+rand();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*3,y-1-rand()*4);ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(13,13);texture.anisotropy=8;
  return texture;
}

export function buildMountain(scene,roadCurve=null,roadWidth=8.5){
  // Keep the terrain safely below the asphalt along the full road corridor.
  const roadSamples=[];
  if(roadCurve)for(let j=0;j<=240;j++){
    const q=roadCurve.getPointAt(j/240);
    roadSamples.push({x:q.x,z:q.z,y:q.y});
  }
  const nearestRoad=(x,z)=>{
    let best=Infinity,roadY=0;
    for(const q of roadSamples){
      const dx=x-q.x,dz=z-q.z,d=dx*dx+dz*dz;
      if(d<best){best=d;roadY=q.y;}
    }
    return {distance:Math.sqrt(best),y:roadY};
  };
  const nearRoad=(x,z,clearance=roadWidth*.5+3)=>{
    if(!roadSamples.length)return false;
    return nearestRoad(x,z).distance<clearance;
  };
  const size=1500,div=260,g=new THREE.PlaneGeometry(size,size,div,div),p=g.attributes.position;
  const roadHalf=roadWidth*.5+.9,feather=3.2;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i);
    let y=terrainHeight(x,z);
    if(roadSamples.length){
      const near=nearestRoad(x,z);
      if(near.distance<roadHalf+feather){
        const t=THREE.MathUtils.clamp((near.distance-roadHalf)/feather,0,1);
        const smooth=t*t*(3-2*t);
        y=(near.y-.48)*(1-smooth)+y*smooth;
      }
    }
    p.setZ(i,y);
  }
  g.rotateX(-Math.PI/2);g.computeVertexNormals();
  const terrainTexture=makeTerrainTexture();
  const terrainMat=new THREE.MeshStandardMaterial({map:terrainTexture,bumpMap:terrainTexture,bumpScale:.16,color:0xe0e5d8,roughness:1});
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
  trunks.count=n;trunks.castShadow=true;trunks.instanceMatrix.needsUpdate=true;trunks.computeBoundingSphere();scene.add(trunks);
  foliage.forEach(mesh=>{mesh.count=n;mesh.castShadow=true;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});

  // Irregular mountain broadleaf trees: five overlapping canopy lobes per tree,
  // with varied offsets and proportions instead of paired perfect spheres.
  const broadTrunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.31,4.2,7),new THREE.MeshStandardMaterial({color:0x5b4734}),150);
  const broadLeafMats=[0x355f3d,0x477346,0x58834a].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
  const broadCrowns=broadLeafMats.map(m=>new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),m,750));
  const broadCounts=[0,0,0];let broadN=0;
  for(let i=0;i<150;i++){
    const side=i%2===0?-1:1,x=side*(95+(i*37%245)),z=-35-(i*4.1%590);if(nearRoad(x,z,roadWidth*.5+5))continue;
    const y=terrainHeight(x,z),scale=.8+(i%5)*.12;
    o.position.set(x,y+2.05,z);o.scale.set(scale,scale,scale);o.rotation.set(0,(i%9)*.31,0);o.updateMatrix();broadTrunks.setMatrixAt(broadN++,o.matrix);
    for(let k=0;k<5;k++){
      const angle=k*2.399+(i%7)*.27,rad=k===0?0:1.0*scale;
      o.position.set(x+Math.cos(angle)*rad,y+(3.25+(k%3)*.48)*scale,z+Math.sin(angle)*rad);
      o.rotation.set((k%3)*.2,(i+k)*.37,(k%4)*.16);
      o.scale.set(scale*(.95+(k%2)*.25),scale*(.82+(k%3)*.16),scale*(.9+(k%2)*.2));o.updateMatrix();
      broadCrowns[(i+k)%3].setMatrixAt(broadCounts[(i+k)%3]++,o.matrix);
    }
  }
  broadTrunks.count=broadN;broadTrunks.castShadow=true;broadTrunks.instanceMatrix.needsUpdate=true;broadTrunks.computeBoundingSphere();scene.add(broadTrunks);
  broadCrowns.forEach((mesh,i)=>{mesh.count=broadCounts[i];mesh.castShadow=true;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});
  // Natural rock clusters at the forest edge.
  const rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0x77796e,roughness:1}),180);
  for(let i=0;i<180;i++){
    const wave=Math.sin(i*12.9898),x=Math.sign(wave)*(130+Math.abs(wave)*160),z=-25-(i*3.45%620);if(nearRoad(x,z,roadWidth*.5+4))continue;
    const y=terrainHeight(x,z);
    o.position.set(x,y+.25,z);o.rotation.set(i*.13,i*.41,i*.08);
    o.scale.set(.45+(i%4)*.18,.3+(i%3)*.12,.4+(i%5)*.13);o.updateMatrix();rocks.setMatrixAt(i,o.matrix);
  }
  rocks.castShadow=true;rocks.instanceMatrix.needsUpdate=true;rocks.computeBoundingSphere();scene.add(rocks);
}
