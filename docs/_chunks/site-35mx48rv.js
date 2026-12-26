function Ip(t){if(!t)return null;if(typeof t==="string")return t;if(typeof t.play==="function")return null;let n=t.name;return typeof n==="string"?n:null}function Ms(t,n){if(n&&typeof n.play==="function")return n;let o=Ip(n);return o!==null?t.configuration.coordinator.getSoundAsset(o):null}
export{Ip,Ms};

//# debugId=783792DB5EE0D50C64756E2164756E21
//# sourceMappingURL=site-35mx48rv.js.map
