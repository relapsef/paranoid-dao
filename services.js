(() => {
  const grid = document.querySelector('.services__grid');
  if (!grid) return;
  const cards = [...grid.querySelectorAll('.service')];
  const buttons = cards.map(card => card.querySelector('.service__trigger'));
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let selected = 0;
  const preview = index => cards.forEach((card, i) => card.classList.toggle('service--preview', i === index));
  const select = index => {
    selected = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    preview(index);
  };
  cards.forEach((card, index) => {
    card.addEventListener('pointerenter', () => { if (hover.matches) preview(index); });
    card.addEventListener('pointerleave', () => { if (hover.matches) preview(selected); });
    buttons[index].addEventListener('focus', () => preview(index));
    buttons[index].addEventListener('blur', () => preview(selected));
    buttons[index].addEventListener('click', () => select(index));
  });
  select(0);
})();
