// A single viewpoint for both eyes, independent of the timeline and the projection zoom.
const viewer=V(0,1.04,0),viewRay=V(0,Math.sin(.218),-Math.cos(.218))
const viewMatrix=new T.Matrix4(),lastView=new T.Matrix4()
function sampleViewer(frame){
  const pose=frame?.getViewerPose(renderer.xr.getReferenceSpace())
  if(pose){
    rig.updateWorldMatrix(true,false)
    viewMatrix.fromArray(pose.transform.matrix).premultiply(rig.matrixWorld)
  }else{
    camera.updateWorldMatrix(true,false)
    viewMatrix.copy(camera.matrixWorld)
  }
  if(viewMatrix.equals(lastView))return false
  lastView.copy(viewMatrix)
  viewer.setFromMatrixPosition(viewMatrix)
  viewRay.set(0,0,-1).transformDirection(viewMatrix)
  return true
}

const sideways=V(),eyeOffset=V(),ahead=V(),relative=V()
const parentFrame=new T.Matrix4(),faceRotation=new T.Quaternion(),neckAngles=new T.Euler(0,0,0,'YXZ')
function gazeTarget(neck,target){
  // Aim into the space just ahead of the observer. Preserve a small lateral miss
  // even if the observer centres the mask or looks straight up.
  sideways.subVectors(viewer,neck)
  const reach=Math.min(.96,sideways.length()*.66)
  sideways.set(sideways.z,0,-sideways.x).normalize()
  ahead.copy(viewRay).multiplyScalar(reach)
  const lateral=ahead.dot(sideways)
  const bias=1-ease(Math.abs(lateral),.06,.48)
  ahead.addScaledVector(sideways,.32*bias)
  ahead.y+=.155*bias
  return target.copy(viewer).add(ahead)
}
function watchViewer(p,body,breath){
  const {nodes:b,watcher:w}=p
  if(body){
    b[1].updateWorldMatrix(true,false)
    w.parent.copy(b[1].matrixWorld)
    parentFrame.multiplyMatrices(body,w.parent)
    w.neck.copy(b[2].position).applyMatrix4(parentFrame)
    w.undo.setFromRotationMatrix(parentFrame.extractRotation(parentFrame)).invert()
    w.roll=p.lead?-.055+.015*breath:.087*Math.sin(p.phase)+.023*breath
  }
  gazeTarget(w.neck,w.target)
  w.eye.copy(w.neck);w.eye.y+=.14*p.scale
  const distance=w.neck.distanceTo(viewer)
  const bias=Math.min(1,1.55/Math.max(.1,distance))
  for(let i=0;i<(distance<3?3:2);i++){
    w.axis.subVectors(w.target,w.eye).normalize()
    const yaw=Math.atan2(w.axis.x,w.axis.z)
    const down=-Math.asin(T.MathUtils.clamp(w.axis.y,-1,1))
    neckAngles.set(T.MathUtils.clamp(down*(1-.24*bias),-1.22,1.22),yaw-(.085+.04*viewRay.x)*bias,w.roll)
    faceRotation.setFromEuler(neckAngles)
    eyeOffset.copy(w.offset).applyQuaternion(faceRotation)
    w.eye.copy(w.neck).addScaledVector(eyeOffset,p.scale)
  }
  w.axis.subVectors(w.target,w.eye).normalize()
  relative.copy(w.axis).applyQuaternion(b[2].quaternion.copy(faceRotation).invert())
  w.pupils.setXY(p.index,T.MathUtils.clamp(relative.x*42,-10,10),T.MathUtils.clamp(relative.y*30,-5,5))
  if(p.index===p.group.count-1)w.pupils.needsUpdate=true
  // Remove the baked mask angle and parent transform, keeping the wooden neck pivot.
  b[2].quaternion.copy(w.undo).multiply(faceRotation).multiply(w.inverse)
}
// Instanced puppets share bones. Use each cached torso pose when only the view changes.
function turnHeads(){
  for(const p of actors){
    watchViewer(p)
    const head=p.nodes[2]
    head.updateMatrix()
    parentFrame.multiplyMatrices(p.watcher.parent,head.matrix).multiply(p.skeleton.boneInverses[2])
    parentFrame.toArray(palette.value.image.data,16*(p.id*boneCount+2))
  }
  palette.value.needsUpdate=true
}
