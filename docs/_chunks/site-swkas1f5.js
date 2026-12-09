import{le,U}from"./site-kvk72bfx.js";import{Q,X}from"./site-51rgdk5z.js";var s="EXT_texture_avif";class LA{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,i)=>{let o=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,i.source);return await this._loader._createTextureAsync(e,o,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function nT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new LA(e))}
export{LA,nT};

//# debugId=41D28F0C116635D564756E2164756E21
//# sourceMappingURL=site-swkas1f5.js.map
