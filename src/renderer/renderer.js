(async () => {
  const nav = document.getElementById('nav');
  const hint = nav.querySelector('.hint');
  const services = await window.hub.getServices();
  const buttons = {};

  services.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'svc';
    b.style.setProperty('--c', s.bg);
    b.style.padding = `${s.pad}px`;
    const img = document.createElement('img');
    img.src = `icons/${s.icon}`;
    img.alt = s.name;
    img.draggable = false;
    b.appendChild(img);
    b.title = `${s.name}  (Ctrl+${i + 1})`;
    b.addEventListener('click', () => window.hub.select(s.id));
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); window.hub.context(s.id); });
    nav.insertBefore(b, hint);
    buttons[s.id] = b;
  });

  window.hub.onActiveChanged((id) => {
    for (const [k, b] of Object.entries(buttons)) b.classList.toggle('active', k === id);
  });
})();
