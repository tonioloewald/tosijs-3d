import{Za}from"./site-hjxyt42f.js";import{h,o,g,e,I,d,a,u,b,r,t,s,Xt,x,q,qt}from"./site-56zt7q5q.js";import{Gr}from"./site-a44hc3fk.js";import{ln}from"./site-aatta5qr.js";import{L}from"./site-nd0qys15.js";import{Us}from"./site-ccsjgdrh.js";import{pf,mf,gf,_f}from"./site-jbmzn2af.js";import{xe,hg}from"./site-m8mc8fa3.js";import{pe}from"./site-47qfrvc4.js";import{Qr,cs}from"./site-vsqhzmgq.js";import{O,Y,jh,Wu,p}from"./site-ve70hdp2.js";import{it}from"./site-jj8v0hgs.js";import{me}from"./site-agg8zfx3.js";import{_}from"./site-6fm5q70t.js";import{Ti,F}from"./site-3bf57g7r.js";import{Oi,go,hn,mt,Pr,Ku,Nr,Zn,CR,Ug,ys,Wg}from"./site-2hcswa6k.js";import{C}from"./site-zd29zq6f.js";import{n,Ms}from"./site-7bctqe9s.js";import{i}from"./site-1yf4ncc8.js";import{c}from"./site-h3pwfkan.js";var Re="gaussianPointSplattingBlitVertexShader",Ke=`attribute position: vec3f;varying vScreenUv: vec2f;
#define CUSTOM_VERTEX_DEFINITIONS
@vertex
fn main(input : VertexInputs)->FragmentInputs {
#define CUSTOM_VERTEX_MAIN_BEGIN
vertexOutputs.position=vec4f(vertexInputs.position.xy,0.0,1.0);vertexOutputs.vScreenUv=vertexInputs.position.xy*0.5+vec2f(0.5,0.5);
#define CUSTOM_VERTEX_MAIN_END
}
`;if(!i.ShadersStoreWGSL[Re])i.ShadersStoreWGSL[Re]=Ke;var XD={name:Re,shader:Ke};var Be="gaussianPointSplattingBlitPixelShader",Je=`uniform resolution: vec2f;uniform projZ: vec4f;uniform inverseProjection: mat4x4f;uniform useInverseProjection: f32;uniform logarithmicDepthConstant: f32;varying vScreenUv: vec2f;var<storage,read> accumBuffer : array<vec4f>;var<storage,read> accumDepth : array<f32>;
#define CUSTOM_FRAGMENT_DEFINITIONS
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
let res=uniforms.resolution;let uv=clamp(fragmentInputs.vScreenUv,vec2f(0.0,0.0),vec2f(0.99999,0.99999));let pixel=vec2u(uv*res);let idx=pixel.y*u32(res.x)+pixel.x;let accumulated=accumBuffer[idx];if (accumulated.w<0.0015) {discard;}
fragmentOutputs.color=vec4f(accumulated.rgb,accumulated.w);var depth=accumDepth[idx];if (uniforms.logarithmicDepthConstant>0.0) {var clipW : f32;if (uniforms.useInverseProjection>0.5) {let ndcXY=(vec2f(pixel)+0.5)/res*2.0-1.0;let unprojected=uniforms.inverseProjection*vec4f(ndcXY,depth,1.0);clipW=1.0/unprojected.w;} else {let vz=(depth*uniforms.projZ.w-uniforms.projZ.z)/(uniforms.projZ.x-depth*uniforms.projZ.y);clipW=uniforms.projZ.y*vz+uniforms.projZ.w;}
depth=log2(max(0.000001,1.0+clipW))*uniforms.logarithmicDepthConstant*0.5;}
fragmentOutputs.fragDepth=depth;
#define CUSTOM_FRAGMENT_MAIN_END
}
`;if(!i.ShadersStoreWGSL[Be])i.ShadersStoreWGSL[Be]=Je;var $D={name:Be,shader:Je};var Te="gaussianPointSplattingDepthBlitPixelShader",et=`uniform resolution: vec2f;uniform depthValues: vec2f;uniform projZ: vec4f;uniform inverseProjection: mat4x4f;uniform useInverseProjection: f32;uniform reverseDepth: f32;varying vScreenUv: vec2f;var<storage,read> accumBuffer : array<vec4f>;var<storage,read> accumDepth : array<f32>;
#define CUSTOM_FRAGMENT_DEFINITIONS
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
let res=uniforms.resolution;let uv=clamp(fragmentInputs.vScreenUv,vec2f(0.0,0.0),vec2f(0.99999,0.99999));let pixel=vec2u(uv*res);let idx=pixel.y*u32(res.x)+pixel.x;if (accumBuffer[idx].w<0.0015) {discard;}
let ndc=accumDepth[idx];var clipZ : f32;if (uniforms.useInverseProjection>0.5) {let ndcXY=(vec2f(pixel)+0.5)/res*2.0-1.0;let unprojected=uniforms.inverseProjection*vec4f(ndcXY,ndc,1.0);clipZ=ndc/unprojected.w;} else {let denom=uniforms.projZ.x-ndc*uniforms.projZ.y;let vz=(ndc*uniforms.projZ.w-uniforms.projZ.z)/denom;clipZ=uniforms.projZ.x*vz+uniforms.projZ.z;}
let signedClipZ=select(clipZ,-clipZ,uniforms.reverseDepth>0.5);let metric=(signedClipZ+uniforms.depthValues.x)/uniforms.depthValues.y;fragmentOutputs.color=vec4f(metric,0.0,0.0,1.0);fragmentOutputs.fragDepth=ndc;
#define CUSTOM_FRAGMENT_MAIN_END
}
`;if(!i.ShadersStoreWGSL[Te])i.ShadersStoreWGSL[Te]=et;var jD={name:Te,shader:et};var Ee="gaussianPointSplatting",tt=`const GPS_DEPTH_CLEAR : u32=0xFFFFFFFFu;const GPS_DEPTH_MAX_CODE : u32=65534u;const GPS_TWO_PI : f32=6.2831853071795864;const GPS_U32_TO_UNIT : f32=2.3283064365386963e-10; 
const GPS_PARTITION_BUCKETS : u32=65536u;struct GpsUniforms {view : mat4x4f,
viewProjection : mat4x4f,
resNearFar : vec4f,
params0 : vec4f, 
focal : vec4f, 
camPosDeg : vec4f, 
depthNorm : vec4f, 
hiZInfo : vec4f, 
misc : vec4f, 
pixelMap : vec4f, 
projection : mat4x4f,
inverseProjection : mat4x4f,
projectedDepth : vec4f,};fn gpsProjectedDepth(inverseProjection : mat4x4f,ndcXY : vec2f,viewZ : f32)->vec2f {let origin=inverseProjection*vec4f(ndcXY,0.0,1.0);let direction=inverseProjection[2];let depth=(viewZ*origin.w-origin.z)/(direction.z-viewZ*direction.w);return vec2f(depth,1.0/(origin.w+depth*direction.w));}
fn gpsCov2D(covA : vec3f,covB : vec3f,modelView : mat4x4f,projection : mat4x4f,clip : vec4f,pixelScale : vec2f)->mat3x3f {let rowW=vec3f(projection[0].w,projection[1].w,projection[2].w);let rowX=vec3f(projection[0].x,projection[1].x,projection[2].x);let rowY=vec3f(projection[0].y,projection[1].y,projection[2].y);let jx=(rowX-clip.x/clip.w*rowW)*(0.5*pixelScale.x/clip.w);let jy=(rowY-clip.y/clip.w*rowW)*(0.5*pixelScale.y/clip.w);let J=mat3x3f(jx,jy,vec3f(0.0));let T=transpose(mat3x3f(modelView[0].xyz,modelView[1].xyz,modelView[2].xyz))*J;let covariance=mat3x3f(covA.x,covA.y,covA.z,covA.y,covB.x,covB.y,covA.z,covB.y,covB.z);return transpose(T)*covariance*T;}
struct GpsPart {world : mat4x4f,
vis : vec4f, 
dbg0 : vec4f, 
dbg1 : vec4f, 
dbg2 : vec4f, 
dbg3 : vec4f, 
dbg4 : vec4f, };fn gpsInverseMat3(inMatrix : mat3x3f)->mat3x3f {let a00=inMatrix[0][0]; let a01=inMatrix[0][1]; let a02=inMatrix[0][2];let a10=inMatrix[1][0]; let a11=inMatrix[1][1]; let a12=inMatrix[1][2];let a20=inMatrix[2][0]; let a21=inMatrix[2][1]; let a22=inMatrix[2][2];let b01=a22*a11-a12*a21;let b11=-a22*a10+a12*a20;let b21=a21*a10-a11*a20;let det=a00*b01+a01*b11+a02*b21;return mat3x3f(b01/det,(-a22*a01+a02*a21)/det,(a12*a01-a02*a11)/det,
b11/det,(a22*a00-a02*a20)/det,(-a12*a00+a02*a10)/det,
b21/det,(-a21*a00+a01*a20)/det,(a11*a00-a01*a10)/det);}
struct GpsScreen {pmConicXY : vec4f,
conicZChol : vec4f,
colorOp : vec4f, 
depth : vec4u, };const GPS_FLAG_SATURATE : u32=1u; 
const GPS_FLAG_SCREEN_RECT : u32=2u;const GPS_MAX_ALPHA : f32=0.999;fn gpsPointIntensity(alpha : f32)->f32 {return -log(1.0-min(alpha,GPS_MAX_ALPHA));}
fn gpsGetPixelMean(s : GpsScreen)->vec2f { return s.pmConicXY.xy; }
fn gpsGetConic(s : GpsScreen)->vec3f { return vec3f(s.pmConicXY.z,s.pmConicXY.w,s.conicZChol.x); }
fn gpsGetChol(s : GpsScreen)->vec3f { return s.conicZChol.yzw; }
fn gpsPackRGB565(c : vec3f)->u32 {let r=u32(clamp(c.r,0.0,1.0)*31.0+0.5);let g=u32(clamp(c.g,0.0,1.0)*63.0+0.5);let b=u32(clamp(c.b,0.0,1.0)*31.0+0.5);return (r<<11u) | (g<<5u) | b;}
fn gpsUnpackRGB565(v : u32)->vec3f {return vec3f(
f32((v>>11u) & 31u)/31.0,
f32((v>>5u) & 63u)/63.0,
f32(v & 31u)/31.0
);}
fn gpsPackKey(depthKey : u32,colorKey : u32)->u32 {return (depthKey<<16u) | (colorKey & 0xFFFFu);}
fn gpsKeyColor(key : u32,mask : u32)->vec3f {return gpsUnpackRGB565((key ^ mask) & 0xFFFFu);}
fn gpsPcg(vIn : u32)->u32 {let state=vIn*747796405u+2891336453u;let word=((state>>((state>>28u)+4u)) ^ state)*277803737u;return (word>>22u) ^ word;}
fn gpsHash2(a : u32,b : u32)->u32 {return gpsPcg(a ^ gpsPcg(b));}
fn gpsUnit(state : u32)->f32 {return f32(state)*GPS_U32_TO_UNIT;}
fn gpsBoxMuller(u1 : f32,u2 : f32)->vec2f {let r=sqrt(-2.0*log(max(1e-7,u1)));let theta=GPS_TWO_PI*u2;return vec2f(r*cos(theta),r*sin(theta));}
const GPS_LI2_MAX : f32=1.6449340668482264; 
fn gpsDilog(x : f32)->f32 {var y=-6.09201442e-01;y=y*x+1.79126616e+00;y=y*x+-2.14953223e+00;y=y*x+1.26304372e+00;y=y*x+-4.59069895e-01;y=y*x+-1.87417414e-01;y=y*x+1.99603130e+00;y=y*x+5.99669467e-05;let s=1.0-x;if (s>0.0) {y+=s*log(max(s,1e-37));}
return y;}
fn gpsInvDilog(x : f32)->f32 {let t=min(x/GPS_LI2_MAX,1.0);var y=-1.27463503e+01;y=y*t+5.88993459e+01;y=y*t+-1.16025780e+02;y=y*t+1.26945827e+02;y=y*t+-8.43108826e+01;y=y*t+3.48799862e+01;y=y*t+-8.89606235e+00;y=y*t+1.38640936e+00;y=y*t+-7.80640876e-01;y=y*t+1.64841888e+00;y=y*t+-2.82836687e-05;return y;}
fn gpsCorrectedBoxMuller(u1 : f32,u2 : f32,alpha : f32)->vec2f {var a=(1.0/max(alpha,1e-37))*gpsInvDilog((1.0-u1)*gpsDilog(alpha));a=clamp(a,1e-37,1.0);let r=sqrt(max(-2.0*log(a),0.0));let theta=GPS_TWO_PI*u2;return vec2f(r*cos(theta),r*sin(theta));}
const GPS_POISSON_SMALL_MEAN : f32=12.0;fn gpsPoisson(seed : u32,lambda : f32)->u32 {let st1=gpsPcg(seed);if (lambda<GPS_POISSON_SMALL_MEAN) {let u=gpsUnit(st1);var p=exp(-lambda);var cdf=p;var k=0u;loop {if (u<cdf || (f32(k)>lambda && p<1e-7)) {break;}
k=k+1u;p=p*lambda/f32(k);cdf=cdf+p;}
return k;}
let st2=gpsPcg(st1);let w=gpsBoxMuller(gpsUnit(st1),gpsUnit(st2)).x;let w2=w*w;let w3=w2*w;let w4=w2*w2;let s=sqrt(lambda);let invS=1.0/s;let invL=1.0/lambda;var kf=lambda+s*w+(w2-1.0)/6.0;kf+=invS*(-(1.0/36.0)*w-(1.0/72.0)*w3);kf+=invL*(-(8.0/405.0)+(7.0/810.0)*w2+(1.0/270.0)*w4);return u32(max(i32(round(kf)),0));}
fn gpsGaussianValue(conic : vec3f,d : vec2f)->f32 {let power=-0.5*(conic.x*d.x*d.x+conic.z*d.y*d.y)-conic.y*d.x*d.y;return exp(power);}
`;if(!i.IncludesShadersStoreWGSL[Ee])i.IncludesShadersStoreWGSL[Ee]=tt;var he={name:Ee,shader:tt};var Ae="gpsPreprocessComputeShader",st=`#include<gaussianPointSplatting>
#include<gaussianSplattingShared>
@group(0) @binding(0) var<storage,read> means : array<vec4f>;@group(0) @binding(1) var<storage,read> colorOpacity : array<u32>;@group(0) @binding(2) var<storage,read_write> weights : array<u32>;@group(0) @binding(3) var<storage,read_write> gsData : array<GpsScreen>;@group(0) @binding(4) var<uniform> uniforms : GpsUniforms;@group(0) @binding(5) var<storage,read> cov3d : array<u32>; 
@group(0) @binding(6) var<storage,read> sh : array<u32>; 
@group(0) @binding(7) var<storage,read> parts : array<GpsPart>; 
@group(0) @binding(8) var<storage,read> hiZ : array<f32>; 
fn gpsHiZLevelOffset(l : u32,baseW : u32,baseH : u32)->u32 {var off=0u;for (var i=0u; i<l; i=i+1u) {off+=max(1u,baseW>>i)*max(1u,baseH>>i);}
return off;}
fn gpsHiZOccluded(center : vec2f,footR : f32,viewDepth : f32)->bool {let baseW=u32(uniforms.hiZInfo.x);let baseH=u32(uniforms.hiZInfo.y);let numLevels=u32(uniforms.hiZInfo.z);let minx=i32(floor(center.x-footR));let maxx=i32(ceil(center.x+footR));let miny=i32(floor(center.y-footR));let maxy=i32(ceil(center.y+footR));let d=f32(max(maxx-minx,maxy-miny)+1);var lod=i32(ceil(log2(max(d,1.0)*0.5)));lod=clamp(lod,0,i32(numLevels)-1);let L=u32(lod);let lw=max(1u,baseW>>L);let lh=max(1u,baseH>>L);let tile=1u<<L;let off=gpsHiZLevelOffset(L,baseW,baseH);let tx0=min(u32(max(minx,0))/tile,lw-1u);let tx1=min(u32(max(maxx,0))/tile,lw-1u);let ty0=min(u32(max(miny,0))/tile,lh-1u);let ty1=min(u32(max(maxy,0))/tile,lh-1u);var zMax=0.0;for (var ty=ty0; ty<=ty1; ty=ty+1u) {let row=off+ty*lw;for (var tx=tx0; tx<=tx1; tx=tx+1u) {zMax=max(zMax,hiZ[row+tx]);}}
return zMax<viewDepth;}
#if SH_DEGREE>0
#if SH_DEGREE==1
const GPS_SH_WORDS : u32=3u; 
#elif SH_DEGREE==2
const GPS_SH_WORDS : u32=6u; 
#elif SH_DEGREE==3
const GPS_SH_WORDS : u32=12u; 
#else
const GPS_SH_WORDS : u32=18u; 
#endif
fn gpsShByte(baseWord : u32,s : u32)->f32 {let w=sh[baseWord+(s>>2u)];let b=(w>>(8u*(s & 3u))) & 0xFFu;return f32(b)*(2.0/255.0)-1.0;}
fn gpsShCoeff(baseWord : u32,j : u32)->vec3f {let s=j*3u;return vec3f(gpsShByte(baseWord,s),gpsShByte(baseWord,s+1u),gpsShByte(baseWord,s+2u));}
#if SH_DEGREE==1
const GPS_SH_DIM : u32=3u;
#elif SH_DEGREE==2
const GPS_SH_DIM : u32=8u;
#elif SH_DEGREE==3
const GPS_SH_DIM : u32=15u;
#else
const GPS_SH_DIM : u32=24u;
#endif
fn gpsEvalShDelta(g : u32,dir : vec3f,so1 : f32,so2 : f32,so3 : f32,so4 : f32)->vec3f {let base=g*GPS_SH_WORDS;var coeffs : array<vec3<f32>,25>;for (var j=0u; j<GPS_SH_DIM; j=j+1u) {coeffs[1u+j]=gpsShCoeff(base,j);}
return computeColorFromSHDegree(dir,coeffs,so1,so2,so3,so4);}
#endif
@compute @workgroup_size(256,1,1)
fn main(@builtin(global_invocation_id) gid : vec3u) {let g=gid.y*65535u*256u+gid.x;let count=u32(uniforms.params0.x);if (g>=count) {return;}
weights[g]=0u;let mean=means[g].xyz;let partIndex=u32(means[g].w);let pdata=parts[partIndex];let partWorld=pdata.world;let near=uniforms.resNearFar.z;let far=uniforms.resNearFar.w;let worldPos=(partWorld*vec4f(mean,1.0)).xyz;let camspace=uniforms.view*vec4f(worldPos,1.0);let clip=uniforms.viewProjection*vec4f(worldPos,1.0);if (clip.w<=0.0) {return;}
let viewDepth=select(camspace.z,-camspace.z,uniforms.focal.z>0.5);let projectedDepth=(u32(uniforms.misc.w) & 2u) != 0u;if (!projectedDepth && (viewDepth<=near || (far>0.0 && viewDepth>=far))) {return;}
let ndc=clip.xyz/clip.w;if (ndc.x<-1.3 || ndc.x>1.3 || ndc.y<-1.3 || ndc.y>1.3) {return;}
let px=(ndc.x*0.5+0.5)*uniforms.pixelMap.x+uniforms.pixelMap.z;let py=(ndc.y*0.5+0.5)*uniforms.pixelMap.y+uniforms.pixelMap.w;let covFactor=bitcast<f32>(cov3d[4u*g+3u]);let p0=unpack2x16float(cov3d[4u*g+0u])*covFactor; 
let p1=unpack2x16float(cov3d[4u*g+1u])*covFactor; 
let p2=unpack2x16float(cov3d[4u*g+2u])*covFactor; 
let covA=vec3f(p0.x,p0.y,p1.x); 
let covB=vec3f(p1.y,p2.x,p2.y); 
let isOrtho=uniforms.focal.w>0.5;let modelView=uniforms.view*partWorld;var cov2d : mat3x3f;if ((u32(uniforms.misc.w) & 1u) != 0u) {cov2d=gpsCov2D(covA,covB,modelView,uniforms.projection,clip,uniforms.pixelMap.xy);} else {cov2d=computeCov2D(covA,covB,modelView,camspace.xyz,uniforms.focal.xy,isOrtho);}
cov2d=cov2d*0.25;let detOrig=cov2d[0][0]*cov2d[1][1]-cov2d[0][1]*cov2d[0][1];let kernelSize=uniforms.params0.y;cov2d[0][0]+=kernelSize;cov2d[1][1]+=kernelSize;let a=cov2d[0][0];let b=cov2d[0][1];let cc=cov2d[1][1];let det=a*cc-b*b;if (det<=0.0) {return;}
let lambda1=(a+cc)*0.5+length(vec2f((a-cc)*0.5,b));let minPixelSize=uniforms.misc.y;if (minPixelSize>0.0 && 4.0*uniforms.misc.x*sqrt(2.0*lambda1)<minPixelSize) {return;}
if (uniforms.hiZInfo.w>0.5) {let footR=3.0*sqrt(max(lambda1,0.0)); 
var nearestDepth=viewDepth;if (projectedDepth) {let low=((vec2f(px,py)-footR-uniforms.pixelMap.zw)/uniforms.pixelMap.xy)*2.0-1.0;let high=((vec2f(px,py)+footR-uniforms.pixelMap.zw)/uniforms.pixelMap.xy)*2.0-1.0;var depths=vec4f(
gpsProjectedDepth(uniforms.inverseProjection,low,camspace.z).x,
gpsProjectedDepth(uniforms.inverseProjection,high,camspace.z).x,
gpsProjectedDepth(uniforms.inverseProjection,vec2f(low.x,high.y),camspace.z).x,
gpsProjectedDepth(uniforms.inverseProjection,vec2f(high.x,low.y),camspace.z).x);if ((u32(uniforms.misc.w) & 4u) != 0u) {depths=vec4f(1.0)-depths;}
nearestDepth=min(min(depths.x,depths.y),min(depths.z,depths.w));}
if (gpsHiZOccluded(vec2f(px,py),footR,nearestDepth)) {return;}}
let compensation=select(1.0,sqrt(max(0.0,detOrig/det)),uniforms.depthNorm.w>0.5);let invDet=1.0/det;let conic=vec3f(cc*invDet,-b*invDet,a*invDet);let chol0=sqrt(a);let chol1=b/chol0;let chol2=sqrt(max(0.0,cc-chol1*chol1));let rgba=colorOpacity[g];let baseColor=vec3f(f32(rgba & 0xFFu),f32((rgba>>8u) & 0xFFu),f32((rgba>>16u) & 0xFFu))/255.0;let baseOpacity=f32((rgba>>24u) & 0xFFu)/255.0;if (baseOpacity==0.0) {return;}
if (uniforms.depthNorm.z>0.5) {let clipMin=pdata.dbg0.xyz;let clipMax=vec3f(pdata.dbg0.w,pdata.dbg1.x,pdata.dbg1.y);if (any(worldPos<clipMin) || any(worldPos>clipMax)) {return;}
if (baseOpacity<pdata.dbg1.z || baseOpacity>pdata.dbg1.w) {return;}
let det3d=p0.x*(p1.y*p2.y-p2.x*p2.x)-p0.y*(p0.y*p2.y-p2.x*p1.x)+p1.x*(p0.y*p2.x-p1.y*p1.x);let splatSize=pow(abs(det3d),1.0/6.0);if (splatSize<pdata.dbg2.x || splatSize>pdata.dbg2.y) {return;}}
var color=baseColor*pdata.dbg3.x;var opacity=clamp(baseOpacity*pdata.vis.x*pdata.dbg2.z*compensation,0.0,1.0);let saturate=pdata.dbg2.w>0.5;
#if SH_DEGREE>0
{let worldRot=mat3x3f(partWorld[0].xyz,partWorld[1].xyz,partWorld[2].xyz);let dir=normalize(gpsInverseMat3(worldRot)*(worldPos-uniforms.camPosDeg.xyz));color+=gpsEvalShDelta(g,dir,pdata.dbg3.y,pdata.dbg3.z,pdata.dbg3.w,pdata.dbg4.x);}
#endif
let lambdaMax=gpsPointIntensity(opacity);var importance : f32;if (saturate) {importance=4.0*GPS_TWO_PI*sqrt(det)*lambdaMax*uniforms.params0.z;} else {importance=GPS_TWO_PI*sqrt(det)*gpsDilog(opacity)*uniforms.params0.z;}
let res=uniforms.resNearFar.xy;let halfExtent=sqrt(8.0*vec2f(a,cc));let rectMin=clamp(floor(vec2f(px,py)-halfExtent),vec2f(0.0),res);let rectMax=clamp(ceil(vec2f(px,py)+halfExtent),vec2f(0.0),res);let rectSize=rectMax-rectMin;let rectImportance=lambdaMax*rectSize.x*rectSize.y*uniforms.params0.z;let useRect=rectImportance<importance;let chosen=select(importance,rectImportance,useRect);if (chosen<1e-4) {return;}
let seed=gpsHash2(g,u32(uniforms.params0.w));let numPoints=gpsPoisson(gpsPcg(seed),chosen);if (numPoints==0u) {return;}
var s : GpsScreen;s.pmConicXY=vec4f(px,py,conic.x,conic.y);s.conicZChol=vec4f(conic.z,chol0,chol1,chol2);s.colorOp=vec4f(color,opacity);let dmin=uniforms.depthNorm.x;let dmax=uniforms.depthNorm.y;let dord=clamp((viewDepth-dmin)/max(dmax-dmin,1e-6),0.0,1.0);let flags=select(0u,GPS_FLAG_SATURATE,saturate) | select(0u,GPS_FLAG_SCREEN_RECT,useRect);let rmin=vec2u(rectMin);let rmax=vec2u(rectMax);let depthKey=select(u32(dord*f32(GPS_DEPTH_MAX_CODE)),bitcast<u32>(camspace.z),projectedDepth);s.depth=vec4u(depthKey,flags,rmin.x | (rmin.y<<16u),rmax.x | (rmax.y<<16u));gsData[g]=s;weights[g]=numPoints;}
`;if(!i.ShadersStoreWGSL[Ae])i.ShadersStoreWGSL[Ae]=st;var es=[he,Za];for(let l of es)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var QD={name:Ae,shader:st};var Oe="gaussianPointSplattingScan",rt=`const GpsMaxPointCount : u32=0xFFFFFF00u;fn gpsSaturatingAdd(a : u32,b : u32)->u32 {let sum=a+b;return select(GpsMaxPointCount,sum,sum>=a && sum<=GpsMaxPointCount);}
var<workgroup> gpsScanTemp : array<u32,512>;fn gpsScanExclusive512(t : u32)->u32 {var offset=1u;for (var d=256u; d>0u; d=d>>1u) {workgroupBarrier();if (t<d) {let ai=offset*(2u*t+1u)-1u;let bi=offset*(2u*t+2u)-1u;gpsScanTemp[bi]=gpsSaturatingAdd(gpsScanTemp[bi],gpsScanTemp[ai]);}
offset=offset<<1u;}
var total=0u;if (t==0u) {total=gpsScanTemp[511];gpsScanTemp[511]=0u; }
for (var d=1u; d<512u; d=d<<1u) {offset=offset>>1u;workgroupBarrier();if (t<d) {let ai=offset*(2u*t+1u)-1u;let bi=offset*(2u*t+2u)-1u;let s=gpsScanTemp[ai];gpsScanTemp[ai]=gpsScanTemp[bi];gpsScanTemp[bi]=gpsSaturatingAdd(gpsScanTemp[bi],s);}}
workgroupBarrier();return total;}
`;if(!i.IncludesShadersStoreWGSL[Oe])i.IncludesShadersStoreWGSL[Oe]=rt;var ge={name:Oe,shader:rt};var Le="gpsScanBlocksComputeShader",at=`#include<gaussianPointSplattingScan>
@group(0) @binding(0) var<storage,read> weights : array<u32>;@group(0) @binding(1) var<storage,read_write> cdf : array<u32>;@group(0) @binding(2) var<storage,read_write> blockSums : array<u32>;@compute @workgroup_size(256,1,1)
fn main(@builtin(local_invocation_id) lid : vec3u,@builtin(workgroup_id) wid : vec3u) {let t=lid.x;let block=wid.y*65535u+wid.x;let base=block*512u;let n=arrayLength(&weights);let i0=base+2u*t;let i1=base+2u*t+1u;gpsScanTemp[2u*t]=select(0u,weights[i0],i0<n);gpsScanTemp[2u*t+1u]=select(0u,weights[i1],i1<n);let total=gpsScanExclusive512(t);if (t==0u) {blockSums[block]=total;}
if (i0<n) {cdf[i0]=gpsScanTemp[2u*t];}
if (i1<n) {cdf[i1]=gpsScanTemp[2u*t+1u];}}
`;if(!i.ShadersStoreWGSL[Le])i.ShadersStoreWGSL[Le]=at;var ts=[ge];for(let l of ts)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var qD={name:Le,shader:at};var Fe="gpsScanSumsComputeShader",nt=`#include<gaussianPointSplattingScan>
@group(0) @binding(0) var<storage,read_write> blockSums : array<u32>;@group(0) @binding(1) var<storage,read_write> pointCount : array<u32>;@group(0) @binding(2) var<storage,read_write> indirectArgs : array<u32>;var<workgroup> wgCarry : u32;var<workgroup> wgChunkTotal : u32;@compute @workgroup_size(256,1,1)
fn main(@builtin(local_invocation_id) lid : vec3u) {let t=lid.x;let n=arrayLength(&blockSums);if (t==0u) {wgCarry=0u;}
workgroupBarrier();var chunk=0u;loop {if (chunk>=n) {break;}
let i0=chunk+2u*t;let i1=chunk+2u*t+1u;gpsScanTemp[2u*t]=select(0u,blockSums[i0],i0<n);gpsScanTemp[2u*t+1u]=select(0u,blockSums[i1],i1<n);let total=gpsScanExclusive512(t);if (t==0u) {wgChunkTotal=total;}
workgroupBarrier();if (i0<n) {blockSums[i0]=gpsSaturatingAdd(gpsScanTemp[2u*t],wgCarry);}
if (i1<n) {blockSums[i1]=gpsSaturatingAdd(gpsScanTemp[2u*t+1u],wgCarry);}
workgroupBarrier();if (t==0u) {wgCarry=gpsSaturatingAdd(wgCarry,wgChunkTotal);}
workgroupBarrier();chunk=chunk+512u;}
if (t==0u) {let totalGroups=wgCarry/256u+select(0u,1u,(wgCarry % 256u) != 0u);let gx=min(totalGroups,65535u);let gy=totalGroups/65535u+select(0u,1u,(totalGroups % 65535u) != 0u);pointCount[0]=wgCarry; 
pointCount[1]=totalGroups; 
indirectArgs[0]=gx;indirectArgs[1]=gy;indirectArgs[2]=1u;}}
`;if(!i.ShadersStoreWGSL[Fe])i.ShadersStoreWGSL[Fe]=nt;var ss=[ge];for(let l of ss)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var ZD={name:Fe,shader:nt};var Ge="gpsScanAddComputeShader",ot=`#include<gaussianPointSplattingScan>
@group(0) @binding(0) var<storage,read_write> cdf : array<u32>;@group(0) @binding(1) var<storage,read> blockSums : array<u32>;@compute @workgroup_size(256,1,1)
fn main(@builtin(global_invocation_id) gid : vec3u) {let i=gid.y*65535u*256u+gid.x;if (i>=arrayLength(&cdf)) {return;}
cdf[i]=gpsSaturatingAdd(cdf[i],blockSums[i/512u]);}
`;if(!i.ShadersStoreWGSL[Ge])i.ShadersStoreWGSL[Ge]=ot;var is=[ge];for(let l of is)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var KD={name:Ge,shader:ot};var ke="gpsPartitionComputeShader",lt=`#include<gaussianPointSplatting>
@group(0) @binding(0) var<storage,read> cdf : array<u32>;@group(0) @binding(1) var<storage,read> pointCount : array<u32>;@group(0) @binding(2) var<storage,read_write> partTable : array<u32>;fn gpsFindGaussian(p : u32,count : u32)->u32 {var lo=0u;var hi=count;loop {if (lo+1u>=hi) {break;}
let mid=(lo+hi)>>1u;if (cdf[mid]<=p) {lo=mid;} else {hi=mid;}}
return lo;}
@compute @workgroup_size(256,1,1)
fn main(@builtin(global_invocation_id) gid : vec3u) {let k=gid.x;if (k>GPS_PARTITION_BUCKETS) {return;}
let total=pointCount[0];let count=arrayLength(&cdf);if (total==0u || count==0u) {partTable[k]=0u;return;}
var pk=u32(f32(k)/f32(GPS_PARTITION_BUCKETS)*f32(total));if (pk>total-1u) {pk=total-1u;}
partTable[k]=gpsFindGaussian(pk,count);}
`;if(!i.ShadersStoreWGSL[ke])i.ShadersStoreWGSL[ke]=lt;var rs=[he];for(let l of rs)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var JD={name:ke,shader:lt};var ze="gpsSplatComputeShader",ut=`#include<gaussianPointSplatting>
@group(0) @binding(0) var<storage,read> cdf : array<u32>;@group(0) @binding(1) var<storage,read> gsData : array<GpsScreen>;@group(0) @binding(2) var<storage,read_write> imageBuffer : array<atomic<u32>>;@group(0) @binding(3) var<uniform> uniforms : GpsUniforms;@group(0) @binding(4) var<storage,read> pointCount : array<u32>;@group(0) @binding(5) var<storage,read> partTable : array<u32>; 
fn gpsFindGaussian(p : u32,loInit : u32,hiInit : u32)->u32 {var lo=loInit;var hi=hiInit;loop {if (lo+1u>=hi) {break;}
let mid=(lo+hi)>>1u;if (cdf[mid]<=p) {lo=mid;} else {hi=mid;}}
return lo;}
@compute @workgroup_size(256,1,1)
fn main(@builtin(global_invocation_id) gid : vec3u) {let p=gid.y*65535u*256u+gid.x;let total=pointCount[0];if (p>=total) {return;}
let count=u32(uniforms.params0.x);let bucket=min(u32(max(f32(p)/f32(total)*f32(GPS_PARTITION_BUCKETS),0.0)),GPS_PARTITION_BUCKETS-1u);let loB=select(bucket-1u,0u,bucket==0u);let hiB=min(bucket+2u,GPS_PARTITION_BUCKETS);let g=gpsFindGaussian(p,partTable[loB],min(partTable[hiB]+1u,count));let s=gsData[g];let pixelMean=gpsGetPixelMean(s);let conic=gpsGetConic(s);let chol=gpsGetChol(s);let opacity=s.colorOp.w;let saturate=(s.depth.y & GPS_FLAG_SATURATE) != 0u;var st=gpsHash2(p,u32(uniforms.params0.w));st=gpsPcg(st);let u1=gpsUnit(st);st=gpsPcg(st);let u2=gpsUnit(st);var offset : vec2f;if ((s.depth.y & GPS_FLAG_SCREEN_RECT) != 0u) {let rectMin=vec2f(f32(s.depth.z & 0xFFFFu),f32(s.depth.z>>16u));let rectMax=vec2f(f32(s.depth.w & 0xFFFFu),f32(s.depth.w>>16u));offset=mix(rectMin,rectMax,vec2f(u1,u2))-pixelMean;} else {var z : vec2f;if (saturate) {let r=sqrt(u1)*2.8284271; 
let ang=GPS_TWO_PI*u2;z=vec2f(r*cos(ang),r*sin(ang));} else {z=gpsCorrectedBoxMuller(u1,u2,opacity);}
offset=vec2f(chol.x*z.x,chol.y*z.x+chol.z*z.y);}
let mahalanobis2=conic.x*offset.x*offset.x+2.0*conic.y*offset.x*offset.y+conic.z*offset.y*offset.y;if (mahalanobis2>8.0) {return;}
let pixel=floor(pixelMean+offset);let x=i32(pixel.x);let y=i32(pixel.y);let res=vec2i(vec2u(uniforms.resNearFar.xy));if (x<0 || y<0 || x>=res.x || y>=res.y) {return;}
let alpha=select(opacity*exp(-0.5*mahalanobis2),opacity,saturate);if (alpha<0.00392) { 
return;}
if ((s.depth.y & GPS_FLAG_SCREEN_RECT) != 0u) {st=gpsPcg(st);if (gpsUnit(st)*gpsPointIntensity(opacity)>=gpsPointIntensity(alpha)) {return;}}
st=gpsPcg(st);let dr=gpsUnit(st)-0.5;st=gpsPcg(st);let dg=gpsUnit(st)-0.5;st=gpsPcg(st);let db=gpsUnit(st)-0.5;let dithered=s.colorOp.rgb/uniforms.projectedDepth.z+vec3f(dr/31.0,dg/63.0,db/31.0);var depthKey=s.depth.x;if ((u32(uniforms.misc.w) & 2u) != 0u) {let ndcXY=((pixel+0.5-uniforms.pixelMap.zw)/uniforms.pixelMap.xy)*2.0-1.0;let projected=gpsProjectedDepth(uniforms.inverseProjection,ndcXY,bitcast<f32>(s.depth.x));if (!(projected.x>=0.0 && projected.x<=1.0 && projected.y>0.0)) {return;}
let ordered=select(projected.x,1.0-projected.x,(u32(uniforms.misc.w) & 4u) != 0u);let normalized=clamp((ordered-uniforms.projectedDepth.x)/max(uniforms.projectedDepth.y-uniforms.projectedDepth.x,1e-6),0.0,1.0);depthKey=u32(normalized*f32(GPS_DEPTH_MAX_CODE));}
let key=gpsPackKey(depthKey,gpsPackRGB565(dithered) ^ u32(uniforms.misc.z));let idx=u32(y)*u32(res.x)+u32(x);if (atomicLoad(&imageBuffer[idx])<=key) {return;}
atomicMin(&imageBuffer[idx],key);}
`;if(!i.ShadersStoreWGSL[ze])i.ShadersStoreWGSL[ze]=ut;var as=[he];for(let l of as)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var eL={name:ze,shader:ut};var Ie="gpsResolveComputeShader",ct=`#include<gaussianPointSplatting>
struct GpsResolveParams {resolution : vec2f, 
outResolution : vec2f,
depthNorm : vec2f, 
colorMask : vec2f, 
upsample : vec4f, 
misc2 : vec4f, 
projZ : vec4f, 
inverseProjection : mat4x4f,
occlusion : vec4f, };@group(0) @binding(0) var<storage,read_write> accumBuffer : array<vec4f>;@group(0) @binding(1) var<uniform> params : GpsResolveParams;@group(0) @binding(2) var<storage,read_write> imageBuffer : array<atomic<u32>>;@group(0) @binding(3) var<storage,read_write> accumDepth : array<f32>;@group(0) @binding(4) var<storage,read_write> hiZ : array<f32>; 
@group(0) @binding(5) var<storage,read_write> accumCount : array<u32>; 
const GPS_HIZ_FAR : f32=1e30; 
@compute @workgroup_size(8,8,1)
fn main(@builtin(global_invocation_id) gid : vec3u) {let res=vec2u(params.resolution); 
if (gid.x>=res.x || gid.y>=res.y) {return;}
let idx=gid.y*res.x+gid.x; 
let raw=atomicLoad(&imageBuffer[idx]);var hitColor=vec3f(0.0,0.0,0.0);var hit=0.0;var depth=1.0;var occlVz=GPS_HIZ_FAR;var viewZ=0.0;if (raw != GPS_DEPTH_CLEAR) {hitColor=gpsKeyColor(raw,u32(params.colorMask.x))*params.colorMask.y;hit=1.0;let dq=f32(raw>>16u)/f32(GPS_DEPTH_MAX_CODE);let vz=params.depthNorm.x+dq*(params.depthNorm.y-params.depthNorm.x);occlVz=vz+(params.depthNorm.y-params.depthNorm.x)/f32(GPS_DEPTH_MAX_CODE);depth=(params.projZ.x*vz+params.projZ.z)/(params.projZ.y*vz+params.projZ.w);if (params.misc2.w>0.5) {depth=select(vz,1.0-vz,params.misc2.z>0.5);let outputPixel=vec2f(gid.xy)*params.upsample.x+params.upsample.yz+0.5;let ndcXY=outputPixel/params.outResolution*2.0-1.0;let unprojected=params.inverseProjection*vec4f(ndcXY,depth,1.0);viewZ=unprojected.z/unprojected.w;}}
if (params.occlusion.x>0.5) {hiZ[idx]=occlVz;}
atomicStore(&imageBuffer[idx],GPS_DEPTH_CLEAR);let n=u32(params.upsample.x);let outRes=vec2u(params.outResolution);let gen=u32(params.upsample.w);let premult=hitColor*hit;if (params.misc2.y>0.5) {for (var dy=0u; dy<n; dy=dy+1u) {for (var dx=0u; dx<n; dx=dx+1u) {let ox2=gid.x*n+dx;let oy2=gid.y*n+dy;if (ox2<outRes.x && oy2<outRes.y) {let oi=oy2*outRes.x+ox2;var outputDepth=depth;var outputHit=hit;if (params.misc2.w>0.5 && hit>0.5) {let ndcXY=(vec2f(f32(ox2),f32(oy2))+0.5)/params.outResolution*2.0-1.0;let projected=gpsProjectedDepth(params.inverseProjection,ndcXY,viewZ);outputDepth=projected.x;outputHit=select(0.0,hit,projected.x>=0.0 && projected.x<=1.0 && projected.y>0.0);}
accumBuffer[oi]=vec4f(hitColor*outputHit,outputHit);accumCount[oi]=(gen<<16u) | 1u;accumDepth[oi]=select(1.0,outputDepth,outputHit>0.5);}}}
return;}
let ox=select(0u,u32(params.upsample.y),n>1u);let oy=select(0u,u32(params.upsample.z),n>1u);let outX=gid.x*n+ox;let outY=gid.y*n+oy;if (outX>=outRes.x || outY>=outRes.y) {return;}
let outIdx=outY*outRes.x+outX;let packed=accumCount[outIdx];let count=select(0u,packed & 0xFFFFu,(packed>>16u)==gen);let t=select(1.0/(f32(count)+1.0),1.0,count==0u);let prev=accumBuffer[outIdx];let newRgb=mix(prev.rgb,premult,t);let newCov=mix(prev.w,hit,t);accumBuffer[outIdx]=vec4f(newRgb,newCov);accumCount[outIdx]=(gen<<16u) | min(count+1u,u32(params.misc2.x));if (hit>0.5) {accumDepth[outIdx]=depth;} else if (count==0u) {accumDepth[outIdx]=1.0;}}
`;if(!i.ShadersStoreWGSL[Ie])i.ShadersStoreWGSL[Ie]=ct;var ns=[he];for(let l of ns)if(!i.IncludesShadersStoreWGSL[l.name])i.IncludesShadersStoreWGSL[l.name]=l.shader;var tL={name:Ie,shader:ct};var qe="gpsHiZBuildComputeShader",ht=`struct GpsHiZParams {src : vec4u,
dst : vec4u,};@group(0) @binding(0) var<storage,read_write> hiZ : array<f32>;@group(0) @binding(1) var<uniform> params : GpsHiZParams;@compute @workgroup_size(8,8,1)
fn main(@builtin(global_invocation_id) gid : vec3u) {let dstW=params.dst.y;let dstH=params.dst.z;if (gid.x>=dstW || gid.y>=dstH) {return;}
let srcW=params.src.y;let srcH=params.src.z;let sx=gid.x*2u;let sy=gid.y*2u;let sxEnd=select(min(sx+1u,srcW-1u),srcW-1u,gid.x==dstW-1u);let syEnd=select(min(sy+1u,srcH-1u),srcH-1u,gid.y==dstH-1u);let base=params.src.x;var m=0.0;for (var y=sy; y<=syEnd; y=y+1u) {let row=base+y*srcW;for (var x=sx; x<=sxEnd; x=x+1u) {m=max(m,hiZ[row+x]);}}
hiZ[params.dst.x+gid.y*dstW+gid.x]=m;}
`;if(!i.ShadersStoreWGSL[qe])i.ShadersStoreWGSL[qe]=ht;var iL={name:qe,shader:ht};var Me={name:"splat",extensions:{".splat":{isBinary:!0},".ply":{isBinary:!0},".spz":{isBinary:!0},".json":{isBinary:!1},".sog":{isBinary:!0}}};ln();CR();var dt=256,os=512,Se=65535,ls=4294967295,ft=65536;function Jd(l){let f=l.m;return f[2]!==0||f[6]!==0||f[3]!==0||f[7]!==0}function Xm(l){if(l<1)return 0;return Math.ceil((l===1?3:l===2?8:l===3?15:24)*3/4)*4}class $m{_getMaxStorageBufferSize(){let f=this._engine.currentLimits;if(!f)return 134217728;return Math.min(f.maxStorageBufferBindingSize||134217728,f.maxBufferSize||134217728)}supportsWorkload(l,f,m,S){let v=this._getMaxStorageBufferSize(),M=Math.max(64,Xm(f));return l*M<=v&&m*S*4*Float32Array.BYTES_PER_ELEMENT<=v}constructor(l){this._preprocessShDegree=-1,this._means=null,this._colorOpacity=null,this._cov3d=null,this._sh=null,this._shDegree=0,this._weights=null,this._gsData=null,this._cdf=null,this._blockSums=null,this._gaussianCount=0,this._numBlocks=0,this.pointScale=1,this.kernelSize=0.3,this.minPixelSize=0,this.rightHandedSystem=!1,this.debugActive=0,this.isOrthographic=!1,this.compensation=!1,this.occlusionCulling=!1,this._imageBuffer=null,this._accumBuffer=null,this._accumDepth=null,this._accumCount=null,this._hiZ=null,this._hiZLevels=[],this._hiZBuildParams=[],this._boundHiZParams=null,this._width=0,this._height=0,this._outWidth=0,this._outHeight=0,this._upsampleN=1,this._jitterX=0,this._jitterY=0,this._view=null,this._viewProjection=null,this._projection=null,this._inverseProjection=null,this._projectedDepth=!1,this._reverseDepth=!1,this._projectedDepthSpan=new Float32Array([0,1]),this._near=0.1,this._far=1000,this._focalX=1000,this._focalY=1000,this._camX=0,this._camY=0,this._camZ=0,this._viewZMin=0.1,this._viewZMax=1000,this._projZ=new Float32Array([0,1,0,0]),this._frameIndex=0,this._parts=null,this._partBuffers=[],this._partUseFrames=[],this._partSlot=0,this._partCount=0,this._prevPartData=new Float32Array(0),this._accumGeneration=0,this._lastRenderedGeneration=-1,this._prevVp=new Float32Array(16),this._hasPrevVp=!1,this.maxAccumFrames=255,this._engine=l,this._preprocessBindings={means:{group:0,binding:0},colorOpacity:{group:0,binding:1},weights:{group:0,binding:2},gsData:{group:0,binding:3},uniforms:{group:0,binding:4},cov3d:{group:0,binding:5},sh:{group:0,binding:6},parts:{group:0,binding:7},hiZ:{group:0,binding:8}},this._scanBlocksCs=new Pr("gpsScanBlocks",l,"gpsScanBlocks",{bindingsMapping:{weights:{group:0,binding:0},cdf:{group:0,binding:1},blockSums:{group:0,binding:2}}}),this._scanSumsCs=new Pr("gpsScanSums",l,"gpsScanSums",{bindingsMapping:{blockSums:{group:0,binding:0},pointCount:{group:0,binding:1},indirectArgs:{group:0,binding:2}}}),this._scanAddCs=new Pr("gpsScanAdd",l,"gpsScanAdd",{bindingsMapping:{cdf:{group:0,binding:0},blockSums:{group:0,binding:1}}}),this._partitionCs=new Pr("gpsPartition",l,"gpsPartition",{bindingsMapping:{cdf:{group:0,binding:0},pointCount:{group:0,binding:1},partTable:{group:0,binding:2}}}),this._hiZBuildCs=new Pr("gpsHiZBuild",l,"gpsHiZBuild",{bindingsMapping:{hiZ:{group:0,binding:0},params:{group:0,binding:1}}});let f={cdf:{group:0,binding:0},gsData:{group:0,binding:1},imageBuffer:{group:0,binding:2},uniforms:{group:0,binding:3},pointCount:{group:0,binding:4},partTable:{group:0,binding:5}};this._splatCs=new Pr("gpsSplat",l,"gpsSplat",{bindingsMapping:f});let m={accumBuffer:{group:0,binding:0},params:{group:0,binding:1},imageBuffer:{group:0,binding:2},accumDepth:{group:0,binding:3},hiZ:{group:0,binding:4},accumCount:{group:0,binding:5}};this._resolveCs=new Pr("gpsResolve",l,"gpsResolve",{bindingsMapping:m}),this._uniforms=new q(l),this._uniforms.addUniform("view",16),this._uniforms.addUniform("viewProjection",16),this._uniforms.addUniform("resNearFar",4),this._uniforms.addUniform("params0",4),this._uniforms.addUniform("focal",4),this._uniforms.addUniform("camPosDeg",4),this._uniforms.addUniform("depthNorm",4),this._uniforms.addUniform("hiZInfo",4),this._uniforms.addUniform("misc",4),this._uniforms.addUniform("pixelMap",4),this._uniforms.addUniform("projection",16),this._uniforms.addUniform("inverseProjection",16),this._uniforms.addUniform("projectedDepth",4),this._resolveParams=new q(l),this._resolveParams.addUniform("resolution",2),this._resolveParams.addUniform("outResolution",2),this._resolveParams.addUniform("depthNorm",2),this._resolveParams.addUniform("colorMask",2),this._resolveParams.addUniform("upsample",4),this._resolveParams.addUniform("misc2",4),this._resolveParams.addUniform("projZ",4),this._resolveParams.addUniform("inverseProjection",16),this._resolveParams.addUniform("occlusion",4),this._pointCount=new Oi(l,4*Uint32Array.BYTES_PER_ELEMENT),this._indirectArgs=new Oi(l,3*Uint32Array.BYTES_PER_ELEMENT,98),this._partition=new Oi(l,(ft+1)*Uint32Array.BYTES_PER_ELEMENT),this._createPreprocessCs(0),this._splatCs.setUniformBuffer("uniforms",this._uniforms),this._resolveCs.setUniformBuffer("params",this._resolveParams),this._scanSumsCs.setStorageBuffer("pointCount",this._pointCount),this._scanSumsCs.setStorageBuffer("indirectArgs",this._indirectArgs),this._partitionCs.setStorageBuffer("pointCount",this._pointCount),this._partitionCs.setStorageBuffer("partTable",this._partition),this._splatCs.setStorageBuffer("pointCount",this._pointCount),this._splatCs.setStorageBuffer("partTable",this._partition)}_createPreprocessCs(l){this._preprocessShDegree=l;let f={...this._preprocessBindings};if(l<=0)delete f.sh;if(this._preprocessCs=new Pr("gpsPreprocess",this._engine,"gpsPreprocess",{bindingsMapping:f,defines:["#define SH_DEGREE "+l]}),this._preprocessCs.setUniformBuffer("uniforms",this._uniforms),this._parts)this._preprocessCs.setStorageBuffer("parts",this._parts);if(this._hiZ)this._preprocessCs.setStorageBuffer("hiZ",this._hiZ)}get accumBuffer(){return this._accumBuffer}get accumDepthBuffer(){return this._accumDepth}get renderedFrameCount(){return this._frameIndex}get accumulationVersion(){return this._accumGeneration}get pixelCycleLength(){return this._upsampleN*this._upsampleN}async readPointCountAsync(){let l=await this._pointCount.read(0,Uint32Array.BYTES_PER_ELEMENT);return new Uint32Array(l.buffer,l.byteOffset,1)[0]}get width(){return this._width}get height(){return this._height}get outputWidth(){return this._outWidth}get outputHeight(){return this._outHeight}get gaussianCount(){return this._gaussianCount}isReady(){return this._preprocessCs.isReady()&&this._scanBlocksCs.isReady()&&this._scanSumsCs.isReady()&&this._scanAddCs.isReady()&&this._partitionCs.isReady()&&this._splatCs.isReady()&&this._resolveCs.isReady()&&(!this.occlusionCulling||this._hiZBuildCs.isReady())}updateSplats(l,f,m,S,v,M){if(this._disposeGaussianBuffers(),this._gaussianCount=M,this._shDegree=S?v:0,this._shDegree!==this._preprocessShDegree)this._createPreprocessCs(this._shDegree);if(M===0)return;this._numBlocks=Math.ceil(M/os);let y=this._engine;if(this._means=new Oi(y,M*4*Float32Array.BYTES_PER_ELEMENT),this._means.update(l),this._cov3d=new Oi(y,M*4*Uint32Array.BYTES_PER_ELEMENT),this._cov3d.update(f),S&&this._shDegree>0)this._sh=new Oi(y,S.byteLength),this._sh.update(S);else this._sh=new Oi(y,Float32Array.BYTES_PER_ELEMENT);if(this._colorOpacity=new Oi(y,M*Uint32Array.BYTES_PER_ELEMENT),this._colorOpacity.update(m),this._weights=new Oi(y,M*Uint32Array.BYTES_PER_ELEMENT),this._cdf=new Oi(y,M*Uint32Array.BYTES_PER_ELEMENT),this._blockSums=new Oi(y,this._numBlocks*Uint32Array.BYTES_PER_ELEMENT),this._gsData=new Oi(y,M*64),this._preprocessCs.setStorageBuffer("means",this._means),this._preprocessCs.setStorageBuffer("colorOpacity",this._colorOpacity),this._preprocessCs.setStorageBuffer("weights",this._weights),this._preprocessCs.setStorageBuffer("gsData",this._gsData),this._preprocessCs.setStorageBuffer("cov3d",this._cov3d),this._shDegree>0)this._preprocessCs.setStorageBuffer("sh",this._sh);this._scanBlocksCs.setStorageBuffer("weights",this._weights),this._scanBlocksCs.setStorageBuffer("cdf",this._cdf),this._scanBlocksCs.setStorageBuffer("blockSums",this._blockSums),this._scanSumsCs.setStorageBuffer("blockSums",this._blockSums),this._scanAddCs.setStorageBuffer("cdf",this._cdf),this._scanAddCs.setStorageBuffer("blockSums",this._blockSums),this._partitionCs.setStorageBuffer("cdf",this._cdf),this._splatCs.setStorageBuffer("cdf",this._cdf),this._splatCs.setStorageBuffer("gsData",this._gsData),this.resetAccumulation()}resetAccumulation(){this._accumGeneration=this._accumGeneration+1&65535}setCamera(l,f,m,S,v,M,y,w,D,P,R){this._view=l,this._viewProjection=f,this._near=m,this._far=S,this._focalX=v,this._focalY=M,this._camX=y,this._camY=w,this._camZ=D,this._viewZMin=P,this._viewZMax=R}setProjectionZ(l,f,m,S){this._projZ[0]=l,this._projZ[1]=f,this._projZ[2]=m,this._projZ[3]=S,this._projection=null,this._inverseProjection=null,this._projectedDepth=!1}setProjectionMatrix(l,f,m=!1){let S=l.m;this.setProjectionZ(S[10],S[11],S[14],S[15]),this._projection=l,this._inverseProjection=f,this._projectedDepth=Jd(l),this._reverseDepth=m}_getProjectedDepthSpan(l=1,f=1){let m=this._inverseProjection.m,S=this.rightHandedSystem?-1:1,v=S*this._viewZMin,M=S*this._viewZMax,y=m[10]-v*m[11],w=m[10]-M*m[11];if(y*w<=0)return this._projectedDepthSpan[0]=0,this._projectedDepthSpan[1]=1,this._projectedDepthSpan;let D=1,P=0;for(let R=0;R<8;R++){let E=R&1?l:-1,B=R&2?f:-1,T=R&4?M:v,k=(T*(m[3]*E+m[7]*B+m[15])-(m[2]*E+m[6]*B+m[14]))/(m[10]-T*m[11]),U=Math.max(0,Math.min(1,this._reverseDepth?1-k:k));D=Math.min(D,U),P=Math.max(P,U)}return this._projectedDepthSpan[0]=D,this._projectedDepthSpan[1]=Math.max(D+0.000001,P),this._projectedDepthSpan}_matchesPartData(l,f){let m=f*40;if(!this._parts||this._partCount!==f||this._prevPartData.length!==m)return!1;for(let S=0;S<m;S++)if(this._prevPartData[S]!==l[S])return!1;return!0}setPartData(l,f){let m=this._engine,S=f*40,v=!this._matchesPartData(l,f);if(this._partCount!==f)this._disposePartBuffers(),this._partCount=f;let M=m.frameId;if(!v){if(this._parts)this._partUseFrames[this._partSlot]=M;return}if(this._prevPartData.length!==S)this._prevPartData=new Float32Array(S);if(this._prevPartData.set(l),this.resetAccumulation(),!this._parts||this._partUseFrames[this._partSlot]===M){let y=0;while(y<this._partBuffers.length&&this._partUseFrames[y]===M)y++;if(y===this._partBuffers.length)this._partBuffers.push(new Oi(m,S*Float32Array.BYTES_PER_ELEMENT)),this._partUseFrames.push(-1);this._partSlot=y,this._parts=this._partBuffers[y],this._preprocessCs.setStorageBuffer("parts",this._parts)}this._partUseFrames[this._partSlot]=M,this._parts.update(l)}_disposePartBuffers(){for(let l of this._partBuffers)l.dispose();this._partBuffers.length=0,this._partUseFrames.length=0,this._partSlot=0,this._parts=null}_ensurePixelBuffers(l,f,m,S){let v=this._engine,M=l!==this._width||f!==this._height||!this._imageBuffer,y=m!==this._outWidth||S!==this._outHeight||!this._accumBuffer;if(M){this._width=l,this._height=f;let w=l*f;this._imageBuffer?.dispose(),this._imageBuffer=new Oi(v,w*Uint32Array.BYTES_PER_ELEMENT);let D=new Uint32Array(w);D.fill(ls),this._imageBuffer.update(D),this._splatCs.setStorageBuffer("imageBuffer",this._imageBuffer),this._resolveCs.setStorageBuffer("imageBuffer",this._imageBuffer)}if(!this._hiZ||this.occlusionCulling!==this._hiZLevels.length>0||this.occlusionCulling&&M){this._hiZLevels=[];let w=1;if(this.occlusionCulling){w=0;let D=Math.floor(Math.log2(Math.max(l,f)))+1;for(let P=0;P<D;P++){let R=Math.max(1,l>>P),E=Math.max(1,f>>P);this._hiZLevels.push({offset:w,w:R,h:E}),w+=R*E}}this._hiZ?.dispose(),this._hiZ=new Oi(v,w*Float32Array.BYTES_PER_ELEMENT),this._hiZ.update(new Float32Array(w).fill(1000000000000000000000000000000)),this._preprocessCs.setStorageBuffer("hiZ",this._hiZ),this._resolveCs.setStorageBuffer("hiZ",this._hiZ),this._hiZBuildCs.setStorageBuffer("hiZ",this._hiZ);for(let D of this._hiZBuildParams)D.dispose();this._hiZBuildParams=[],this._boundHiZParams=null;for(let D=1;D<this._hiZLevels.length;D++){let P=this._hiZLevels[D-1],R=this._hiZLevels[D],E=new q(v);E.addUniform("src",4),E.addUniform("dst",4),E.updateUInt4("src",P.offset,P.w,P.h,0),E.updateUInt4("dst",R.offset,R.w,R.h,0),E.update(),this._hiZBuildParams.push(E)}}if(y){this._outWidth=m,this._outHeight=S;let w=m*S;this._accumBuffer?.dispose(),this._accumBuffer=new Oi(v,w*4*Float32Array.BYTES_PER_ELEMENT),this._accumDepth?.dispose(),this._accumDepth=new Oi(v,w*Float32Array.BYTES_PER_ELEMENT),this._accumCount?.dispose(),this._accumCount=new Oi(v,w*Uint32Array.BYTES_PER_ELEMENT),this._resolveCs.setStorageBuffer("accumBuffer",this._accumBuffer),this._resolveCs.setStorageBuffer("accumDepth",this._accumDepth),this._resolveCs.setStorageBuffer("accumCount",this._accumCount),this.resetAccumulation()}}renderToBuffer(l,f,m=l,S=f,v=1,M=0,y=0){if(l<=0||f<=0||m<=0||S<=0)return!1;if(this._upsampleN=Math.max(1,Math.round(v)),this._jitterX=M,this._jitterY=y,this._ensurePixelBuffers(l,f,m,S),this._gaussianCount===0||!this._parts||!this._view||!this._viewProjection||!this.isReady())return!1;let w=this._viewProjection.m,D=!this._hasPrevVp;for(let G=0;G<16;G++)if(Math.abs(w[G]-this._prevVp[G])>0.00001){D=!0;break}if(D)this.resetAccumulation(),this._prevVp.set(w),this._hasPrevVp=!0;let P=this._accumGeneration!==this._lastRenderedGeneration;this._lastRenderedGeneration=this._accumGeneration;let R=this._upsampleN,E=(R/2-this._jitterX-0.5)/R,B=(R/2-this._jitterY-0.5)/R,T=Math.imul(this._frameIndex+1,2654435761)>>>16&65535,k=this._shDegree>0?8:1;this._uniforms.updateMatrix("view",this._view),this._uniforms.updateMatrix("viewProjection",this._viewProjection),this._uniforms.updateFloat4("resNearFar",l,f,this._near,this._far),this._uniforms.updateFloat4("params0",this._gaussianCount,this.kernelSize*0.25/(R*R),this.pointScale,this._frameIndex%65536),this._uniforms.updateFloat4("focal",this._focalX,this._focalY,this.rightHandedSystem?1:0,this.isOrthographic?1:0),this._uniforms.updateFloat4("camPosDeg",this._camX,this._camY,this._camZ,this._shDegree),this._uniforms.updateFloat4("depthNorm",this._viewZMin,this._viewZMax,this.debugActive,this.compensation?1:0),this._uniforms.updateFloat4("hiZInfo",l,f,this._hiZLevels.length,this.occlusionCulling&&!P?1:0);let U=(this._projection?1:0)|(this._projectedDepth?2:0)|(this._reverseDepth?4:0),N=this._projectedDepth?this._getProjectedDepthSpan(Math.max(1,2*l*R/this._outWidth-1),Math.max(1,2*f*R/this._outHeight-1)):null;if(this._uniforms.updateFloat4("misc",R,this.minPixelSize,T,U),this._uniforms.updateFloat4("pixelMap",this._outWidth/R,this._outHeight/R,E,B),this._projection&&this._inverseProjection)this._uniforms.updateMatrix("projection",this._projection),this._uniforms.updateMatrix("inverseProjection",this._inverseProjection);this._uniforms.updateFloat4("projectedDepth",N?.[0]??0,N?.[1]??1,k,0),this._uniforms.update(),this._resolveParams.updateFloat2("resolution",l,f),this._resolveParams.updateFloat2("outResolution",this._outWidth,this._outHeight),this._resolveParams.updateFloat2("depthNorm",N?.[0]??this._viewZMin,N?.[1]??this._viewZMax),this._resolveParams.updateFloat2("colorMask",T,k),this._resolveParams.updateFloat4("upsample",R,this._jitterX,this._jitterY,this._accumGeneration),this._resolveParams.updateFloat4("misc2",Math.max(1,Math.min(65535,Math.floor(this.maxAccumFrames))),P?1:0,this._reverseDepth?1:0,this._projectedDepth?1:0);let A=this.rightHandedSystem?-1:1;if(this._resolveParams.updateFloat4("projZ",this._projZ[0]*A,this._projZ[1]*A,this._projZ[2],this._projZ[3]),this._inverseProjection)this._resolveParams.updateMatrix("inverseProjection",this._inverseProjection);this._resolveParams.updateFloat4("occlusion",this.occlusionCulling?1:0,0,0,0),this._resolveParams.update();let z=Math.ceil(this._gaussianCount/dt);if(this._partUseFrames[this._partSlot]=this._engine.frameId,this._preprocessCs.dispatch(Math.min(z,Se),Math.ceil(z/Se),1),this._scanBlocksCs.dispatch(Math.min(this._numBlocks,Se),Math.ceil(this._numBlocks/Se),1),this._scanSumsCs.dispatch(1,1,1),this._scanAddCs.dispatch(Math.min(z,Se),Math.ceil(z/Se),1),this._partitionCs.dispatch(Math.ceil((ft+1)/dt),1,1),this._splatCs.dispatchIndirect(this._indirectArgs),this._resolveCs.dispatch(Math.ceil(l/8),Math.ceil(f/8),1),this.occlusionCulling)for(let G=1;G<this._hiZLevels.length;G++){let Z=this._hiZLevels[G],W=this._hiZBuildParams[G-1];if(W!==this._boundHiZParams)this._hiZBuildCs.setUniformBuffer("params",W),this._boundHiZParams=W;this._hiZBuildCs.dispatch(Math.ceil(Z.w/8),Math.ceil(Z.h/8),1)}return this._frameIndex++,!0}_disposeGaussianBuffers(){this._means?.dispose(),this._colorOpacity?.dispose(),this._cov3d?.dispose(),this._sh?.dispose(),this._weights?.dispose(),this._gsData?.dispose(),this._cdf?.dispose(),this._blockSums?.dispose(),this._means=null,this._colorOpacity=null,this._cov3d=null,this._sh=null,this._weights=null,this._gsData=null,this._cdf=null,this._blockSums=null,this._gaussianCount=0,this._numBlocks=0}dispose(){this._disposeGaussianBuffers(),this._imageBuffer?.dispose(),this._accumBuffer?.dispose(),this._accumDepth?.dispose(),this._accumCount?.dispose(),this._accumDepth=null,this._imageBuffer=null,this._accumBuffer=null,this._accumCount=null,this._hiZ?.dispose(),this._hiZ=null,this._hiZLevels=[];for(let l of this._hiZBuildParams)l.dispose();this._hiZBuildParams=[],this._boundHiZParams=null,this._disposePartBuffers(),this._partCount=0,this._pointCount.dispose(),this._indirectArgs.dispose(),this._partition.dispose(),this._uniforms.dispose(),this._resolveParams.dispose(),this._width=0,this._height=0,this._outWidth=0,this._outHeight=0}}class Hm extends xe{constructor(l,f){super(l,f,{vertex:"gaussianPointSplattingBlit",fragment:"gaussianPointSplattingBlit"},{attributes:["position"],uniforms:["resolution","projZ","inverseProjection","useInverseProjection","logarithmicDepthConstant"],storageBuffers:["accumBuffer","accumDepth"],shaderLanguage:1,needAlphaBlending:!0});this._resolution=new g,this._projZ=new I,this.backFaceCulling=!1,this.alphaMode=7,this.setFloat("logarithmicDepthConstant",0),this.setFloat("useInverseProjection",0)}setAccumBuffer(l){this.setStorageBuffer("accumBuffer",l)}setAccumDepthBuffer(l){this.setStorageBuffer("accumDepth",l)}setResolution(l,f){this.setVector2("resolution",this._resolution.set(l,f))}setProjectionZ(l,f,m,S){this.setVector4("projZ",this._projZ.set(l,f,m,S)),this.setFloat("useInverseProjection",0)}setInverseProjection(l){this.setMatrix("inverseProjection",l),this.setFloat("useInverseProjection",1)}setLogarithmicDepthConstant(l){this.setFloat("logarithmicDepthConstant",l)}}class Ym extends xe{constructor(l,f){super(l,f,{vertex:"gaussianPointSplattingBlit",fragment:"gaussianPointSplattingDepthBlit"},{attributes:["position"],uniforms:["resolution","depthValues","projZ","inverseProjection","useInverseProjection","reverseDepth"],storageBuffers:["accumBuffer","accumDepth"],shaderLanguage:1,needAlphaBlending:!1});this._resolution=new g,this._projZ=new I,this._depthValues=new g,this.backFaceCulling=!1,this.alphaMode=0,this.forceDepthWrite=!0,this.setFloat("useInverseProjection",0)}setAccumBuffer(l){this.setStorageBuffer("accumBuffer",l)}setAccumDepthBuffer(l){this.setStorageBuffer("accumDepth",l)}setResolution(l,f){this.setVector2("resolution",this._resolution.set(l,f))}setProjectionZ(l,f,m,S){this.setVector4("projZ",this._projZ.set(l,f,m,S)),this.setFloat("useInverseProjection",0)}setInverseProjection(l){this.setMatrix("inverseProjection",l),this.setFloat("useInverseProjection",1)}setDepthValues(l,f){this.setVector2("depthValues",this._depthValues.set(l,f))}setReverseDepth(l){this.setFloat("reverseDepth",l?1:0)}}class _t extends me{constructor(){super(...arguments);this.GS_DBG_ENABLED=!1,this.GS_DBG_CLIP=0,this.GS_DBG_CULL_OPACITY=0,this.GS_DBG_CULL_SIZE=0,this.GS_DBG_OPACITY_SCALE=0,this.GS_DBG_OPACITY_SATURATE=0,this.GS_DBG_SH_DC=1,this.GS_DBG_SH_ORDER1=1,this.GS_DBG_SH_ORDER2=1,this.GS_DBG_SH_ORDER3=1,this.GS_DBG_SH_ORDER4=1}}var We=10;class hl extends it{constructor(l){super(l,"GaussianSplattingDebug",200,new _t,!0,!0);this._clippingBox=null,this._opacityCulling=null,this._sizeCulling=null,this._opacityScale=1,this._opacitySaturate=!1,this._shDc=!0,this._shOrder1=!0,this._shOrder2=!0,this._shOrder3=!0,this._shOrder4=!0,this._partCount=0,this._partClippingBoxes=[],this._partOpacityCullings=[],this._partSizeCullings=[],this._partOpacityScales=[],this._partOpacitySaturates=[],this._partShDcs=[],this._partShOrder1s=[],this._partShOrder2s=[],this._partShOrder3s=[],this._partShOrder4s=[],this._dbgPartDataTexture=null,this._textureDirty=!1,this._maxPartCount=0,this._resolvedPartData=null,this._mutableValuesSnapshot=null,this._partArrays=[this._partClippingBoxes,this._partOpacityCullings,this._partSizeCullings,this._partOpacityScales,this._partOpacitySaturates,this._partShDcs,this._partShOrder1s,this._partShOrder2s,this._partShOrder3s,this._partShOrder4s]}get isDebugActive(){return this._isAnyFeatureActive()}getResolvedPartData(l,f){if(!this._maxPartCount)this._maxPartCount=go(f);let m=this._refreshMutableValuesSnapshot(l);if(!this._resolvedPartData||this._resolvedPartData.partCount!==l||m)this._resolvedPartData={partCount:l,data:this._buildTextureData(l),maxPartCount:this._maxPartCount};return this._resolvedPartData}_refreshMutableValuesSnapshot(l){let f=l+1,m=this._mutableValuesSnapshot,S=!1;if(!m||m.length!==f*We)m=new Float64Array(f*We),this._mutableValuesSnapshot=m,S=!0;for(let v=0;v<f;v++){let M=v*We,y=v<l?this._partClippingBoxes[v]??this._clippingBox:this._clippingBox;if(this._diffMutableValue(m,M,y?y.min.x:0))S=!0;if(this._diffMutableValue(m,M+1,y?y.min.y:0))S=!0;if(this._diffMutableValue(m,M+2,y?y.min.z:0))S=!0;if(this._diffMutableValue(m,M+3,y?y.max.x:0))S=!0;if(this._diffMutableValue(m,M+4,y?y.max.y:0))S=!0;if(this._diffMutableValue(m,M+5,y?y.max.z:0))S=!0;let w=v<l?this._partOpacityCullings[v]??this._opacityCulling:this._opacityCulling;if(this._diffMutableValue(m,M+6,w?w.min:0))S=!0;if(this._diffMutableValue(m,M+7,w?w.max:0))S=!0;let D=v<l?this._partSizeCullings[v]??this._sizeCulling:this._sizeCulling;if(this._diffMutableValue(m,M+8,D?D.min:0))S=!0;if(this._diffMutableValue(m,M+9,D?D.max:0))S=!0}return S}_diffMutableValue(l,f,m){if(l[f]===m)return!1;return l[f]=m,!0}_isAnyFeatureActive(){return this._clippingBox!==null||this._opacityCulling!==null||this._sizeCulling!==null||this._opacityScale!==1||this._opacitySaturate||!this._shDc||!this._shOrder1||!this._shOrder2||!this._shOrder3||!this._shOrder4||this._partClippingBoxes.some((l)=>l!==null)||this._partOpacityCullings.some((l)=>l!==null)||this._partSizeCullings.some((l)=>l!==null)||this._partOpacityScales.some((l)=>l!==null)||this._partOpacitySaturates.some((l)=>l!==null)||this._partShDcs.some((l)=>l!==null)||this._partShOrder1s.some((l)=>l!==null)||this._partShOrder2s.some((l)=>l!==null)||this._partShOrder3s.some((l)=>l!==null)||this._partShOrder4s.some((l)=>l!==null)}_markDirty(){this.markAllDefinesAsDirty(),this._textureDirty=!0,this._resolvedPartData=null}get partCount(){return this._partCount}set partCount(l){if(this._partCount!==l)this._partCount=l,this._markDirty()}setPartOptions(l,f){if(this._partCount===0){c.Error("GaussianSplattingDebugMaterialPlugin.setPartOptions: called on a non-compound mesh. partCount is 0.");return}if(f.clippingBox!==void 0)this._partClippingBoxes[l]=f.clippingBox;if(f.opacityCulling!==void 0)this._partOpacityCullings[l]=f.opacityCulling;if(f.sizeCulling!==void 0)this._partSizeCullings[l]=f.sizeCulling;if(f.opacityScale!==void 0)this._partOpacityScales[l]=f.opacityScale;if(f.opacitySaturate!==void 0)this._partOpacitySaturates[l]=f.opacitySaturate;if(f.shDc!==void 0)this._partShDcs[l]=f.shDc;if(f.shOrder1!==void 0)this._partShOrder1s[l]=f.shOrder1;if(f.shOrder2!==void 0)this._partShOrder2s[l]=f.shOrder2;if(f.shOrder3!==void 0)this._partShOrder3s[l]=f.shOrder3;if(f.shOrder4!==void 0)this._partShOrder4s[l]=f.shOrder4;this._markDirty()}clearPartOptions(l){this._partClippingBoxes[l]=null,this._partOpacityCullings[l]=null,this._partSizeCullings[l]=null,this._partOpacityScales[l]=null,this._partOpacitySaturates[l]=null,this._partShDcs[l]=null,this._partShOrder1s[l]=null,this._partShOrder2s[l]=null,this._partShOrder3s[l]=null,this._partShOrder4s[l]=null,this._markDirty()}shiftPartOptions(l){for(let f of this._partArrays)if(l<f.length)f.splice(l,1);this._markDirty()}get clippingBox(){return this._clippingBox}set clippingBox(l){this._clippingBox=l,this._markDirty()}get opacityCulling(){return this._opacityCulling}set opacityCulling(l){this._opacityCulling=l,this._markDirty()}get sizeCulling(){return this._sizeCulling}set sizeCulling(l){this._sizeCulling=l,this._markDirty()}get opacityScale(){return this._opacityScale}set opacityScale(l){this._opacityScale=l,this._markDirty()}get opacitySaturate(){return this._opacitySaturate}set opacitySaturate(l){this._opacitySaturate=l,this._markDirty()}get shDc(){return this._shDc}set shDc(l){this._shDc=l,this._markDirty()}get shOrder1(){return this._shOrder1}set shOrder1(l){this._shOrder1=l,this._markDirty()}get shOrder2(){return this._shOrder2}set shOrder2(l){this._shOrder2=l,this._markDirty()}get shOrder3(){return this._shOrder3}set shOrder3(l){this._shOrder3=l,this._markDirty()}get shOrder4(){return this._shOrder4}set shOrder4(l){this._shOrder4=l,this._markDirty()}getSamplers(l){l.push("dbgPartData")}getClassName(){return"GaussianSplattingDebugMaterialPlugin"}isCompatible(l){switch(l){case 0:case 1:return!0;default:return!1}}isReadyForSubMesh(l,f,m,S){return!0}prepareDefines(l){l.GS_DBG_ENABLED=this._isAnyFeatureActive(),l.GS_DBG_CLIP=this._clippingBox!==null||this._partClippingBoxes.some((f)=>f!==null)?1:0,l.GS_DBG_CULL_OPACITY=this._opacityCulling!==null||this._partOpacityCullings.some((f)=>f!==null)?1:0,l.GS_DBG_CULL_SIZE=this._sizeCulling!==null||this._partSizeCullings.some((f)=>f!==null)?1:0,l.GS_DBG_OPACITY_SCALE=this._opacityScale!==1||this._partOpacityScales.some((f)=>f!==null)?1:0,l.GS_DBG_OPACITY_SATURATE=this._opacitySaturate||this._partOpacitySaturates.some((f)=>f!==null)?1:0,l.GS_DBG_SH_DC=!this._shDc||this._partShDcs.some((f)=>f!==null)?0:1,l.GS_DBG_SH_ORDER1=!this._shOrder1||this._partShOrder1s.some((f)=>f!==null)?0:1,l.GS_DBG_SH_ORDER2=!this._shOrder2||this._partShOrder2s.some((f)=>f!==null)?0:1,l.GS_DBG_SH_ORDER3=!this._shOrder3||this._partShOrder3s.some((f)=>f!==null)?0:1,l.GS_DBG_SH_ORDER4=!this._shOrder4||this._partShOrder4s.some((f)=>f!==null)?0:1}getCustomCode(l,f=0){if(f===1)return this._getCustomCodeWGSL(l);return this._getCustomCodeGLSL(l)}_getCustomCodeGLSL(l){if(l==="vertex")return{CUSTOM_VERTEX_DEFINITIONS:`
#if defined(GS_DBG_ENABLED) && GS_DBG_CLIP == 1 && !defined(IS_COMPOUND)
uniform vec3 dbgClipMin;
uniform vec3 dbgClipMax;
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_OPACITY == 1 && !defined(IS_COMPOUND)
uniform float dbgMinOpacity;
uniform float dbgMaxOpacity;
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_SIZE == 1 && !defined(IS_COMPOUND)
uniform float dbgMinSize;
uniform float dbgMaxSize;
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_OPACITY_SCALE == 1 && !defined(IS_COMPOUND)
uniform float dbgOpacityScale;
#endif
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
uniform sampler2D dbgPartData;
${hn(0)}
#endif
`,CUSTOM_VERTEX_UPDATE:`
#if defined(GS_DBG_ENABLED) && GS_DBG_CLIP == 1 && !defined(IS_COMPOUND)
    if (worldPos.x < dbgClipMin.x || worldPos.x > dbgClipMax.x ||
        worldPos.y < dbgClipMin.y || worldPos.y > dbgClipMax.y ||
        worldPos.z < dbgClipMin.z || worldPos.z > dbgClipMax.z) {
        scale = vec2(0.0);
    }
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_OPACITY == 1 && !defined(IS_COMPOUND)
    if (splat.color.w < dbgMinOpacity || splat.color.w > dbgMaxOpacity) {
        scale = vec2(0.0);
    }
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_SIZE == 1 && !defined(IS_COMPOUND)
    {
        float _d0 = splat.covA.x; float _d1 = splat.covA.y; float _d2 = splat.covA.z;
        float _d3 = splat.covA.w; float _d4 = splat.covB.x; float _d5 = splat.covB.y;
        float _det = _d0*(_d3*_d5 - _d4*_d4) - _d1*(_d1*_d5 - _d4*_d2) + _d2*(_d1*_d4 - _d3*_d2);
        float _sz = pow(abs(_det), 1.0/6.0);
        if (_sz < dbgMinSize || _sz > dbgMaxSize) {
            scale = vec2(0.0);
        }
    }
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_OPACITY_SCALE == 1 && !defined(IS_COMPOUND)
    vColor.w *= dbgOpacityScale;
#endif
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
    {
        int _pIdx = int(splat.partIndex);
        vPartIndex = float(splat.partIndex);
        vec4 _row0 = texelFetch(dbgPartData, ivec2(_pIdx, 0), 0);
        vec4 _row1 = texelFetch(dbgPartData, ivec2(_pIdx, 1), 0);
        vec4 _row2 = texelFetch(dbgPartData, ivec2(_pIdx, 2), 0);
        vec3 _clipMin = _row0.xyz;
        vec3 _clipMax = vec3(_row0.w, _row1.xy);
        float _minOp = _row1.z;
        float _maxOp = _row1.w;
        float _minSz = _row2.x;
        float _maxSz = _row2.y;
        float _opSc  = _row2.z;
        #if GS_DBG_CLIP == 1
        if (worldPos.x < _clipMin.x || worldPos.x > _clipMax.x ||
            worldPos.y < _clipMin.y || worldPos.y > _clipMax.y ||
            worldPos.z < _clipMin.z || worldPos.z > _clipMax.z) {
            scale = vec2(0.0);
        }
        #endif
        #if GS_DBG_CULL_OPACITY == 1
        if (splat.color.w < _minOp || splat.color.w > _maxOp) {
            scale = vec2(0.0);
        }
        #endif
        #if GS_DBG_CULL_SIZE == 1
        {
            float _d0 = splat.covA.x; float _d1 = splat.covA.y; float _d2 = splat.covA.z;
            float _d3 = splat.covA.w; float _d4 = splat.covB.x; float _d5 = splat.covB.y;
            float _det = _d0*(_d3*_d5 - _d4*_d4) - _d1*(_d1*_d5 - _d4*_d2) + _d2*(_d1*_d4 - _d3*_d2);
            float _sz = pow(abs(_det), 1.0/6.0);
            if (_sz < _minSz || _sz > _maxSz) {
                scale = vec2(0.0);
            }
        }
        #endif
        #if GS_DBG_OPACITY_SCALE == 1
        vColor.w *= _opSc;
        #endif
    }
#endif
`};else if(l==="fragment")return{CUSTOM_FRAGMENT_DEFINITIONS:`
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
uniform sampler2D dbgPartData;
${hn(0)}
#endif
`,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
    if (texelFetch(dbgPartData, ivec2(int(vPartIndex + 0.5), 2), 0).w > 0.5) { finalColor.a = vColor.a; }
#elif defined(GS_DBG_ENABLED) && GS_DBG_OPACITY_SATURATE == 1
    finalColor.a = vColor.a;
#endif
`};return null}_getCustomCodeWGSL(l){if(l==="vertex")return{CUSTOM_VERTEX_DEFINITIONS:`
#if defined(GS_DBG_ENABLED) && GS_DBG_CLIP == 1 && !defined(IS_COMPOUND)
uniform dbgClipMin: vec3f;
uniform dbgClipMax: vec3f;
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_OPACITY == 1 && !defined(IS_COMPOUND)
uniform dbgMinOpacity: f32;
uniform dbgMaxOpacity: f32;
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_SIZE == 1 && !defined(IS_COMPOUND)
uniform dbgMinSize: f32;
uniform dbgMaxSize: f32;
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_OPACITY_SCALE == 1 && !defined(IS_COMPOUND)
uniform dbgOpacityScale: f32;
#endif
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
var dbgPartData: texture_2d<f32>;
${hn(1)}
#endif
`,CUSTOM_VERTEX_UPDATE:`
#if defined(GS_DBG_ENABLED) && GS_DBG_CLIP == 1 && !defined(IS_COMPOUND)
    if (worldPos.x < uniforms.dbgClipMin.x || worldPos.x > uniforms.dbgClipMax.x ||
        worldPos.y < uniforms.dbgClipMin.y || worldPos.y > uniforms.dbgClipMax.y ||
        worldPos.z < uniforms.dbgClipMin.z || worldPos.z > uniforms.dbgClipMax.z) {
        scale = vec2f(0.0);
    }
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_OPACITY == 1 && !defined(IS_COMPOUND)
    if (splat.color.w < uniforms.dbgMinOpacity || splat.color.w > uniforms.dbgMaxOpacity) {
        scale = vec2f(0.0);
    }
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_CULL_SIZE == 1 && !defined(IS_COMPOUND)
    {
        let _d0 = splat.covA.x; let _d1 = splat.covA.y; let _d2 = splat.covA.z;
        let _d3 = splat.covA.w; let _d4 = splat.covB.x; let _d5 = splat.covB.y;
        let _det = _d0*(_d3*_d5 - _d4*_d4) - _d1*(_d1*_d5 - _d4*_d2) + _d2*(_d1*_d4 - _d3*_d2);
        let _sz = pow(abs(_det), 1.0/6.0);
        if (_sz < uniforms.dbgMinSize || _sz > uniforms.dbgMaxSize) {
            scale = vec2f(0.0);
        }
    }
#endif
#if defined(GS_DBG_ENABLED) && GS_DBG_OPACITY_SCALE == 1 && !defined(IS_COMPOUND)
    vertexOutputs.vColor.w *= uniforms.dbgOpacityScale;
#endif
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
    {
        let _pIdx = i32(splat.partIndex);
        vertexOutputs.vPartIndex = f32(splat.partIndex);
        let _row0 = textureLoad(dbgPartData, vec2i(_pIdx, 0), 0);
        let _row1 = textureLoad(dbgPartData, vec2i(_pIdx, 1), 0);
        let _row2 = textureLoad(dbgPartData, vec2i(_pIdx, 2), 0);
        let _clipMin = _row0.xyz;
        let _clipMax = vec3f(_row0.w, _row1.xy);
        let _minOp = _row1.z;
        let _maxOp = _row1.w;
        let _minSz = _row2.x;
        let _maxSz = _row2.y;
        let _opSc  = _row2.z;
        #if GS_DBG_CLIP == 1
        if (worldPos.x < _clipMin.x || worldPos.x > _clipMax.x ||
            worldPos.y < _clipMin.y || worldPos.y > _clipMax.y ||
            worldPos.z < _clipMin.z || worldPos.z > _clipMax.z) {
            scale = vec2f(0.0);
        }
        #endif
        #if GS_DBG_CULL_OPACITY == 1
        if (splat.color.w < _minOp || splat.color.w > _maxOp) {
            scale = vec2f(0.0);
        }
        #endif
        #if GS_DBG_CULL_SIZE == 1
        {
            let _d0 = splat.covA.x; let _d1 = splat.covA.y; let _d2 = splat.covA.z;
            let _d3 = splat.covA.w; let _d4 = splat.covB.x; let _d5 = splat.covB.y;
            let _det = _d0*(_d3*_d5 - _d4*_d4) - _d1*(_d1*_d5 - _d4*_d2) + _d2*(_d1*_d4 - _d3*_d2);
            let _sz = pow(abs(_det), 1.0/6.0);
            if (_sz < _minSz || _sz > _maxSz) {
                scale = vec2f(0.0);
            }
        }
        #endif
        #if GS_DBG_OPACITY_SCALE == 1
        vertexOutputs.vColor.w *= _opSc;
        #endif
    }
#endif
`};else if(l==="fragment")return{CUSTOM_FRAGMENT_DEFINITIONS:`
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
var dbgPartData: texture_2d<f32>;
${hn(1)}
#endif
`,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
#if defined(GS_DBG_ENABLED) && IS_COMPOUND
    if (textureLoad(dbgPartData, vec2i(i32(fragmentInputs.vPartIndex + 0.5), 2), 0).w > 0.5) {
        let _gsdbgA: f32 = -dot(fragmentInputs.vPosition, fragmentInputs.vPosition);
        if (_gsdbgA > -4.0) { finalColor.a = fragmentInputs.vColor.a; }
    }
#elif defined(GS_DBG_ENABLED) && GS_DBG_OPACITY_SATURATE == 1
    {
        let _gsdbgA: f32 = -dot(fragmentInputs.vPosition, fragmentInputs.vPosition);
        if (_gsdbgA > -4.0) {
            finalColor.a = fragmentInputs.vColor.a;
        }
    }
#endif
`};return null}getUniforms(){return{externalUniforms:["dbgClipMin","dbgClipMax","dbgMinOpacity","dbgMaxOpacity","dbgMinSize","dbgMaxSize","dbgOpacityScale"]}}_buildTextureData(l){let f=this._maxPartCount,m=new Float32Array(f*5*4);for(let S=0;S<f;S++){let v=S*4,M=(f+S)*4,y=(f*2+S)*4,w=(f*3+S)*4,D=(f*4+S)*4,P=S<l?this._partClippingBoxes[S]??this._clippingBox:this._clippingBox;if(P)m[v]=P.min.x,m[v+1]=P.min.y,m[v+2]=P.min.z,m[v+3]=P.max.x,m[M]=P.max.y,m[M+1]=P.max.z;else m[v]=-1e9,m[v+1]=-1e9,m[v+2]=-1e9,m[v+3]=1e9,m[M]=1e9,m[M+1]=1e9;let R=S<l?this._partOpacityCullings[S]??this._opacityCulling:this._opacityCulling;m[M+2]=R?R.min:0,m[M+3]=R?R.max:1;let E=S<l?this._partSizeCullings[S]??this._sizeCulling:this._sizeCulling;m[y]=E?E.min:0,m[y+1]=E?E.max:1e9,m[y+2]=S<l?this._partOpacityScales[S]??this._opacityScale:this._opacityScale;let B=S<l?this._partOpacitySaturates[S]??this._opacitySaturate:this._opacitySaturate;m[y+3]=B?1:0,m[w]=(S<l?this._partShDcs[S]??this._shDc:this._shDc)?1:0,m[w+1]=(S<l?this._partShOrder1s[S]??this._shOrder1:this._shOrder1)?1:0,m[w+2]=(S<l?this._partShOrder2s[S]??this._shOrder2:this._shOrder2)?1:0,m[w+3]=(S<l?this._partShOrder3s[S]??this._shOrder3:this._shOrder3)?1:0,m[D]=(S<l?this._partShOrder4s[S]??this._shOrder4:this._shOrder4)?1:0}return m}_updateOrCreateTexture(l){if(!this._maxPartCount)this._maxPartCount=go(l.getEngine());let f=this._buildTextureData(this._partCount);if(!this._dbgPartDataTexture)this._dbgPartDataTexture=pe.CreateRGBATexture(f,this._maxPartCount,5,l,!1,!1,1,1);else this._dbgPartDataTexture.update(f);this._textureDirty=!1}bindForSubMesh(l,f,m,S){let v=S.effect;if(!v)return;if(this._partCount>0&&this._isAnyFeatureActive()){if(this._textureDirty||!this._dbgPartDataTexture)this._updateOrCreateTexture(f);if(this._dbgPartDataTexture)v.setTexture("dbgPartData",this._dbgPartDataTexture)}else if(this._partCount===0){if(this._clippingBox)v.setVector3("dbgClipMin",this._clippingBox.min),v.setVector3("dbgClipMax",this._clippingBox.max);if(this._opacityCulling)v.setFloat("dbgMinOpacity",this._opacityCulling.min),v.setFloat("dbgMaxOpacity",this._opacityCulling.max);if(this._sizeCulling)v.setFloat("dbgMinSize",this._sizeCulling.min),v.setFloat("dbgMaxSize",this._sizeCulling.max);if(this._opacityScale!==1)v.setFloat("dbgOpacityScale",this._opacityScale)}}dispose(l){this._dbgPartDataTexture?.dispose(),this._dbgPartDataTexture=null}}var pt=!1;function FS(){if(pt)return;pt=!0,o("BABYLON.GaussianSplattingDebugMaterialPlugin",hl)}var qd=(()=>{var l;let f=it,m=[],S;return l=class extends f{get isEnabled(){return this._isEnabled}set isEnabled(M){if(this._isEnabled===M)return;this._isEnabled=M,this._onIsEnabledChanged()}_onIsEnabledChanged(){}constructor(M,y,w){super(M,"GaussianSplatSolidColor",200);this._partColors=t(this,m),this._isEnabled=!0,this._partColorArray=[],this._partColors=y,this._maxPartCount=w??go(M.getScene().getEngine()),this._enable(!0)}updatePartColors(M){this._partColors=M}getClassName(){return"GaussianSplattingSolidColorMaterialPlugin"}isCompatible(M){switch(M){case 0:case 1:return!0;default:return!1}}isReadyForSubMesh(M,y,w,D){return!0}getCustomCode(M,y=0){let w=this._maxPartCount;if(y===1)return this._getCustomCodeWGSL(M,w);return this._getCustomCodeGLSL(M,w)}_getCustomCodeGLSL(M,y){if(M==="vertex")return{CUSTOM_VERTEX_DEFINITIONS:hn(0),CUSTOM_VERTEX_UPDATE:`
#if IS_COMPOUND
    vPartIndex = float(splat.partIndex);
#else
    vPartIndex = 0.0;
#endif
                `};else if(M==="fragment")return{CUSTOM_FRAGMENT_DEFINITIONS:`
${hn(0)}
uniform float solidColorEnabled;
uniform vec3 partColors[${y}];
                `,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
if (solidColorEnabled > 0.5) {
    int partIdx = int(vPartIndex + 0.5);
    finalColor = vec4(partColors[partIdx], finalColor.w);
}
                `};return null}_getCustomCodeWGSL(M,y){if(M==="vertex")return{CUSTOM_VERTEX_DEFINITIONS:hn(1),CUSTOM_VERTEX_UPDATE:`
#if IS_COMPOUND
    vertexOutputs.vPartIndex = f32(splat.partIndex);
#else
    vertexOutputs.vPartIndex = 0.0;
#endif
                `};else if(M==="fragment")return{CUSTOM_FRAGMENT_DEFINITIONS:`
${hn(1)}
uniform solidColorEnabled: f32;
uniform partColors: array<vec3f, ${y}>;
                `,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
if (uniforms.solidColorEnabled > 0.5) {
    var partIdx: i32 = i32(fragmentInputs.vPartIndex + 0.5);
    finalColor = vec4f(uniforms.partColors[partIdx], finalColor.w);
}
                `};return null}getUniforms(){return{externalUniforms:["partColors","solidColorEnabled"]}}bindForSubMesh(M,y,w,D){let P=D.effect;if(!P)return;P.setFloat("solidColorEnabled",this._isEnabled?1:0);let R=this._partColorArray;R.length=0;for(let E=0;E<this._maxPartCount;E++){let B=this._partColors[E];if(B)R.push(B.r,B.g,B.b);else R.push(0,0,0)}P.setArray3("partColors",R)}},(()=>{let v=typeof Symbol==="function"&&Symbol.metadata?Object.create(f[Symbol.metadata]??null):void 0;if(S=[s()],r(l,null,S,{kind:"getter",name:"isEnabled",static:!1,private:!1,access:{has:(M)=>("isEnabled"in M),get:(M)=>M.isEnabled},metadata:v},null,m),v)Object.defineProperty(l,Symbol.metadata,{enumerable:!0,configurable:!0,writable:!0,value:v})})(),l})();var gt=!1;function LS(){if(gt)return;gt=!0,o("BABYLON.GaussianSplattingSolidColorMaterialPlugin",qd)}var Zd=(()=>{var l;let f=it,m=[],S,v;return l=class extends f{get isEnabled(){return this._isEnabled}set isEnabled(y){this._isEnabled=y}get sizeScale(){return this._sizeScale}set sizeScale(y){if(!Number.isFinite(y)||y<=0)throw RangeError("sizeScale must be a positive finite number of pixels.");this._sizeScale=y}constructor(y){super(y,"GaussianSplattingSize",210);this._isEnabled=(t(this,m),!0),this._sizeScale=16,this._enable(!0)}getClassName(){return"GaussianSplattingSizeMaterialPlugin"}isCompatible(y){return y===0||y===1}getCustomCode(y,w=0){let D=w===1;if(y==="vertex")return{CUSTOM_VERTEX_DEFINITIONS:D?`varying vSplatSizeBrightness: f32;
uniform splatSizeScale: f32;`:`varying float vSplatSizeBrightness;
uniform float splatSizeScale;`,CUSTOM_VERTEX_UPDATE:D?"vertexOutputs.vSplatSizeBrightness = 0.0;":"vSplatSizeBrightness = 0.0;",CUSTOM_GAUSSIAN_SPLAT_PROJECTED_SIZE:D?"vertexOutputs.vSplatSizeBrightness = uniforms.splatSizeScale / (uniforms.splatSizeScale + 2.0 * max(length(majorAxis * scale), length(minorAxis * scale)));":"vSplatSizeBrightness = splatSizeScale / (splatSizeScale + 2.0 * max(length(majorAxis * scale), length(minorAxis * scale)));"};if(y==="fragment")return{CUSTOM_FRAGMENT_DEFINITIONS:D?`varying vSplatSizeBrightness: f32;
uniform splatSizeEnabled: f32;`:`varying float vSplatSizeBrightness;
uniform float splatSizeEnabled;`,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:D?"if (uniforms.splatSizeEnabled > 0.5) { finalColor = vec4f(vec3f(fragmentInputs.vSplatSizeBrightness), finalColor.a); }":"if (splatSizeEnabled > 0.5) { finalColor = vec4(vec3(vSplatSizeBrightness), finalColor.a); }"};return null}getUniforms(){return{externalUniforms:["splatSizeScale","splatSizeEnabled"]}}bindForSubMesh(y,w,D,P){P.effect?.setFloat("splatSizeScale",this._sizeScale),P.effect?.setFloat("splatSizeEnabled",this._isEnabled?1:0)}},(()=>{let M=typeof Symbol==="function"&&Symbol.metadata?Object.create(f[Symbol.metadata]??null):void 0;if(S=[s()],v=[s()],r(l,null,S,{kind:"getter",name:"isEnabled",static:!1,private:!1,access:{has:(y)=>("isEnabled"in y),get:(y)=>y.isEnabled},metadata:M},null,m),r(l,null,v,{kind:"getter",name:"sizeScale",static:!1,private:!1,access:{has:(y)=>("sizeScale"in y),get:(y)=>y.sizeScale},metadata:M},null,m),M)Object.defineProperty(l,Symbol.metadata,{enumerable:!0,configurable:!0,writable:!0,value:M})})(),l})();var St=!1;function NS(){if(!St)St=!0,o("BABYLON.GaussianSplattingSizeMaterialPlugin",Zd)}var Kd=(()=>{var l;let f=it,m=[],S,v;return l=class extends f{get isEnabled(){return this._isEnabled}set isEnabled(y){if(y===this._isEnabled)return;if(this._isEnabled=y,y)this._originalAlphaMode=this._material.alphaMode,this._originalDisableDepthWrite=this._material.disableDepthWrite,this._originalForceDepthWrite=this._material.forceDepthWrite;this._applyBlendState()}get intensity(){return this._intensity}set intensity(y){if(!Number.isFinite(y)||y<=0)throw RangeError("intensity must be a positive finite number.");this._intensity=y}constructor(y){super(y,"GaussianSplattingOverdraw",220);this._isEnabled=(t(this,m),!0),this._intensity=0.00390625,this._originalAlphaMode=y.alphaMode,this._originalDisableDepthWrite=y.disableDepthWrite,this._originalForceDepthWrite=y.forceDepthWrite,this._applyBlendState(),this._enable(!0)}_applyBlendState(){if(this._isEnabled)this._material.alphaMode=6,this._material.disableDepthWrite=!0,this._material.forceDepthWrite=!1;else{if(this._material.alphaMode===6)this._material.alphaMode=this._originalAlphaMode;if(this._material.disableDepthWrite)this._material.disableDepthWrite=this._originalDisableDepthWrite;if(!this._material.forceDepthWrite)this._material.forceDepthWrite=this._originalForceDepthWrite}}getClassName(){return"GaussianSplattingOverdrawMaterialPlugin"}isCompatible(y){return y===0||y===1}getCustomCode(y,w=0){if(y!=="fragment")return null;let D=w===1;return{CUSTOM_FRAGMENT_DEFINITIONS:D?`uniform splatOverdrawEnabled: f32;
uniform splatOverdrawIntensity: f32;`:`uniform float splatOverdrawEnabled;
uniform float splatOverdrawIntensity;`,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:D?"if (uniforms.splatOverdrawEnabled > 0.5) { if (finalColor.a <= 0.0) { discard; } finalColor = vec4f(vec3f(uniforms.splatOverdrawIntensity), 1.0); }":"if (splatOverdrawEnabled > 0.5) { if (finalColor.a <= 0.0) discard; finalColor = vec4(vec3(splatOverdrawIntensity), 1.0); }"}}getUniforms(){return{externalUniforms:["splatOverdrawEnabled","splatOverdrawIntensity"]}}bindForSubMesh(y,w,D,P){P.effect?.setFloat("splatOverdrawEnabled",this._isEnabled?1:0),P.effect?.setFloat("splatOverdrawIntensity",this._intensity)}dispose(){this.isEnabled=!1}serialize(){return{...super.serialize(),originalAlphaMode:this._originalAlphaMode,originalDisableDepthWrite:this._originalDisableDepthWrite,originalForceDepthWrite:this._originalForceDepthWrite}}parse(y,w,D){if(super.parse(y,w,D),!this._isEnabled)return;this._originalAlphaMode=y.originalAlphaMode??this._originalAlphaMode,this._originalDisableDepthWrite=y.originalDisableDepthWrite??this._originalDisableDepthWrite,this._originalForceDepthWrite=y.originalForceDepthWrite??this._originalForceDepthWrite,this._applyBlendState()}copyTo(y){let w=y;if(super.copyTo(y),!w._isEnabled)return;w._originalAlphaMode=this._originalAlphaMode,w._originalDisableDepthWrite=this._originalDisableDepthWrite,w._originalForceDepthWrite=this._originalForceDepthWrite,w._applyBlendState()}},(()=>{let M=typeof Symbol==="function"&&Symbol.metadata?Object.create(f[Symbol.metadata]??null):void 0;if(S=[s()],v=[s()],r(l,null,S,{kind:"getter",name:"isEnabled",static:!1,private:!1,access:{has:(y)=>("isEnabled"in y),get:(y)=>y.isEnabled},metadata:M},null,m),r(l,null,v,{kind:"getter",name:"intensity",static:!1,private:!1,access:{has:(y)=>("intensity"in y),get:(y)=>y.intensity},metadata:M},null,m),M)Object.defineProperty(l,Symbol.metadata,{enumerable:!0,configurable:!0,writable:!0,value:M})})(),l})();var xt=!1;function BS(){if(!xt)xt=!0,o("BABYLON.GaussianSplattingOverdrawMaterialPlugin",Kd)}var ye=32,je=!1,Ue=null,Ve=!1;async function us(){try{await Promise.all([(h("hs14vr02"),import("./gpsPreprocess.compute-hs14vr02.js")),(h("5ex6bqje"),import("./gpsScanBlocks.compute-5ex6bqje.js")),(h("fwvd7dph"),import("./gpsScanSums.compute-fwvd7dph.js")),(h("yjc7fxm9"),import("./gpsScanAdd.compute-yjc7fxm9.js")),(h("zh4bf6yf"),import("./gpsPartition.compute-zh4bf6yf.js")),(h("gs92yxkc"),import("./gpsSplat.compute-gs92yxkc.js")),(h("bjg9s09c"),import("./gpsResolve.compute-bjg9s09c.js")),(h("grrnarz4"),import("./gpsHiZBuild.compute-grrnarz4.js")),(h("wkgk84m7"),import("./gaussianPointSplattingBlit.vertex-wkgk84m7.js")),(h("hbjh3cjj"),import("./gaussianPointSplattingBlit.fragment-hbjh3cjj.js")),(h("p17bq7je"),import("./gaussianPointSplattingDepthBlit.fragment-p17bq7je.js"))]),je=!0}catch(l){Ve=!0,Ue=null,c.Error(`GaussianSplattingMesh: failed to load point-splatting shaders: ${String(l)}`)}}function hs(){if(!je&&!Ue)Ve=!1,Ue=us()}var vt=new Float32Array(1),ds=new Uint32Array(vt.buffer);function Ne(l,f){return(Xt(l)|Xt(f)<<16)>>>0}class yt{constructor(l){this._colorMode=!1,this._depthMode=!1,this._projectionClipRange=new Float64Array(2),this._scale=1,this._renderScale="auto",this._occlusionCulling=!1,this._autoN=2,this._autoMeasuredGeneration=-1,this._lastRenderedGeneration=-1,this._autoRequestId=0,this._budgetReadPending=!1,this._resultReady=!1,this._colorHistoryReady=!1,this._colorUsesCameraTransform=!1,this._cameraFrameId=-1,this._cameraId=-1,this._progressReady=!1,this._computedWidth=0,this._computedHeight=0,this._progressFrameCount=0,this._progressGeneration=-1,this._progressCycleLength=0,this._streamingWarned=!1,this._sourceWarned=!1,this._workloadWarned=!1,this._invalidProjectionWarned=!1,this._renderer=null,this._blit=null,this._blitMesh=null,this._depthBlit=null,this._depthBlitMesh=null,this._computeObserver=null,this._cameraObserver=null,this._restoreObserver=null,this._splatCount=0,this._partCount=1,this._decodedPartCount=0,this._decodedRevision=-1,this._decodedShDegree=-1,this._partLocalMin=new Float32Array(3),this._partLocalMax=new Float32Array(3),this._partScratch=new Float32Array(40),this._decodedSplatsData=null,this._vpMatrix=new a,this._cameraVpMatrix=new a,this._inverseProjection=new a,this._outputSize={width:1,height:1},this._depthSpan=[0,0],this._mesh=l,this._scene=l.getScene()}get colorRenderMode(){return this._colorMode}set colorRenderMode(l){if(l===this._colorMode)return;if(l&&!this._scene.getEngine().isWebGPU){c.Warn("GaussianSplattingMesh: point-splatting render mode requires a WebGPU engine; ignoring.");return}if(this._colorMode=l,!l)this._colorHistoryReady=!1;if(l)this._ensureCompute(),this._enableColorBlit();else this._blitMesh?.setEnabled(!1),this._releaseComputeIfIdle()}get depthRenderMode(){return this._depthMode}set depthRenderMode(l){if(l===this._depthMode)return;if(l&&!this._scene.getEngine().isWebGPU){c.Warn("GaussianSplattingMesh: point-splatting depth render mode requires a WebGPU engine; ignoring.");return}if(this._depthMode=l,l)this._ensureCompute(),this._enableDepthBlit();else this._depthBlitMesh?.setEnabled(!1),this._releaseComputeIfIdle()}get progress(){if(!this._computeActive||!this._progressReady||!this._renderer)return null;return{renderedFrameCount:this._progressFrameCount,accumulationVersion:this._progressGeneration,pixelCycleLength:this._progressCycleLength}}get _computeActive(){return(this._colorMode||this._depthMode)&&!Ve&&!this._mesh._pointStreamingUnsupported&&!this._hasUnsupportedSource}get _hasUnsupportedSource(){return this._mesh.useSog||!this._mesh._splatsData&&this._mesh.getTotalVertices()>0}get pointScale(){return this._scale}set pointScale(l){if(l===this._scale)return;if(this._scale=l,this._renderer)this._renderer.pointScale=l,this._renderer.resetAccumulation()}get occlusionCulling(){return this._occlusionCulling}set occlusionCulling(l){if(l===this._occlusionCulling)return;if(this._occlusionCulling=l,this._renderer)this._renderer.occlusionCulling=l,this._renderer.resetAccumulation()}_ensureCompute(){let l=this._scene.getEngine();if(hs(),!this._renderer)Ku(),this._renderer=new $m(l),this._renderer.pointScale=this._scale,this._renderer.occlusionCulling=this._occlusionCulling,this._decodedSplatsData=null;if(!this._mesh._pointStreamingUnsupported&&!this._hasUnsupportedSource&&this._isWorkloadSupported())this._syncData();if(!this._computeObserver)this._computeObserver=this._scene.onBeforeRenderObservable.add(()=>{this._resultReady=!1});if(!this._cameraObserver)this._cameraObserver=this._scene.onBeforeCameraRenderObservable.add((f)=>{this._cameraFrameId=this._scene.getFrameId(),this._cameraId=f.uniqueId,this._cameraVpMatrix.copyFrom(this._scene.getTransformMatrix())});if(!this._restoreObserver)this._restoreObserver=l.onContextRestoredObservable.add(()=>{if(this._releaseComputeResources(),this._releaseBlitResources(),this._ensureCompute(),this._colorMode)this._enableColorBlit();if(this._depthMode)this._enableDepthBlit()})}_releaseComputeIfIdle(){if(this._colorMode||this._depthMode)return;if(this._computeObserver)this._scene.onBeforeRenderObservable.remove(this._computeObserver),this._computeObserver=null;if(this._cameraObserver)this._scene.onBeforeCameraRenderObservable.remove(this._cameraObserver),this._cameraObserver=null;if(this._restoreObserver)this._scene.getEngine().onContextRestoredObservable.remove(this._restoreObserver),this._restoreObserver=null;this._releaseComputeResources()}_releaseComputeResources(){this._autoRequestId++,this._renderer?.dispose(),this._renderer=null,this._decodedSplatsData=null,this._resultReady=!1,this._colorHistoryReady=!1,this._cameraFrameId=-1,this._progressReady=!1,this._budgetReadPending=!1,this._autoN=2,this._autoMeasuredGeneration=-1,this._lastRenderedGeneration=-1}_releaseBlitResources(){this._blit?.dispose(),this._blitMesh?.dispose(),this._depthBlit?.dispose(),this._depthBlitMesh?.dispose(),this._blit=null,this._blitMesh=null,this._depthBlit=null,this._depthBlitMesh=null}_createBlitMesh(l,f){let m=new p(l,this._scene),S=new O;return S.positions=[-1,-1,0,3,-1,0,-1,3,0],S.indices=[0,1,2],S.applyToMesh(m),m.material=f,m.doNotSerialize=!0,m.isPickable=!1,m.doNotSyncBoundingInfo=!0,m.setEnabled(!1),m.reservedDataStore={hidden:!0},m.computeWorldMatrix(!0),m._internalAbstractMeshDataInfo._pipelineWaitOwner=this._mesh._internalAbstractMeshDataInfo,m}_enableColorBlit(){if(!this._blit)this._blit=new Hm(this._mesh.name+"_blit",this._scene),this._blit.doNotSerialize=!0;if(!this._blitMesh)this._blitMesh=this._createBlitMesh(this._mesh.name+"_blitMesh",this._blit)}_enableDepthBlit(){if(!this._depthBlit)this._depthBlit=new Ym(this._mesh.name+"_depthBlit",this._scene),this._depthBlit.doNotSerialize=!0;if(!this._depthBlitMesh)this._depthBlitMesh=this._createBlitMesh(this._mesh.name+"_depthBlitMesh",this._depthBlit)}_isWorkloadSupported(){let l=this._mesh._splatsData,f=l?l.byteLength/ye|0:0,m=this._mesh._shData?.length?this._mesh._shDegree:0,{width:S,height:v}=this._getOutputSize();if(this._renderer.supportsWorkload(f,m,S,v))return!0;if(!this._workloadWarned)this._workloadWarned=!0,c.Warn(`GaussianSplattingMesh: point splatting needs storage buffers larger than this device allows (${f} splats at ${S}x${v}); falling back to the classic renderer.`);return!1}_syncData(){if(this._mesh._splatDataPending)return;let l=this._mesh._splatsData,f=l?l.byteLength/ye|0:0,m=this._mesh.isCompound?this._mesh.partCount:1,S=this._mesh._splatDataRevision,v=this._mesh._shDegree;if(l===this._decodedSplatsData&&f===this._splatCount&&m===this._decodedPartCount&&S===this._decodedRevision&&v===this._decodedShDegree)return;if(this._decodedSplatsData=l,this._decodedPartCount=m,this._decodedRevision=S,this._decodedShDegree=v,!l||f===0){this._splatCount=0;return}this._decode(l)}_decode(l){let f=new Uint8Array(l),m=new Float32Array(l),S=f.length/ye|0,v=this._mesh._getPointDecodeInputs(),M=v.positions,y=v.flipY?-1:1,w=this._mesh.isCompound?v.partIndices:null,D=this._mesh.isCompound?this._mesh.partCount:1;if(w){for(let W=0;W<S;W++)if(w[W]+1>D)D=w[W]+1}let P=new Float32Array(S*4),R=new Uint32Array(S*4),E=new Uint32Array(S),B=this._packSh(this._mesh._shData??void 0,this._mesh._shDegree,S),T=new d,k=new a,U=new a,N=new a,A=new Float32Array(D*3).fill(1/0),z=new Float32Array(D*3).fill(-1/0),G=v.activeRanges,Z=G?new Uint8Array(S):null;if(G&&Z)for(let W=0;W<G.length;W+=2)Z.fill(1,G[W],Math.min(S,G[W]+G[W+1]));for(let W=0;W<S;W++){let j=!Z||Z[W]!==0,Q=M?M[4*W]:m[8*W],V=M?M[4*W+1]:m[8*W+1]*y,te=M?M[4*W+2]:m[8*W+2],se=ye*W+28;T.set((f[se+1]-127.5)/127.5,(f[se+2]-127.5)/127.5,(f[se+3]-127.5)/127.5,-(f[se+0]-127.5)/127.5),T.normalize(),T.toRotationMatrix(k),a.ScalingToRef(m[8*W+3]*2,m[8*W+4]*2,m[8*W+5]*2,U),k.multiplyToRef(U,N);let H=N.m,K=w?w[W]:0;P[4*W+0]=Q,P[4*W+1]=V,P[4*W+2]=te,P[4*W+3]=K;let ee=K*3;if(j&&Q<A[ee])A[ee]=Q;if(j&&V<A[ee+1])A[ee+1]=V;if(j&&te<A[ee+2])A[ee+2]=te;if(j&&Q>z[ee])z[ee]=Q;if(j&&V>z[ee+1])z[ee+1]=V;if(j&&te>z[ee+2])z[ee+2]=te;let X=H[0]*H[0]+H[1]*H[1]+H[2]*H[2],J=H[0]*H[4]+H[1]*H[5]+H[2]*H[6],re=H[0]*H[8]+H[1]*H[9]+H[2]*H[10],ne=H[4]*H[4]+H[5]*H[5]+H[6]*H[6],ae=H[4]*H[8]+H[5]*H[9]+H[6]*H[10],oe=H[8]*H[8]+H[9]*H[9]+H[10]*H[10],ue=Math.max(Math.abs(X),Math.abs(J),Math.abs(re),Math.abs(ne),Math.abs(ae),Math.abs(oe));if(!(ue>0))ue=1;let le=1/ue;R[4*W+0]=Ne(X*le,J*le),R[4*W+1]=Ne(re*le,ne*le),R[4*W+2]=Ne(ae*le,oe*le),vt[0]=ue,R[4*W+3]=ds[0];let ce=ye*W+24;E[W]=f[ce]|f[ce+1]<<8|f[ce+2]<<16|(j?f[ce+3]:0)<<24}if(this._splatCount=S,this._partCount=D,this._partLocalMin=A,this._partLocalMax=z,this._partScratch.length!==D*40)this._partScratch=new Float32Array(D*40);this._renderer.updateSplats(P,R,E,B,this._mesh._shDegree,S)}_packSh(l,f,m){if(!l||l.length===0||f<1)return null;let S=Xm(f),v=(f===1?3:f===2?8:f===3?15:24)*3,M=new Uint8Array(m*S);for(let y=0;y<m;y++){let w=y*S;for(let D=0;D<v;D++){let P=l[D/16|0];M[w+D]=P[y*16+D%16]}}return new Uint32Array(M.buffer)}_uploadParts(){this._renderer.debugActive=this._packParts()?1:0,this._renderer.setPartData(this._partScratch,this._partCount)}_packParts(){let l=this._partCount;if(this._partScratch.length!==l*40)this._partScratch=new Float32Array(l*40);let f=this._partScratch,m=this._mesh.isCompound,S=this._mesh.computeWorldMatrix(!0);if(m)this._mesh._syncPartProxyWorldMatrices();let v=this._mesh.material?.alpha??1,M=this._mesh.material?.pluginManager?.getPlugin("GaussianSplattingDebug"),y=M?.constructor,w=M instanceof hl&&y===hl&&M.isDebugActive,D=null,P=0;if(M&&w){let R=M.getResolvedPartData(l,this._scene.getEngine());D=R.data,P=R.maxPartCount}for(let R=0;R<l;R++){let E=(m?this._mesh.getWorldMatrixForPart(R):S).m,B=m?this._mesh.getPartVisibility(R):this._mesh.visibility,T=R*40;if(f.set(E,T),f[T+16]=B*v,f[T+17]=0,f[T+18]=0,f[T+19]=0,D)for(let k=0;k<5;k++){let U=(P*k+R)*4,N=T+20+k*4;f[N]=D[U],f[N+1]=D[U+1],f[N+2]=D[U+2],f[N+3]=D[U+3]}else f[T+20]=-1e9,f[T+21]=-1e9,f[T+22]=-1e9,f[T+23]=1e9,f[T+24]=1e9,f[T+25]=1e9,f[T+26]=0,f[T+27]=1,f[T+28]=0,f[T+29]=1e9,f[T+30]=1,f[T+31]=0,f[T+32]=1,f[T+33]=1,f[T+34]=1,f[T+35]=1,f[T+36]=1,f[T+37]=0,f[T+38]=0,f[T+39]=0}return w}_depthInputsMatchColorHistory(){let l=this._renderer;if(!this._colorHistoryReady||!l)return!0;let f=this._mesh.material,m=this._colorUsesCameraTransform?this._getCameraTransform():this._vpMatrix;if(this._decodedSplatsData!==this._mesh._splatsData||this._decodedRevision!==this._mesh._splatDataRevision||this._decodedShDegree!==this._mesh._shDegree||!m?.equalsWithEpsilon(this._scene.getTransformMatrix(),0.00001)||l.kernelSize!==(f.kernelSize||mt.KernelSize)||l.minPixelSize!==f.minPixelSize||l.compensation!==f.compensation)return!1;let S=this._packParts()?1:0;return l.debugActive===S&&l._matchesPartData(this._partScratch,this._partCount)}_getCameraTransform(){if(this._cameraFrameId===this._scene.getFrameId())return this._cameraId===this._scene.activeCamera?.uniqueId?this._cameraVpMatrix:null;return this._scene.activeCamera?.getTransformationMatrix()??null}_getProjectionClipRange(l){let f=this._scene.getEngine(),m=l.m,S=f.useReverseDepthBuffer?1:f.isNDCHalfZRange?0:-1,v=f.useReverseDepthBuffer?f.isNDCHalfZRange?0:-1:1,M=this._scene.useRightHandedSystem?-1:1,y=M*(m[14]-S*m[15])/(S*m[11]-m[10]),w=v*m[11]-m[10],D=w===0?1/0:M*(m[14]-v*m[15])/w;if(!Number.isFinite(y)||!(D>y)||!(D>0))return null;return this._projectionClipRange[0]=y,this._projectionClipRange[1]=D===1/0?0:D,this._projectionClipRange}_viewZSpan(l,f,m,S=!0){let v=1/0,M=-1/0,y=this._partScratch;for(let P=0;P<this._partCount;P++){let R=P*40,E=P*3,B=this._partLocalMin[E];if(!isFinite(B))continue;let T=this._partLocalMin[E+1],k=this._partLocalMin[E+2],U=this._partLocalMax[E],N=this._partLocalMax[E+1],A=this._partLocalMax[E+2];for(let z=0;z<8;z++){let G=z&1?U:B,Z=z&2?N:T,W=z&4?A:k,j=y[R+0]*G+y[R+4]*Z+y[R+8]*W+y[R+12],Q=y[R+1]*G+y[R+5]*Z+y[R+9]*W+y[R+13],V=y[R+2]*G+y[R+6]*Z+y[R+10]*W+y[R+14],te=l[2]*j+l[6]*Q+l[10]*V+l[14],se=this._scene.useRightHandedSystem?-te:te;if(se<v)v=se;if(se>M)M=se}}let w=S?f:-1/0,D=S&&m>0?m:1/0;if(v=Math.max(w,v),M=Math.min(D,M),!isFinite(v)||M<v)this._depthSpan[0]=f,this._depthSpan[1]=m>f?m:f+1;else if(M===v){let P=Math.max(Math.abs(v)*0.001,0.0001);this._depthSpan[0]=Math.max(w,v-P),this._depthSpan[1]=M+P}else this._depthSpan[0]=v,this._depthSpan[1]=M;return this._depthSpan}_coprimeStride(l){if(l<=2)return 1;let f=Math.max(1,Math.round(l*0.6180339887)),m=f,S=l;while(S!==0){let v=m%S;m=S,S=v}while(m!==1){f++,m=f,S=l;while(S!==0){let v=m%S;m=S,S=v}}return f}_budget(){if(!this._scene.getEngine().hostInformation?.isMobile)return 15000000;if(typeof navigator<"u"&&navigator.userAgent&&/iPad|iPhone|iPod/.test(navigator.userAgent))return 9000000;return 6000000}_updateAutoScale(l,f,m){if(this._budgetReadPending||!this._renderer)return;this._budgetReadPending=!0,this._convergeAutoScaleAsync(l,f,m,this._autoRequestId)}async _convergeAutoScaleAsync(l,f,m,S){let v=this._renderer;if(!v)return;try{let M=await v.readPointCountAsync();if(v!==this._renderer||!this._computeActive||S!==this._autoRequestId||this._renderScale!=="auto")return;if(M>0){let y=M*l*l,w=Math.max(1,Math.min(8,Math.ceil(Math.sqrt(y/this._budget())))),D=!m||v.accumulationVersion!==f,P=w!==this._autoN;if(this._autoN=w,P)v.resetAccumulation();if(D)return;this._autoMeasuredGeneration=v.accumulationVersion}}catch(M){if(v===this._renderer&&this._computeActive)c.Error(`GaussianSplattingMesh: point-splatting budget readback failed: ${String(M)}`)}finally{if(v===this._renderer)this._budgetReadPending=!1}}_getOutputSize(l=!1){let f=this._scene.getEngine(),m=this._scene.activeCamera,S=this._scene.postProcessesEnabled?m?._getFirstPostProcess():null,v=m?.outputRenderTarget,M,y,w=this._depthMode&&!l?this._getCurrentDepthRenderer()?.getDepthMap():null;if(w)M=w.getRenderWidth(),y=w.getRenderHeight();else if(S&&S.width>0&&S.height>0)M=S.width,y=S.height;else if(v)M=v.getRenderWidth(),y=v.getRenderHeight();else M=f.getRenderWidth(!0),y=f.getRenderHeight(!0);return this._outputSize.width=Math.max(1,M),this._outputSize.height=Math.max(1,y),this._outputSize}_syncRenderInputs(){if(this._syncData(),this._splatCount===0)return;let l=this._mesh.material,f=l?.kernelSize||mt.KernelSize,m=l?l.minPixelSize:mt.MinPixelSize,S=l?.compensation??mt.Compensation,v=this._renderer;if(v.kernelSize!==f||v.minPixelSize!==m||v.compensation!==S)v.kernelSize=f,v.minPixelSize=m,v.compensation=S,v.resetAccumulation();this._uploadParts()}_runCompute(){if(this._resultReady=!1,this._progressReady=!1,(this._colorMode||this._depthMode)&&this._mesh._pointStreamingUnsupported&&!this._streamingWarned)this._streamingWarned=!0,c.Warn("GaussianSplattingMesh: point splatting does not support streamed parts (their splats are GPU-decoded and never reach the retained CPU splat data); falling back to the classic renderer.");if((this._colorMode||this._depthMode)&&this._hasUnsupportedSource&&!this._sourceWarned)this._sourceWarned=!0,c.Warn("GaussianSplattingMesh: point splatting requires retained CPU splat data; GPU-only SOG textures and streams use the classic renderer.");if(!this._computeActive||!this._mesh.isEnabled()||!this._renderer||!je||this._hasUnsupportedView())return;if(!this._isWorkloadSupported())return;if(this._syncRenderInputs(),this._splatCount===0)return;let l=this._scene.activeCamera,f=this._scene.getEngine(),{width:m,height:S}=this._getOutputSize(),v=this._renderScale,M=v==="auto"?this._autoN:Math.max(1,Math.min(8,Math.round(1/Math.max(v,0.001)))),y=Math.max(1,Math.ceil(m/M)),w=Math.max(1,Math.ceil(S/M)),D=M*M,P=this._renderer.renderedFrameCount%D*this._coprimeStride(D)%D,R=P%M,E=Math.floor(P/M),B=this._scene.getViewMatrix(),T=this._scene.getProjectionMatrix(),k=T.determinant();if(!Number.isFinite(k)||k===0){if(!this._invalidProjectionWarned)this._invalidProjectionWarned=!0,c.Error("GaussianSplattingMesh: the camera projection matrix is not finite and invertible; point splatting skips the mesh.");return}this._invalidProjectionWarned=!1,T.invertToRef(this._inverseProjection),this._vpMatrix.copyFrom(this._scene.getTransformMatrix());let U=m*T.m[0]/(2*M),N=S*T.m[5]/(2*M),A=l.globalPosition;this._renderer.rightHandedSystem=this._scene.useRightHandedSystem,this._renderer.isOrthographic=Math.abs(T.m[15]-1)<0.001;let z=this._mesh.material,G=Jd(T),Z=G?null:this._getProjectionClipRange(T),W=Z?.[0]??l.minZ,j=Z?.[1]??(l.ignoreCameraMaxZ?0:l.maxZ),[Q,V]=this._viewZSpan(B.m,W,j,!G);if(this._renderer.setCamera(B,this._vpMatrix,W,j,U,N,A.x,A.y,A.z,Q,V),this._renderer.setProjectionMatrix(T,this._inverseProjection,f.useReverseDepthBuffer),!this._renderer.renderToBuffer(y,w,m,S,M,R,E))return;this._resultReady=!0,this._progressReady=!0,this._computedWidth=m,this._computedHeight=S,this._progressFrameCount=this._renderer.renderedFrameCount,this._progressGeneration=this._renderer.accumulationVersion,this._progressCycleLength=this._renderer.pixelCycleLength;let te=this._renderer.accumulationVersion,se=te!==this._lastRenderedGeneration;if(this._lastRenderedGeneration=te,v==="auto"&&this._autoMeasuredGeneration!==te)this._updateAutoScale(M,te,!se);let H=this._renderer.accumBuffer,K=this._renderer.accumDepthBuffer;if(H&&K){if(this._colorMode&&this._blit)this._blit.setAccumBuffer(H),this._blit.setAccumDepthBuffer(K),this._blit.setResolution(this._renderer.outputWidth,this._renderer.outputHeight),this._blit.setInverseProjection(this._inverseProjection),this._blit.setLogarithmicDepthConstant(z?.useLogarithmicDepth?2/(Math.log(l.maxZ+1)/Math.LN2):0);if(this._depthMode&&this._depthBlit){this._depthBlit.setAccumBuffer(H),this._depthBlit.setAccumDepthBuffer(K),this._depthBlit.setResolution(this._renderer.outputWidth,this._renderer.outputHeight),this._depthBlit.setInverseProjection(this._inverseProjection);let ee,X;if(l.mode===1)ee=!f.useReverseDepthBuffer&&f.isNDCHalfZRange?0:1,X=f.useReverseDepthBuffer&&f.isNDCHalfZRange?0:1;else ee=f.useReverseDepthBuffer&&f.isNDCHalfZRange?l.minZ:f.isNDCHalfZRange?0:l.minZ,X=f.useReverseDepthBuffer&&f.isNDCHalfZRange?0:l.maxZ;this._depthBlit.setDepthValues(ee,ee+X),this._depthBlit.setReverseDepth(f.useReverseDepthBuffer)}}}_hasUnsupportedView(){let l=this._scene,f=l.activeCamera;if(!f||l.floatingOriginMode)return!0;let m=f.getProjectionMatrix();if(!Jd(m)&&!this._getProjectionClipRange(m))return!0;let S=this._mesh.material;return(l.activeCameras?.length??0)>1||f._rigCameras.length>0||!!(S?.clipPlane||S?.clipPlane2||S?.clipPlane3||S?.clipPlane4||S?.clipPlane5||S?.clipPlane6)||!!(l.clipPlane||l.clipPlane2||l.clipPlane3||l.clipPlane4||l.clipPlane5||l.clipPlane6)}_isMainColorPass(){let l=this._scene.getEngine(),f=this._scene.activeCamera,m=f?.outputRenderTarget?.renderPassId??f?.renderPassId??0;return l.currentRenderPassId===m&&!this._mesh.getMaterialForRenderPass(l.currentRenderPassId)}_getCurrentDepthRenderer(){let l=this._scene._depthRenderer,f=this._scene.activeCamera;if(!l||!f)return null;let m=l[f.uniqueId];if(!m||!m.enabled)return null;return m.getDepthMap().renderPassIds.indexOf(this._scene.getEngine().currentRenderPassId)!==-1?m:null}_isDepthPass(){return!!this._getCurrentDepthRenderer()}dispose(){if(this._computeObserver)this._scene.onBeforeRenderObservable.remove(this._computeObserver),this._computeObserver=null;if(this._cameraObserver)this._scene.onBeforeCameraRenderObservable.remove(this._cameraObserver),this._cameraObserver=null;if(this._restoreObserver)this._scene.getEngine().onContextRestoredObservable.remove(this._restoreObserver),this._restoreObserver=null;this._releaseComputeResources(),this._releaseBlitResources(),this._colorMode=!1,this._depthMode=!1}get renderScale(){return this._renderScale}set renderScale(l){if(l===this._renderScale)return;this._renderScale=l,this._autoRequestId++,this._autoMeasuredGeneration=-1,this._renderer?.resetAccumulation()}invalidateDecodedSplats(){this._decodedSplatsData=null,this._renderer?.resetAccumulation()}_supportsSourceMaterialPlugins(){let l=this._mesh.material?.pluginManager?._plugins;if(!l)return!0;for(let f of l){let m=f.constructor;if(m===hl&&f instanceof hl||m===qd&&f instanceof qd&&!f.isEnabled||m===Zd&&f instanceof Zd&&!f.isEnabled||m===Kd&&f instanceof Kd&&!f.isEnabled)continue;return!1}return!0}get handlesCurrentPass(){let l=this._mesh.getMaterialForRenderPass(this._scene.getEngine().currentRenderPassId),f=this._depthMode?this._getCurrentDepthRenderer():null,m=this._scene.activeCamera?.viewport,S=!!m&&m.x===0&&m.y===0&&m.width===1&&m.height===1,v=!!f&&(S||f.getDepthMap().ignoreCameraViewport)&&!this._scene.forceWireframe&&!this._scene.forcePointsCloud;if(l&&!f?._isGaussianSplattingDepthMaterial(l))return!1;let M=this._scene.fogEnabled&&this._scene.fogMode!==C.FOGMODE_NONE&&this._mesh.applyFog&&!!this._mesh.material?.fogEnabled,y=this._colorMode&&S&&this._mesh.material?.alphaMode===2&&this._mesh.material.needAlphaBlendingForMesh(this._mesh)&&!this._mesh.material.needAlphaTestingForMesh(this._mesh)&&this._mesh._getRenderingFillMode(this._mesh.material.fillMode)===F.TriangleFillMode&&this._mesh.material.constructor===mt&&this._supportsSourceMaterialPlugins()&&!M;if(v&&f&&y){let D=f.getDepthMap(),P=this._getOutputSize(!0);v=D.getRenderWidth()===P.width&&D.getRenderHeight()===P.height&&this._depthInputsMatchColorHistory()}return(y&&this._isMainColorPass()||v)&&this._computeActive&&!this._hasUnsupportedView()&&(!this._renderer||this._isWorkloadSupported())}drawColorPass(l){if(!this.handlesCurrentPass){if(!this._computeActive)this._runCompute();return!1}let f=this._colorMode&&this._isMainColorPass(),m=this._depthMode&&this._isDepthPass(),{width:S,height:v}=this._getOutputSize();if(this._resultReady&&this._renderer){if(this._syncRenderInputs(),this._renderer.accumulationVersion!==this._progressGeneration)this._resultReady=!1}if(!this._resultReady||!this._vpMatrix.equalsWithEpsilon(this._scene.getTransformMatrix(),0.00001)||this._computedWidth!==S||this._computedHeight!==v)this._runCompute();if(!this._resultReady)return!0;if(f)this._colorHistoryReady=!0,this._colorUsesCameraTransform=this._getCameraTransform()?.equalsWithEpsilon(this._vpMatrix,0.00001)??!1;if(f&&this._blitMesh&&this._blitMesh.subMeshes.length>0&&this._blit?.isReady(this._blitMesh,!1,this._blitMesh.subMeshes[0])){let M=this._blitMesh,y=this._mesh.material;if(y){this._blit.disableColorWrite=y.disableColorWrite,this._blit.disableDepthWrite=y.disableDepthWrite,this._blit.forceDepthWrite=y.forceDepthWrite,this._blit.depthFunction=y.depthFunction,this._blit.zOffset=y.zOffset,this._blit.zOffsetUnits=y.zOffsetUnits;let w=y.stencil,D=this._blit.stencil;D.enabled=w.enabled,D.mask=w.mask,D.func=w.func,D.funcRef=w.funcRef,D.funcMask=w.funcMask,D.opStencilFail=w.opStencilFail,D.opDepthFail=w.opDepthFail,D.opStencilDepthPass=w.opStencilDepthPass,D.backFunc=w.backFunc,D.backOpStencilFail=w.backOpStencilFail,D.backOpDepthFail=w.backOpDepthFail,D.backOpStencilDepthPass=w.backOpStencilDepthPass}return M.render(M.subMeshes[0],l,M),!0}if(m&&this._depthBlitMesh){let M=this._depthBlitMesh;if(M.subMeshes.length>0&&this._depthBlit?.isReady(M,!1,M.subMeshes[0]))return this._scene.getEngine().setAlphaMode(0),M.render(M.subMeshes[0],!1,M),!0}return!0}}var bt=!1;function Mt(){if(bt)return;bt=!0,Ug((l)=>new yt(l))}Ku();Mt();Wg();jh();function OS(l){let f=[],m=[],{lines:S,colors:v}=l,M=[],y=0;for(let D=0;D<S.length;D++){let P=S[D];for(let R=0;R<P.length;R++){let{x:E,y:B,z:T}=P[R];if(m.push(E,B,T),v){let k=v[D],{r:U,g:N,b:A,a:z}=k[R];M.push(U,N,A,z)}if(R>0)f.push(y-1),f.push(y);y++}}let w=new O;if(w.indices=f,w.positions=m,v)w.colors=M;return w}function MS(l){let f=l.dashSize||3,m=l.gapSize||1,S=l.dashNb||200,v=l.points,M=[],y=[],w=e.Zero(),D=0,P,R,E=0,B;for(B=0;B<v.length-1;B++)v[B+1].subtractToRef(v[B],w),D+=w.length();let T=D/S,k=f*T/(f+m);for(B=0;B<v.length-1;B++){v[B+1].subtractToRef(v[B],w),P=Math.floor(w.length()/T),w.normalize();for(let N=0;N<P;N++)R=T*N,M.push(v[B].x+R*w.x,v[B].y+R*w.y,v[B].z+R*w.z),M.push(v[B].x+(R+k)*w.x,v[B].y+(R+k)*w.y,v[B].z+(R+k)*w.z),y.push(E,E+1),E+=2}let U=new O;return U.positions=M,U.indices=y,U}function Hn(l,f,m=null){let{instance:S,lines:v,colors:M}=f;if(S){let P=S.getVerticesData(n.PositionKind),R,E;if(M)R=S.getVerticesData(n.ColorKind);let B=0,T=0;for(let k=0;k<v.length;k++){let U=v[k];for(let N=0;N<U.length;N++){if(P[B]=U[N].x,P[B+1]=U[N].y,P[B+2]=U[N].z,M&&R)E=M[k],R[T]=E[N].r,R[T+1]=E[N].g,R[T+2]=E[N].b,R[T+3]=E[N].a,T+=4;B+=3}}if(S.updateVerticesData(n.PositionKind,P,!1,!1),M&&R)S.updateVerticesData(n.ColorKind,R,!1,!1);return S.refreshBoundingInfo(),S}let w=new Us(l,m,null,void 0,void 0,M?!0:!1,f.useVertexAlpha,f.material);return OS(f).applyToMesh(w,f.updatable),w}function ps(l,f,m=null){let S=f.colors?[f.colors]:null;return Hn(l,{lines:[f.points],updatable:f.updatable,instance:f.instance,colors:S,useVertexAlpha:f.useVertexAlpha,material:f.material},m)}function Qd(l,f,m=null){let{points:S,instance:v}=f,M=f.gapSize||1,y=f.dashSize||3;if(v){let P=(R)=>{let E=e.Zero(),B=R.length/6,T=0,k,U,N=0,A,z;for(A=0;A<S.length-1;A++)S[A+1].subtractToRef(S[A],E),T+=E.length();let G=T/B,Z=v._creationDataStorage.dashSize,W=v._creationDataStorage.gapSize,j=Z*G/(Z+W);for(A=0;A<S.length-1;A++){S[A+1].subtractToRef(S[A],E),k=Math.floor(E.length()/G),E.normalize(),z=0;while(z<k&&N<R.length)U=G*z,R[N]=S[A].x+U*E.x,R[N+1]=S[A].y+U*E.y,R[N+2]=S[A].z+U*E.z,R[N+3]=S[A].x+(U+j)*E.x,R[N+4]=S[A].y+(U+j)*E.y,R[N+5]=S[A].z+(U+j)*E.z,N+=6,z++}while(N<R.length)R[N]=S[A].x,R[N+1]=S[A].y,R[N+2]=S[A].z,N+=3};if(f.dashNb||f.dashSize||f.gapSize||f.useVertexAlpha||f.material)c.Warn("You have used an option other than points with the instance option. Please be aware that these other options will be ignored.");return v.updateMeshPositions(P,!1),v}let w=new Us(l,m,null,void 0,void 0,void 0,f.useVertexAlpha,f.material);return MS(f).applyToMesh(w,f.updatable),w._creationDataStorage=new Wu,w._creationDataStorage.dashSize=y,w._creationDataStorage.gapSize=M,w}var YM={CreateDashedLines:Qd,CreateLineSystem:Hn,CreateLines:ps},Ct=!1;function DS(){if(Ct)return;Ct=!0,O.CreateLineSystem=OS,O.CreateDashedLines=MS,p.CreateLines=(l,f,m=null,S=!1,v=null)=>ps(l,{points:f,updatable:S,instance:v},m),p.CreateDashedLines=(l,f,m,S,v,M=null,y,w)=>Qd(l,{points:f,dashSize:m,gapSize:S,dashNb:v,updatable:y,instance:w},M)}DS();var wt=0.28209479177387814;async function be(l,f,m){return await new Promise((v,M)=>{let y=m.createCanvasImage();if(!y)throw Error("Failed to create ImageBitmap");y.onload=()=>{try{let D=m.createCanvas(y.width,y.height);if(!D)throw Error("Failed to create canvas");let P=D.getContext("2d");if(!P)throw Error("Failed to get 2D context");P.drawImage(y,0,0);let R=P.getImageData(0,0,D.width,D.height);v({bits:new Uint8Array(R.data.buffer),width:R.width,height:R.height})}catch(D){M(`Error loading image ${y.src} with exception: ${D}`)}},y.onerror=(D)=>{M(`Error loading image ${y.src} with exception: ${D}`)},y.crossOrigin="anonymous";let w;if(typeof l==="string"){if(!f)throw Error("filename is required when using a URL");y.src=l+f}else{let D=new Blob([l],{type:"image/webp"});w=URL.createObjectURL(D),y.src=w}})}async function fs(l,f,m){let S=l.count?l.count:l.means.shape[0],v=32,M=new ArrayBuffer(32*S),y=new Float32Array(M),w=new Float32Array(M),D=new Uint8ClampedArray(M),P=new Uint8ClampedArray(M),R=(A)=>Math.sign(A)*(Math.exp(Math.abs(A))-1),E=f[0].bits,B=f[1].bits;if(!Array.isArray(l.means.mins)||!Array.isArray(l.means.maxs))throw Error("Missing arrays in SOG data.");for(let A=0;A<S;A++){let z=A*4;for(let G=0;G<3;G++){let Z=l.means.mins[G],W=l.means.maxs[G],j=B[z+G],Q=E[z+G],V=j<<8|Q,te=Nr.Lerp(Z,W,V/65535);y[A*8+G]=R(te)}}let T=f[2].bits;if(l.version===2){if(!l.scales.codebook)throw Error("Missing codebook in SOG version 2 scales data.");for(let A=0;A<S;A++){let z=A*4;for(let G=0;G<3;G++){let Z=l.scales.codebook[T[z+G]],W=Math.exp(Z);w[A*8+3+G]=W}}}else{if(!Array.isArray(l.scales.mins)||!Array.isArray(l.scales.maxs))throw Error("Missing arrays in SOG scales data.");for(let A=0;A<S;A++){let z=A*4;for(let G=0;G<3;G++){let Z=T[z+G],W=Nr.Lerp(l.scales.mins[G],l.scales.maxs[G],Z/255),j=Math.exp(W);w[A*8+3+G]=j}}}let k=f[4].bits;if(l.version===2){if(!l.sh0.codebook)throw Error("Missing codebook in SOG version 2 sh0 data.");for(let A=0;A<S;A++){let z=A*4;for(let G=0;G<3;G++){let Z=0.5+l.sh0.codebook[k[z+G]]*wt;D[A*32+24+G]=Math.max(0,Math.min(255,Math.round(255*Z)))}D[A*32+24+3]=k[z+3]}}else{if(!Array.isArray(l.sh0.mins)||!Array.isArray(l.sh0.maxs))throw Error("Missing arrays in SOG sh0 data.");for(let A=0;A<S;A++){let z=A*4;for(let G=0;G<4;G++){let Z=l.sh0.mins[G],W=l.sh0.maxs[G],j=k[z+G],Q=Nr.Lerp(Z,W,j/255),V;if(G<3)V=0.5+Q*wt;else V=1/(1+Math.exp(-Q));D[A*32+24+G]=Math.max(0,Math.min(255,Math.round(255*V)))}}}let U=(A)=>(A/255-0.5)*2/Math.SQRT2,N=f[3].bits;for(let A=0;A<S;A++){let z=N[A*4+0],G=N[A*4+1],Z=N[A*4+2],W=N[A*4+3],j=U(z),Q=U(G),V=U(Z),te=W-252,se=j*j+Q*Q+V*V,H=Math.sqrt(Math.max(0,1-se)),K;switch(te){case 0:K=[H,j,Q,V];break;case 1:K=[j,H,Q,V];break;case 2:K=[j,Q,H,V];break;case 3:K=[j,Q,V,H];break;default:throw Error("Invalid quaternion mode")}P[A*32+28+0]=K[0]*127.5+127.5,P[A*32+28+1]=K[1]*127.5+127.5,P[A*32+28+2]=K[2]*127.5+127.5,P[A*32+28+3]=K[3]*127.5+127.5}if(l.shN){let A=l.shN.bands?(l.shN.bands+1)**2-1:l.shN.shape[1]/3,z=l.shN.bands!==void 0&&l.shN.bands!==null?l.shN.bands:Math.round(Math.sqrt(A+1)-1),G=f[5].bits,Z=f[6].bits,W=f[5].width,j=A*3,Q=Math.ceil(j/16),te=m.getEngine().getCaps().maxTextureSize,se=Math.ceil(S/te),H=Zn(Q,se*te*4*4);if(l.version===2){if(!l.shN.codebook)throw Error("Missing codebook in SOG version 2 shN data.");for(let K=0;K<S;K++){let ee=Z[K*4+0]+(Z[K*4+1]<<8),X=ee%64*A,J=Math.floor(ee/64);for(let re=0;re<A;re++)for(let ne=0;ne<3;ne++){let ae=re*3+ne,oe=Math.floor(ae/16),ue=H[oe],le=ae%16,ce=K*16,_e=l.shN.codebook[G[(X+re)*4+ne+J*W*4]]*127.5+127.5;ue[le+ce]=Math.max(0,Math.min(255,_e))}}}else for(let K=0;K<S;K++){let ee=Z[K*4+0]+(Z[K*4+1]<<8),X=ee%64*A,J=Math.floor(ee/64),re=l.shN.mins,ne=l.shN.maxs;for(let ae=0;ae<3;ae++)for(let oe=0;oe<A/3;oe++){let ue=oe*3+ae,le=Math.floor(ue/16),ce=H[le],_e=ue%16,Kt=K*16,Jt=Nr.Lerp(re,ne,G[(X+oe)*4+ae+J*W*4]/255)*127.5+127.5;ce[_e+Kt]=Math.max(0,Math.min(255,Jt))}}return await new Promise((K)=>{K({mode:0,data:M,hasVertexColors:!1,sh:H,shDegree:z})})}return await new Promise((A)=>{A({mode:0,data:M,hasVertexColors:!1})})}async function Dt(l,f,m){let S,v;if(l instanceof Map){v=l;let w=v.get("meta.json");if(!w)throw Error("meta.json not found in files Map");S=JSON.parse(new TextDecoder().decode(w))}else S=l;let M=[...S.means.files,...S.scales.files,...S.quats.files,...S.sh0.files];if(S.shN)M.push(...S.shN.files);let y=await Promise.all(M.map(async(w)=>{if(v&&v.has(w)){let D=v.get(w);return await be(D,w,m.getEngine())}else return await be(f,w,m.getEngine())}));return await fs(S,y,m)}function _s(l,f,m,S){let v=new pe(f,m,S,_.TEXTUREFORMAT_RGBA,l,!1,!1,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURETYPE_UNSIGNED_BYTE,_.TEXTURE_CREATIONFLAG_SAMPLED_DATA_ONLY);return v.wrapU=_.TEXTURE_CLAMP_ADDRESSMODE,v.wrapV=_.TEXTURE_CLAMP_ADDRESSMODE,v}function He(l,f){return _s(l,f.bits,f.width,f.height)}async function Ze(l,f,m){let S=m.getEngine();if(typeof createImageBitmap==="function")try{let M=f.toLowerCase().endsWith(".png")?"image/png":"image/webp",y;if(typeof l==="string"){let D=await x.LoadFileAsync(l+f,!0);y=new Blob([D],{type:M})}else y=new Blob([l],{type:M});let w=await createImageBitmap(y,{premultiplyAlpha:"none",colorSpaceConversion:"none"});try{let D=new pe(null,w.width,w.height,_.TEXTUREFORMAT_RGBA,m,!1,!1,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURETYPE_UNSIGNED_BYTE);D.wrapU=_.TEXTURE_CLAMP_ADDRESSMODE,D.wrapV=_.TEXTURE_CLAMP_ADDRESSMODE;let P=D.getInternalTexture();if(P)S.updateDynamicTexture(P,w,!1,!1);return D}finally{w.close()}}catch{}let v=await be(l,f,S);return He(m,v)}function ms(l,f,m,S){let v=(y)=>Math.sign(y)*(Math.exp(Math.abs(y))-1);if(!Array.isArray(l.means.mins)||!Array.isArray(l.means.maxs))throw Error("Missing arrays in SOG data.");let M=new Float32Array(S*4);for(let y=0;y<S;y++){let w=y*4;for(let D=0;D<3;D++){let P=m[w+D]<<8|f[w+D],R=Nr.Lerp(l.means.mins[D],l.means.maxs[D],P/65535);M[y*4+D]=v(R)}M[y*4+3]=1}return M}async function ve(l,f,m,S=!0,v,M){let y,w;if(l instanceof Map){w=l;let X=w.get("meta.json");if(!X)throw Error("meta.json not found in files Map");y=JSON.parse(new TextDecoder().decode(X))}else y=l;let D=async(X)=>{if(w&&w.has(X))return await be(w.get(X),X,m.getEngine());if(v){let J=new Uint8Array(await v.loadFileAsync(f+X,M));return await be(J,X,m.getEngine())}return await be(f,X,m.getEngine())},P=async(X)=>{if(w&&w.has(X))return await Ze(w.get(X),X,m);if(v){let J=new Uint8Array(await v.loadFileAsync(f+X,M));return await Ze(J,X,m)}return await Ze(f,X,m)},R=[...y.scales.files,...y.quats.files,...y.sh0.files,...y.shN?.files??[]],E,B,T,k,U=null,N;if(S){let[X,J]=await Promise.all([Promise.all(y.means.files.map(D)),Promise.all(R.map(P))]);U=[X[0],X[1]],N=J,E=He(m,X[0]),B=He(m,X[1]),T=X[0].width,k=X[0].height}else{let[X,J]=await Promise.all([Promise.all(y.means.files.map(P)),Promise.all(R.map(P))]);N=J,E=X[0],B=X[1];let re=E.getSize();T=re.width,k=re.height}let A=y.count??y.means.shape[0],z=T*k;if(z<A)throw Error(`SOG texture contains ${z} texels, but metadata references ${A} splats.`);let G=N[0],Z=N[1],W=N[2],j,Q,V=0,te=0;if(y.shN&&N.length>=5)j=N[3],Q=N[4],V=y.shN.bands?(y.shN.bands+1)**2-1:y.shN.shape[1]/3,te=y.shN.bands??Math.round(Math.sqrt(V+1)-1);let se;if(y.version===2){let J=new Float32Array(768);if(y.scales.codebook)J.set(y.scales.codebook.slice(0,256),0);if(y.sh0.codebook)J.set(y.sh0.codebook.slice(0,256),256);if(y.shN?.codebook)J.set(y.shN.codebook.slice(0,256),512);se=new pe(J,768,1,_.TEXTUREFORMAT_R,m,!1,!1,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURETYPE_FLOAT,_.TEXTURE_CREATIONFLAG_SAMPLED_DATA_ONLY),se.wrapU=_.TEXTURE_CLAMP_ADDRESSMODE,se.wrapV=_.TEXTURE_CLAMP_ADDRESSMODE}let H=y.means.mins,K=y.means.maxs,ee={version:y.version===2?2:1,splatCount:A,shDegree:te,meansTextureL:E,meansTextureU:B,scalesTexture:G,quatsTexture:Z,sh0Texture:W,shCentroidsTexture:j,shLabelsTexture:Q,codebookTexture:se,meansMin:[H[0],H[1],H[2]],meansMax:[K[0],K[1],K[2]],scalesMin:Array.isArray(y.scales.mins)?[y.scales.mins[0],y.scales.mins[1],y.scales.mins[2]]:void 0,scalesMax:Array.isArray(y.scales.maxs)?[y.scales.maxs[0],y.scales.maxs[1],y.scales.maxs[2]]:void 0,sh0Min:Array.isArray(y.sh0.mins)?[y.sh0.mins[0],y.sh0.mins[1],y.sh0.mins[2],y.sh0.mins[3]]:void 0,sh0Max:Array.isArray(y.sh0.maxs)?[y.sh0.maxs[0],y.sh0.maxs[1],y.sh0.maxs[2],y.sh0.maxs[3]]:void 0,shnMin:typeof y.shN?.mins==="number"?y.shN.mins:void 0,shnMax:typeof y.shN?.maxs==="number"?y.shN.maxs:void 0,shCoeffCount:V,positions:U?ms(y,U[0].bits,U[1].bits,A):new Float32Array(0)};return{mode:0,data:new ArrayBuffer(0),hasVertexColors:!1,shDegree:te,sogTextures:ee}}hg();var de=`precision highp float;
attribute vec3 position;
void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,Pt=`precision highp float;
precision highp int;

