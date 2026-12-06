import{U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";import{m}from"./site-cf2qegww.js";var e="KHR_texture_transform";class uA{constructor(s){this.name=e,this._loader=s,this.enabled=this._loader.isExtensionUsed(e)}dispose(){this._loader=null}loadTextureInfoAsync(s,o,i){return U.LoadExtensionAsync(s,o,this.name,async(a,t)=>await this._loader.loadTextureInfoAsync(s,o,(r)=>{if(!(r instanceof m))throw Error(`${a}: Texture type not supported`);if(t.offset)r.uOffset=t.offset[0],r.vOffset=t.offset[1];if(r.uRotationCenter=0,r.vRotationCenter=0,t.rotation)r.wAng=-t.rotation;if(t.scale)r.uScale=t.scale[0],r.vScale=t.scale[1];if(t.texCoord!=null)r.coordinatesIndex=t.texCoord;i(r)}))}}var f=!1;function by(){if(f)return;f=!0,X(e),Q(e,!0,(s)=>new uA(s))}
export{uA,by};

//# debugId=1EBFF751C6E0477764756E2164756E21
//# sourceMappingURL=site-bxr8nd7y.js.map
