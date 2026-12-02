import{Q,X}from"./site-51rgdk5z.js";var e="KHR_xmp_json_ld";class uA{constructor(t){this.name=e,this.order=100,this._loader=t,this.enabled=this._loader.isExtensionUsed(e)}dispose(){this._loader=null}onLoading(){if(this._loader.rootBabylonMesh===null)return;let t=this._loader.gltf.extensions?.KHR_xmp_json_ld,s=this._loader.gltf.asset?.extensions?.KHR_xmp_json_ld;if(t&&s){let o=+s.packet;if(t.packets&&o<t.packets.length)this._loader.rootBabylonMesh.metadata=this._loader.rootBabylonMesh.metadata||{},this._loader.rootBabylonMesh.metadata.xmp=t.packets[o]}}}var n=!1;function xy(){if(n)return;n=!0,X(e),Q(e,!0,(t)=>new uA(t))}
export{uA,xy};

//# debugId=6636776EE463E5A464756E2164756E21
//# sourceMappingURL=site-93vqy4rw.js.map