uniform sampler2D sogMeansLTex;
uniform sampler2D sogMeansUTex;
uniform sampler2D sogScalesTex;
uniform sampler2D sogQuatsTex;
uniform sampler2D sogSh0Tex;
uniform sampler2D sogCodebookTex;

uniform vec3 sogMeansMin;
uniform vec3 sogMeansMax;
uniform vec3 sogScalesMin;
uniform vec3 sogScalesMax;
uniform vec4 sogSh0Min;
uniform vec4 sogSh0Max;
uniform int uVersion;
uniform int uOffset;
uniform int uSourceOffset;
uniform int uCount;
uniform int uDestWidth;
uniform int uSrcWidth;

layout(location = 0) out vec4 glFragData[4];

mat3 transposeM(mat3 m) {
    return mat3(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]);
}

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int global = p.y * uDestWidth + p.x;
    if (global < uOffset || global >= uOffset + uCount) {
        discard;
    }
    int k = global - uOffset + uSourceOffset;
    ivec2 src = ivec2(k - (k / uSrcWidth) * uSrcWidth, k / uSrcWidth);

    vec3 mL = texelFetch(sogMeansLTex, src, 0).xyz;
    vec3 mU = texelFetch(sogMeansUTex, src, 0).xyz;
    vec3 sRaw = texelFetch(sogScalesTex, src, 0).xyz;
    vec4 qRaw = texelFetch(sogQuatsTex, src, 0);
    vec4 c0 = texelFetch(sogSh0Tex, src, 0);

    // Position: q16 = (u<<8)|l normalized; n = lerp(min,max,q16); pos = sign(n)*(exp(|n|)-1)
    vec3 q16 = (mU * 256.0 + mL) * (255.0 / 65535.0);
    vec3 nPos = mix(sogMeansMin, sogMeansMax, q16);
    vec3 center = sign(nPos) * (exp(abs(nPos)) - vec3(1.0));

    // Scale (v1: lerp+exp ; v2: codebook lookup)
    vec3 splatScale;
    if (uVersion == 2) {
        vec3 sIdx = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.x), 0), 0).r);
        splatScale.y = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.y), 0), 0).r);
        splatScale.z = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(sogScalesMin, sogScalesMax, sRaw));
    }

    // Quaternion (largest-omitted, mode in alpha as 252 + omitted-index)
    const float invSqrt2 = 0.70710678118;
    vec3 qabc = (qRaw.xyz - vec3(0.5)) * 2.0 * invSqrt2;
    int qMode = int(qRaw.w * 255.0 + 0.5) - 252;
    float qd = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    vec4 quat;
    if (qMode == 0) {
        quat = vec4(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4(qabc.x, qabc.y, qabc.z, qd);
    }

    float qw = quat.x, qx = quat.y, qy = quat.z, qz = quat.w;
    mat3 R = mat3(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );
    mat3 S2 = mat3(
        4.0 * splatScale.x * splatScale.x, 0.0, 0.0,
        0.0, 4.0 * splatScale.y * splatScale.y, 0.0,
        0.0, 0.0, 4.0 * splatScale.z * splatScale.z
    );
    mat3 Sigma = R * S2 * transposeM(R);

    // Color (sh0)
    const float SH_C0 = 0.28209479177387814;
    vec3 colRgb;
    float colA;
    if (uVersion == 2) {
        vec3 c3;
        c3.x = texelFetch(sogCodebookTex, ivec2(256 + int(c0.x * 255.0 + 0.5), 0), 0).r;
        c3.y = texelFetch(sogCodebookTex, ivec2(256 + int(c0.y * 255.0 + 0.5), 0), 0).r;
        c3.z = texelFetch(sogCodebookTex, ivec2(256 + int(c0.z * 255.0 + 0.5), 0), 0).r;
        colRgb = vec3(0.5) + c3 * SH_C0;
        colA = c0.w;
    } else {
        vec4 cLerp = mix(sogSh0Min, sogSh0Max, c0);
        colRgb = vec3(0.5) + cLerp.xyz * SH_C0;
        colA = 1.0 / (1.0 + exp(-cLerp.w));
    }

    glFragData[0] = vec4(center, 1.0);
    glFragData[1] = vec4(Sigma[0][0], Sigma[0][1], Sigma[0][2], Sigma[1][1]);
    glFragData[2] = vec4(Sigma[1][2], Sigma[2][2], 0.0, 0.0);
    glFragData[3] = vec4(colRgb, colA);
}
`,fe=`
attribute position : vec3<f32>;
@vertex
fn main(input : VertexInputs) -> FragmentInputs {
    vertexOutputs.position = vec4<f32>(input.position.xy, 0.0, 1.0);
}
`,Rt=`
var sogMeansLTexSampler : sampler;
var sogMeansLTex : texture_2d<f32>;
var sogMeansUTexSampler : sampler;
var sogMeansUTex : texture_2d<f32>;
var sogScalesTexSampler : sampler;
var sogScalesTex : texture_2d<f32>;
var sogQuatsTexSampler : sampler;
var sogQuatsTex : texture_2d<f32>;
var sogSh0TexSampler : sampler;
var sogSh0Tex : texture_2d<f32>;
var sogCodebookTexSampler : sampler;
var sogCodebookTex : texture_2d<f32>;

