import{le,U}from"./site-kvk72bfx.js";import{Q,X}from"./site-51rgdk5z.js";var s="EXT_texture_webp";class NA{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,o)=>{let i=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,o.source);return await this._loader._createTextureAsync(e,i,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function oT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new NA(e))}
export{NA,oT};

//# debugId=55EF575E5C71318764756E2164756E21
//# sourceMappingURL=site-qz04wz8k.js.map
