import{U}from"./site-v65fdkjt.js";import{Q,X}from"./site-51rgdk5z.js";import{m}from"./site-p0bp2nz0.js";var e="KHR_texture_transform";class cA{constructor(s){this.name=e,this._loader=s,this.enabled=this._loader.isExtensionUsed(e)}dispose(){this._loader=null}loadTextureInfoAsync(s,o,i){return U.LoadExtensionAsync(s,o,this.name,async(a,t)=>await this._loader.loadTextureInfoAsync(s,o,(r)=>{if(!(r instanceof m))throw Error(`${a}: Texture type not supported`);if(t.offset)r.uOffset=t.offset[0],r.vOffset=t.offset[1];if(r.uRotationCenter=0,r.vRotationCenter=0,t.rotation)r.wAng=-t.rotation;if(t.scale)r.uScale=t.scale[0],r.vScale=t.scale[1];if(t.texCoord!=null)r.coordinatesIndex=t.texCoord;i(r)}))}}var f=!1;function _y(){if(f)return;f=!0,X(e),Q(e,!0,(s)=>new cA(s))}
export{cA,_y};

//# debugId=A79EE291229940DF64756E2164756E21
//# sourceMappingURL=site-yvem5ncv.js.map
