import{ce,H}from"./site-05qjc1kk.js";import{J,K}from"./site-b7btn25z.js";var t="EXT_texture_avif";class zT{constructor(e){this.name=t,this._loader=e,this.enabled=e.isExtensionUsed(t)}dispose(){this._loader=null}_loadTextureAsync(e,r,o){return H.LoadExtensionAsync(e,r,this.name,async(i,n)=>{let a=r.sampler==null?H.DefaultSampler:ce.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=ce.Get(`${i}/source`,this._loader.gltf.images,n.source);return await this._loader._createTextureAsync(e,a,l,(m)=>{o(m)},void 0,!r._textureInfo.nonColorData)})}}var s=!1;function GT(){if(s)return;s=!0,K(t),J(t,!0,(e)=>new zT(e))}GT();
export{zT,GT};

//# debugId=BD3D242A1821B23264756E2164756E21
//# sourceMappingURL=site-vrckyz1j.js.map