uniform sogMeansMin : vec3<f32>;
uniform sogMeansMax : vec3<f32>;
uniform sogScalesMin : vec3<f32>;
uniform sogScalesMax : vec3<f32>;
uniform sogSh0Min : vec4<f32>;
uniform sogSh0Max : vec4<f32>;
uniform uVersion : i32;
uniform uOffset : i32;
uniform uSourceOffset : i32;
uniform uCount : i32;
uniform uDestWidth : i32;
uniform uSrcWidth : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    let global : i32 = p.y * uniforms.uDestWidth + p.x;
    if (global < uniforms.uOffset || global >= uniforms.uOffset + uniforms.uCount) {
        discard;
    }
    let k : i32 = global - uniforms.uOffset + uniforms.uSourceOffset;
    let src : vec2<i32> = vec2<i32>(k - (k / uniforms.uSrcWidth) * uniforms.uSrcWidth, k / uniforms.uSrcWidth);

    let mL : vec3<f32> = textureLoad(sogMeansLTex, src, 0).xyz;
    let mU : vec3<f32> = textureLoad(sogMeansUTex, src, 0).xyz;
    let sRaw : vec3<f32> = textureLoad(sogScalesTex, src, 0).xyz;
    let qRaw : vec4<f32> = textureLoad(sogQuatsTex, src, 0);
    let c0 : vec4<f32> = textureLoad(sogSh0Tex, src, 0);

    let q16 : vec3<f32> = (mU * 256.0 + mL) * (255.0 / 65535.0);
    let nPos : vec3<f32> = mix(uniforms.sogMeansMin, uniforms.sogMeansMax, q16);
    let center : vec3<f32> = sign(nPos) * (exp(abs(nPos)) - vec3<f32>(1.0));

    var splatScale : vec3<f32>;
    if (uniforms.uVersion == 2) {
        let sIdx : vec3<f32> = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.x), 0), 0).r);
        splatScale.y = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.y), 0), 0).r);
        splatScale.z = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(uniforms.sogScalesMin, uniforms.sogScalesMax, sRaw));
    }

    let invSqrt2 : f32 = 0.70710678118;
    let qabc : vec3<f32> = (qRaw.xyz - vec3<f32>(0.5)) * 2.0 * invSqrt2;
    let qMode : i32 = i32(qRaw.w * 255.0 + 0.5) - 252;
    let qd : f32 = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    var quat : vec4<f32>;
    if (qMode == 0) {
        quat = vec4<f32>(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4<f32>(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4<f32>(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4<f32>(qabc.x, qabc.y, qabc.z, qd);
    }

    let qw : f32 = quat.x;
    let qx : f32 = quat.y;
    let qy : f32 = quat.z;
    let qz : f32 = quat.w;
    let R : mat3x3<f32> = mat3x3<f32>(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );
    let S2 : mat3x3<f32> = mat3x3<f32>(
        4.0 * splatScale.x * splatScale.x, 0.0, 0.0,
        0.0, 4.0 * splatScale.y * splatScale.y, 0.0,
        0.0, 0.0, 4.0 * splatScale.z * splatScale.z
    );
    let Sigma : mat3x3<f32> = R * S2 * transpose(R);

    let SH_C0 : f32 = 0.28209479177387814;
    var colRgb : vec3<f32>;
    var colA : f32;
    if (uniforms.uVersion == 2) {
        var c3 : vec3<f32>;
        c3.x = textureLoad(sogCodebookTex, vec2<i32>(256 + i32(c0.x * 255.0 + 0.5), 0), 0).r;
        c3.y = textureLoad(sogCodebookTex, vec2<i32>(256 + i32(c0.y * 255.0 + 0.5), 0), 0).r;
        c3.z = textureLoad(sogCodebookTex, vec2<i32>(256 + i32(c0.z * 255.0 + 0.5), 0), 0).r;
        colRgb = vec3<f32>(0.5) + c3 * SH_C0;
        colA = c0.w;
    } else {
        let cLerp : vec4<f32> = mix(uniforms.sogSh0Min, uniforms.sogSh0Max, c0);
        colRgb = vec3<f32>(0.5) + cLerp.xyz * SH_C0;
        colA = 1.0 / (1.0 + exp(-cLerp.w));
    }

    fragmentOutputs.fragData0 = vec4<f32>(center, 1.0);
    fragmentOutputs.fragData1 = vec4<f32>(Sigma[0][0], Sigma[0][1], Sigma[0][2], Sigma[1][1]);
    fragmentOutputs.fragData2 = vec4<f32>(Sigma[1][2], Sigma[2][2], 0.0, 0.0);
    fragmentOutputs.fragData3 = vec4<f32>(colRgb, colA);
}
`,Bt="gsSogRotDecodeToWorkBuffer",Tt=`precision highp float;
precision highp int;

uniform sampler2D sogScalesTex;
uniform sampler2D sogQuatsTex;
uniform sampler2D sogCodebookTex;

uniform vec3 sogScalesMin;
uniform vec3 sogScalesMax;
uniform int uVersion;
uniform int uOffset;
uniform int uSourceOffset;
uniform int uCount;
uniform int uDestWidth;
uniform int uSrcWidth;

layout(location = 0) out vec4 glFragData[3];

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int global = p.y * uDestWidth + p.x;
    if (global < uOffset || global >= uOffset + uCount) {
        discard;
    }
    int k = global - uOffset + uSourceOffset;
    ivec2 src = ivec2(k - (k / uSrcWidth) * uSrcWidth, k / uSrcWidth);

    vec3 sRaw = texelFetch(sogScalesTex, src, 0).xyz;
    vec4 qRaw = texelFetch(sogQuatsTex, src, 0);

    vec3 splatScale;
    if (uVersion == 2) {
        vec3 sIdx = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.x), 0), 0).r);
        splatScale.y = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.y), 0), 0).r);
        splatScale.z = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(sogScalesMin, sogScalesMax, sRaw));
    }

    const float invSqrt2 = 0.70710678118;
    vec3 qabc = (qRaw.xyz - vec3(0.5)) * 2.0 * invSqrt2;
    int qMode = int(qRaw.w * 255.0 + 0.5) - 252;
    float qd = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    vec4 quat;
    if (qMode == 0) {
        quat = vec4(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4(qabc.x, qabc.y, qabc.z, qd);
    }

    float qw = quat.x, qx = quat.y, qy = quat.z, qz = quat.w;
    mat3 R = mat3(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );

    glFragData[0] = vec4(R[0], R[1].x);
    glFragData[1] = vec4(R[1].y, R[1].z, R[2].x, R[2].y);
    glFragData[2] = vec4(R[2].z, 2.0 * splatScale.x, 2.0 * splatScale.y, 2.0 * splatScale.z);
}
`,Et=`
var sogScalesTexSampler : sampler;
var sogScalesTex : texture_2d<f32>;
var sogQuatsTexSampler : sampler;
var sogQuatsTex : texture_2d<f32>;
var sogCodebookTexSampler : sampler;
var sogCodebookTex : texture_2d<f32>;

