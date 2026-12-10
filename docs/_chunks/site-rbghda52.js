import{le,U}from"./site-b4ezkttx.js";import{Q,X}from"./site-51rgdk5z.js";var r="KHR_texture_basisu";class uA{constructor(e){this.name=r,this._loader=e,this.enabled=e.isExtensionUsed(r)}dispose(){this._loader=null}_loadTextureAsync(e,s,n){return U.LoadExtensionAsync(e,s,this.name,async(a,o)=>{let i=s.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,s.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,o.source);return await this._loader._createTextureAsync(e,i,l,(u)=>{n(u)},s._textureInfo.nonColorData?{useRGBAIfASTCBC7NotAvailableWhenUASTC:!0}:void 0,!s._textureInfo.nonColorData,s)})}}var t=!1;function xy(){if(t)return;t=!0,X(r),Q(r,!0,(e)=>new uA(e))}
export{uA,xy};

//# debugId=EF3835540A7BB51364756E2164756E21
//# sourceMappingURL=site-rbghda52.js.map
