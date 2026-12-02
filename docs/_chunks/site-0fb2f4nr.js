import{le,U}from"./site-v65fdkjt.js";import{Q,X}from"./site-51rgdk5z.js";var s="EXT_texture_webp";class DA{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,o)=>{let i=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,o.source);return await this._loader._createTextureAsync(e,i,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function sT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new DA(e))}
export{DA,sT};

//# debugId=804EA9F5979189F364756E2164756E21
//# sourceMappingURL=site-0fb2f4nr.js.map