uniform sogScalesMin : vec3<f32>;
uniform sogScalesMax : vec3<f32>;
uniform uVersion : i32;
uniform uOffset : i32;
uniform uSourceOffset : i32;
uniform uCount : i32;
uniform uDestWidth : i32;
uniform uSrcWidth : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    let global : i32 = p.y * uniforms.uDestWidth + p.x;
    if (global < uniforms.uOffset || global >= uniforms.uOffset + uniforms.uCount) {
        discard;
    }
    let k : i32 = global - uniforms.uOffset + uniforms.uSourceOffset;
    let src : vec2<i32> = vec2<i32>(k - (k / uniforms.uSrcWidth) * uniforms.uSrcWidth, k / uniforms.uSrcWidth);

    let sRaw : vec3<f32> = textureLoad(sogScalesTex, src, 0).xyz;
    let qRaw : vec4<f32> = textureLoad(sogQuatsTex, src, 0);

    var splatScale : vec3<f32>;
    if (uniforms.uVersion == 2) {
        let sIdx : vec3<f32> = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.x), 0), 0).r);
        splatScale.y = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.y), 0), 0).r);
        splatScale.z = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(uniforms.sogScalesMin, uniforms.sogScalesMax, sRaw));
    }

    let invSqrt2 : f32 = 0.70710678118;
    let qabc : vec3<f32> = (qRaw.xyz - vec3<f32>(0.5)) * 2.0 * invSqrt2;
    let qMode : i32 = i32(qRaw.w * 255.0 + 0.5) - 252;
    let qd : f32 = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    var quat : vec4<f32>;
    if (qMode == 0) {
        quat = vec4<f32>(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4<f32>(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4<f32>(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4<f32>(qabc.x, qabc.y, qabc.z, qd);
    }

    let qw : f32 = quat.x;
    let qx : f32 = quat.y;
    let qy : f32 = quat.z;
    let qz : f32 = quat.w;
    let R : mat3x3<f32> = mat3x3<f32>(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );

    fragmentOutputs.fragData0 = vec4<f32>(R[0], R[1].x);
    fragmentOutputs.fragData1 = vec4<f32>(R[1].y, R[1].z, R[2].x, R[2].y);
    fragmentOutputs.fragData2 = vec4<f32>(R[2].z, 2.0 * splatScale.x, 2.0 * splatScale.y, 2.0 * splatScale.z);
}
`,At="gsSogShDecodeToWorkBuffer",Ot=`precision highp float;
precision highp int;

uniform sampler2D sogShLabelsTex;
uniform sampler2D sogShCentroidsTex;
uniform sampler2D sogCodebookTex;
uniform float sogShnMin;
uniform float sogShnMax;
uniform int uVersion;
uniform int uOffset;
uniform int uSourceOffset;
uniform int uCount;
uniform int uDestWidth;
uniform int uSrcWidth;
uniform int uCoeffs;
uniform int uShTextureIndex;

layout(location = 0) out uvec4 outSh;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int global = p.y * uDestWidth + p.x;
    if (global < uOffset || global >= uOffset + uCount) {
        discard;
    }
    int kLocal = global - uOffset + uSourceOffset;

    // 16-bit label for this source splat (LSB in r, MSB in g), indexed over the labels texture's own width.
    ivec2 lsz = textureSize(sogShLabelsTex, 0);
    ivec2 lsrc = ivec2(kLocal - (kLocal / lsz.x) * lsz.x, kLocal / lsz.x);
    vec4 labelRaw = texelFetch(sogShLabelsTex, lsrc, 0);
    int n = int(labelRaw.r * 255.0 + 0.5) + int(labelRaw.g * 255.0 + 0.5) * 256;
    int u = (n - (n / 64) * 64) * uCoeffs;
    int v = n / 64;

    uint packed0 = 0u;
    uint packed1 = 0u;
    uint packed2 = 0u;
    uint packed3 = 0u;

    for (int b = 0; b < 16; b++) {
        int s = uShTextureIndex * 16 + b; // flat SH scalar index
        int kc = s / 3;                    // higher-order coefficient (0-based)
        int j = s - kc * 3;                // channel (0=r,1=g,2=b)
        float byteVal = 128.0;             // neutral (decompose(128) ~= 0)
        if (kc < uCoeffs) {
            vec4 centroidRaw = texelFetch(sogShCentroidsTex, ivec2(u + kc, v), 0);
            float ch = (j == 0) ? centroidRaw.r : ((j == 1) ? centroidRaw.g : centroidRaw.b);
            float coeff;
            if (uVersion == 2) {
                int cidx = int(ch * 255.0 + 0.5);
                coeff = texelFetch(sogCodebookTex, ivec2(512 + cidx, 0), 0).r;
            } else {
                coeff = mix(sogShnMin, sogShnMax, ch);
            }
            byteVal = clamp(coeff * 127.5 + 127.5, 0.0, 255.0);
        }
        uint bv = uint(byteVal + 0.5);
        int comp = b / 4;
        uint contrib = bv << uint((b - comp * 4) * 8);
        if (comp == 0) { packed0 |= contrib; }
        else if (comp == 1) { packed1 |= contrib; }
        else if (comp == 2) { packed2 |= contrib; }
        else { packed3 |= contrib; }
    }
    outSh = uvec4(packed0, packed1, packed2, packed3);
}
`,Lt=`
var sogShLabelsTexSampler : sampler;
var sogShLabelsTex : texture_2d<f32>;
var sogShCentroidsTexSampler : sampler;
var sogShCentroidsTex : texture_2d<f32>;
var sogCodebookTexSampler : sampler;
var sogCodebookTex : texture_2d<f32>;

uniform sogShnMin : f32;
uniform sogShnMax : f32;
uniform uVersion : i32;
uniform uOffset : i32;
uniform uSourceOffset : i32;
uniform uCount : i32;
uniform uDestWidth : i32;
uniform uSrcWidth : i32;
uniform uCoeffs : i32;
uniform uShTextureIndex : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    let global : i32 = p.y * uniforms.uDestWidth + p.x;
    if (global < uniforms.uOffset || global >= uniforms.uOffset + uniforms.uCount) {
        discard;
    }
    let kLocal : i32 = global - uniforms.uOffset + uniforms.uSourceOffset;

    let lsz : vec2<i32> = vec2<i32>(textureDimensions(sogShLabelsTex, 0));
    let lsrc : vec2<i32> = vec2<i32>(kLocal - (kLocal / lsz.x) * lsz.x, kLocal / lsz.x);
    let labelRaw : vec4<f32> = textureLoad(sogShLabelsTex, lsrc, 0);
    let n : i32 = i32(labelRaw.r * 255.0 + 0.5) + i32(labelRaw.g * 255.0 + 0.5) * 256;
    let u : i32 = (n - (n / 64) * 64) * uniforms.uCoeffs;
    let v : i32 = n / 64;

    var packed : array<u32, 4> = array<u32, 4>(0u, 0u, 0u, 0u);

    for (var b : i32 = 0; b < 16; b = b + 1) {
        let s : i32 = uniforms.uShTextureIndex * 16 + b;
        let kc : i32 = s / 3;
        let j : i32 = s - kc * 3;
        var byteVal : f32 = 128.0;
        if (kc < uniforms.uCoeffs) {
            let centroidRaw : vec4<f32> = textureLoad(sogShCentroidsTex, vec2<i32>(u + kc, v), 0);
            var ch : f32 = centroidRaw.b;
            if (j == 0) { ch = centroidRaw.r; } else if (j == 1) { ch = centroidRaw.g; }
            var coeff : f32;
            if (uniforms.uVersion == 2) {
                let cidx : i32 = i32(ch * 255.0 + 0.5);
                coeff = textureLoad(sogCodebookTex, vec2<i32>(512 + cidx, 0), 0).r;
            } else {
                coeff = mix(uniforms.sogShnMin, uniforms.sogShnMax, ch);
            }
            byteVal = clamp(coeff * 127.5 + 127.5, 0.0, 255.0);
        }
        let bv : u32 = u32(byteVal + 0.5);
        let comp : i32 = b / 4;
        packed[comp] = packed[comp] | (bv << u32((b - comp * 4) * 8));
    }
    fragmentOutputs.fragData0 = vec4<u32>(packed[0], packed[1], packed[2], packed[3]);
}
`,Ft="gsWorkBufferRelayout",Gt=`precision highp float;
precision highp int;

