import{le,U}from"./site-t6nr0mav.js";import{Q,X}from"./site-51rgdk5z.js";var s="EXT_texture_webp";class BE{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,o)=>{let i=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,o.source);return await this._loader._createTextureAsync(e,i,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function oT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new BE(e))}
export{BE,oT};

//# debugId=D85E38D90CEAEDEE64756E2164756E21
//# sourceMappingURL=site-66aeakb8.js.map
