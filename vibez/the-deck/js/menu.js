// Phone menu: the nav links printed as a timetable that drops down from the ticket header.
export function initMenu(items) {
  const btn = document.querySelector('.nav-menu');
  if (!btn) return;
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.id = 'sheet';
  sheet.hidden = true;
  sheet.innerHTML = `<div class="sheet-in"><p class="lbl">Timetable</p>${items.map(([t, h], i) =>
    `<a class="rr" href="${h}"><span class="mono">${String(i + 1).padStart(2, '0')}</span><span>${t}</span><i class="lead"></i><span class="mono">→</span></a>`).join('')}</div>`;
  document.querySelector('.nav').after(sheet);
  btn.setAttribute('aria-controls', 'sheet');
  btn.setAttribute('aria-expanded', 'false');
  const set = open => {
    sheet.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Close' : 'Menu';
  };
  btn.addEventListener('click', () => set(sheet.hidden));
  sheet.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { set(false); btn.focus(); } });
}
