import{ce,H}from"./site-05qjc1kk.js";import{J,K}from"./site-b7btn25z.js";var t="EXT_texture_webp";class UT{constructor(e){this.name=t,this._loader=e,this.enabled=e.isExtensionUsed(t)}dispose(){this._loader=null}_loadTextureAsync(e,r,o){return H.LoadExtensionAsync(e,r,this.name,async(n,i)=>{let a=r.sampler==null?H.DefaultSampler:ce.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=ce.Get(`${n}/source`,this._loader.gltf.images,i.source);return await this._loader._createTextureAsync(e,a,l,(m)=>{o(m)},void 0,!r._textureInfo.nonColorData)})}}var s=!1;function WT(){if(s)return;s=!0,K(t),J(t,!0,(e)=>new UT(e))}WT();
export{UT,WT};

//# debugId=38BFECB9EF257F6864756E2164756E21
//# sourceMappingURL=site-6tvwnypb.js.map
