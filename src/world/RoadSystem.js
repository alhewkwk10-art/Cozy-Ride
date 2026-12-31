import * as THREE from "three";

function makeAsphaltTexture(){
  const canvas=document.createElement("canvas");canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext("2d"),img=ctx.createImageData(256,256);
  let seed=44291;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<256*256;i++){
    const n=(rand()-.5)*34,v=58+n;
    img.data[i*4]=v;img.data[i*4+1]=v+2;img.data[i*4+2]=v+3;img.data[i*4+3]=255;
  }
  ctx.putImageData(img,0,0);
  for(let i=0;i<2400;i++){
    const x=rand()*256,y=rand()*256;
    ctx.fillStyle=rand()>.5?"rgba(12,16,17,.22)":"rgba(166,169,160,.16)";
    ctx.fillRect(x,y,.6+rand()*1.4,.6+rand()*1.4);
  }
  // Fine aggregate speckle gives the road a less plastic, asphalt-like response.
  for(let i=0;i<900;i++){
    const x=rand()*256,y=rand()*256,r=.35+rand()*1.15;
    ctx.fillStyle=rand()>.5?"rgba(190,194,188,.16)":"rgba(8,10,11,.20)";
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1.25,34);tex.anisotropy=8;
  return tex;
}

function loadTiledPBR(url,repeatX=1.25,repeatY=34,color=false){
  const texture=new THREE.TextureLoader().load(url);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(repeatX,repeatY);
  texture.anisotropy=8;
  if(color)texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function ribbon(curve,width,material,yOffset=0,segments=420,lateralOffset=0){
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPointAt(t),tangent=curve.getTangentAt(t).normalize(),side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
    for(const sign of [-1,1]){
      positions.push(p.x+side.x*(lateralOffset+width*.5*sign),p.y+yOffset,p.z+side.z*(lateralOffset+width*.5*sign));
      uvs.push(sign===-1?0:1,t*segments/24);
    }
    if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;return mesh;
}

export function buildRoad(scene,points,options={}){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>p&&p.isVector3?p.clone():new THREE.Vector3(...p)),false,"centripetal",.35);
  const asphaltTexture=makeAsphaltTexture();
  const asphalt=new THREE.MeshStandardMaterial({map:asphaltTexture,bumpMap:asphaltTexture,bumpScale:.018,color:0xd0d1ce,roughness:.94});
  // CC0 Poly Haven asphalt PBR maps: real aggregate, normal detail and physically based roughness.
  const asphaltDiffuse=loadTiledPBR("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg",1.25,34,true);
  const asphaltNormal=loadTiledPBR("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_nor_gl_1k.jpg",1.25,34);
  const asphaltRough=loadTiledPBR("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_rough_1k.jpg",1.25,34);
  asphalt.map=asphaltDiffuse;asphalt.normalMap=asphaltNormal;asphalt.normalScale.set(.34,.34);asphalt.roughnessMap=asphaltRough;asphalt.bumpMap=null;asphalt.needsUpdate=true;
  const white=new THREE.MeshStandardMaterial({color:0xf4f1e6,roughness:.82});
  const yellow=new THREE.MeshStandardMaterial({color:0xf0c447,roughness:.82});
  const width=options.width??12.5,segments=options.segments??420;
  scene.add(ribbon(curve,width,asphalt,.035,segments));
  if(options.urban!==false){
    const curb=new THREE.MeshStandardMaterial({color:0xaeb0a9,roughness:.94});
    const sidewalkMap=loadTiledPBR("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg",1.6,28,true);
    const sidewalkNormal=loadTiledPBR("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_nor_gl_1k.jpg",1.6,28);
    const sidewalkRough=loadTiledPBR("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_rough_1k.jpg",1.6,28);
    const sidewalk=new THREE.MeshStandardMaterial({map:sidewalkMap,normalMap:sidewalkNormal,normalScale:new THREE.Vector2(.28,.28),roughnessMap:sidewalkRough,color:0xd1d0c7,roughness:1});
    // Painted pedestrian crossings at selected city junctions.
    const crossingMat=new THREE.MeshStandardMaterial({color:0xe9e8df,roughness:.9});
    const crossings=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.025,.48),crossingMat,36),dummy=new THREE.Object3D();
    let crossingN=0;
    for(const t of [.19,.48,.77]){
      const p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize(),yaw=Math.atan2(tan.x,tan.z);
      const side=new THREE.Vector3(-tan.z,0,tan.x);
      for(let stripe=-5;stripe<=5;stripe++){
        if(stripe===0)continue;
        const pos=p.clone().addScaledVector(side,stripe*1.02);
        dummy.position.set(pos.x,.095,pos.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
        crossings.setMatrixAt(crossingN++,dummy.matrix);
      }
    }
    crossings.count=crossingN;crossings.instanceMatrix.needsUpdate=true;crossings.computeBoundingSphere();scene.add(crossings);
    for(const side of [-1,1]){
      scene.add(ribbon(curve,.28,curb,.10,segments,side*(width*.5+.18)));
      scene.add(ribbon(curve,2.7,sidewalk,.075,segments,side*(width*.5+1.75)));
    }
  }else{
    // Mountain-route steel guardrails: two continuous rails with regularly spaced supports.
    const steel=new THREE.MeshStandardMaterial({color:0xb8c0bf,metalness:.58,roughness:.38});
    const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,.82,.14),steel,150),dummy=new THREE.Object3D();
    let n=0;
    for(let s=8;s<curve.getLength();s+=8)for(const side of [-1,1]){
      const t=s/curve.getLength(),p=curve.getPointAt(t),tan=curve.getTangentAt(t),offset=side*(width*.5+.52);
      const nx=-tan.z,nz=tan.x;
      dummy.position.set(p.x+nx*offset,p.y+.43,p.z+nz*offset);
      dummy.rotation.set(0,Math.atan2(tan.x,tan.z),0);dummy.scale.set(1,1,1);dummy.updateMatrix();posts.setMatrixAt(n++,dummy.matrix);
    }
    posts.count=n;posts.instanceMatrix.needsUpdate=true;scene.add(posts);
    for(const side of [-1,1])scene.add(ribbon(curve,.13,steel,.82,segments,side*(width*.5+.52)));
    // Reflective roadside delineator posts help define the mountain bends.
    const delineators=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,.82,.12),new THREE.MeshStandardMaterial({color:0xe7e4d8,roughness:.72}),180);
    const reflectors=new THREE.InstancedMesh(new THREE.BoxGeometry(.14,.18,.035),new THREE.MeshStandardMaterial({color:0xd84c35,emissive:0x24100a}),180);
    let postN=0;
    for(let s=12;s<curve.getLength();s+=14)for(const side of [-1,1]){
      const t=s/curve.getLength(),p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize(),nx=-tan.z,nz=tan.x;
      const x=p.x+nx*side*(width*.5+.78),z=p.z+nz*side*(width*.5+.78),yaw=Math.atan2(tan.x,tan.z);
      dummy.position.set(x,p.y+.42,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();delineators.setMatrixAt(postN,dummy.matrix);
      dummy.position.set(x,p.y+.68,z);dummy.scale.set(1,1,1);dummy.updateMatrix();reflectors.setMatrixAt(postN,dummy.matrix);postN++;
    }
    delineators.count=postN;reflectors.count=postN;delineators.instanceMatrix.needsUpdate=true;reflectors.instanceMatrix.needsUpdate=true;scene.add(delineators,reflectors);

  }
  for(const side of [-1,1])scene.add(ribbon(curve,.15,white,.075,segments,side*(width*.5-.55)));
  scene.add(ribbon(curve,.13,yellow,.078,segments,-.16));
  scene.add(ribbon(curve,.13,yellow,.078,segments,.16));
  return curve;
}