uniform sampler2D uMapTex;
uniform sampler2D uSrc0;
uniform sampler2D uSrc1;
uniform sampler2D uSrc2;
uniform sampler2D uSrc3;
uniform int uDstWidth;
uniform int uSrcWidth;
uniform int uUseMap;
// Region-scoped relayout (hosted compound atlas), both default 0 (standalone square path unchanged):
//   uSrcBaseOffset — added to the map's (region-local) source index so pass 1 reads the correct GLOBAL atlas texel.
//   uDstBaseRow    — subtracted from the atlas destination row so pass 2's identity copy reads the region-local temp.
uniform int uSrcBaseOffset;
uniform int uDstBaseRow;

layout(location = 0) out vec4 glFragData[4];

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int srcIdx;
    if (uUseMap == 1) {
        float m = texelFetch(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uSrcBaseOffset + int(m + 0.5);
    } else {
        srcIdx = (p.y - uDstBaseRow) * uDstWidth + p.x;
    }
    ivec2 s = ivec2(srcIdx - (srcIdx / uSrcWidth) * uSrcWidth, srcIdx / uSrcWidth);
    glFragData[0] = texelFetch(uSrc0, s, 0);
    glFragData[1] = texelFetch(uSrc1, s, 0);
    glFragData[2] = texelFetch(uSrc2, s, 0);
    glFragData[3] = texelFetch(uSrc3, s, 0);
}
`,kt="gsWorkBufferShCopy",zt=`precision highp float;
precision highp int;
precision highp usampler2D;

uniform sampler2D uMapTex;
uniform usampler2D uSrcSh;
uniform int uDstWidth;
uniform int uSrcWidth;
uniform int uUseMap;
uniform int uSrcBaseOffset;
uniform int uDstBaseRow;

layout(location = 0) out uvec4 outSh;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int srcIdx;
    if (uUseMap == 1) {
        float m = texelFetch(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uSrcBaseOffset + int(m + 0.5);
    } else {
        srcIdx = (p.y - uDstBaseRow) * uDstWidth + p.x;
    }
    ivec2 s = ivec2(srcIdx - (srcIdx / uSrcWidth) * uSrcWidth, srcIdx / uSrcWidth);
    outSh = texelFetch(uSrcSh, s, 0);
}
`,It=`
var uMapTexSampler : sampler;
var uMapTex : texture_2d<f32>;
// Integer source sampled via textureLoad only — NO paired sampler (a sampler on a Uint texture fails WebGPU
// validation: "None of the supported sample types (Uint)"). Mirrors the draw shader's shTexture0 declaration.
var uSrcSh : texture_2d<u32>;

uniform uDstWidth : i32;
uniform uSrcWidth : i32;
uniform uUseMap : i32;
uniform uSrcBaseOffset : i32;
uniform uDstBaseRow : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    var srcIdx : i32;
    if (uniforms.uUseMap == 1) {
        let m : f32 = textureLoad(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uniforms.uSrcBaseOffset + i32(m + 0.5);
    } else {
        srcIdx = (p.y - uniforms.uDstBaseRow) * uniforms.uDstWidth + p.x;
    }
    let s : vec2<i32> = vec2<i32>(srcIdx - (srcIdx / uniforms.uSrcWidth) * uniforms.uSrcWidth, srcIdx / uniforms.uSrcWidth);
    // Wrap in an explicit vec4<u32> so the WGSL processor emits an integer fragData location (its detection keys
    // off a literal vec4<u32>/vec4u in the assignment; a bare textureLoad(...) would default to vec4<f32>).
    fragmentOutputs.fragData0 = vec4<u32>(textureLoad(uSrcSh, s, 0));
}
`,Wt="gsWorkBufferRotCopy",Nt=`precision highp float;
precision highp int;

uniform sampler2D uMapTex;
uniform sampler2D uSrc0;
uniform sampler2D uSrc1;
uniform sampler2D uSrc2;
uniform int uDstWidth;
uniform int uSrcWidth;
uniform int uUseMap;
uniform int uSrcBaseOffset;
uniform int uDstBaseRow;

layout(location = 0) out vec4 glFragData[3];

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int srcIdx;
    if (uUseMap == 1) {
        float m = texelFetch(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uSrcBaseOffset + int(m + 0.5);
    } else {
        srcIdx = (p.y - uDstBaseRow) * uDstWidth + p.x;
    }
    ivec2 s = ivec2(srcIdx - (srcIdx / uSrcWidth) * uSrcWidth, srcIdx / uSrcWidth);
    glFragData[0] = texelFetch(uSrc0, s, 0);
    glFragData[1] = texelFetch(uSrc1, s, 0);
    glFragData[2] = texelFetch(uSrc2, s, 0);
}
`,Ut=`
var uMapTexSampler : sampler;
var uMapTex : texture_2d<f32>;
var uSrc0Sampler : sampler;
var uSrc0 : texture_2d<f32>;
var uSrc1Sampler : sampler;
var uSrc1 : texture_2d<f32>;
var uSrc2Sampler : sampler;
var uSrc2 : texture_2d<f32>;

uniform uDstWidth : i32;
uniform uSrcWidth : i32;
uniform uUseMap : i32;
uniform uSrcBaseOffset : i32;
uniform uDstBaseRow : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    var srcIdx : i32;
    if (uniforms.uUseMap == 1) {
        let m : f32 = textureLoad(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uniforms.uSrcBaseOffset + i32(m + 0.5);
    } else {
        srcIdx = (p.y - uniforms.uDstBaseRow) * uniforms.uDstWidth + p.x;
    }
    let s : vec2<i32> = vec2<i32>(srcIdx - (srcIdx / uniforms.uSrcWidth) * uniforms.uSrcWidth, srcIdx / uniforms.uSrcWidth);
    fragmentOutputs.fragData0 = textureLoad(uSrc0, s, 0);
    fragmentOutputs.fragData1 = textureLoad(uSrc1, s, 0);
    fragmentOutputs.fragData2 = textureLoad(uSrc2, s, 0);
}
`,jt=`
var uMapTexSampler : sampler;
var uMapTex : texture_2d<f32>;
var uSrc0Sampler : sampler;
var uSrc0 : texture_2d<f32>;
var uSrc1Sampler : sampler;
var uSrc1 : texture_2d<f32>;
var uSrc2Sampler : sampler;
var uSrc2 : texture_2d<f32>;
var uSrc3Sampler : sampler;
var uSrc3 : texture_2d<f32>;

