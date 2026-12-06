import{le,U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";var r="KHR_texture_basisu";class cA{constructor(e){this.name=r,this._loader=e,this.enabled=e.isExtensionUsed(r)}dispose(){this._loader=null}_loadTextureAsync(e,s,n){return U.LoadExtensionAsync(e,s,this.name,async(a,o)=>{let i=s.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,s.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,o.source);return await this._loader._createTextureAsync(e,i,l,(u)=>{n(u)},s._textureInfo.nonColorData?{useRGBAIfASTCBC7NotAvailableWhenUASTC:!0}:void 0,!s._textureInfo.nonColorData,s)})}}var t=!1;function xy(){if(t)return;t=!0,X(r),Q(r,!0,(e)=>new cA(e))}
export{cA,xy};

//# debugId=62111FF55596D26A64756E2164756E21
//# sourceMappingURL=site-wbtn8q0h.js.map
