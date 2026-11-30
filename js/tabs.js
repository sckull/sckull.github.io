// Both shortcode variants share one initializer; each group owns its state.
(() => {
  function assignId(element, base) {
    let id = base;
    let suffix = 1;
    while (document.getElementById(id) && document.getElementById(id) !== element) {
      id = `${base}-${++suffix}`;
    }
    element.id = id;
    return id;
  }

  document.querySelectorAll('[data-tab-group]').forEach((group, groupIndex) => {
    const prefix = group.dataset.tabGroup;
    const links = Array.from(group.querySelectorAll(`:scope > .${prefix}__links > .${prefix}__link`));
    const panels = Array.from(group.querySelectorAll(`:scope > .${prefix}__content`));
    if (!links.length || !panels.length) return;
    const groupId = assignId(group, `tab-group-${groupIndex + 1}`);

    function activate(index, focus = false) {
      links.forEach((link, i) => {
        const selected = i === index;
        link.classList.toggle('active', selected);
        link.setAttribute('aria-selected', String(selected));
        link.tabIndex = selected ? 0 : -1;
      });
      panels.forEach((panel, i) => {
        const selected = i === index;
        panel.classList.toggle('active', selected);
        panel.style.display = selected ? 'block' : 'none';
      });
      if (focus) links[index].focus();
    }

    links.forEach((link, index) => {
      const panel = panels[index];
      if (!panel) return;
      const linkId = assignId(link, `${groupId}-tab-${index + 1}`);
      const panelId = assignId(panel, `${groupId}-panel-${index + 1}`);
      link.setAttribute('role', 'tab');
      link.setAttribute('aria-controls', panelId);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', linkId);
      link.addEventListener('click', () => activate(index));
      link.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % links.length;
        else if (event.key === 'ArrowLeft') next = (index + links.length - 1) % links.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = links.length - 1;
        else return;
        event.preventDefault();
        activate(next, true);
      });
    });
    activate(0);
  });
})();
