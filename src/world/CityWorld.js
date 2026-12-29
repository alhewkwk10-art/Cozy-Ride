import * as THREE from "three";

function facadeTexture(seed=1) {
  const c=document.createElement("canvas");c.width=256;c.height=512;const x=c.getContext("2d");
  const palettes=["#87999a","#b5b3a8","#9baba8","#c1b9a7","#6f858b"];x.fillStyle=palettes[seed%palettes.length];x.fillRect(0,0,256,512);
  x.fillStyle="#35494e";for(let y=18;y<490;y+=42)for(let a=14;a<246;a+=38){x.fillRect(a,y,25,27);x.fillStyle="#d9d5bd";x.fillRect(a-2,y+28,29,3);x.fillStyle="#35494e";}
  x.fillStyle="rgba(255,255,255,.12)";for(let i=0;i<9;i++)x.fillRect(i*30,0,2,512);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function buildCity(scene) {
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshStandardMaterial({color:0x78936e,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;scene.add(ground);
  const palettes=[0x8d9a9a,0xc2b9a5,0x7d9294,0xb4b1a5,0x8c9b88];
  for(let side of [-1,1]){
    for(let i=0;i<19;i++){
      const z=-35-i*29,offset=side*(19+(i%3)*8),h=9+(i*17%38),w=11+(i%4)*3,d=13+(i%3)*4;
      const g=new THREE.BoxGeometry(w,h,d),m=new THREE.MeshStandardMaterial({color:palettes[i%palettes.length],map:facadeTexture(i),roughness:.82});
      const b=new THREE.Mesh(g,m);b.position.set(offset,h/2-.05,z);b.castShadow=true;b.receiveShadow=true;scene.add(b);
      const base=new THREE.Mesh(new THREE.BoxGeometry(w+1,.8,d+1),new THREE.MeshStandardMaterial({color:0xaaa99f}));base.position.set(offset,.4,z);scene.add(base);
      // Ground-floor glass frontage.
      const glass=new THREE.Mesh(new THREE.BoxGeometry(w*.72,2.4,.12),new THREE.MeshStandardMaterial({color:0x73979a,metalness:.25,roughness:.28}));
      glass.position.set(offset,1.65,z+d/2+.07);scene.add(glass);
    }
  }
  const trunkMat=new THREE.MeshStandardMaterial({color:0x66503a}),leafMat=new THREE.MeshStandardMaterial({color:0x47734d,roughness:1});
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.22,.32,3.1,7),trunkMat,110);
  const crowns=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.05,1),leafMat,110);const dummy=new THREE.Object3D();let n=0;
  for(let side of [-1,1])for(let i=0;i<55;i++){const z=-12-i*10.5,x=side*(10.5+(i%3)*.5);dummy.position.set(x,1.55,z);dummy.scale.set(1,1.25,1);dummy.updateMatrix();trunks.setMatrixAt(n,dummy.matrix);dummy.position.y=4.2;dummy.scale.set(1+(i%3)*.12,1.15,1+(i%2)*.1);dummy.updateMatrix();crowns.setMatrixAt(n,dummy.matrix);n++;}
  scene.add(trunks,crowns);
}
