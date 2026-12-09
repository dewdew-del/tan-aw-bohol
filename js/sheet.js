// Phones: the place card is a bottom sheet. Dragging its handle (.grab) down far enough closes it;
// a short drag snaps back.
export function dragToClose(d, isSheet, close) {
  let drag = null;
  d.addEventListener('pointerdown', e => {
    if (!isSheet() || !e.target.closest('.grab')) return;
    drag = { y0: e.clientY, dy: 0 };
    d.setPointerCapture(e.pointerId);
    d.style.transition = 'none';
  });
  d.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.y0); // only downwards
    d.style.transform = `translateY(${drag.dy}px)`;
  });
  const end = () => {
    if (!drag) return;
    const far = drag.dy > Math.min(140, d.offsetHeight * 0.25);
    drag = null;
    d.style.transition = 'transform .25s cubic-bezier(.22,.61,.36,1)';
    if (far) {
      d.style.transform = 'translateY(100%)';
      setTimeout(() => { close(); d.style.transform = d.style.transition = ''; }, 250);
    } else {
      d.style.transform = '';
      setTimeout(() => { d.style.transition = ''; }, 250);
    }
  };
  d.addEventListener('pointerup', end);
  d.addEventListener('pointercancel', end);
}
