import{J,K}from"./site-b7btn25z.js";var e="KHR_xmp_json_ld";class ZS{constructor(t){this.name=e,this.order=100,this._loader=t,this.enabled=this._loader.isExtensionUsed(e)}dispose(){this._loader=null}onLoading(){if(this._loader.rootBabylonMesh===null)return;let t=this._loader.gltf.extensions?.KHR_xmp_json_ld,o=this._loader.gltf.asset?.extensions?.KHR_xmp_json_ld;if(t&&o){let s=+o.packet;if(t.packets&&s<t.packets.length)this._loader.rootBabylonMesh.metadata=this._loader.rootBabylonMesh.metadata||{},this._loader.rootBabylonMesh.metadata.xmp=t.packets[s]}}}var r=!1;function KS(){if(r)return;r=!0,K(e),J(e,!0,(t)=>new ZS(t))}KS();
export{ZS,KS};

//# debugId=3856B1E705728E1664756E2164756E21
//# sourceMappingURL=site-d0bhms9d.js.map
