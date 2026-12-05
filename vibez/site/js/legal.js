// VIBEZ · Paper Studio · legal.html: the index marks the document you are reading with the pin's dot
const links = [...document.querySelectorAll('.lg-index a')];
const docs = links.map((a) => document.querySelector(a.getAttribute('href')));
let tk = false;
const mark = () => {
  tk = false;
  const y = innerHeight * 0.35;
  const cur = docs.find((d) => d.getBoundingClientRect().bottom > y) || docs.at(-1);
  links.forEach((a, i) => a.classList.toggle('is-here', docs[i] === cur));
};
addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(mark); } }, { passive: true });
mark();
