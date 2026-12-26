import{le,U}from"./site-t6nr0mav.js";import{Q,X}from"./site-51rgdk5z.js";var s="EXT_texture_avif";class LE{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,i)=>{let o=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,i.source);return await this._loader._createTextureAsync(e,o,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function nT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new LE(e))}
export{LE,nT};

//# debugId=ABF2B5EC56E5E72064756E2164756E21
//# sourceMappingURL=site-x4saasck.js.map
