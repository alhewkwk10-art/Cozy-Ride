import * as THREE from "three";

function ribbon(curve, width, material, yOffset = 0, segments = 420) {
  const positions = [], uvs = [], indices = [];
  for (let i=0;i<=segments;i++) {
    const t=i/segments, p=curve.getPointAt(t), tangent=curve.getTangentAt(t).normalize();
    const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
    for (const sign of [-1,1]) {
      positions.push(p.x+side.x*width*.5*sign,p.y+yOffset,p.z+side.z*width*.5*sign);
      uvs.push(sign===-1?0:1,t*segments/24);
    }
    if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;return mesh;
}

export function buildRoad(scene, points, options={}) {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>p && p.isVector3 ? p.clone() : new THREE.Vector3(...p)),false,"centripetal",.35);
  const asphalt=new THREE.MeshStandardMaterial({color:0x343a3b,roughness:.96});
  const paint=new THREE.MeshStandardMaterial({color:0xf3f0df,roughness:.8});
  const yellow=new THREE.MeshStandardMaterial({color:0xf2c84b,roughness:.8});
  const curb=new THREE.MeshStandardMaterial({color:0xb8b7ae,roughness:.9});
  scene.add(ribbon(curve,options.width??12.5,asphalt,.04));
  // Dashed double-yellow centre divider follows each bend.
  const dashGeo=new THREE.BoxGeometry(.13,.035,5.5);
  for(let i=0;i<90;i++){
    const t=(i+.5)/90,p=curve.getPointAt(t),tan=curve.getTangentAt(t),angle=Math.atan2(tan.x,tan.z);
    for(const offset of [-.13,.13]){
      const dash=new THREE.Mesh(dashGeo,yellow);
      dash.position.set(p.x+Math.cos(angle)*offset,p.y+.105,p.z-Math.sin(angle)*offset);
      dash.rotation.y=angle;scene.add(dash);
    }
  }
  for(const side of [-1,1]){
    const edgeLine=ribbon(curve,.16,paint,.09,options.segments??420);
    edgeLine.position.x=0;edgeLine.position.z=0;
    // Edge strips are placed by offsetting the generated ribbon geometry.
    const pos=edgeLine.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){const t=Math.floor(i/2)/(options.segments??420),tan=curve.getTangentAt(t),sx=-tan.z,sz=tan.x;pos.setX(i,pos.getX(i)+sx*6.05*side);pos.setZ(i,pos.getZ(i)+sz*6.05*side);}
    pos.needsUpdate=true;edgeLine.geometry.computeVertexNormals();scene.add(edgeLine);
    const walk=ribbon(curve,2.6,curb,.02,options.segments??420);
    const wp=walk.geometry.attributes.position;
    for(let i=0;i<wp.count;i++){const t=Math.floor(i/2)/(options.segments??420),tan=curve.getTangentAt(t),sx=-tan.z,sz=tan.x;wp.setX(i,wp.getX(i)+sx*7.45*side);wp.setZ(i,wp.getZ(i)+sz*7.45*side);}
    wp.needsUpdate=true;walk.geometry.computeVertexNormals();scene.add(walk);
  }
  return curve;
}
