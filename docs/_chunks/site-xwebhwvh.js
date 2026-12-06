import{le,U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";var s="EXT_texture_avif";class DA{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,i)=>{let o=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,i.source);return await this._loader._createTextureAsync(e,o,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function nT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new DA(e))}
export{DA,nT};

//# debugId=C2879442E24E366964756E2164756E21
//# sourceMappingURL=site-xwebhwvh.js.map
