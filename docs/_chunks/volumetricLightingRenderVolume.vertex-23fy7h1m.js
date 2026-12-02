import{Dn}from"./site-z1pcnx5v.js";import{Lt}from"./site-mscvv1f7.js";import{Vm}from"../hydrate-gj5q1sb0.js";import{Er}from"./site-h0da17h0.js";import{i}from"./site-1yf4ncc8.js";var o="volumetricLightingRenderVolumeVertexShader",r=`#include<__decl__sceneVertex>
#include<__decl__meshVertex>
attribute vec3 position;varying vec4 vWorldPos;void main(void) {vec4 worldPos=world*vec4(position,1.0);vWorldPos=worldPos;gl_Position=viewProjection*worldPos;}
`;if(!i.ShadersStore[o])i.ShadersStore[o]=r;var t=[Dn,Lt,Vm,Er];for(let e of t)if(!i.IncludesShadersStore[e.name])i.IncludesShadersStore[e.name]=e.shader;var l={name:o,shader:r};export{l as volumetricLightingRenderVolumeVertexShader};

//# debugId=7CCCF0A8DE37DB6664756E2164756E21
//# sourceMappingURL=volumetricLightingRenderVolume.vertex-23fy7h1m.js.map
