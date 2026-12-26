/** Things that are not shown do not need their place in the world worked out either. three.js would still do it for every part of them. */
export const lazy = o => { const f = o.updateMatrixWorld; o.updateMatrixWorld = function (force) { if (this.visible) f.call(this, force); }; return o; };
