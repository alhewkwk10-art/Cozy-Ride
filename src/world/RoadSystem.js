import * as THREE from "three";

function ribbon(curve,width,material,yOffset=0,segments=420,lateralOffset=0){
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPointAt(t),tangent=curve.getTangentAt(t).normalize();
    const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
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
  const asphalt=new THREE.MeshStandardMaterial({color:0x343a3b,roughness:.96});
  const white=new THREE.MeshStandardMaterial({color:0xf4f1e6,roughness:.82});
  const yellow=new THREE.MeshStandardMaterial({color:0xf0c447,roughness:.82});
  const curb=new THREE.MeshStandardMaterial({color:0xaeb0a9,roughness:.94});
  const sidewalk=new THREE.MeshStandardMaterial({color:0xc9c8bd,roughness:1});
  const width=options.width??12.5,segments=options.segments??420;
  scene.add(ribbon(curve,width,asphalt,.035,segments));
  for(const side of [-1,1]){
    scene.add(ribbon(curve,.28,curb,.10,segments,side*(width*.5+.18)));
    scene.add(ribbon(curve,2.7,sidewalk,.075,segments,side*(width*.5+1.75)));
    scene.add(ribbon(curve,.15,white,.075,segments,side*(width*.5-.55)));
  }
  // Highly visible double-yellow centre lines for the BSD boulevard and mountain route.
  scene.add(ribbon(curve,.13,yellow,.078,segments,-.16));
  scene.add(ribbon(curve,.13,yellow,.078,segments,.16));
  return curve;
}
