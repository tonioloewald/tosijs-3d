function Ip(t){if(!t)return null;if(typeof t==="string")return t;if(typeof t.play==="function")return null;let n=t.name;return typeof n==="string"?n:null}function Ps(t,n){if(n&&typeof n.play==="function")return n;let o=Ip(n);return o!==null?t.configuration.coordinator.getSoundAsset(o):null}
export{Ip,Ps};

//# debugId=CCCA15D27E021ECB64756E2164756E21
//# sourceMappingURL=site-8ea804f5.js.map
