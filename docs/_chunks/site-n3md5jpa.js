import{le,U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";var s="EXT_texture_webp";class LA{constructor(e){this.name=s,this._loader=e,this.enabled=e.isExtensionUsed(s)}dispose(){this._loader=null}_loadTextureAsync(e,r,n){return U.LoadExtensionAsync(e,r,this.name,async(a,o)=>{let i=r.sampler==null?U.DefaultSampler:le.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=le.Get(`${a}/source`,this._loader.gltf.images,o.source);return await this._loader._createTextureAsync(e,i,l,(d)=>{n(d)},void 0,!r._textureInfo.nonColorData,r)})}}var t=!1;function oT(){if(t)return;t=!0,X(s),Q(s,!0,(e)=>new LA(e))}
export{LA,oT};

//# debugId=64945159A92C199B64756E2164756E21
//# sourceMappingURL=site-n3md5jpa.js.map
