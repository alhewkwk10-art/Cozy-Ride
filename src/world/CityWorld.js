import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function makeCityGroundTexture(){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#718b64";ctx.fillRect(0,0,512,512);
  let seed=9271;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<12000;i++){
    const x=rand()*512,y=rand()*512,r=.4+rand()*2.4;
    ctx.fillStyle=rand()>.5?"rgba(37,72,42,.18)":"rgba(207,190,139,.16)";
    ctx.beginPath();ctx.ellipse(x,y,r,r*.65,rand()*3,0,Math.PI*2);ctx.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(12,12);tex.anisotropy=4;return tex;
}

function makeFacade(style){
  const canvas=document.createElement("canvas");canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext("2d");
  const schemes=[
    {wall:"#9eaaa7",glass:"#234956",frame:"#d1d9d2"},
    {wall:"#d1c9b8",glass:"#31545d",frame:"#f0e8d8"},
    {wall:"#b8c8c2",glass:"#244653",frame:"#dce1d8"}
  ];
  const p=schemes[style];ctx.fillStyle=p.wall;ctx.fillRect(0,0,256,512);
  const floors=style===0?12:style===1?7:5,cols=style===0?6:5;
  const top=18,ground=430,fw=256/cols,fh=(ground-top)/floors;
  for(let f=0;f<floors;f++)for(let c=0;c<cols;c++){
    const x=c*fw+7,y=top+f*fh+7,w=fw-14,h=fh-14;
    const grad=ctx.createLinearGradient(x,y,x+w,y+h);
    grad.addColorStop(0,"#89a9a8");grad.addColorStop(.45,p.glass);grad.addColorStop(1,"#172f3b");
    ctx.fillStyle=grad;ctx.fillRect(x,y,w,h);
    // Layered reflections and slim mullions give the glass a more finished architectural feel.
    ctx.fillStyle="rgba(244,249,238,.34)";ctx.fillRect(x+4,y+4,4,h-8);
    ctx.fillStyle="rgba(215,231,222,.16)";ctx.fillRect(x+w*.68,y+3,2,h-6);
    ctx.fillStyle="rgba(7,20,26,.30)";ctx.fillRect(x+w*.5,y,1.5,h);
    ctx.fillStyle="rgba(235,241,230,.13)";ctx.fillRect(x+2,y+h*.72,w-4,2);
    ctx.fillStyle=p.frame;ctx.fillRect(c*fw,top+f*fh,fw,4);
  }
  ctx.fillStyle=style===2?"#315b50":"#526d69";ctx.fillRect(0,ground,256,82);
  if(style===2){
    for(let c=0;c<4;c++){ctx.fillStyle=c%2?"#a36e49":"#e0bd83";ctx.fillRect(c*64+4,ground+8,56,18);}
  }else{
    ctx.fillStyle="#e8e7dc";ctx.font="bold 13px sans-serif";ctx.textAlign="center";
    ctx.fillText(style===0?"OFFICE":"RESIDENCES",128,ground+32);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

function makeHomeFacade(style){
  const canvas=document.createElement("canvas");canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext("2d");
  const walls=["#d9d1bf","#c5d0c9","#d0bfa8"],glass=["#36535a","#294954","#4a5d60"];
  ctx.fillStyle=walls[style];ctx.fillRect(0,0,256,256);
  ctx.fillStyle=style===2?"#536c58":"#eee8d8";ctx.fillRect(0,184,256,72);
  for(let row=0;row<2;row++)for(let col=0;col<3;col++){
    const x=20+col*78,y=28+row*74;
    ctx.fillStyle="#f1e9d8";ctx.fillRect(x-4,y-4,54,48);
    ctx.fillStyle=glass[style];ctx.fillRect(x,y,46,40);
    ctx.fillStyle="rgba(255,255,255,.4)";ctx.fillRect(x+5,y+4,5,32);
    ctx.fillStyle="#6f7770";ctx.fillRect(x-6,y+42,58,5);
  }
  ctx.fillStyle="#544b3d";ctx.fillRect(102,190,48,66);
  if(style===2){
    ctx.fillStyle="#a65e3d";ctx.fillRect(0,176,256,12);
    ctx.fillStyle="#f4d6a3";ctx.font="bold 15px sans-serif";ctx.textAlign="center";ctx.fillText("TOKO",128,168);
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}

export function buildCity(scene,curve){
  let importedSpot=null;
  const assetSpots=[];
  const dummy=new THREE.Object3D();
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshStandardMaterial({map:makeCityGroundTexture(),color:0xd4ddc8,roughness:1}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.16;scene.add(ground);
  const facadeTextures=[0,1,2].map(makeFacade);
  const facadeMaterials=facadeTextures.map((map,i)=>new THREE.MeshStandardMaterial({map,roughness:i===0?.48:.78,metalness:i===0?.12:.02}));
  const sideVec=new THREE.Vector3();
  function roadside(t,side,offset){
    const p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize();
    sideVec.set(-tan.z,0,tan.x).multiplyScalar(side*offset);return new THREE.Vector3(p.x+sideVec.x,0,p.z+sideVec.z);
  }
  // Individually profiled buildings: podiums, recessed upper floors, balconies,
  // roof parapets, vertical fins and rooftop equipment break up the old box silhouettes.
  const wallMats=facadeTextures.map((map,i)=>new THREE.MeshStandardMaterial({map,roughness:i===0?.48:.78,metalness:i===0?.12:.02}));
  const trimMat=new THREE.MeshStandardMaterial({color:0xd7d6c9,roughness:.72});
  const darkTrim=new THREE.MeshStandardMaterial({color:0x465653,roughness:.8});
  const glassMat=new THREE.MeshStandardMaterial({color:0x31525a,metalness:.25,roughness:.28});
  const roofMat=new THREE.MeshStandardMaterial({color:0x737a70,roughness:.95});
  const shopMat=new THREE.MeshStandardMaterial({color:0x354e4b,roughness:.75});
  const addBox=(parent,mat,w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;};
  // Main building masses use a very small architectural edge radius: softer
  // silhouettes without turning the city into toy-like chunky blocks.
  const addBuildingMass=(parent,mat,w,h,d,x,y,z)=>{
    const radius=Math.min(.11,w*.025,h*.025,d*.025);
    const mesh=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,radius),mat);
    mesh.position.set(x,y,z);mesh.castShadow=false;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  for(let i=0;i<46;i++){
    const t=.025+i*.0205,side=i%2===0?1:-1,style=i%3;
    const p=roadside(Math.min(.97,t),side,style===0?28:style===1?24:31);
    const h=style===0?24+(i%4)*3.5:style===1?13+(i%3)*2:9+(i%2)*1.5;
    const w=style===0?15+(i%2)*2:style===1?12:14,d=style===0?17:style===1?14:12;
    const yaw=Math.atan2(curve.getTangentAt(t).x,curve.getTangentAt(t).z);
    const b=new THREE.Group();b.position.set(p.x,0,p.z);b.rotation.y=yaw;scene.add(b);
    const podiumH=style===2?3.4:4.2;
    addBuildingMass(b,style===2?shopMat:wallMats[style],w,podiumH,d,0,podiumH/2,0);
    addBuildingMass(b,wallMats[style],w*.94,h-podiumH,d*.92,0,podiumH+(h-podiumH)/2,0);
    // Floor-by-floor balcony bands on selected residential and office elevations.
    const floors=Math.max(2,Math.floor((h-podiumH)/3.2));
    for(let floor=1;floor<floors;floor++){
      const y=podiumH+floor*3.15;
      if((i+floor)%3!==0){
        addBox(b,trimMat,w*.98,.16,d*.96,0,y,0);
        addBox(b,trimMat,w*.88,.13,.85,0,y+.36,d*.48+.18);
        for(let rail=-1;rail<=1;rail++)addBox(b,darkTrim,.055,.34,.055,rail*w*.28,y+.53,d*.48+.18);
      }
    }
    // Deep vertical fins and a projecting entrance canopy give the facade real depth.
    for(let fin=0;fin<3;fin++){
      const x=(fin-1)*w*.39;
      addBox(b,trimMat,.22,h*.82,.38,x,podiumH+(h-podiumH)*.5,d*.49);
    }
    addBox(b,darkTrim,w*.72,.22,.9,0,podiumH-.18,d*.52);
    // Roof slab, parapet and compact rooftop plant equipment.
    addBox(b,roofMat,w+1,.48,d+1,0,h+.12,0);
    addBox(b,trimMat,w+1,.5,.22,0,h+.55,d*.5);
    addBox(b,trimMat,.22,.5,d+1,-w*.5,h+.55,0);
    addBox(b,trimMat,.22,.5,d+1,w*.5,h+.55,0);
    addBox(b,darkTrim,w*.24,.85,d*.22,w*.22,h+.78,-d*.18);
    if(style===0){addBox(b,roofMat,w*.2,.65,d*.18,-w*.22,h+.68,-d*.18);}
    // Ground-floor glazing and columns, visible from the boulevard.
    for(let bay=0;bay<4;bay++){
      const x=(bay-1.5)*w*.21;
      addBox(b,glassMat,w*.17,podiumH*.55,.09,x,podiumH*.48,d*.505);
      addBox(b,trimMat,.12,podiumH*.62,.16,x-w*.095,podiumH*.48,d*.52);
    }
    if(i===0)importedSpot={x:p.x,z:p.z,yaw,height:h};
    // Keep the procedural building as a fallback, then replace selected plots
    // with textured, CC0 GLB architecture once the models finish loading.
    if([4,10,16,22,28,34,40].includes(i))assetSpots.push({x:p.x,z:p.z,yaw,height:h,fallback:b,variant:assetSpots.length%2});
  }
  // A second, lower row of homes and shopfronts adds depth behind the main boulevard buildings.
  const lowGeo=new THREE.BoxGeometry(1,1,1),lowMat=[0,1,2].map(i=>new THREE.MeshStandardMaterial({map:makeHomeFacade(i),roughness:.86}));
  const homes=[[],[],[]];
  for(let i=0;i<38;i++){
    const t=.03+i*.024,side=i%2===0?-1:1,style=i%3,p=roadside(Math.min(.96,t),side,style===2?39:36);
    dummy.position.set(p.x,3.8+(style===2?1:0),p.z);dummy.rotation.y=Math.atan2(curve.getTangentAt(t).x,curve.getTangentAt(t).z);
    dummy.scale.set(style===2?12:9,style===2?8:7,style===2?10:8);dummy.updateMatrix();homes[style].push(dummy.matrix.clone());
  }
  homes.forEach((items,i)=>{const mesh=new THREE.InstancedMesh(lowGeo,lowMat[i],items.length);items.forEach((m,n)=>mesh.setMatrixAt(n,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});
  // Tropical broadleaf trees with branching trunks and irregular multi-lobed crowns.
  // Each crown is assembled from offset leaf masses rather than a single sphere.
  const bark=new THREE.MeshStandardMaterial({color:0x594633,roughness:1});
  const leafMats=[0x315b3c,0x3d7045,0x4d7d4b,0x638b50].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
  const trunkGeo=new THREE.CylinderGeometry(.12,.27,4.4,7);
  const branchGeo=new THREE.CylinderGeometry(.055,.12,2.25,6);
  const trunks=new THREE.InstancedMesh(trunkGeo,bark,90);
  const branches=new THREE.InstancedMesh(branchGeo,bark,180);
  const crownGeo=new THREE.IcosahedronGeometry(1,1);
  const crowns=leafMats.map(m=>new THREE.InstancedMesh(crownGeo,m,270));
  const crownCount=[0,0,0,0];let treeCount=0,branchCount=0;
  const orientBetween=(obj,a,b)=>{const dir=new THREE.Vector3().subVectors(b,a);obj.position.copy(a).add(b).multiplyScalar(.5);obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());obj.scale.set(1,dir.length()/2,1);obj.updateMatrix();};
  for(let i=0;i<45;i++)for(const side of [-1,1]){
    const t=Math.min(.98,.018+i*.013),p=roadside(t,side,13.6+(i%3)*.4);
    const base=new THREE.Vector3(p.x,.05,p.z),height=5.1+(i%5)*.42;
    dummy.position.set(p.x,height*.43,p.z);dummy.rotation.set(0,(i%7)*.4,0);dummy.scale.set(1,height/4.4,1);dummy.updateMatrix();trunks.setMatrixAt(treeCount,dummy.matrix);
    for(let limb=0;limb<2;limb++){
      const ang=(i*1.7+limb*Math.PI),from=new THREE.Vector3(p.x,height*.52,p.z);
      const to=new THREE.Vector3(p.x+Math.cos(ang)*1.65,height*.88,p.z+Math.sin(ang)*1.65);
      orientBetween(dummy,from,to);branches.setMatrixAt(branchCount++,dummy.matrix);
    }
    // Asymmetric canopy: several overlapping, differently sized leaf clusters.
    for(let k=0;k<6;k++){
      const ang=k*2.399+(i%9)*.23,rad=.45+(k%3)*.43;
      const x=p.x+Math.cos(ang)*rad,z=p.z+Math.sin(ang)*rad;
      dummy.position.set(x,height+(k%2)*.42,z);
      dummy.rotation.set((k%3)*.24,(i+k)*.41,(k%4)*.17);
      dummy.scale.set(1.05+(k%3)*.2,.8+(k%2)*.28,.95+(k%4)*.12);
      dummy.updateMatrix();const bucket=(i+k)%4;crowns[bucket].setMatrixAt(crownCount[bucket]++,dummy.matrix);
    }
    treeCount++;
  }
  trunks.count=treeCount;trunks.instanceMatrix.needsUpdate=true;trunks.computeBoundingSphere();scene.add(trunks);
  branches.count=branchCount;branches.instanceMatrix.needsUpdate=true;branches.computeBoundingSphere();scene.add(branches);
  crowns.forEach((mesh,i)=>{mesh.count=crownCount[i];mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});
  // Modern LED streetlights on both sides.
  const lampMetal=new THREE.MeshStandardMaterial({color:0x35423f,roughness:.5});
  const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.11,6.2,8),lampMetal,36);
  const heads=new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.14,1.0),new THREE.MeshStandardMaterial({color:0xffefc5,emissive:0x332710}),36);
  for(let i=0;i<18;i++)for(const side of [-1,1]){
    const t=.025+i*.053,p=roadside(Math.min(.98,t),side,10.8),yaw=Math.atan2(curve.getTangentAt(t).x,curve.getTangentAt(t).z);
    dummy.position.set(p.x,3.1,p.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();poles.setMatrixAt(i*2+(side>0?1:0),dummy.matrix);
    dummy.position.set(p.x-side*.25,6.22,p.z);dummy.scale.set(1,1,1);dummy.updateMatrix();heads.setMatrixAt(i*2+(side>0?1:0),dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;scene.add(poles,heads);
  // Moving traffic is handled by the world manager; here place lightweight parked vehicles for street life.
  const parkedBody=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.75,1),new THREE.MeshStandardMaterial({color:0x687b82,roughness:.45}),8);
  const parkedCabin=new THREE.InstancedMesh(new THREE.BoxGeometry(.82,.55,.48),new THREE.MeshStandardMaterial({color:0x31505a,roughness:.3}),8);
  for(let i=0;i<8;i++){
    const t=.06+i*.115,side=i%2===0?1:-1,p=roadside(t,side,11.4),yaw=Math.atan2(curve.getTangentAt(t).x,curve.getTangentAt(t).z);
    dummy.position.set(p.x,.58,p.z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1.75,1,3.6);dummy.updateMatrix();parkedBody.setMatrixAt(i,dummy.matrix);
    dummy.position.set(p.x,1.18,p.z-.1);dummy.scale.set(1.4,1,1.7);dummy.updateMatrix();parkedCabin.setMatrixAt(i,dummy.matrix);
  }
  parkedBody.instanceMatrix.needsUpdate=true;parkedCabin.instanceMatrix.needsUpdate=true;scene.add(parkedBody,parkedCabin);
  // Low hedges and planted medians soften the hard edges of the boulevard.
  const hedgeMat=[0x426d43,0x557b48].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
  const hedges=hedgeMat.map(m=>new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.1,1),m,90));
  const hedgeCounts=[0,0];
  for(let i=0;i<45;i++)for(const side of [-1,1]){
    const t=Math.min(.98,.035+i*.0205),p=roadside(t,side,8.9);
    dummy.position.set(p.x,.62,p.z);dummy.scale.set(1.45,.58,.8);dummy.rotation.set(0,(i%4)*.3,0);dummy.updateMatrix();
    hedges[i%2].setMatrixAt(hedgeCounts[i%2]++,dummy.matrix);
  }
  hedges.forEach((mesh,i)=>{mesh.count=hedgeCounts[i];mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);});
  // Compact roadside signboards and bus-stop markers for a more lived-in city feel.
  const signPosts=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.06,2.2,6),lampMetal,12);
  const signBoards=new THREE.InstancedMesh(new THREE.BoxGeometry(1.25,.62,.09),new THREE.MeshStandardMaterial({color:0x28634c,roughness:.75}),12);
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    const t=.09+i*.145,p=roadside(Math.min(.97,t),side,9.4),idx=i*2+(side>0?1:0);
    dummy.position.set(p.x,1.1,p.z);dummy.rotation.set(0,Math.atan2(curve.getTangentAt(t).x,curve.getTangentAt(t).z),0);dummy.scale.set(1,1,1);dummy.updateMatrix();signPosts.setMatrixAt(idx,dummy.matrix);
    dummy.position.set(p.x,2.05,p.z);dummy.scale.set(1,1,1);dummy.updateMatrix();signBoards.setMatrixAt(idx,dummy.matrix);
  }
  signPosts.instanceMatrix.needsUpdate=true;signBoards.instanceMatrix.needsUpdate=true;scene.add(signPosts,signBoards);
  // Replace one procedural tower with the detailed, licensed Sketchfab office model.
  if(importedSpot){
    const loader=new GLTFLoader();
    loader.load("./assets/models/modern_office_building.glb",gltf=>{
      if(scene.userData.activeWorld!=="bsd")return;
      const model=gltf.scene;model.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      if(!Number.isFinite(size.y)||size.y<.01)return;
      const scale=importedSpot.height/size.y,holder=new THREE.Group();
      holder.position.set(importedSpot.x,0,importedSpot.z);holder.rotation.y=importedSpot.yaw;
      model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
      model.traverse(obj=>{if(obj.isMesh){obj.castShadow=false;obj.receiveShadow=false;obj.frustumCulled=true;}});
      holder.add(model);scene.add(holder);
    },undefined,error=>console.warn("Detailed BSD building model could not be loaded.",error));
  }
  if(assetSpots.length){
    const loader=new GLTFLoader();
    const urls=[
      "https://mint.gg/free-3d-models/download/modern-commercial-building.glb",
      "https://mint.gg/free-3d-models/download/realistic-city-building.glb"
    ];
    Promise.all(urls.map(url=>loader.loadAsync(url))).then(gltfs=>{
      if(scene.userData.activeWorld!=="bsd")return;
      const sources=gltfs.map(g=>g.scene);
      assetSpots.forEach((spot,index)=>{
        const model=sources[spot.variant].clone(true);
        model.updateMatrixWorld(true);
        const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
        if(!Number.isFinite(size.y)||size.y<.01)return;
        const scale=spot.height/size.y,holder=new THREE.Group();
        holder.position.set(spot.x,0,spot.z);holder.rotation.y=spot.yaw;
        model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
        model.traverse(obj=>{if(obj.isMesh){obj.castShadow=false;obj.receiveShadow=false;obj.frustumCulled=true;}});
        holder.add(model);scene.add(holder);
        scene.remove(spot.fallback);
        spot.fallback.traverse(obj=>{if(obj.geometry)obj.geometry.dispose();});
      });
    }).catch(error=>console.warn("CC0 detailed city buildings unavailable; procedural buildings remain as fallback.",error));
  }
}
