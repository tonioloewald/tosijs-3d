import{Ce}from"./site-cp2vp2rv.js";import{A,_i}from"./site-tespse1k.js";function Bm(e,c){let t=c;while(t){let r=e.getObjectReference(t,"nodes");if(r?.startsWith("/nodes/"))return r;t=t.parent}return""}class mI extends Ce{constructor(e){super(e);this.object=this.registerDataInput("object",A),this.value=this.registerDataOutput("value",_i,"")}_updateOutputs(e){this.value.setValue(Bm(e,this.object.getValue(e)),e)}getClassName(){return"FlowGraphObjectReferenceBlock"}}
export{Bm,mI};

//# debugId=3337355940C26F4D64756E2164756E21
//# sourceMappingURL=site-0w2m2k7z.js.map
