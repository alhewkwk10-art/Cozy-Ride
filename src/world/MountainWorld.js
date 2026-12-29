import * as THREE from "three";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";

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
  // Road corridor is sampled first so the terrain never rises through the asphalt.
  const roadSamples=[];
  if(roadCurve)for(let j=0;j<=360;j++){
    const q=roadCurve.getPointAt(j/360);roadSamples.push({x:q.x,z:q.z,y:q.y});
  }
  const nearestRoad=(x,z)=>{
    let best=Infinity,roadY=0;
    for(const q of roadSamples){const dx=x-q.x,dz=z-q.z,d=dx*dx+dz*dz;if(d<best){best=d;roadY=q.y;}}
    return {distance:Math.sqrt(best),y:roadY};
  };
  const nearRoad=(x,z,clearance=roadWidth*.5+5)=>!roadSamples.length?false:nearestRoad(x,z).distance<clearance;

  // High-resolution rolling terrain with broad ridges and smaller erosion detail.
  const size=1500,div=440,g=new THREE.PlaneGeometry(size,size,div,div),p=g.attributes.position;
  const roadHalf=roadWidth*.5+1.0,feather=4.2;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i);let y=terrainHeight(x,z);
    if(roadSamples.length){const near=nearestRoad(x,z);if(near.distance<roadHalf+feather){const t=THREE.MathUtils.clamp((near.distance-roadHalf)/feather,0,1),smooth=t*t*(3-2*t);y=(near.y-.5)*(1-smooth)+y*smooth;}}
    p.setZ(i,y);
  }
  g.rotateX(-Math.PI/2);g.computeVertexNormals();

  const loader=new THREE.TextureLoader();
  const ground=loader.load('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/forrest_ground_01/forrest_ground_01_diff_2k.jpg');
  const normal=loader.load('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/forrest_ground_01/forrest_ground_01_nor_gl_2k.jpg');
  const rough=loader.load('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/forrest_ground_01/forrest_ground_01_rough_2k.jpg');
  for(const t of [ground,normal,rough]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(72,72);t.anisotropy=8;}
  ground.colorSpace=THREE.SRGBColorSpace;
  const terrainMat=new THREE.MeshStandardMaterial({map:ground,normalMap:normal,normalScale:new THREE.Vector2(.42,.42),roughnessMap:rough,roughness:1,color:0xe0e2d9});
  const terrain=new THREE.Mesh(g,terrainMat);terrain.position.y=-.08;terrain.receiveShadow=true;scene.add(terrain);

  // Real, textured CC0 pine asset instanced into a varied mountain forest.
  const token=scene.userData.worldToken=(scene.userData.worldToken||0)+1;
  const gltfLoader=new GLTFLoader();
  gltfLoader.load('https://cdn.mint.gg/owned-artifacts/5f06200f17281ac0475fd60fbad5f6baab6b8351a1c314726103f5cf27a1a034',gltf=>{
    if(scene.userData.worldToken!==token||scene.userData.activeWorld!=='mountain')return;
    let source=null;gltf.scene.traverse(o=>{if(!source&&o.isMesh)source=o;});
    if(!source)return;
    const geometry=source.geometry.clone();geometry.computeBoundingBox();
    const b=geometry.boundingBox,c=b.getCenter(new THREE.Vector3());
    geometry.translate(-c.x,-b.min.y,-c.z);
    const material=source.material.clone();
    material.roughness=Math.max(.72,material.roughness??.8);
    const count=190,trees=new THREE.InstancedMesh(geometry,material,count),dummy=new THREE.Object3D();
    let n=0,seed=93217;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    // Dense near-road framing, then looser trees across the slopes for depth.
    for(let i=0;i<900&&n<count;i++){
      const side=rand()<.5?-1:1;
      let x,z;
      if(i<360){const t=.025+rand()*.95,q=roadCurve?.getPointAt(t);if(!q)continue;const tan=roadCurve.getTangentAt(t).normalize();const offset=side*(roadWidth*.5+7+rand()*30);x=q.x-tan.z*offset;z=q.z+tan.x*offset;}
      else{x=(rand()-.5)*850;z=-25-rand()*690;}
      if(nearRoad(x,z,roadWidth*.5+5))continue;
      const y=terrainHeight(x,z),scale=4.6+rand()*3.1;
      dummy.position.set(x,y-.12,z);dummy.rotation.set(0,rand()*Math.PI*2,0);dummy.scale.set(scale*(.82+rand()*.28),scale,scale*(.82+rand()*.28));dummy.updateMatrix();trees.setMatrixAt(n++,dummy.matrix);
    }
    trees.count=n;trees.castShadow=true;trees.receiveShadow=true;trees.instanceMatrix.needsUpdate=true;trees.computeBoundingSphere();
    scene.add(trees);
  },undefined,error=>console.warn('Mountain pine asset failed to load',error));

  // Natural rock outcrops, kept sparse and away from the riding line.
  const rockGeo=new THREE.DodecahedronGeometry(1,1);
  const rockMat=new THREE.MeshStandardMaterial({color:0x77796f,roughness:.96});
  const rocks=new THREE.InstancedMesh(rockGeo,rockMat,110),dummy=new THREE.Object3D();let rn=0,seed=721;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<320&&rn<110;i++){
    const side=rand()<.5?-1:1,x=side*(95+rand()*300),z=-30-rand()*640;if(nearRoad(x,z,roadWidth*.5+7))continue;
    const y=terrainHeight(x,z);dummy.position.set(x,y+.18,z);dummy.rotation.set(rand(),rand()*6,rand());dummy.scale.set(.7+rand()*2,.35+rand()*.75,.6+rand()*1.5);dummy.updateMatrix();rocks.setMatrixAt(rn++,dummy.matrix);
  }
  rocks.count=rn;rocks.castShadow=true;rocks.receiveShadow=true;rocks.instanceMatrix.needsUpdate=true;rocks.computeBoundingSphere();scene.add(rocks);
}
