'use strict';
// Painted art pack (art/pack.js, built by tools/process_art.py from the Gemini images in art/raw/).
// Scenery, objects and effects only. Anything missing keeps the procedural art.
(function () {
  const A = { cv: {}, bg: {}, tex: {}, ok: false };
  G.Art = A;
  const PK = G.ARTPACK;

  function decode(url) {
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => {
        const c = G.makeCanvas(im.naturalWidth, im.naturalHeight);
        c.getContext('2d').drawImage(im, 0, 0);
        c._art = true;
        res(c);
      };
      im.onerror = () => res(null);
      im.src = url;
    });
  }

  A.load = async () => {
    if (!PK || new URLSearchParams(location.search).get('noart')) return A;
    const jobs = [];
    const put = (obj, key, url) => jobs.push(decode(url).then((c) => { if (c) obj[key] = c; }));
    for (const k in PK.obj) put(A.cv, k, PK.obj[k].img);
    for (const k in PK.bg) put(A.bg, k, PK.bg[k].img);
    for (const k in PK.tex) put(A.tex, k, PK.tex[k].img);
    await Promise.all(jobs);
    A.ok = true;
    return A;
  };
  A.has = (k) => !!A.cv[k];
})();