uniform uDstWidth : i32;
uniform uSrcWidth : i32;
uniform uUseMap : i32;
// Region-scoped relayout (hosted compound atlas), both default 0 (standalone square path unchanged).
uniform uSrcBaseOffset : i32;
uniform uDstBaseRow : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    var srcIdx : i32;
    if (uniforms.uUseMap == 1) {
        let m : f32 = textureLoad(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uniforms.uSrcBaseOffset + i32(m + 0.5);
    } else {
        srcIdx = (p.y - uniforms.uDstBaseRow) * uniforms.uDstWidth + p.x;
    }
    let s : vec2<i32> = vec2<i32>(srcIdx - (srcIdx / uniforms.uSrcWidth) * uniforms.uSrcWidth, srcIdx / uniforms.uSrcWidth);
    fragmentOutputs.fragData0 = textureLoad(uSrc0, s, 0);
    fragmentOutputs.fragData1 = textureLoad(uSrc1, s, 0);
    fragmentOutputs.fragData2 = textureLoad(uSrc2, s, 0);
    fragmentOutputs.fragData3 = textureLoad(uSrc3, s, 0);
}
`;class Ce{get supportsAsyncCentersReadback(){let l=this._scene.getEngine();if(l.isWebGPU)return!0;let f=l;return!!f._gl&&typeof f._readPixelsAsync==="function"&&(f.webGLVersion??0)>=2}get textureSize(){return this._textureSize}get textures(){return this._mrt.textures}get shTextures(){return this._shMrts.map((l)=>l.textures[0])}get rotationTextures(){return this._rotMrt?this._rotMrt.textures:[]}constructor(l,f,m,S,v){if(this._copyMaterial=null,this._relayoutMapData=null,this._relayoutMapTexture=null,this._backupMrt=null,this._disposed=!1,this._readFbo=null,this._shMrts=[],this._ownsShMrts=!1,this._shMaterial=null,this._shCopyMaterial=null,this._backupShMrts=null,this._rotMrt=null,this._ownsRotMrt=!1,this._rotMaterial=null,this._rotCopyMaterial=null,this._backupRotMrt=null,this._scene=l,this._shaderLanguage=l.getEngine().isWebGPU?1:0,this._capacity=Math.max(1,f),m)this._mrt=m.mrt,this._textureSize=m.width,this._baseOffset=m.baseOffset,this._ownsMrt=!1;else this._textureSize=Math.max(1,Math.ceil(Math.sqrt(Math.max(1,f)))),this._baseOffset=0,this._ownsMrt=!0,this._mrt=this._createMrt("gsWorkBuffer",!0);if(S&&S.textureCount>0){if(S.externalMrts)this._shMrts=S.externalMrts.slice(0,S.textureCount),this._ownsShMrts=!1;else{for(let M=0;M<S.textureCount;M++)this._shMrts.push(this._createShMrt(`gsWorkBufferSh${M}`,!0));this._ownsShMrts=!0}this._shMaterial=this._createShMaterial()}if(v){if(v.externalMrt)this._rotMrt=v.externalMrt,this._ownsRotMrt=!1;else this._rotMrt=this._createRotMrt("gsWorkBufferRot",!0),this._ownsRotMrt=!0;this._rotMaterial=this._createRotMaterial()}if(this._material=this._createMaterial(),this._quad=this._createQuad(),this._quad.material=this._material,!this._ownsMrt)this.isRelayoutReady()}rebindAtlas(l){if(!this._ownsMrt)this._mrt=l}rebindShAtlas(l){if(!this._ownsShMrts&&l&&this._shMrts.length)this._shMrts=l.slice(0,this._shMrts.length)}rebindRotAtlas(l){if(!this._ownsRotMrt&&l&&this._rotMrt)this._rotMrt=l}setBaseOffset(l){if(!this._ownsMrt)this._baseOffset=l}get canBackup(){return this._disposed||this._ownsMrt?!1:this.isRelayoutReady()}backupRegion(){if(this._disposed||this._ownsMrt)return;if(!this.isRelayoutReady()){c.Warn("GaussianSplattingWorkBuffer: backup skipped because the copy shaders are not ready; streamed region data may be lost on the atlas rebuild.");return}let l=this._textureSize,f=Math.max(1,Math.floor(this._capacity/l)),m=Math.floor(this._baseOffset/l);if(!this._backupMrt)this._backupMrt=this._createMrt("gsAtlasBackup",!1,l,f);if(this._renderRelayoutPass(this._backupMrt,this._mrt.textures,this._mrt.textures[0],0,l,l,0,-m),this._shMrts.length&&this._shCopyMaterial){if(!this._backupShMrts)this._backupShMrts=this._shMrts.map((S,v)=>this._createShMrt(`gsShAtlasBackup${v}`,!1,l,f));for(let S=0;S<this._shMrts.length;S++)this._renderShCopyPass(this._backupShMrts[S],this._shMrts[S].textures[0],this._mrt.textures[0],0,l,l,0,-m)}if(this._rotMrt&&this._rotCopyMaterial){if(!this._backupRotMrt)this._backupRotMrt=this._createRotMrt("gsRotAtlasBackup",!1,l,f);this._renderRotCopyPass(this._backupRotMrt,this._rotMrt.textures,this._mrt.textures[0],0,l,l,0,-m)}this._quad.material=this._material}restoreRegion(){if(this._disposed||this._ownsMrt||!this._backupMrt||!this._copyMaterial)return;let l=this._textureSize,f=Math.max(1,Math.floor(this._capacity/l)),m=Math.floor(this._baseOffset/l),S=this._scene.getEngine();S.enableScissor(0,m,l,f);try{if(this._renderRelayoutPass(this._mrt,this._backupMrt.textures,this._backupMrt.textures[0],0,l,l,0,m),this._backupShMrts&&this._shMrts.length&&this._shCopyMaterial)for(let v=0;v<this._shMrts.length&&v<this._backupShMrts.length;v++)this._renderShCopyPass(this._shMrts[v],this._backupShMrts[v].textures[0],this._mrt.textures[0],0,l,l,0,m);if(this._backupRotMrt&&this._rotMrt&&this._rotCopyMaterial)this._renderRotCopyPass(this._rotMrt,this._backupRotMrt.textures,this._mrt.textures[0],0,l,l,0,m)}finally{S.disableScissor(),this._quad.material=this._material}if(this._backupMrt.dispose(),this._backupMrt=null,this._backupShMrts){for(let v of this._backupShMrts)v.dispose();this._backupShMrts=null}this._backupRotMrt?.dispose(),this._backupRotMrt=null}_createMrt(l,f,m=this._textureSize,S=this._textureSize){let v=this._scene.getEngine()._caps.textureHalfFloatRender?_.TEXTURETYPE_HALF_FLOAT:_.TEXTURETYPE_FLOAT,M=new Gr(l,{width:m,height:S},4,this._scene,{types:[_.TEXTURETYPE_FLOAT,v,v,_.TEXTURETYPE_UNSIGNED_BYTE],samplingModes:[_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURE_NEAREST_SAMPLINGMODE],formats:[_.TEXTUREFORMAT_RGBA,_.TEXTUREFORMAT_RGBA,_.TEXTUREFORMAT_RGBA,_.TEXTUREFORMAT_RGBA],generateDepthBuffer:!1,generateDepthTexture:!1,generateMipMaps:!1},[`${l}Centers`,`${l}CovA`,`${l}CovB`,`${l}Colors`]);if(M.clearColor=new b(0,0,0,0),M.renderList=[],f)M.onClearObservable.add(()=>{});return M}_createShMrt(l,f,m=this._textureSize,S=this._textureSize){let v=new Gr(l,{width:m,height:S},1,this._scene,{types:[_.TEXTURETYPE_UNSIGNED_INTEGER],formats:[_.TEXTUREFORMAT_RGBA_INTEGER],samplingModes:[_.TEXTURE_NEAREST_SAMPLINGMODE],generateDepthBuffer:!1,generateDepthTexture:!1,generateMipMaps:!1},[l]);if(v.clearColor=new b(0,0,0,0),v.renderList=[],f)v.onClearObservable.add(()=>{});return v}_createRotMrt(l,f,m=this._textureSize,S=this._textureSize){let v=this._scene.getEngine()._caps.textureHalfFloatRender?_.TEXTURETYPE_HALF_FLOAT:_.TEXTURETYPE_FLOAT,M=new Gr(l,{width:m,height:S},3,this._scene,{types:[v,v,v],formats:[_.TEXTUREFORMAT_RGBA,_.TEXTUREFORMAT_RGBA,_.TEXTUREFORMAT_RGBA],samplingModes:[_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURE_NEAREST_SAMPLINGMODE],generateDepthBuffer:!1,generateDepthTexture:!1,generateMipMaps:!1},[`${l}A`,`${l}B`,`${l}Scale`]);if(M.clearColor=new b(0,0,0,0),M.renderList=[],f)M.onClearObservable.add(()=>{});return M}async decodeAsync(l,f,m,S){if(this._disposed)return;let v=m??0,M=S??l.splatCount-v;if(m!==void 0||S!==void 0){if(!Number.isSafeInteger(l.splatCount)||l.splatCount<0||!Number.isSafeInteger(v)||v<0||!Number.isSafeInteger(M)||M<0||v+M>l.splatCount||!Number.isSafeInteger(f)||f<0||f+M>this._capacity)throw RangeError("GaussianSplattingWorkBuffer: invalid source or destination decode range.");if(M===0)return}this._applyPack(l,v,M);let y=this._shMaterial!==null&&this._shMrts.length>0;if(y)this._applyShPack(l,v,M);let w=this._rotMaterial!==null&&this._rotMrt!==null;if(w)this._applyRotPack(l,v,M);await new Promise((D)=>{let P=()=>{if(this._disposed){D();return}if(!this._material.isReady(this._quad)||y&&!this._shMaterial.isReady(this._quad)||w&&!this._rotMaterial.isReady(this._quad)){this._scene.onBeforeRenderObservable.addOnce(P);return}let R=this._textureSize,E=this._baseOffset+f;if(this._material.setInt("uOffset",E),y)this._shMaterial.setInt("uOffset",E);if(w)this._rotMaterial.setInt("uOffset",E);let B=Math.floor(E/R),T=Math.max(1,Math.ceil((E+M)/R)-B),k=this._scene.getEngine();k.enableScissor(0,B,R,T);try{if(this._quad.material=this._material,this._mrt.renderList=[this._quad],this._mrt.render(),y){for(let U=0;U<this._shMrts.length;U++)this._shMaterial.setInt("uShTextureIndex",U),this._quad.material=this._shMaterial,this._shMrts[U].renderList=[this._quad],this._shMrts[U].render();this._quad.material=this._material}if(w)this._quad.material=this._rotMaterial,this._rotMrt.renderList=[this._quad],this._rotMrt.render(),this._quad.material=this._material}finally{k.disableScissor()}D()};this._scene.onBeforeRenderObservable.addOnce(P)})}isRelayoutReady(){if(this._disposed)return!1;if(!this._copyMaterial)this._copyMaterial=this._createCopyMaterial();if(this._shMrts.length&&!this._shCopyMaterial)this._shCopyMaterial=this._createShCopyMaterial();if(this._rotMrt&&!this._rotCopyMaterial)this._rotCopyMaterial=this._createRotCopyMaterial();this._bindCopyMaterialsToAtlas();let l=this._shMrts.length===0||this._shCopyMaterial!==null&&this._shCopyMaterial.isReady(this._quad),f=!this._rotMrt||this._rotCopyMaterial!==null&&this._rotCopyMaterial.isReady(this._quad);return this._copyMaterial.isReady(this._quad)&&l&&f}_bindCopyMaterialsToAtlas(){let l=this._mrt.textures;if(this._copyMaterial)this._copyMaterial.setTexture("uMapTex",l[0]),this._copyMaterial.setTexture("uSrc0",l[0]),this._copyMaterial.setTexture("uSrc1",l[1]),this._copyMaterial.setTexture("uSrc2",l[2]),this._copyMaterial.setTexture("uSrc3",l[3]);if(this._shCopyMaterial&&this._shMrts.length)this._shCopyMaterial.setTexture("uMapTex",l[0]),this._shCopyMaterial.setTexture("uSrcSh",this._shMrts[0].textures[0]);if(this._rotCopyMaterial&&this._rotMrt){let f=this._rotMrt.textures;this._rotCopyMaterial.setTexture("uMapTex",l[0]),this._rotCopyMaterial.setTexture("uSrc0",f[0]),this._rotCopyMaterial.setTexture("uSrc1",f[1]),this._rotCopyMaterial.setTexture("uSrc2",f[2])}}relayoutSync(l){if(this._disposed||!this._copyMaterial)return;let f=this._textureSize,m=f,S=this._ownsMrt?f:Math.max(1,Math.floor(this._capacity/f));if(!this._relayoutMapData)this._relayoutMapData=new Float32Array(m*S);let v=this._relayoutMapData;if(v.fill(-1),v.set(l.subarray(0,Math.min(l.length,v.length))),!this._relayoutMapTexture)this._relayoutMapTexture=new pe(v,m,S,_.TEXTUREFORMAT_R,this._scene,!1,!1,_.TEXTURE_NEAREST_SAMPLINGMODE,_.TEXTURETYPE_FLOAT,_.TEXTURE_CREATIONFLAG_SAMPLED_DATA_ONLY);else this._relayoutMapTexture.update(v);let M=this._relayoutMapTexture;if(this._ownsMrt){let B=this._createMrt("gsRelayoutTemp",!1);try{this._renderRelayoutPass(B,this._mrt.textures,M,1),this._renderRelayoutPass(this._mrt,B.textures,M,0)}finally{B.dispose()}if(this._shMrts.length&&this._shCopyMaterial)for(let T=0;T<this._shMrts.length;T++){let k=this._createShMrt("gsShRelayoutTemp",!1);try{this._renderShCopyPass(k,this._shMrts[T].textures[0],M,1),this._renderShCopyPass(this._shMrts[T],k.textures[0],M,0)}finally{k.dispose()}}if(this._rotMrt&&this._rotCopyMaterial){let T=this._createRotMrt("gsRotRelayoutTemp",!1);try{this._renderRotCopyPass(T,this._rotMrt.textures,M,1),this._renderRotCopyPass(this._rotMrt,T.textures,M,0)}finally{T.dispose()}}this._quad.material=this._material;return}let y=Math.floor(this._baseOffset/f),w=S,D=this._scene.getEngine(),P=this._createMrt("gsRelayoutTemp",!1,f,w),R=this._shMrts.length&&this._shCopyMaterial?this._shMrts.map((B,T)=>this._createShMrt(`gsShRelayoutTemp${T}`,!1,f,w)):[],E=this._rotMrt&&this._rotCopyMaterial?this._createRotMrt("gsRotRelayoutTemp",!1,f,w):null;try{this._renderRelayoutPass(P,this._mrt.textures,M,1,f,f,this._baseOffset,0);for(let B=0;B<R.length;B++)this._renderShCopyPass(R[B],this._shMrts[B].textures[0],M,1,f,f,this._baseOffset,0);if(E)this._renderRotCopyPass(E,this._rotMrt.textures,M,1,f,f,this._baseOffset,0);D.enableScissor(0,y,f,w);try{this._renderRelayoutPass(this._mrt,P.textures,M,0,f,f,0,y);for(let B=0;B<R.length;B++)this._renderShCopyPass(this._shMrts[B],R[B].textures[0],M,0,f,f,0,y);if(E)this._renderRotCopyPass(this._rotMrt,E.textures,M,0,f,f,0,y)}finally{D.disableScissor()}}finally{P.dispose();for(let B of R)B.dispose();E?.dispose(),this._quad.material=this._material}}_renderRelayoutPass(l,f,m,S,v=this._textureSize,M=this._textureSize,y=0,w=0){let D=this._copyMaterial;D.setTexture("uMapTex",m),D.setTexture("uSrc0",f[0]),D.setTexture("uSrc1",f[1]),D.setTexture("uSrc2",f[2]),D.setTexture("uSrc3",f[3]),D.setInt("uDstWidth",v),D.setInt("uSrcWidth",M),D.setInt("uUseMap",S),D.setInt("uSrcBaseOffset",y),D.setInt("uDstBaseRow",w),this._quad.material=D,l.renderList=[this._quad],l.render()}_createCopyMaterial(){let l=this._shaderLanguage===1,f=new xe(Ft,this._scene,{vertexSource:l?fe:de,fragmentSource:l?jt:Gt},{attributes:["position"],uniforms:["uDstWidth","uSrcWidth","uUseMap","uSrcBaseOffset","uDstBaseRow"],samplers:["uMapTex","uSrc0","uSrc1","uSrc2","uSrc3"],shaderLanguage:this._shaderLanguage});return f.backFaceCulling=!1,f.disableDepthWrite=!0,f}_renderShCopyPass(l,f,m,S,v=this._textureSize,M=this._textureSize,y=0,w=0){let D=this._shCopyMaterial;D.setTexture("uMapTex",m),D.setTexture("uSrcSh",f),D.setInt("uDstWidth",v),D.setInt("uSrcWidth",M),D.setInt("uUseMap",S),D.setInt("uSrcBaseOffset",y),D.setInt("uDstBaseRow",w),this._quad.material=D,l.renderList=[this._quad],l.render()}_createShCopyMaterial(){let l=this._shaderLanguage===1,f=new xe(kt,this._scene,{vertexSource:l?fe:de,fragmentSource:l?It:zt},{attributes:["position"],uniforms:["uDstWidth","uSrcWidth","uUseMap","uSrcBaseOffset","uDstBaseRow"],samplers:["uMapTex","uSrcSh"],shaderLanguage:this._shaderLanguage});return f.backFaceCulling=!1,f.disableDepthWrite=!0,f}_renderRotCopyPass(l,f,m,S,v=this._textureSize,M=this._textureSize,y=0,w=0){let D=this._rotCopyMaterial;D.setTexture("uMapTex",m),D.setTexture("uSrc0",f[0]),D.setTexture("uSrc1",f[1]),D.setTexture("uSrc2",f[2]),D.setInt("uDstWidth",v),D.setInt("uSrcWidth",M),D.setInt("uUseMap",S),D.setInt("uSrcBaseOffset",y),D.setInt("uDstBaseRow",w),this._quad.material=D,l.renderList=[this._quad],l.render()}_createRotCopyMaterial(){let l=this._shaderLanguage===1,f=new xe(Wt,this._scene,{vertexSource:l?fe:de,fragmentSource:l?Ut:Nt},{attributes:["position"],uniforms:["uDstWidth","uSrcWidth","uUseMap","uSrcBaseOffset","uDstBaseRow"],samplers:["uMapTex","uSrc0","uSrc1","uSrc2"],shaderLanguage:this._shaderLanguage});return f.backFaceCulling=!1,f.disableDepthWrite=!0,f}async readCentersRangeAsync(l,f){if(this._disposed||f<=0||!this.supportsAsyncCentersReadback)return null;let m=this._textureSize,S=this._baseOffset+l,v=Math.floor(S/m),y=Math.ceil((S+f)/m)-v,w=(S-v*m)*4,D=w+f*4,P=this._mrt.textures[0],R=this._scene.getEngine();if(R.isWebGPU){let A=await P.readPixels(0,0,null,!0,!0,0,v,m,y);if(this._disposed||!A)return null;let z=A instanceof Float32Array?A:new Float32Array(A.buffer,A.byteOffset,A.byteLength/4);return z.length>=D?z.subarray(w,D):null}let E=R,B=E._gl,T=P.getInternalTexture()?._hardwareTexture?.underlyingResource;if(!T)return null;let k=new Float32Array(m*y*4);if(!this._readFbo)this._readFbo=B.createFramebuffer();let U=E._currentFramebuffer;B.bindFramebuffer(B.FRAMEBUFFER,this._readFbo),B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,T,0),B.readBuffer(B.COLOR_ATTACHMENT0);let N=E._readPixelsAsync(0,v,m,y,B.RGBA,B.FLOAT,k);if(B.bindFramebuffer(B.FRAMEBUFFER,U),!U)B.readBuffer(B.BACK);if(!N)return null;if(await N,this._disposed||k.length<D)return null;return k.subarray(w,D)}dispose(){if(this._disposed=!0,this._readFbo)this._scene.getEngine()._gl?.deleteFramebuffer(this._readFbo),this._readFbo=null;if(this._quad.dispose(),this._material.dispose(!0,!1),this._shMaterial?.dispose(!0,!1),this._rotMaterial?.dispose(!0,!1),this._copyMaterial?.dispose(!0,!1),this._shCopyMaterial?.dispose(!0,!1),this._rotCopyMaterial?.dispose(!0,!1),this._relayoutMapTexture?.dispose(),this._backupMrt?.dispose(),this._backupMrt=null,this._backupShMrts){for(let l of this._backupShMrts)l.dispose();this._backupShMrts=null}if(this._backupRotMrt?.dispose(),this._backupRotMrt=null,this._ownsMrt)this._mrt.dispose();if(this._ownsShMrts)for(let l of this._shMrts)l.dispose();if(this._shMrts=[],this._ownsRotMrt)this._rotMrt?.dispose();this._rotMrt=null}_createQuad(){let l=new p("gsWorkBufferQuad",this._scene),f=new O;return f.positions=[-1,-1,0,3,-1,0,-1,3,0],f.indices=[0,1,2],f.applyToMesh(l),this._scene.removeMesh(l),l}_createMaterial(){let l=this._shaderLanguage===1,f=new xe("gsSogDecode",this._scene,{vertexSource:l?fe:de,fragmentSource:l?Rt:Pt},{attributes:["position"],uniforms:["sogMeansMin","sogMeansMax","sogScalesMin","sogScalesMax","sogSh0Min","sogSh0Max","uVersion","uOffset","uSourceOffset","uCount","uDestWidth","uSrcWidth"],samplers:["sogMeansLTex","sogMeansUTex","sogScalesTex","sogQuatsTex","sogSh0Tex","sogCodebookTex"],shaderLanguage:this._shaderLanguage});return f.backFaceCulling=!1,f.disableDepthWrite=!0,f}_applyPack(l,f,m){let S=this._material,v=l.meansTextureL.getSize().width;S.setTexture("sogMeansLTex",l.meansTextureL),S.setTexture("sogMeansUTex",l.meansTextureU),S.setTexture("sogScalesTex",l.scalesTexture),S.setTexture("sogQuatsTex",l.quatsTexture),S.setTexture("sogSh0Tex",l.sh0Texture),S.setTexture("sogCodebookTex",l.codebookTexture??l.sh0Texture),S.setVector3("sogMeansMin",new e(l.meansMin[0],l.meansMin[1],l.meansMin[2])),S.setVector3("sogMeansMax",new e(l.meansMax[0],l.meansMax[1],l.meansMax[2]));let M=l.scalesMin??[0,0,0],y=l.scalesMax??[0,0,0];S.setVector3("sogScalesMin",new e(M[0],M[1],M[2])),S.setVector3("sogScalesMax",new e(y[0],y[1],y[2]));let w=l.sh0Min??[0,0,0,0],D=l.sh0Max??[0,0,0,0];S.setVector4("sogSh0Min",new I(w[0],w[1],w[2],w[3])),S.setVector4("sogSh0Max",new I(D[0],D[1],D[2],D[3])),S.setInt("uVersion",l.version),S.setInt("uSourceOffset",f),S.setInt("uCount",m),S.setInt("uDestWidth",this._textureSize),S.setInt("uSrcWidth",v)}_createShMaterial(){let l=this._shaderLanguage===1,f=new xe(At,this._scene,{vertexSource:l?fe:de,fragmentSource:l?Lt:Ot},{attributes:["position"],uniforms:["sogShnMin","sogShnMax","uVersion","uOffset","uSourceOffset","uCount","uDestWidth","uSrcWidth","uCoeffs","uShTextureIndex"],samplers:["sogShLabelsTex","sogShCentroidsTex","sogCodebookTex"],shaderLanguage:this._shaderLanguage});return f.backFaceCulling=!1,f.disableDepthWrite=!0,f}_applyShPack(l,f,m){let S=this._shMaterial,v=!!l.shLabelsTexture&&!!l.shCentroidsTexture,M=l.shLabelsTexture??l.sh0Texture,y=l.shCentroidsTexture??l.sh0Texture;S.setTexture("sogShLabelsTex",M),S.setTexture("sogShCentroidsTex",y),S.setTexture("sogCodebookTex",l.codebookTexture??M),S.setFloat("sogShnMin",l.shnMin??0),S.setFloat("sogShnMax",l.shnMax??0),S.setInt("uVersion",l.version),S.setInt("uSourceOffset",f),S.setInt("uCount",m),S.setInt("uDestWidth",this._textureSize),S.setInt("uSrcWidth",M.getSize().width),S.setInt("uCoeffs",v?l.shCoeffCount:0)}_createRotMaterial(){let l=this._shaderLanguage===1,f=new xe(Bt,this._scene,{vertexSource:l?fe:de,fragmentSource:l?Et:Tt},{attributes:["position"],uniforms:["sogScalesMin","sogScalesMax","uVersion","uOffset","uSourceOffset","uCount","uDestWidth","uSrcWidth"],samplers:["sogScalesTex","sogQuatsTex","sogCodebookTex"],shaderLanguage:this._shaderLanguage});return f.backFaceCulling=!1,f.disableDepthWrite=!0,f}_applyRotPack(l,f,m){let S=this._rotMaterial,v=l.scalesTexture.getSize().width;S.setTexture("sogScalesTex",l.scalesTexture),S.setTexture("sogQuatsTex",l.quatsTexture),S.setTexture("sogCodebookTex",l.codebookTexture??l.scalesTexture);let M=l.scalesMin??[0,0,0],y=l.scalesMax??[0,0,0];S.setVector3("sogScalesMin",new e(M[0],M[1],M[2])),S.setVector3("sogScalesMax",new e(y[0],y[1],y[2])),S.setInt("uVersion",l.version),S.setInt("uSourceOffset",f),S.setInt("uCount",m),S.setInt("uDestWidth",this._textureSize),S.setInt("uSrcWidth",v)}}class Xe{constructor(l){this._activeCount=0,this._queue=[],this._pending=new Map,this._groups=new Map,this._disposed=!1,this.maxConcurrent=Math.max(1,l?.maxConcurrent??2),this.maxRetries=Math.max(0,l?.maxRetries??2)}get isIdle(){return this._pending.size===0}async loadFileAsync(l,f){if(this._disposed)throw Error("GaussianSplattingDownloadManager has been disposed.");let m=this._pending.get(l),S=!m;if(!m)m={url:l,consumers:new Set,settled:!1,cancelled:!1,started:!1,slotReleased:!1},this._pending.set(l,m),this._queue.push(m);let v={task:m,groupId:f};if(v.promise=new Promise((M,y)=>{v.resolve=M,v.reject=y}),m.consumers.add(v),f!==void 0){let M=this._groups.get(f);if(!M)M=new Set,this._groups.set(f,M);M.add(v)}if(S)this._pump();return await v.promise}cancel(l){let f=this._pending.get(l);if(!f)return;this._abort(f,Error(`GaussianSplattingDownloadManager: download cancelled (${l}).`))}cancelGroup(l){let f=this._groups.get(l);if(!f)return;for(let m of Array.from(f))this._cancelConsumer(m,Error(`GaussianSplattingDownloadManager: download cancelled (${m.task.url}).`))}dispose(){if(this._disposed)return;this._disposed=!0,this._queue.length=0;for(let l of Array.from(this._pending.values()))this._abort(l,Error("GaussianSplattingDownloadManager has been disposed."))}_abort(l,f){if(l.settled)return;l.cancelled=!0;let m=this._queue.indexOf(l);if(m!==-1)this._queue.splice(m,1);if(l.request?.abort(),l.cancelAttempt?.(f),this._settle(l,(S)=>S.reject(f)),l.started)this._releaseSlot(l)}_cancelConsumer(l,f){let m=l.task;if(!m.consumers.has(l))return;if(this._removeConsumer(l),l.reject(f),m.consumers.size===0)this._abort(m,f)}_removeConsumer(l){if(l.task.consumers.delete(l),l.groupId!==void 0){let f=this._groups.get(l.groupId);if(f?.delete(l),f?.size===0)this._groups.delete(l.groupId)}}_settle(l,f){if(l.settled)return;if(l.settled=!0,this._pending.get(l.url)===l)this._pending.delete(l.url);for(let m of l.consumers)this._removeConsumer(m),f(m)}_releaseSlot(l){if(l.slotReleased)return;l.slotReleased=!0,this._activeCount--,this._pump()}_pump(){while(!this._disposed&&this._activeCount<this.maxConcurrent&&this._queue.length>0){let l=this._queue.shift();if(l.settled)continue;l.started=!0,this._activeCount++,this._runTaskAsync(l).finally(()=>{this._releaseSlot(l)})}}async _runTaskAsync(l){let f;for(let m=0;m<=this.maxRetries;m++){if(this._disposed||l.cancelled)return;try{let S=await this._downloadAttemptAsync(l);this._settle(l,(v)=>v.resolve(S));return}catch(S){if(l.cancelAttempt=void 0,this._disposed||l.cancelled)return;f=S}}this._settle(l,(m)=>m.reject(f))}async _downloadAttemptAsync(l){return await new Promise((f,m)=>{l.cancelAttempt=m,l.request=x.LoadFile(l.url,(S)=>f(S),void 0,void 0,!0,(S,v)=>m(v instanceof Error?v:Error(`GaussianSplattingDownloadManager: failed to load ${l.url}.`)))})}}class Vt{constructor(){this._offset=0,this._size=0,this._free=!0,this._prev=null,this._next=null,this._prevFree=null,this._nextFree=null,this._bucket=-1}get offset(){return this._offset}get size(){return this._size}}class Ye{constructor(l=0,f=1.1){if(this._headAll=null,this._tailAll=null,this._freeBucketHeads=[],this._pool=[],this._capacity=0,this._usedSize=0,this._freeSize=0,this._freeRegionCount=0,this._growMultiplier=f,l>0){this._capacity=l,this._freeSize=l;let m=this._obtain(0,l,!0);this._headAll=m,this._tailAll=m,this._addToBucket(m)}}get capacity(){return this._capacity}get usedSize(){return this._usedSize}get freeSize(){return this._freeSize}get fragmentation(){return this._freeSize>0?1-1/this._freeRegionCount:0}allocate(l){if(l<=0)return null;let f=this._findFreeBlock(l);if(!f)return null;if(this._usedSize+=l,this._freeSize-=l,f._size===l)return f._free=!1,this._removeFromBucket(f),f;let m=this._obtain(f._offset,l,!1);return f._offset+=l,f._size-=l,this._rebucket(f),this._insertAfterInMainList(m,f._prev),m}free(l){if(!l||l._free)return;l._free=!0,this._usedSize-=l._size,this._freeSize+=l._size;let{_prev:f,_next:m}=l,S=f&&f._free,v=m&&m._free;if(S&&v)f._size+=l._size+m._size,this._removeFromMainList(l),this._removeFromMainList(m),this._removeFromBucket(m),this._release(l),this._release(m),this._rebucket(f);else if(S)f._size+=l._size,this._removeFromMainList(l),this._release(l),this._rebucket(f);else if(v)l._size+=m._size,this._removeFromMainList(m),this._removeFromBucket(m),this._release(m),this._addToBucket(l);else this._addToBucket(l)}grow(l){if(l<=this._capacity)return;let f=l-this._capacity;if(this._capacity=l,this._freeSize+=f,this._tailAll&&this._tailAll._free)this._tailAll._size+=f,this._rebucket(this._tailAll);else{let m=this._obtain(this._capacity-f,f,!0);this._insertAfterInMainList(m,this._tailAll),this._addToBucket(m)}}defrag(l=0,f=new Set){if(f.clear(),this._freeRegionCount===0)return f;if(l===0)this._defragFull(f);else this._defragIncremental(l,f);return f}updateAllocation(l,f){for(let m=0;m<l.length;m++)this.free(l[m]);for(let m=0;m<f.length;m++){let S=f[m],v=this.allocate(S);if(v)f[m]=v;else{let M=S;for(let D=m+1;D<f.length;D++)M+=f[D];let y=this._usedSize+M,w=Math.ceil(y*this._growMultiplier);if(w>this._capacity)this.grow(w);this.defrag(0);for(let D=m;D<f.length;D++)f[D]=this.allocate(f[D]);return!0}}return!1}_bucketFor(l){return 31-Math.clz32(l)}_addToBucket(l){let f=this._bucketFor(l._size);l._bucket=f;while(f>=this._freeBucketHeads.length)this._freeBucketHeads.push(null);if(l._prevFree=null,l._nextFree=this._freeBucketHeads[f],this._freeBucketHeads[f])this._freeBucketHeads[f]._prevFree=l;this._freeBucketHeads[f]=l,this._freeRegionCount++}_removeFromBucket(l){let f=l._bucket;if(l._prevFree)l._prevFree._nextFree=l._nextFree;else this._freeBucketHeads[f]=l._nextFree;if(l._nextFree)l._nextFree._prevFree=l._prevFree;l._prevFree=null,l._nextFree=null,l._bucket=-1,this._freeRegionCount--}_rebucket(l){if(this._bucketFor(l._size)!==l._bucket)this._removeFromBucket(l),this._addToBucket(l)}_obtain(l,f,m){let S=this._pool.length>0?this._pool.pop():new Vt;return S._offset=l,S._size=f,S._free=m,S._prev=null,S._next=null,S._prevFree=null,S._nextFree=null,S._bucket=-1,S}_release(l){l._prev=null,l._next=null,l._prevFree=null,l._nextFree=null,l._bucket=-1,this._pool.push(l)}_insertAfterInMainList(l,f){if(f===null){if(l._prev=null,l._next=this._headAll,this._headAll)this._headAll._prev=l;if(this._headAll=l,!this._tailAll)this._tailAll=l}else{if(l._prev=f,l._next=f._next,f._next)f._next._prev=l;if(f._next=l,this._tailAll===f)this._tailAll=l}}_removeFromMainList(l){if(l._prev)l._prev._next=l._next;else this._headAll=l._next;if(l._next)l._next._prev=l._prev;else this._tailAll=l._prev;l._prev=null,l._next=null}_findFreeBlock(l){let f=this._bucketFor(l),m=this._freeBucketHeads.length;if(f<m){let S=null,v=this._freeBucketHeads[f];while(v){if(v._size>=l){if(!S||v._size<S._size){if(S=v,v._size===l)break}}v=v._nextFree}if(S)return S}for(let S=f+1;S<m;S++)if(this._freeBucketHeads[S])return this._freeBucketHeads[S];return null}_defragFull(l){for(let v=0;v<this._freeBucketHeads.length;v++){let M=this._freeBucketHeads[v];while(M){let y=M._nextFree;this._removeFromMainList(M),M._prevFree=null,M._nextFree=null,M._bucket=-1,this._pool.push(M),M=y}this._freeBucketHeads[v]=null}this._freeRegionCount=0;let f=0,m=this._headAll;while(m){if(m._offset!==f)m._offset=f,l.add(m);f+=m._size,m=m._next}let S=this._capacity-f;if(S>0){let v=this._obtain(f,S,!0);this._insertAfterInMainList(v,this._tailAll),this._addToBucket(v)}}_defragIncremental(l,f){let m=Math.ceil(l/2),S=l-m;for(let M=0;M<m;M++){let y=this._tailAll;while(y&&y._free)y=y._prev;if(!y)break;let w=this._findFreeBlock(y._size);if(!w||w._offset>=y._offset)break;this._moveBlock(y,w),f.add(y)}let v=this._headAll;for(let M=0;M<S&&v;){let y=v._next;if(v._free&&y&&!y._free){let w=y,D=v;w._offset=D._offset,D._offset=w._offset+w._size;let P=D._prev,R=w._next;if(w._prev=P,w._next=D,D._prev=w,D._next=R,P)P._next=w;else this._headAll=w;if(R)R._prev=D;else this._tailAll=D;if(D._next&&D._next._free){let E=D._next;D._size+=E._size,this._removeFromMainList(E),this._removeFromBucket(E),this._release(E),this._rebucket(D)}f.add(w),M++,v=D._next}else v=y}}_moveBlock(l,f){let m=l._size,S=f._offset,v=l._prev;this._removeFromMainList(l);let M=this._obtain(l._offset,m,!0);if(this._insertAfterInMainList(M,v),this._addToBucket(M),M._next&&M._next._free){let y=M._next;M._size+=y._size,this._removeFromMainList(y),this._removeFromBucket(y),this._release(y),this._rebucket(M)}if(M._prev&&M._prev._free){let y=M._prev;y._size+=M._size,this._removeFromMainList(M),this._removeFromBucket(M),this._release(M),this._rebucket(y)}if(l._offset=S,f._size===m){let y=f._prev;this._removeFromMainList(f),this._removeFromBucket(f),this._release(f),this._insertAfterInMainList(l,y)}else f._offset+=m,f._size-=m,this._rebucket(f),this._insertAfterInMainList(l,f._prev)}}class $e{constructor(l,f,m){this._blocks=new Map,this._cooldown=new Map,this._pinned=new Set,this._allocator=new Ye(l),this._cooldownFrames=Math.max(0,f),this._onEvict=m}get capacity(){return this._allocator.capacity}get residentCount(){return this._blocks.size}get freeSize(){return this._allocator.freeSize}has(l){return this._blocks.has(l)}offset(l){return this._blocks.get(l)?.offset}allocate(l,f){let m=this._blocks.get(l);if(m)return m.offset;let S=this._allocator.allocate(f);if(!S){if(this._evictAllCooled(),S=this._allocator.allocate(f),!S)return null}return this._blocks.set(l,S),S.offset}pin(l,f){let m=this.allocate(l,f);if(m!==null)this._pinned.add(l);return m}free(l){if(this._pinned.has(l))return;let f=this._blocks.get(l);if(!f)return;this._allocator.free(f),this._blocks.delete(l),this._cooldown.delete(l)}compact(){let l=new Map;for(let[m,S]of Array.from(this._blocks))l.set(m,S.offset);this._allocator.defrag(0);let f=[];for(let[m,S]of Array.from(this._blocks)){let v=l.get(m);if(v!==S.offset)f.push({file:m,oldOffset:v,newOffset:S.offset,count:S.size})}return f}getResidentBlocks(){let l=[];for(let[f,m]of Array.from(this._blocks))l.push({file:f,offset:m.offset,count:m.size});return l}scheduleEviction(l){if(this._pinned.has(l)||!this._blocks.has(l))return;this._cooldown.set(l,this._cooldownFrames)}cancelEviction(l){this._cooldown.delete(l)}tick(){if(this._cooldown.size===0)return[];let l=[];for(let[f,m]of Array.from(this._cooldown))if(m<=1)l.push(f);else this._cooldown.set(f,m-1);for(let f of l)this._evict(f);return l}dispose(){this._blocks.clear(),this._cooldown.clear(),this._pinned.clear()}_evictAllCooled(){let l=Array.from(this._cooldown.keys());for(let f of l)this._evict(f)}_evict(l){let f=this._blocks.get(l);if(f)this._allocator.free(f),this._blocks.delete(l);this._cooldown.delete(l),this._onEvict(l)}}function Zt(l,f,m,S,v){if(!Number.isSafeInteger(S)||S<0||!Number.isSafeInteger(v)||v<S)throw RangeError("Invalid residency page ID range.");let M=new Map,y=new Set,w=[],D=new Set;for(let R of l){if(D.has(R))continue;D.add(R);let E=R.file;if(!Number.isSafeInteger(E)||E<0||E>=S){if(!y.has(E))y.add(E),w.push(E);continue}if(m.has(E))continue;let B=f.get(E);if(B===void 0)continue;if(!Number.isSafeInteger(B)||B<0||!Number.isSafeInteger(R.offset)||R.offset<0||!Number.isSafeInteger(R.count)||R.count<0||R.offset+R.count>B){if(!y.has(E))y.add(E),w.push(E);continue}if(R.count===0)continue;let T=M.get(E);if(!T)T=[],M.set(E,T);T.push(R)}let P=[];for(let[R,E]of M){if(y.has(R))continue;E.sort((T,k)=>T.offset-k.offset||T.count-k.count);let B;for(let T of E)if(B&&T.offset<B.source.offset+B.source.count)B.source={file:R,offset:B.source.offset,count:Math.max(B.source.offset+B.source.count,T.offset+T.count)-B.source.offset},B.entries.push(T);else{let k=v+P.length;if(!Number.isSafeInteger(k))throw RangeError("Residency page ID overflow.");B={id:k,source:{file:R,offset:T.offset,count:T.count},entries:[T]},P.push(B)}}return{pages:P,invalidFiles:w}}var gs=Math.tan(22.5*Math.PI/180),Ss=-2,we=-1,xs=84,De=4,bs=5,vs=32,Cs=512,ws=256,Qe=new a,Ds=new e,Ps=new e,Ht=new e,Rs=new e(0,0,1),$t=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]],Yt=$t.length*2,Pe=[new b(1,0.2,0.2,1),new b(1,0.6,0.1,1),new b(1,1,0.2,1),new b(0.3,1,0.3,1),new b(0.2,1,1,1),new b(0.4,0.5,1,1),new b(0.9,0.4,1,1),new b(1,1,1,1)];class ie extends ys{static IsLODMetadata(l){if(typeof l!=="object"||l===null)return!1;let f=l;return typeof f.lodLevels==="number"&&Array.isArray(f.filenames)&&typeof f.tree==="object"&&f.tree!==null}constructor(l,f,m,S,v={}){let M=ie._NormalizeResidentLimit(v.maxResidentSplats??0,"maxResidentSplats",!0),y=ie._NormalizeResidentLimit(v.memoryBudgetMb??0,"memoryBudgetMb",!1);if(v.rangePack&&!v.rangeResidency)throw Error("GaussianSplattingStream: rangePack requires rangeResidency.");super(l,null,S,!1);this._leafNodes=[],this._lod0SplatCount=Object.freeze({status:"pending"}),this._lodBaseDistance=5,this._lodMultiplier=3,this._lodBehindPenalty=1,this._lodRangeMin=0,this._maxDecodesPerFrame=1,this._lodCooldownFrames=10,this._lodUpdateInterval=4,this._lodUpdateDistance=0.5,this._maxDetailLod=0,this._lodPixelThreshold=1,this._hostBudgetAllocation=null,this._frustumCulling=!0,this._frustumPlanes=[new qt(0,0,0,0),new qt(0,0,0,0),new qt(0,0,0,0),new qt(0,0,0,0),new qt(0,0,0,0),new qt(0,0,0,0)],this._cullCameraViewProj=new a,this._cullViewProj=new a,this._frustumScratch=[],this._workBuffer=null,this._streamShDegree=0,this._shTextureCount=0,this._needsRotationScale=!1,this._useGpuPositionReadback=!1,this._readbackCandidate=!1,this._readbackProbed=!1,this._residency=null,this._fileCounts=new Map,this._fileMeta=new Map,this._residencyPages=new Map,this._splitPacks=new Map,this._nextPageId=0,this._rangeSourcePack=null,this._activeRangeSource=null,this._rangeSourcePackLoads=0,this._rangeSourcePackReuses=0,this._rangeSplitPackLoads=0,this._baseFileIds=new Set,this._decodedFiles=new Set,this._loadingFiles=new Set,this._decodeQueue=[],this._fileRefs=new Map,this._cancelledDecodes=new Set,this._evictionEnabled=!1,this._residentBudget=0,this._minimumResidentSplats=0,this._maxResidentSplats=0,this._memoryBudgetMb=0,this._evictionCooldownFrames=100,this._decodeGate=Promise.resolve(),this._relayoutOldOffsets=new Map,this._relayoutSrcIndex=null,this._environmentRange=null,this._environmentFiles=null,this._lodObserver=null,this._baseLayerReady=!1,this._metadataReady=!1,this._framesSinceLodUpdate=0,this._lastLodCamPositions=[],this._lastLodSignature="",this._forceLodUpdate=!1,this._boundsMin=new e(Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE),this._boundsMax=new e(-Number.MAX_VALUE,-Number.MAX_VALUE,-Number.MAX_VALUE),this._debugDisplay=!1,this._debugLodSource="optimal",this._debugMesh=null,this._debugObserver=null,this._debugColorData=null,this._debugSignature=0,this._disposed=!1,this._hostCompound=null,this._host=null,this._positionBase=0,this._unsubBeforeRebuild=null,this._unsubAfterRebuild=null,this._hostUnsubRemove=null,this._hostUnsubDispose=null,this._partReleasedByHost=!1,this._positionSnapshot=null,this._partReadyPromise=null,this._partReadyResolve=null,this._partReadyReject=null,this._partReadySettled=!1,this._metadata=v.rangeResidency?ie._CloneLodMetadata(f):f,this._nextPageId=f.filenames.length,this._rootUrl=m,this._streamOptions=v,this._hostCompound=v.hostCompound??null,this._decodeSh=v.decodeSh??!0,this._needsRotationScale=v.needsRotationScale??!1;let w=Math.max(0,f.lodLevels-1);if(this._lodRangeMax=w,v.lodBaseDistance!==void 0)this._lodBaseDistance=Math.max(0.1,v.lodBaseDistance);if(v.lodMultiplier!==void 0)this._lodMultiplier=Math.max(1.2,v.lodMultiplier);if(v.lodBehindPenalty!==void 0)this._lodBehindPenalty=Math.max(1,v.lodBehindPenalty);if(v.lodRangeMin!==void 0)this._lodRangeMin=Math.max(0,Math.min(v.lodRangeMin,w));if(v.lodRangeMax!==void 0)this._lodRangeMax=Math.max(this._lodRangeMin,Math.min(v.lodRangeMax,w));if(v.maxDecodesPerFrame!==void 0)this._maxDecodesPerFrame=Math.max(1,v.maxDecodesPerFrame);if(v.lodCooldownFrames!==void 0)this._lodCooldownFrames=Math.max(0,v.lodCooldownFrames);if(v.lodUpdateInterval!==void 0)this._lodUpdateInterval=Math.max(1,v.lodUpdateInterval);if(v.lodUpdateDistance!==void 0)this._lodUpdateDistance=Math.max(0,v.lodUpdateDistance);if(v.maxDetailLod!==void 0)this._maxDetailLod=Math.max(0,Math.floor(v.maxDetailLod));if(this._splatBudget=this._resolveSplatBudget(v.splatBudget),v.frustumCulling!==void 0)this._frustumCulling=v.frustumCulling;if(v.debugLodSource)this._debugLodSource=v.debugLodSource;if(v.evictionCooldownFrames!==void 0)this._evictionCooldownFrames=Math.max(0,Math.floor(v.evictionCooldownFrames));if(this._maxResidentSplats=M,this._memoryBudgetMb=y,this._downloadManager=new Xe({maxConcurrent:v.maxConcurrentDownloads,maxRetries:v.maxDownloadRetries}),!this._hostCompound)this.scaling.y*=-1,this.rotation.x=-Math.PI/2;else{this.setEnabled(!1),this.isPickable=!1,this.doNotSerialize=!0,this._partReadyPromise=new Promise((P,R)=>{this._partReadyResolve=P,this._partReadyReject=R}),this._partReadyPromise.catch(()=>{});let D=this._hostCompound.onDisposeObservable.add(()=>{if(!this._disposed)this._partReleasedByHost=!0,this.dispose()});this._hostUnsubDispose=()=>this._hostCompound.onDisposeObservable.remove(D)}if(this._collectLodEntries(this._metadata.tree),v.debugDisplay)this.debugDisplay=!0;this._streamAllAsync().then(()=>{let D=this._partReadySettled;if(this._rejectPartReady("GaussianSplattingStream: stream produced no splats."),!D&&this._hostCompound&&!this._disposed)this._disposeAndReclaim()},(D)=>{if(this._lod0SplatCount=Object.freeze({status:"unavailable"}),c.Error("GaussianSplattingStream: streaming failed: "+(D?.message??D)),this._rejectPartReady("GaussianSplattingStream: streaming failed: "+(D?.message??D)),!this._disposed)this._disposeAndReclaim()})}getClassName(){return"GaussianSplattingStream"}isReady(l=!1){if(this._hostCompound)return!0;return super.isReady(l)}get streamingPartProxy(){return this._host?.proxy??null}async whenPartReadyAsync(){await(this._partReadyPromise??Promise.resolve())}_resolvePartReady(){if(this._partReadySettled)return;this._partReadySettled=!0,this._partReadyResolve?.()}_rejectPartReady(l){if(this._partReadySettled)return;this._partReadySettled=!0,this._partReadyReject?.(Error(l))}async whenSettledAsync(l=3){if(this._disposed)return;this._forceLodUpdate=!0;let f=Math.max(1,l),m=this._scene,S=0,v=()=>{if(this._isLoadingIdle()&&this._sinkIsDepthSortSettled)return++S>=f;return S=0,!1};if(m.getEngine().activeRenderLoops.length>0){await new Promise((w)=>{let D=null;D=m.onAfterRenderObservable.add(()=>{if(this._disposed||v()){if(D)m.onAfterRenderObservable.remove(D),D=null;w()}})});return}let M=m.getEngine(),y=globalThis.requestAnimationFrame;while(!this._disposed){if(M.beginFrame(),m.render(),M.endFrame(),v())return;await new Promise((w)=>{if(typeof y==="function")y(()=>w());else setTimeout(w,16)})}}_isLoadingIdle(){return this._baseLayerReady&&this._metadataReady&&this._decodeQueue.length===0&&this._loadingFiles.size===0&&this._downloadManager.isIdle}get maxDetailLod(){return this._maxDetailLod}set maxDetailLod(l){let f=Math.max(0,Math.floor(l));if(this._maxDetailLod===f)return;this._maxDetailLod=f,this._forceLodUpdate=!0}get splatBudget(){return this._splatBudget}set splatBudget(l){let f=l>0?Math.floor(l):0;if(f===this._splatBudget)return;this._splatBudget=f,this._forceLodUpdate=!0}get effectiveSplatBudget(){return this._effectiveSplatBudget()}get residentSplatBudget(){return this._residentBudget}get minimumResidentSplats(){return this._minimumResidentSplats}get lod0SplatCount(){return this._lod0SplatCount}getSourceRange(l){return this._residencyPages.get(l)??null}isSplitPage(l){return this._splitPacks.has(l)}cancelRangeLoads(l,f=[]){let m=new Set;for(let S of l){let v=this._residencyPages.get(S);if(!v||!this._loadingFiles.has(S))continue;if(this._cancelledDecodes.add(S),this._splitPacks.has(S))this._downloadManager.cancelGroup(S);else m.add(v.file)}if(m.size===0)return;for(let S of f)m.delete(S);for(let S of this._loadingFiles){if(this._cancelledDecodes.has(S)||this._splitPacks.has(S))continue;let v=this._residencyPages.get(S);if(v)m.delete(v.file)}for(let S of m)this._downloadManager.cancelGroup(S)}get rangeResidencyStats(){return{enabled:this._streamOptions.rangeResidency===!0,pages:this._residencyPages.size,sourcePackLoads:this._rangeSourcePackLoads,sourcePackReuses:this._rangeSourcePackReuses,splitPackLoads:this._rangeSplitPackLoads,cachedSourceSplats:this._rangeSourcePack?.pack.splatCount??0}}_resolveSplatBudget(l){if(l===void 0)return 0;if(l==="auto")return this._computeDefaultSplatBudget();return l>0?Math.floor(l):0}_computeDefaultSplatBudget(){if(!this._scene.getEngine().hostInformation?.isMobile)return 2500000;if(typeof navigator<"u"&&navigator.userAgent&&/iPad|iPhone|iPod/.test(navigator.userAgent))return 1500000;return 1e6}_effectiveSplatBudget(){if(this._hostBudgetAllocation!==null){let l=Math.max(1,this._hostBudgetAllocation);return this._residentBudget>0?Math.min(l,this._residentBudget):l}if(this._splatBudget<=0)return 0;return this._residentBudget>0?Math.min(this._splatBudget,this._residentBudget):this._splatBudget}_splatBudgetEnabled(){return this._effectiveSplatBudget()>0}getBudgetDemand(){if(!this._baseLayerReady)return 0;let l=this._environmentSplatCount();for(let f of this._leafNodes){let m=f.optimalLod??f.baseLod;l+=this._countAtLevel(f,this._cappedLevelForNode(f,m))}return l}setBudgetAllocation(l){if(l===null){if(this._hostBudgetAllocation!==null)this._hostBudgetAllocation=null,this._forceLodUpdate=!0;return}let f=this._hostBudgetAllocation;if(this._hostBudgetAllocation=l,f===null||l!==f)this._forceLodUpdate=!0}get maxLodLevel(){return Math.max(0,this._metadata.lodLevels-1)}get frustumCulling(){return this._frustumCulling}set frustumCulling(l){if(this._frustumCulling===l)return;this._frustumCulling=l,this._forceLodUpdate=!0}get debugDisplay(){return this._debugDisplay}set debugDisplay(l){if(this._debugDisplay===l)return;if(this._debugDisplay=l,l)this._refreshDebugDisplay();else this._clearDebugDisplay()}get debugLodSource(){return this._debugLodSource}set debugLodSource(l){if(this._debugLodSource===l)return;if(this._debugLodSource=l,this._debugDisplay)this._refreshDebugDisplay()}dispose(l){if(this._disposed)return;if(this._disposed=!0,this._rejectPartReady("GaussianSplattingStream: disposed before the part was ready."),this._unsubBeforeRebuild?.(),this._unsubAfterRebuild?.(),this._unsubBeforeRebuild=null,this._unsubAfterRebuild=null,this._hostUnsubRemove?.(),this._hostUnsubDispose?.(),this._hostUnsubRemove=null,this._hostUnsubDispose=null,this._hostCompound&&!this._hostCompound.isDisposed())this._hostCompound.unregisterLodBudgetParticipant(this);if(this._host&&this._hostCompound&&!this._partReleasedByHost&&!this._hostCompound.isDisposed())this._hostCompound.removePart(this._host.partIndex);if(this._host=null,this._lodObserver)this._scene.onBeforeRenderObservable.remove(this._lodObserver),this._lodObserver=null;this._clearDebugDisplay(),this._downloadManager.dispose(),this._disposeRangeSourcePack(),this._splitPacks.clear(),this._residencyPages.clear(),this._residency?.dispose(),this._residency=null,this._workBuffer?.dispose(),this._workBuffer=null,super.dispose(l)}_disposeAndReclaim(){let l=this._hostCompound,f=!!this._host&&!this._partReleasedByHost;if(this.dispose(),f&&l&&!l.isDisposed())l.compactAtlas()}_getEffectiveWorldMatrix(l){if(this._host)return this._host.proxy.computeWorldMatrix(l);return this.computeWorldMatrix(l)}_getActiveLodCameras(){return((this._scene.activeCameras?.length)?this._scene.activeCameras:this._scene.activeCamera?[this._scene.activeCamera]:[]).filter((f)=>!!f)}evaluateOptimalLods(l=null){let f=l?[l]:this._getActiveLodCameras();if(f.length===0||this._leafNodes.length===0)return;let m=Math.max(0,this._metadata.lodLevels-1),S=this._lodBaseDistance,v=this._lodMultiplier,M=this._lodBehindPenalty,y=this._lodRangeMin,w=this._lodRangeMax,D=this._splatBudgetEnabled(),P=this._scene.getEngine().getRenderHeight()||1,R=this._scene.getEngine();this._getEffectiveWorldMatrix(!1).invertToRef(Qe);let E=f.map((B)=>{let T=R.getAspectRatio(B)||1,k=Math.tan(B.fov*0.5);if(B.fovMode===Y.FOVMODE_HORIZONTAL_FIXED)k/=T;let U=k*T,N=Math.min(k,U)/gs,A=P*(B.viewport?B.viewport.height:1),z=e.TransformCoordinatesToRef(B.globalPosition,Qe,Ds),G={px:z.x,py:z.y,pz:z.z,fwx:0,fwy:0,fwz:0,fovScale:N,tanHalfV:k,pixelHeight:A};if(M>1){B.getDirectionToRef(Rs,Ht);let Z=e.TransformNormalToRef(Ht,Qe,Ps);Z.normalize(),G.fwx=Z.x,G.fwy=Z.y,G.fwz=Z.z}return G});for(let B of this._leafNodes){let T=B.bound.min,k=B.bound.max,U=(T[0]+k[0])*0.5,N=(T[1]+k[1])*0.5,A=(T[2]+k[2])*0.5,z=k[0]-T[0],G=k[1]-T[1],Z=k[2]-T[2],W=0.5*Math.sqrt(z*z+G*G+Z*Z),j=Number.POSITIVE_INFINITY,Q=0;for(let V of E){let te=V.px<T[0]?T[0]:V.px>k[0]?k[0]:V.px,se=V.py<T[1]?T[1]:V.py>k[1]?k[1]:V.py,H=V.pz<T[2]?T[2]:V.pz>k[2]?k[2]:V.pz,K=te-V.px,ee=se-V.py,X=H-V.pz,J=Math.sqrt(K*K+ee*ee+X*X),re=J;if(M>1&&J>0.01){let oe=(V.fwx*K+V.fwy*ee+V.fwz*X)/J;if(oe<0)re=J*(1+-oe*(M-1))}let ne=re*V.fovScale,ae;if(m===0||ne<S)ae=0;else{ae=m;while(ae>1&&ne<S*Math.pow(v,ae-1))ae--}if(ae<j)j=ae;if(D){let oe=U-V.px,ue=N-V.py,le=A-V.pz,ce=Math.sqrt(oe*oe+ue*ue+le*le),_e=W*V.pixelHeight/(Math.max(ce,0.0001)*V.tanHalfV);if(_e>Q)Q=_e}}if(j<y)j=y;else if(j>w)j=w;if(this._frustumCulling&&B.inFrustum===!1)j=w;if(B.optimalLod=j,D)B.pixelSize=Q}}_displayedLodLevel(l){if(this._debugLodSource==="optimal")return l.optimalLod??l.activeLod??0;return l.activeLod??0}_refreshDebugDisplay(){if(this._debugLodSource==="optimal")this.evaluateOptimalLods();this._buildDebugMesh();let l=this._debugDisplay;if(l&&!this._debugObserver)this._debugObserver=this._scene.onBeforeRenderObservable.add(()=>this._onDebugFrame());else if(!l&&this._debugObserver)this._scene.onBeforeRenderObservable.remove(this._debugObserver),this._debugObserver=null}_onDebugFrame(){if(this._debugLodSource==="optimal")this.evaluateOptimalLods();if(this._computeDebugSignature()!==this._debugSignature)this._updateDebugColors()}_buildDebugMesh(){if(this._debugMesh)this._debugMesh.dispose(),this._debugMesh=null;this._debugColorData=null;let l=[],f=[];for(let S of this._leafNodes){let v=Pe[this._displayedLodLevel(S)%Pe.length],M=S.bound.min,y=S.bound.max,w=[new e(M[0],M[1],M[2]),new e(y[0],M[1],M[2]),new e(y[0],y[1],M[2]),new e(M[0],y[1],M[2]),new e(M[0],M[1],y[2]),new e(y[0],M[1],y[2]),new e(y[0],y[1],y[2]),new e(M[0],y[1],y[2])];for(let D of $t)l.push([w[D[0]],w[D[1]]]),f.push([v,v])}if(this._debugSignature=this._computeDebugSignature(),l.length===0)return;let m=Hn(this.name+"_lodDebug",{lines:l,colors:f,updatable:!0,useVertexAlpha:!1},this._scene);m.parent=this,m.isPickable=!1,m.doNotSerialize=!0,m.reservedDataStore={hidden:!0},this._debugMesh=m,this._debugColorData=new Float32Array(this._leafNodes.length*Yt*4)}_updateDebugColors(){if(!this._debugMesh||!this._debugColorData)return;let l=this._debugColorData,f=0;for(let m of this._leafNodes){let S=Pe[this._displayedLodLevel(m)%Pe.length];for(let v=0;v<Yt;v++)l[f++]=S.r,l[f++]=S.g,l[f++]=S.b,l[f++]=S.a}this._debugMesh.updateVerticesData(n.ColorKind,l),this._debugSignature=this._computeDebugSignature()}_computeDebugSignature(){let l=0;for(let f of this._leafNodes)l=l*31+this._displayedLodLevel(f)|0;return l}_clearDebugDisplay(){if(this._debugObserver)this._scene.onBeforeRenderObservable.remove(this._debugObserver),this._debugObserver=null;if(this._debugMesh)this._debugMesh.dispose(),this._debugMesh=null;this._debugColorData=null,this._debugSignature=0}_collectLodEntries(l){if(l.children){for(let B of l.children)this._collectLodEntries(B);return}if(!l.lods)return;let f=l.bound?.min,m=l.bound?.max;if(!f||!m||f.length<3||m.length<3||!f.every((B)=>Number.isFinite(B))||!m.every((B)=>Number.isFinite(B)))return;let S=m[0]-f[0],v=m[1]-f[1],M=m[2]-f[2],y=Math.sqrt(S*S+v*v+M*M);if(!Number.isFinite(y)||y<=0)return;let w=Math.floor(Number(this._metadata.lodLevels)),D=Number.isFinite(w)&&w>0?w-1:0,P=[];for(let B of Object.keys(l.lods)){let T=Number(B),k=l.lods[B],U=k?Math.floor(Number(k.count)):NaN;if(Number.isInteger(T)&&String(T)===B&&T>=0&&T<=D&&k&&Number.isFinite(U)&&U>0){if(this._streamOptions.rangeResidency&&(!Number.isSafeInteger(k.file)||k.file<0||k.file>=this._metadata.filenames.length)){c.Warn(`GaussianSplattingStream: invalid LOD file index ${k.file}; skipping level ${T}.`);continue}k.count=U,P.push(T)}}if(P.length===0)return;P.sort((B,T)=>B-T);let R=[],E=1/0;for(let B of P){let T=l.lods[String(B)].count;if(T<=E)R.push(B),E=T}l.availableLevels=R,l.baseLod=R[R.length-1],l.activeLod=void 0,l.lodCooldown=0,l.inFrustum=!0,l.cullBounds=new Ti(e.FromArray(f),e.FromArray(m)),this._leafNodes.push(l)}async _streamAllAsync(){let l=this._collectAllFileIds(),f=this._collectBaseFileIds();this._baseFileIds.clear();for(let D of f)this._baseFileIds.add(D);if(this._leafNodes.length>0&&f.length===0)throw Error("GaussianSplattingStream: no valid coarse source files were referenced.");let m=l.length>vs&&f.length<l.length;if(m&&this._decodeSh)this._streamShDegree=De,this._shTextureCount=bs;let S=m?f:l,v=await this._gatherCountsAsync(S);if(this._disposed)return;for(let D of f){let P=this._fileCounts.get(D);if(!this._fileMeta.has(D)||P===void 0||P<=0)throw Error(`GaussianSplattingStream: required coarse metadata for file ${D} is unavailable or invalid.`)}if(this._resolveMinimumResidentSplats(f,v),!m)this._resolveLod0SplatCount(),this._metadataReady=!0;let M=null;if(!m){M=1+v;for(let D of l){let P=this._fileCounts.get(D);if(P!==void 0&&P>0)M=ie._SafeAddCounts(M,P,"stream capacity")}}if(this._minimumResidentSplats<=1)throw Error("GaussianSplattingStream: stream produced no splats.");let y=0;for(let D of f)y=Math.max(y,this._fileCounts.get(D));let w=this._resolveResidentBudget(M,y);if(this._evictionEnabled=m||M!==null&&w<M,this._residency=new $e(w,this._evictionCooldownFrames,(D)=>this._onFileEvicted(D)),this._residency.pin(Ss,1),v>0){let D=this._residency.allocate(we,v);if(D!==null)this._environmentRange={offset:D,count:v};else c.Warn("GaussianSplattingStream: environment does not fit the memory budget; skipping it."),this._environmentFiles=null}if(this._hostCompound){let D=a.Compose(new e(1,-1,1),d.RotationYawPitchRoll(0,-Math.PI/2,0),e.ZeroReadOnly),P=this._hostCompound.reserveStreamingPart(w,D,this.name+"_part",this._shTextureCount,this._streamShDegree,this._needsRotationScale);this._host=P,this._positionBase=P.base,this._hostCompound.registerLodBudgetParticipant(this);let R=this._hostCompound,E=R.onPartRemovedObservable.add((U)=>{if(!this._disposed&&this._host&&U===this._host.partIndex)this._partReleasedByHost=!0,this.dispose()});this._hostUnsubRemove=()=>R.onPartRemovedObservable.remove(E);let B=this._shTextureCount>0&&P.shMrtAtlas?{textureCount:this._shTextureCount,externalMrts:P.shMrtAtlas}:void 0,T=this._needsRotationScale&&P.rotMrtAtlas?{externalMrt:P.rotMrtAtlas}:void 0;this._workBuffer=new Ce(this._scene,P.capacity,{mrt:P.mrtAtlas,width:P.atlasWidth,baseOffset:P.base},B,T),this._readbackCandidate=this._workBuffer.supportsAsyncCentersReadback,this._splatPositions=P.splatPositions,this._vertexCount=w;let k=this._workBuffer;this._unsubBeforeRebuild=P.onBeforeAtlasRebuild(()=>{k.backupRegion(),this._positionSnapshot=this._splatPositions?this._splatPositions.slice(this._positionBase*4,(this._positionBase+this._vertexCount)*4):null}),this._unsubAfterRebuild=P.onAfterAtlasRebuild(()=>{if(P.mrtAtlas)k.rebindAtlas(P.mrtAtlas);if(k.rebindShAtlas(P.shMrtAtlas),k.rebindRotAtlas(P.rotMrtAtlas),this._positionBase=P.base,k.setBaseOffset(P.base),k.restoreRegion(),this._splatPositions=P.splatPositions,this._positionSnapshot&&this._splatPositions)this._splatPositions.set(this._positionSnapshot,this._positionBase*4),this._positionSnapshot=null}),P.setActiveRanges([])}else{let D=this._shTextureCount>0?{textureCount:this._shTextureCount}:void 0,P=this._needsRotationScale?{}:void 0;this._workBuffer=new Ce(this._scene,w,void 0,D,P),this._readbackCandidate=this._workBuffer.supportsAsyncCentersReadback;let R=new Float32Array(w*4),E=this._workBuffer.textures,B=D?this._workBuffer.shTextures:void 0,T=P?this._workBuffer.rotationTextures:void 0;this._setExternalWorkBuffer(E[0],E[1],E[2],E[3],R,w,B,this._streamShDegree,T),this.setSplatIndexRanges([]),this.setEnabled(!0)}if(this._host&&this._workBuffer){if(await this._waitForCanBackupAsync(this._workBuffer),this._disposed)return}if(this._environmentRange&&this._environmentFiles)await this._decodeEnvironmentAsync();this._environmentFiles=null;for(let D of f){if(this._disposed)return;if(!await this._decodeFileAsync(D))throw Error(`GaussianSplattingStream: required coarse file ${D} failed to decode.`)}if(this._disposed)return;for(let D of this._leafNodes)if(D.activeLod!==D.baseLod||D.activeFile===void 0)throw Error("GaussianSplattingStream: the complete coarse layer could not be activated.");if(this._baseLayerReady=!0,this._resolvePartReady(),m){let D=l.filter((P)=>!this._baseFileIds.has(P));if(await this._gatherCountsAsync(D,!1),this._resolveLod0SplatCount(),this._metadataReady=!0,this._disposed)return}if(!this._lodObserver)this._lodObserver=this._scene.onBeforeRenderObservable.add(()=>this._onLodFrame())}async _waitForCanBackupAsync(l){for(let f=0;f<600&&!this._disposed;f++){if(l.canBackup)return;await new Promise((m)=>this._scene.onBeforeRenderObservable.addOnce(()=>m()))}if(!this._disposed&&!l.canBackup)c.Warn("GaussianSplattingStream: backup/restore copy shaders did not compile in time; a grow/compaction before they are ready may drop streamed data.")}_resolveResidentBudget(l=null,f=0){let m=this._maxResidentSplats>0||this._memoryBudgetMb>0,S=this._maxResidentSplats>0?this._maxResidentSplats:Number.POSITIVE_INFINITY,v=this._bytesPerResidentSplat();if(this._memoryBudgetMb>0){let M=Math.floor(this._memoryBudgetMb*1024*1024/v);S=Math.min(S,M)}if(!m&&l!==null)S=l;else if(!m){let M=this._scene.getEngine().hostInformation?.isMobile?ws:Cs,y=Math.floor(M*1024*1024/v),w=Math.max(0,Math.floor(f)),D=ie._SafeAddCounts(this._minimumResidentSplats,w,"automatic resident capacity");S=Math.max(y,D)}else if(S<this._minimumResidentSplats)c.Warn(`GaussianSplattingStream: the requested initial residency (${S} splats) is below the complete coarse minimum (${this._minimumResidentSplats}); using the minimum.`);if(S=Math.max(this._minimumResidentSplats,Math.floor(S)),l!==null)S=Math.min(S,l);if(l!==null||this._minimumResidentSplats>0){let M=Math.floor(this._scene.getEngine().getCaps().maxTextureSize),y=M*M;if(!Number.isSafeInteger(y)||this._minimumResidentSplats>y)throw Error(`GaussianSplattingStream: minimum resident splat count ${this._minimumResidentSplats} exceeds the device texture capacity ${y}.`);if(S>y)S=y;if(S<this._minimumResidentSplats)throw Error(`GaussianSplattingStream: minimum resident splat count ${this._minimumResidentSplats} exceeds the device texture capacity ${y}.`)}if(!Number.isSafeInteger(S)||S<this._minimumResidentSplats||S<1)throw Error("GaussianSplattingStream: resolved resident capacity is invalid.");return this._residentBudget=S,S}_bytesPerResidentSplat(){let l=this._scene.getEngine().getCaps().textureHalfFloatRender?24:48;return xs+this._shTextureCount*16+(this._needsRotationScale?l:0)}_collectAllFileIds(){let l=new Set;for(let f of this._leafNodes)for(let m of f.availableLevels){let S=f.lods[String(m)];if(S)l.add(S.file)}return Array.from(l).sort((f,m)=>f-m)}_collectBaseFileIds(){let l=new Set;for(let f of this._leafNodes){let m=f.lods?.[String(f.baseLod)];if(m)l.add(m.file)}return Array.from(l).sort((f,m)=>f-m)}_resolveMinimumResidentSplats(l,f){let m=ie._SafeAddCounts(1,Math.max(0,Math.floor(f)),"minimum resident splats");for(let S of l){let v=this._fileCounts.get(S);if(v===void 0||!Number.isSafeInteger(v)||v<=0)throw Error(`GaussianSplattingStream: required coarse metadata for file ${S} is unavailable or invalid.`);m=ie._SafeAddCounts(m,v,"minimum resident splats")}this._minimumResidentSplats=m}_resolveLod0SplatCount(){let l=0,f=!1;for(let m of this._leafNodes){if(m.availableLevels?.[0]!==0)continue;let S=m.lods?.["0"];if(!S){this._lod0SplatCount=Object.freeze({status:"unavailable"});return}if(f=!0,!this._fileCounts.has(S.file)||!this._fileMeta.has(S.file)){this._lod0SplatCount=Object.freeze({status:"unavailable"});return}if(l+=S.count,!Number.isSafeInteger(l)){this._lod0SplatCount=Object.freeze({status:"unavailable"});return}}this._lod0SplatCount=f?Object.freeze({status:"available",count:l}):Object.freeze({status:"unavailable"})}async _gatherCountsAsync(l,f=!0){let m=0,S=0,v=0,M=(y)=>{let w=ie._GetShInfo(y);if(w.degree>S)S=w.degree;if(w.coeffs>v)v=w.coeffs};if(f&&this._metadata.environment)try{let y=this._rootUrl+this._metadata.environment,w=await this._downloadManager.loadFileAsync(y),D=await this._unzipAsync(new Uint8Array(w)),P=D.get("meta.json");if(P){let R=JSON.parse(new TextDecoder().decode(P));m=ie._GetSplatCount(R),M(R),this._environmentFiles=D}}catch(y){c.Warn("GaussianSplattingStream: failed to load environment: "+(y?.message??y))}await Promise.all(l.map(async(y)=>{let w=this._metadata.filenames[y];if(!w){c.Warn(`GaussianSplattingStream: missing filename for file index ${y}.`);return}try{let D=this._rootUrl+w,P=D.substring(0,D.lastIndexOf("/")+1),R=await this._downloadManager.loadFileAsync(D),E=JSON.parse(new TextDecoder().decode(new Uint8Array(R)));this._fileCounts.set(y,ie._GetSplatCount(E)),this._fileMeta.set(y,{sogData:E,subRootUrl:P})}catch(D){c.Warn(`GaussianSplattingStream: failed to load metadata for ${w}: ${D?.message??D}`)}}));for(let{sogData:y}of this._fileMeta.values())M(y);if(this._decodeSh&&S>0&&v>0)this._streamShDegree=Math.max(this._streamShDegree,S),this._shTextureCount=Math.max(this._shTextureCount,Math.ceil(v*3/16));if(this._streamOptions.rangeResidency)this._initializeResidencyPages(l);return m}_initializeResidencyPages(l){let f=new Set(l),m=[];for(let M of this._leafNodes)for(let y of M.availableLevels){let w=M.lods[String(y)];if(f.has(w.file))m.push(w)}let{pages:S,invalidFiles:v}=Zt(m,this._fileCounts,this._baseFileIds,this._metadata.filenames.length,this._nextPageId);for(let M of v)c.Warn(`GaussianSplattingStream: invalid LOD interval in file ${M}; keeping it as one resident file.`);for(let M of S){let y=this._fileMeta.get(M.source.file);this._fileMeta.set(M.id,y),this._fileCounts.set(M.id,M.source.count);let w=Object.freeze({...M.source});this._residencyPages.set(M.id,w);let D=this._resolveSplitPack(M.id,w,y.sogData);if(D)this._splitPacks.set(M.id,D);for(let P of M.entries)P.file=M.id,P.offset-=M.source.offset}if(this._nextPageId+=S.length,S.length)this._forceLodUpdate=!0}_resolveSplitPack(l,f,m){let S=this._streamOptions.rangePack;if(!S)return null;try{let v=S(f,m);if(!v)return null;if(ie._GetSplatCount(v.sogData)!==f.count)return c.Warn(`GaussianSplattingStream: split pack for page ${l} does not hold ${f.count} splats; using the source pack.`),null;return v}catch(v){return c.Warn(`GaussianSplattingStream: rangePack failed for page ${l}: ${v?.message??v}; using the source pack.`),null}}async _loadPrefetchedPackAsync(l,f){let m=l.sogData,S=new Set([...m.means?.files??[],...m.scales?.files??[],...m.quats?.files??[],...m.sh0?.files??[],...m.shN?.files??[]]),v=new Map;if(await Promise.all(Array.from(S,async(y)=>{v.set(y,new Uint8Array(await this._downloadManager.loadFileAsync(l.subRootUrl+y,f)))})),this._disposed)return null;v.set("meta.json",new TextEncoder().encode(JSON.stringify(m)));let M=(await ve(v,"",this._scene,!this._useGpuPositionReadback)).sogTextures;if(!M)return null;if(this._disposed)return ie._DisposePack(M),null;return M}async _getRangeSourcePackAsync(l,f){if(this._rangeSourcePack?.file===l)return this._rangeSourcePackReuses++,this._rangeSourcePack.pack;this._disposeRangeSourcePack();let m=await this._loadPrefetchedPackAsync(f,l);if(!m)return null;if(this._disposed)return ie._DisposePack(m),null;return this._rangeSourcePackLoads++,this._rangeSourcePack={file:l,pack:m},m}_disposeRangeSourcePack(){if(this._rangeSourcePack)ie._DisposePack(this._rangeSourcePack.pack),this._rangeSourcePack=null}static _CloneLodMetadata(l){return{...l,tree:ie._CloneLodNode(l.tree)}}static _CloneLodNode(l){let f={};if(l.bound)f.bound={min:Array.isArray(l.bound.min)?l.bound.min.slice():l.bound.min,max:Array.isArray(l.bound.max)?l.bound.max.slice():l.bound.max};if(Array.isArray(l.children))f.children=l.children.map((m)=>ie._CloneLodNode(m));if(l.lods){f.lods={};for(let m of Object.keys(l.lods)){let S=l.lods[m];f.lods[m]=S&&typeof S==="object"?{...S}:S}}return f}_enqueueDecode(l){if(this._decodedFiles.has(l)||this._loadingFiles.has(l)||!this._fileMeta.has(l))return;if(this._decodeQueue.indexOf(l)===-1)this._decodeQueue.push(l)}_pumpDecodeQueue(){let l=0;while(this._decodeQueue.length>0&&l<this._maxDecodesPerFrame){let f=this._decodeQueue.shift();if(this._decodedFiles.has(f)||this._loadingFiles.has(f))continue;l++,this._decodeFileAsync(f).catch((m)=>{c.Warn("GaussianSplattingStream: decode failed: "+(m?.message??m))})}}_applyPositions(l,f,m){this._splatPositions.set(l,(this._positionBase+f)*4),this._updateBounds(l,m),this._sinkPostPositionsRange(f,m)}_sinkSetActiveRanges(l){if(this._host)this._host.setActiveRanges(l);else this.setSplatIndexRanges(l)}_sinkPostPositionsRange(l,f){if(this._host)this._host.postPositionsRange(l,f);else this._postWorkerPositionsRange(l,f)}_sinkNotifyDataChanged(){if(this._host)this._host.notifyDataChanged();else this._notifyWorkerNewData()}get _sinkIsDepthSortSettled(){return this._host?this._host.isDepthSortSettled:this._isDepthSortSettled}async _probeReadbackAsync(l,f,m){if(this._readbackProbed=!0,!this._workBuffer)return;let S=Math.min(f,1024),v=!1;try{let M=await this._workBuffer.readCentersRangeAsync(l,S);if(this._disposed)return;if(M&&M.length>=S*4){v=!0;for(let y=0;y<S&&v;y++)for(let w=0;w<3;w++){let D=M[y*4+w],P=m[y*4+w];if(Math.abs(D-P)>0.01*(1+Math.abs(P))){v=!1;break}}}}catch{v=!1}this._useGpuPositionReadback=v,c.Log(v?"GaussianSplattingStream: GPU position readback validated; streamed LOD positions are read back from the GPU.":"GaussianSplattingStream: GPU position readback unavailable; decoding LOD positions on the CPU.")}async _applyDecodedPositionsAsync(l,f,m,S=0){if(this._useGpuPositionReadback&&this._workBuffer){let M=await this._workBuffer.readCentersRangeAsync(f,m);if(this._disposed)return!1;if(M&&this._splatPositions)return this._applyPositions(M,f,m),!0}let v=l.positions.length>=(S+m)*4?l.positions.subarray(S*4,(S+m)*4):null;if(!v||!this._splatPositions)return!1;if(this._applyPositions(v,f,m),!this._readbackProbed&&this._readbackCandidate)await this._probeReadbackAsync(f,m,v);return!0}async _decodeEnvironmentAsync(){if(!this._environmentRange||!this._environmentFiles||!this._workBuffer)return;let l=this._environmentRange,f=!1;try{let S=(await ve(this._environmentFiles,"",this._scene,!this._useGpuPositionReadback,this._downloadManager)).sogTextures;if(!S){c.Warn("GaussianSplattingStream: environment decoding produced no texture data.");return}try{if(this._disposed||!this._workBuffer)return;if(await this._workBuffer.decodeAsync(S,l.offset),this._disposed)return;let v=await this._applyDecodedPositionsAsync(S,l.offset,l.count);if(this._disposed)return;if(!v){c.Warn("GaussianSplattingStream: decoded positions could not be applied for the environment.");return}if(this._residency?.pin(we,l.count)!==l.offset)throw Error("GaussianSplattingStream: decoded environment could not be pinned.");f=!0,this._refreshActiveRanges()}finally{ie._DisposePack(S)}}catch(m){c.Warn("GaussianSplattingStream: failed to decode environment: "+(m?.message??m))}finally{if(!f)this._residency?.free(we),this._environmentRange=null}}async _decodeFileAsync(l){if(this._decodedFiles.has(l))return!0;if(this._loadingFiles.has(l)||!this._residency)return!1;let f=this._fileMeta.get(l),m=this._fileCounts.get(l);if(!f||m===void 0)return!1;this._loadingFiles.add(l),this._cancelledDecodes.delete(l);let S=!1,v=this._residencyPages.get(l),M=this._splitPacks.get(l),y=null;try{let w,D=!0;if(M)w=await this._loadPrefetchedPackAsync(M,l);else if(v){if(y=await this._acquireDecodeGateAsync(),this._disposed||this._cancelledDecodes.has(l))return!1;if(w=await this._getRangeSourcePackAsync(v.file,f),D=!1,w)this._activeRangeSource=v.file}else w=(await ve(f.sogData,f.subRootUrl,this._scene,!this._useGpuPositionReadback,this._downloadManager,l)).sogTextures??null;if(!w)return!1;if(M)this._rangeSplitPackLoads++;let P=v&&!M?v.offset:0;y??(y=await this._acquireDecodeGateAsync());try{if(this._disposed||!this._workBuffer||this._cancelledDecodes.has(l))return!1;let R=this._residency;if(!R)return!1;let E=R.allocate(l,m);if(E===null)E=await this._relayoutAndAllocateAsync(l,m);if(E===null){if(!this._cancelledDecodes.has(l))c.Warn(`GaussianSplattingStream: resident memory budget full; skipping LOD file ${l}.`);return!1}if(S=!0,this._disposed||!this._workBuffer||this._cancelledDecodes.has(l))return!1;if(v)await this._workBuffer.decodeAsync(w,E,P,m);else await this._workBuffer.decodeAsync(w,E);if(this._disposed||this._cancelledDecodes.has(l))return!1;let B=await this._applyDecodedPositionsAsync(w,E,m,P);if(this._disposed||this._cancelledDecodes.has(l))return!1;if(!B)return c.Warn(`GaussianSplattingStream: decoded positions could not be applied for LOD file ${l}.`),!1;if(this._baseFileIds.has(l)){if(R.pin(l,m)!==E)throw Error(`GaussianSplattingStream: required coarse file ${l} could not be pinned.`)}if(this._decodedFiles.add(l),this._applyDesiredLods())this._refreshActiveRanges();return!0}finally{if(D)ie._DisposePack(w)}}catch(w){if(!this._cancelledDecodes.has(l))throw w;return!1}finally{if(v&&!M&&y)this._activeRangeSource=null;if(y?.(),S&&!this._decodedFiles.has(l))this._residency?.free(l);let w=this._cancelledDecodes.has(l);if(this._loadingFiles.delete(l),this._cancelledDecodes.delete(l),w&&!this._disposed&&(this._fileRefs.get(l)??0)>0)this._enqueueDecode(l)}}async _acquireDecodeGateAsync(){let l=this._decodeGate,f;return this._decodeGate=new Promise((m)=>{f=m}),await l,f}async _relayoutAndAllocateAsync(l,f){if(!this._residency||!this._workBuffer)return null;if(this._residency.freeSize<f)return null;return await new Promise((m)=>{let S=()=>{if(this._disposed||!this._residency||!this._workBuffer||this._cancelledDecodes.has(l)){m(null);return}if(!this._workBuffer.isRelayoutReady()){this._scene.onBeforeRenderObservable.addOnce(S);return}this._performRelayout(),m(this._residency.allocate(l,f))};this._scene.onBeforeRenderObservable.addOnce(S)})}_performRelayout(){if(!this._residency||!this._workBuffer||!this._splatPositions)return;let l=this._relayoutOldOffsets;l.clear();for(let w of this._residency.getResidentBlocks())l.set(w.file,w.offset);if(this._residency.compact().length===0)return;let m=this._residency.capacity;if(!this._relayoutSrcIndex||this._relayoutSrcIndex.length!==m)this._relayoutSrcIndex=new Float32Array(m);let S=this._relayoutSrcIndex;S.fill(-1);let v=this._residency.getResidentBlocks();for(let w of v){let D=l.get(w.file);for(let P=0;P<w.count;P++)S[w.offset+P]=D+P}this._workBuffer.relayoutSync(S);let M=this._splatPositions,y=this._positionBase;v.sort((w,D)=>w.offset-D.offset);for(let w of v){let D=l.get(w.file);if(D!==w.offset)M.copyWithin((y+w.offset)*4,(y+D)*4,(y+D+w.count)*4)}if(this._environmentRange){let w=this._residency.offset(we);if(w!==void 0)this._environmentRange.offset=w}this._sinkNotifyDataChanged(),this._refreshActiveRanges()}_onFileEvicted(l){this._decodedFiles.delete(l)}_cappedLevelForNode(l,f){let m=l.availableLevels,S=this._maxDetailLod,v=-1,M=Number.POSITIVE_INFINITY;for(let y of m){if(y<S)continue;let w=Math.abs(y-f);if(w<M)v=y,M=w}return v<0?l.baseLod:v}_computeTargetLevels(){let l=this._effectiveSplatBudget();if(l<=0){for(let S of this._leafNodes){let v=S.optimalLod??S.baseLod;S.targetLevel=this._cappedLevelForNode(S,v)}return}let f=Math.max(0,l-this._environmentSplatCount());this._convergePixelThreshold(f);let m=this._lodPixelThreshold;for(let S of this._leafNodes)S.targetLevel=this._budgetedLevel(S,m)}_environmentSplatCount(){let l=this._environmentRange?Math.floor(Number(this._environmentRange.count)):0;return Number.isFinite(l)&&l>0?l:0}_budgetedLevel(l,f){let m=l.optimalLod??l.baseLod,S=l.pixelSize??0,v=0;if(S>0&&f>S)v=Math.max(0,Math.round(Math.log(f/S)/Math.log(this._lodMultiplier)));return this._cappedLevelForNode(l,m+v)}_countAtLevel(l,f){let m=l.lods[String(f)];return m?m.count:0}_totalSplatsAtThreshold(l){let f=0;for(let m of this._leafNodes)f+=this._countAtLevel(m,this._budgetedLevel(m,l));return f}_convergePixelThreshold(l){if(this._totalSplatsAtThreshold(1)<=l){this._lodPixelThreshold=1;return}let m=1;for(let w of this._leafNodes)if(w.pixelSize&&w.pixelSize>m)m=w.pixelSize;let S=Math.min(32,Math.max(1,this._metadata.lodLevels)),v=m*Math.pow(this._lodMultiplier,S+1);if(this._totalSplatsAtThreshold(v)>l){this._lodPixelThreshold=v;return}let M=1,y=v;for(let w=0;w<40&&y-M>0.001*y;w++){let D=0.5*(M+y);if(this._totalSplatsAtThreshold(D)<=l)y=D;else M=D}this._lodPixelThreshold=y}_residentLevelAtLeast(l,f){for(let m of l.availableLevels)if(m>=f&&this._decodedFiles.has(l.lods[String(m)].file))return m;return null}_applyDesiredLods(){let l=!1;for(let f of this._leafNodes){let m=f.targetLevel??f.baseLod;if(this._splatBudgetEnabled()&&f.activeLod!==void 0&&f.activeLod<m){let v=this._residentLevelAtLeast(f,m);if(v!==null&&v!==f.activeLod)this._switchActiveFile(f,f.lods[String(v)].file),f.activeLod=v,f.lodCooldown=this._lodCooldownFrames,l=!0}if(f.lodCooldown&&f.lodCooldown>0)continue;let S;if(m!==f.activeLod){let v=f.lods[String(m)];if(v)if(this._decodedFiles.has(v.file))this._switchActiveFile(f,v.file),f.activeLod=m,f.lodCooldown=this._lodCooldownFrames,l=!0;else S=v.file}if(f.pendingFile!==S){if(f.pendingFile!==void 0)this._releaseFileRef(f.pendingFile);if(S!==void 0)this._acquirePendingFile(S);f.pendingFile=S}}return l}_switchActiveFile(l,f){if(l.activeFile===f)return;if(l.activeFile!==void 0)this._releaseFileRef(l.activeFile);this._acquireFileRef(f),l.activeFile=f}_acquireFileRef(l){let f=(this._fileRefs.get(l)??0)+1;if(this._fileRefs.set(l,f),f===1)this._residency?.cancelEviction(l)}_acquirePendingFile(l){this._acquireFileRef(l),this._enqueueDecode(l)}_releaseFileRef(l){let f=(this._fileRefs.get(l)??0)-1;if(f>0){this._fileRefs.set(l,f);return}if(this._fileRefs.delete(l),this._decodedFiles.has(l)){if(this._evictionEnabled)this._residency?.scheduleEviction(l);return}let m=this._decodeQueue.indexOf(l);if(m!==-1)this._decodeQueue.splice(m,1);if(this._loadingFiles.has(l)){let S=this._residencyPages.get(l);if(S){let v=!1;for(let M of this._decodeQueue)if(!this._splitPacks.has(M)&&this._residencyPages.get(M)?.file===S.file){v=!0;break}this.cancelRangeLoads([l],v?[S.file]:[])}else this._cancelledDecodes.add(l),this._downloadManager.cancelGroup(l)}else if(m!==-1){let S=this._residencyPages.get(l);if(S&&!this._splitPacks.has(l)){let v=!1,M=!1;for(let y of this._loadingFiles){if(this._splitPacks.has(y)||this._residencyPages.get(y)?.file!==S.file)continue;if(this._cancelledDecodes.has(y))M=!0;else{v=!0;break}}if(M&&!v){for(let y of this._decodeQueue)if(!this._splitPacks.has(y)&&this._residencyPages.get(y)?.file===S.file){v=!0;break}if(!v)this._downloadManager.cancelGroup(S.file)}}}}_onLodFrame(){if(this._disposed||!this._baseLayerReady)return;if(this._rangeSourcePack){let S=this._rangeSourcePack.file,v=this._activeRangeSource===S;if(!v){for(let M of this._loadingFiles)if(!this._cancelledDecodes.has(M)&&!this._splitPacks.has(M)&&this._residencyPages.get(M)?.file===S){v=!0;break}}if(!v){for(let M of this._decodeQueue)if(!this._splitPacks.has(M)&&this._residencyPages.get(M)?.file===S){v=!0;break}}if(!v)this._disposeRangeSourcePack()}let l=!1;for(let S of this._leafNodes)if(S.lodCooldown&&S.lodCooldown>0){if(S.lodCooldown--,S.lodCooldown===0&&S.targetLevel!==void 0&&S.targetLevel!==S.activeLod)l=!0}if(this._evictionEnabled)this._residency?.tick();this._pumpDecodeQueue();let f=this._updateNodeFrustum(),m=this._forceLodUpdate||f||l;if(!m&&++this._framesSinceLodUpdate>=this._lodUpdateInterval){let S=this._getActiveLodCameras(),v=this._lodUpdateDistance;if(S.length!==this._lastLodCamPositions.length||this._computeLodSignature(S)!==this._lastLodSignature)m=!0;else for(let M=0;M<S.length;M++)if(e.DistanceSquared(S[M].globalPosition,this._lastLodCamPositions[M])>=v*v){m=!0;break}}if(m){this._forceLodUpdate=!1,this._framesSinceLodUpdate=0;let S=this._getActiveLodCameras();this._lastLodCamPositions.length=0;for(let v of S)this._lastLodCamPositions.push(v.globalPosition.clone());if(this._lastLodSignature=this._computeLodSignature(S),this.evaluateOptimalLods(),this._computeTargetLevels(),this._applyDesiredLods())this._refreshActiveRanges()}}_computeLodSignature(l){let f=this._scene.getEngine(),m=`${f.getRenderWidth()}x${f.getRenderHeight()}#${this._getEffectiveWorldMatrix(!1).updateFlag}`;for(let S of l){let v=S.viewport;m+=`|${S.uniqueId}:${S.fov}:${S.fovMode}:${v.x},${v.y},${v.width},${v.height}`}return m}_updateNodeFrustum(){let l=this._getActiveLodCameras(),f=!1;if(!this._frustumCulling||l.length===0){for(let M of this._leafNodes)if(M.inFrustum===!1)M.inFrustum=!0,f=!0;return f}let m=this._leafNodes,S=this._frustumScratch,v=this._getEffectiveWorldMatrix(!1);for(let M=0;M<m.length;M++)S[M]=!1;for(let M of l){M.getViewMatrix().multiplyToRef(M.getProjectionMatrix(),this._cullCameraViewProj),v.multiplyToRef(this._cullCameraViewProj,this._cullViewProj),Ms.GetPlanesToRef(this._cullViewProj,this._frustumPlanes);let y=!0;for(let w of this._frustumPlanes)if(!Number.isFinite(w.normal.x)||!Number.isFinite(w.normal.y)||!Number.isFinite(w.normal.z)||!Number.isFinite(w.d)||w.normal.lengthSquared()===0){y=!1;break}if(!y){for(let w=0;w<m.length;w++)S[w]=!0;continue}for(let w=0;w<m.length;w++)if(!S[w]&&m[w].cullBounds.isInFrustum(this._frustumPlanes))S[w]=!0}for(let M=0;M<m.length;M++)if(S[M]!==m[M].inFrustum)m[M].inFrustum=S[M],f=!0;return f}static _NormalizeResidentLimit(l,f,m){if(!Number.isFinite(l))throw RangeError(`GaussianSplattingStream: ${f} must be finite.`);if(l<=0)return 0;let S=m?Math.max(1,Math.floor(l)):l;if(S>Number.MAX_SAFE_INTEGER)throw RangeError(`GaussianSplattingStream: ${f} is outside the supported range.`);return S}static _SafeAddCounts(l,f,m){let S=l+f;if(!Number.isSafeInteger(l)||l<0||!Number.isSafeInteger(f)||f<0||!Number.isSafeInteger(S))throw Error(`GaussianSplattingStream: ${m} exceeds the supported integer range.`);return S}static _GetSplatCount(l){let f=l.count??(Array.isArray(l.means.shape)?l.means.shape[0]:0),m=Math.floor(Number(f));return Number.isFinite(m)&&m>0?m:0}static _GetShInfo(l){if(!l.shN)return{degree:0,coeffs:0};let f=0,m=l.shN.bands;if(typeof m==="number"&&Number.isFinite(m)&&m>0)f=Math.floor(m);else if(Array.isArray(l.shN.shape)&&Number.isFinite(l.shN.shape[1])&&l.shN.shape[1]>0){let S=Math.floor(l.shN.shape[1]/3);f=S>0?Math.round(Math.sqrt(S+1)-1):0}if(!(f>0))return{degree:0,coeffs:0};if(f>De)c.Warn(`GaussianSplattingStream: SH degree ${f} exceeds the maximum supported (${De}); clamping.`),f=De;return{degree:f,coeffs:(f+1)**2-1}}static _DisposePack(l){l.meansTextureL.dispose(),l.meansTextureU.dispose(),l.scalesTexture.dispose(),l.quatsTexture.dispose(),l.sh0Texture.dispose(),l.shCentroidsTexture?.dispose(),l.shLabelsTexture?.dispose(),l.codebookTexture?.dispose()}_updateBounds(l,f){let m=this._boundsMin,S=this._boundsMax;for(let v=0;v<f;v++){let M=l[v*4+0],y=l[v*4+1],w=l[v*4+2];m.minimizeInPlaceFromFloats(M,y,w),S.maximizeInPlaceFromFloats(M,y,w)}if(this._host)this._host.expandBounds(m,S);else this.setBoundingInfo(new Ti(m,S))}_refreshActiveRanges(){let l=[];if(this._environmentRange)l.push({offset:this._environmentRange.offset,count:this._environmentRange.count});for(let f of this._leafNodes){if(f.activeLod===void 0)continue;let m=f.lods[String(f.activeLod)];if(!m)continue;let S=this._residency?.offset(m.file);if(S===void 0)continue;l.push({offset:S+m.offset,count:m.count})}this._sinkSetActiveRanges(ie._CoalesceRanges(l))}static _CoalesceRanges(l){if(l.length<=1)return l;let f=l.slice().sort((S,v)=>S.offset-v.offset),m=[{offset:f[0].offset,count:f[0].count}];for(let S=1;S<f.length;S++){let v=m[m.length-1],M=f[S],y=v.offset+v.count;if(M.offset<=y){let w=Math.max(y,M.offset+M.count);v.count=w-v.offset}else m.push({offset:M.offset,count:M.count})}return m}async _unzipAsync(l){let f=this._streamOptions.fflate;if(!f){if(typeof window.fflate>"u")await x.LoadScriptAsync(this._streamOptions.deflateURL??"https://unpkg.com/fflate/umd/index.js");f=window.fflate}let m=f.unzipSync(l),S=new Map;for(let[v,M]of Object.entries(m))S.set(v,M);return S}}class la{constructor(l={}){this.name=Me.name,this._assetContainer=null,this.extensions=Me.extensions,this._loadingOptions={...la._DefaultLoadingOptions,...l}}createPlugin(l){return new la(l[Me.name])}async importMeshAsync(l,f,m,S,v,M){let y=this._tryCreateLODStream(f,m,S);if(y)return{meshes:[y],particleSystems:[],skeletons:[],animationGroups:[],transformNodes:[],geometries:[],lights:[],spriteManagers:[]};return await this._parseAsync(l,f,m,S).then((w)=>({meshes:w,particleSystems:[],skeletons:[],animationGroups:[],transformNodes:[],geometries:[],lights:[],spriteManagers:[]}))}_tryCreateLODStream(l,f,m){if(typeof f!=="string")return null;let S;try{S=JSON.parse(f)}catch{return null}if(!ie.IsLODMetadata(S))return null;return l._executeWithBlockedEntityCollection(!!this._assetContainer,()=>{let v=new ie("GaussianSplattingStream",S,m,l,{deflateURL:this._loadingOptions.deflateURL,fflate:this._loadingOptions.fflate});return v._parentContainer=this._assetContainer,v})}static _BuildPointCloud(l,f,m){if(!f.byteLength)return null;return l._executeWithBlockedEntityCollection(!!m,()=>{let S=new Uint8Array(f),v=new Float32Array(f),M=32,y=S.length/32,w=new Float32Array(y*3),D=new Float32Array(y*4);for(let B=0;B<y;B++)w[B*3+0]=v[8*B+0],w[B*3+1]=v[8*B+1],w[B*3+2]=v[8*B+2],D[B*4+0]=S[32*B+24+0]/255,D[B*4+1]=S[32*B+24+1]/255,D[B*4+2]=S[32*B+24+2]/255,D[B*4+3]=1;let P=new p("PointCloud",l);P._parentContainer=m;let R=new O;R.positions=w,R.colors=D,R.applyToMesh(P),P.geometry._parentContainer=m,m?.geometries.push(P.geometry);let E=new L("point cloud material",l);return E.emissiveColor=u.White(),E.disableLighting=!0,E.pointsCloud=!0,E.pointSize=1,E._parentContainer=m,m?.materials.push(E),P.material=E,P})}static _BuildMesh(l,f){let m=new p("PLYMesh",l),S=new Uint8Array(f.data),v=new Float32Array(f.data),M=32,y=S.length/32,w=[],D=new O;for(let P=0;P<y;P++){let R=v[8*P+0],E=v[8*P+1],B=v[8*P+2];w.push(R,E,B)}if(f.hasVertexColors){let P=new Float32Array(y*4);for(let R=0;R<y;R++){let E=S[32*R+24+0]/255,B=S[32*R+24+1]/255,T=S[32*R+24+2]/255;P[R*4+0]=E,P[R*4+1]=B,P[R*4+2]=T,P[R*4+3]=1}D.colors=P}return D.positions=w,D.indices=f.faces,D.applyToMesh(m),m}async _unzipWithFFlateAsync(l){let f=this._loadingOptions.fflate;if(!f){if(typeof window.fflate>"u")await x.LoadScriptAsync(this._loadingOptions.deflateURL??"https://unpkg.com/fflate/umd/index.js");f=window.fflate}let{unzipSync:m}=f,S=m(l),v=new Map;for(let[M,y]of Object.entries(S))v.set(M,y);return v}_parseAsync(l,f,m,S){let v=[],M=(A)=>{f._executeWithBlockedEntityCollection(!!this._assetContainer,()=>{let z=this._loadingOptions.gaussianSplattingMesh??new ys("GaussianSplatting",null,f,this._loadingOptions.keepInRam,this._loadingOptions.needsRotationScaleTextures);if(z._parentContainer=this._assetContainer,v.push(z),A.sogTextures)z.setSogTextureData(A.sogTextures);else z.updateData(A.data,A.sh,{flipY:!1},void 0,A.shDegree);z.scaling.y*=-1,z.computeWorldMatrix(!0),z.safeOrbitCameraLimits=la._ExtractSafeOrbitLimits(A)})},y=f.getEngine(),w=this._loadingOptions.useSogTextures;if(w&&!y.isWebGPU&&y.version<2)c.Warn("SPLATFileLoader: useSogTextures requires WebGL2 or WebGPU. Falling back to CPU path."),w=!1;let D=w?ve:Dt;if(typeof m==="string"){let A=JSON.parse(m);if(A&&A.means&&A.scales&&A.quats&&A.sh0)return new Promise((z,G)=>{D(A,S,f).then((Z)=>{M(Z),z(v)}).catch((Z)=>{G(Error("Failed to parse SOG data.",{cause:Z}))})})}let P=m instanceof ArrayBuffer?new Uint8Array(m):m;if(P[0]===80&&P[1]===75)return new Promise((A,z)=>{this._unzipWithFFlateAsync(P).then((G)=>{D(G,S,f).then((Z)=>{M(Z),A(v)}).catch((Z)=>{z(Error("Failed to parse SOG zip data.",{cause:Z}))})})});let R=(A)=>{la._ConvertPLYToSplat(m).then((z)=>{switch(z.mode){case 0:f._executeWithBlockedEntityCollection(!!this._assetContainer,()=>{let G=this._loadingOptions.gaussianSplattingMesh??new ys("GaussianSplatting",null,f,this._loadingOptions.keepInRam,this._loadingOptions.needsRotationScaleTextures);if(G._parentContainer=this._assetContainer,v.push(G),G.updateData(z.data,z.sh,{flipY:!1},void 0,z.shDegree),G.scaling.y*=-1,z.chirality==="RightHanded")G.scaling.y*=-1;switch(z.upAxis){case"X":G.rotation=new e(0,0,Math.PI/2);break;case"Y":G.rotation=new e(0,0,Math.PI);break;case"Z":G.rotation=new e(-Math.PI/2,Math.PI,0);break}G.computeWorldMatrix(!0),G.safeOrbitCameraLimits=la._ExtractSafeOrbitLimits(z)});break;case 1:{let G=la._BuildPointCloud(f,z.data,this._assetContainer);if(G)v.push(G);break}case 2:f._executeWithBlockedEntityCollection(!!this._assetContainer,()=>{if(z.faces)v.push(la._BuildMesh(f,z));else throw Error("PLY mesh doesn't contain face informations.")});break;default:throw Error("Unsupported Splat mode")}this.applyAutoCameraLimits(la._ExtractSafeOrbitLimits(z),f),A(v)})},E=P[0]===31&&P[1]===139,B=P[0]===78&&P[1]===71&&P[2]===83&&P[3]===80;if(!E&&!B)return new Promise((A)=>{R(A)});let T=(A,z)=>{f._executeWithBlockedEntityCollection(!!this._assetContainer,()=>{let G=this._loadingOptions.gaussianSplattingMesh??new ys("GaussianSplatting",null,f,this._loadingOptions.keepInRam,this._loadingOptions.needsRotationScaleTextures);if(A.trainedWithAntialiasing){let W=G.material;W.kernelSize=0.1,W.compensation=!0}if(G._parentContainer=this._assetContainer,v.push(G),G.updateData(A.data,A.sh,{flipY:!1},void 0,A.shDegree),!this._loadingOptions.flipY)G.scaling.y*=-1,G.computeWorldMatrix(!0);let Z=la._ExtractSafeOrbitLimits(A);G.safeOrbitCameraLimits=Z,this.applyAutoCameraLimits(Z,f)}),z(v)};if(this._loadingOptions.spzLibraryUrl)return gf(this._loadingOptions.spzLibraryUrl).then((A)=>{let z=A.loadSpzFromBuffer(new Uint8Array(m),{to:A.CoordinateSystem.RUB});return _f(z,f).then((G)=>new Promise((Z)=>{T(G,Z)}))});if(B)return Promise.reject(Error("SPZ V4+ files (NGSP format) are not supported by the native fallback loader. Please provide a valid 'spzLibraryUrl' in the loading options to use the WASM-based SPZ library, or ensure WebAssembly is available in your environment."));let k=new ReadableStream({start(A){A.enqueue(new Uint8Array(m)),A.close()}}),U=new DecompressionStream("gzip"),N=k.pipeThrough(U);return new Promise((A)=>{new Response(N).arrayBuffer().then((z)=>{mf(z,f,this._loadingOptions).then((G)=>{T(G,A)})}).catch(()=>{R(A)})})}static _ExtractSafeOrbitLimits(l){if(l.safeOrbitCameraRadiusMin===void 0&&l.safeOrbitCameraElevationMinMax===void 0)return null;return{radiusMin:l.safeOrbitCameraRadiusMin,elevationMinMax:l.safeOrbitCameraElevationMinMax}}applyAutoCameraLimits(l,f){if(this._loadingOptions.disableAutoCameraLimits||!l)return;if(f.activeCamera?.getClassName()==="ArcRotateCamera"){let m=f.activeCamera;if(l.elevationMinMax)m.lowerBetaLimit=Math.PI*0.5-l.elevationMinMax[1],m.upperBetaLimit=Math.PI*0.5-l.elevationMinMax[0];if(l.radiusMin)m.lowerRadiusLimit=l.radiusMin}}loadAssetContainerAsync(l,f,m){let S=new Qr(l);return this._assetContainer=S,this.importMeshAsync(null,l,f,m).then((v)=>{for(let M of v.meshes)S.meshes.push(M);return this._assetContainer=null,S}).catch((v)=>{throw this._assetContainer=null,v})}loadAsync(l,f,m){return this.importMeshAsync(null,l,f,m).then(()=>{})}static _ConvertPLYToSplat(l){let f=new Uint8Array(l),m=new TextDecoder().decode(f.slice(0,10240)),S=`end_header
`,v=m.indexOf(`end_header
`);if(v<0||!m)return new Promise((W)=>{W({mode:0,data:l,rawSplat:!0})});let M=parseInt(/element vertex (\d+)\n/.exec(m)[1]),y=/element face (\d+)\n/.exec(m),w=0;if(y)w=parseInt(y[1]);let D=/element chunk (\d+)\n/.exec(m),P=0;if(D)P=parseInt(D[1]);let R=0,E=0,B={double:8,int:4,uint:4,float:4,short:2,ushort:2,uint16:2,uchar:1,list:0},T={Vertex:0,Chunk:1,SH:2,Float_Tuple:3,Float:4,Uchar:5},k=T.Chunk,U=[],N=[],A=m.slice(0,v).split(`
`),z={};for(let W of A)if(W.startsWith("property ")){let[,j,Q]=W.split(" ");if(k==T.Chunk)N.push({name:Q,type:j,offset:E}),E+=B[j];else if(k==T.Vertex)U.push({name:Q,type:j,offset:R}),R+=B[j];else if(k==T.SH)U.push({name:Q,type:j,offset:R});else if(k==T.Float_Tuple){let V=new DataView(l,E,B.float*2);z.safeOrbitCameraElevationMinMax=[V.getFloat32(0,!0),V.getFloat32(4,!0)]}else if(k==T.Float){let V=new DataView(l,E,B.float);z.safeOrbitCameraRadiusMin=V.getFloat32(0,!0)}else if(k==T.Uchar){let V=new DataView(l,E,B.uchar);if(Q=="up_axis")z.upAxis=V.getUint8(0)==0?"X":V.getUint8(0)==1?"Y":"Z";else if(Q=="chirality")z.chirality=V.getUint8(0)==0?"LeftHanded":"RightHanded"}if(!B[j])c.Warn(`Unsupported property type: ${j}.`)}else if(W.startsWith("element ")){let[,j]=W.split(" ");if(j=="chunk")k=T.Chunk;else if(j=="vertex")k=T.Vertex;else if(j=="sh")k=T.SH;else if(j=="safe_orbit_camera_elevation_min_max_radians")k=T.Float_Tuple;else if(j=="safe_orbit_camera_radius_min")k=T.Float;else if(j=="up_axis"||j=="chirality")k=T.Uchar}let G=R,Z=E;return ys.ConvertPLYWithSHToSplatAsync(l).then(async(W)=>{let j=new DataView(l,v+11),Q=Z*P+G*M,V=[];if(w)for(let J=0;J<w;J++){let re=j.getUint8(Q);if(re!=3)continue;Q+=1;for(let ne=0;ne<re;ne++){let ae=j.getUint32(Q+(2-ne)*4,!0);V.push(ae)}Q+=12}if(P)return await new Promise((J)=>{J({mode:0,data:W.buffer,sh:W.sh,shDegree:W.shDegree,faces:V,hasVertexColors:!1,compressed:!0,rawSplat:!1})});let te=0,se=0,H=["x","y","z","scale_0","scale_1","scale_2","opacity","rot_0","rot_1","rot_2","rot_3"],K=["red","green","blue","f_dc_0","f_dc_1","f_dc_2"];for(let J=0;J<U.length;J++){let re=U[J];if(H.includes(re.name))te++;if(K.includes(re.name))se++}let ee=te==H.length&&se>=3,X=w?2:ee?0:1;return await new Promise((J)=>{J({...z,mode:X,data:W.buffer,sh:W.sh,shDegree:W.shDegree,faces:V,hasVertexColors:!!se,compressed:!1,rawSplat:!1})})})}}la._DefaultLoadingOptions={keepInRam:!1,flipY:!1,needsRotationScaleTextures:!1,spzLibraryUrl:typeof WebAssembly==="object"?pf:void 0};var Qt=!1;function kS(){if(Qt)return;Qt=!0,cs(new la)}
export{OS,MS,Hn,ps,Qd,YM,DS,Hm,XD,$D,Ym,jD,qd,LS,Zd,NS,Kd,BS,hl,FS,Jd,Xm,$m,QD,qD,ZD,KD,JD,eL,tL,iL,la,kS};

//# debugId=65878FEEAB46D6CD64756E2164756E21
//# sourceMappingURL=site-md1v0qzg.js.map
