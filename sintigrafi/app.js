'use strict';

const icons = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  edit: '<path d="m14 5 5 5M4 20l1-5L16 4a2 2 0 0 1 4 4L9 19Z"/>'
};

function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(className, label, symbol, action) {
  const node = element('button', className);
  node.type = 'button';
  if (symbol) node.innerHTML = icon(symbol);
  if (label) node.append(label);
  node.addEventListener('click', action);
  return node;
}

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* The current session still works when storage is unavailable. */ }
}

const sections = library.sections;
const content = document.querySelector('#content');
const search = document.querySelector('#search');
const nav = document.querySelector('#systems');
const editor = document.querySelector('#editor');
const draft = document.querySelector('#draft');
const favoritesButton = document.querySelector('#favorites');
const favoriteIds = new Set(read('sintigrafi-favorites', []));
let section = sections.find(entry => entry.id === read('sintigrafi-section', 1)) ?? sections[0];
let subsection = section.blocks[0].sub;
let showFavorites = false;
let toastTimer;

const entries = sections.flatMap(group => group.blocks.flatMap(block => block.items.map(item => ({
  ...item, context: [group.title, block.sub].filter(Boolean).join(' › ')
}))));

function folded(text) {
  return text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
}

function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 2400);
}

async function copy(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    notify('İfade kopyalandı');
  } catch {
    if (!editor.open) openEditor({ text, label });
    draft.focus();
    draft.select();
    notify('Metin seçildi. Kopyala komutunu kullanın.');
  }
}

function openEditor(item) {
  document.querySelector('#draft-label').textContent = item.label;
  draft.value = item.text;
  editor.showModal();
  draft.focus();
}

editor.addEventListener('close', () => { draft.value = ''; });
document.querySelector('#copy-draft').addEventListener('click', () => copy(draft.value, 'İfade'));
document.querySelector('#search-box').insertAdjacentHTML('afterbegin', icon('search'));
favoritesButton.insertAdjacentHTML('afterbegin', icon('star'));

function selectSection(next) {
  section = next;
  subsection = next.blocks[0].sub;
  search.value = '';
  showFavorites = false;
  save('sintigrafi-section', next.id);
  render();
  window.scrollTo(0, 0);
}

const navButtons = new Map();
for (const group of sections) {
  if (group.id === 1 || group.id === 12) {
    nav.append(element('p', 'nav-title', group.id === 1 ? 'İnceleme grupları' : 'Raporlama'));
  }
  const control = button('system', '', '', () => selectSection(group));
  control.append(element('span', '', String(group.id).padStart(2, '0')), element('span', 'system-full', group.title), element('span', 'system-short', group.short));
  control.setAttribute('aria-label', group.title);
  nav.append(control);
  navButtons.set(group.id, control);
}

document.querySelector('#home').addEventListener('click', () => selectSection(sections[0]));
favoritesButton.addEventListener('click', () => {
  showFavorites = !showFavorites;
  search.value = '';
  render();
  window.scrollTo(0, 0);
});
search.addEventListener('input', () => { render(); window.scrollTo(0, 0); });
document.addEventListener('keydown', event => {
  if (event.key === '/' && !editor.open && !event.target.closest('input, textarea, select')) {
    event.preventDefault();
    search.focus();
  }
});

function hero(title, description) {
  const node = element('div', 'hero');
  node.append(element('p', 'eyebrow', 'Planar · SPECT · SPECT/BT'), element('h1', '', title));
  if (description) node.append(element('p', '', description));
  content.append(node);
}

function card(item) {
  const node = element('article', item.id === 'report-template' ? 'card wide' : 'card');
  const heading = element('header');
  const star = button('icon-button star', '', 'star', () => {
    if (favoriteIds.has(item.id)) favoriteIds.delete(item.id);
    else favoriteIds.add(item.id);
    save('sintigrafi-favorites', [...favoriteIds]);
    syncStar();
    if (showFavorites && !favoriteIds.has(item.id)) {
      render();
      favoritesButton.focus();
    }
    notify(favoriteIds.has(item.id) ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
  });
  function syncStar() {
    star.setAttribute('aria-label', favoriteIds.has(item.id) ? 'Favorilerden çıkar' : 'Favorilere ekle');
    star.setAttribute('aria-pressed', String(favoriteIds.has(item.id)));
  }
  syncStar();
  heading.append(element('h3', '', item.label), star);
  node.append(heading);
  if (item.context) node.append(element('p', 'context', item.context));
  node.append(element('p', '', item.text));
  const footer = element('footer');
  footer.append(
    button('secondary', 'Kopyala', 'copy', () => copy(item.text, item.label)),
    button('secondary', 'Düzenle', 'edit', () => openEditor(item))
  );
  const attribution = element('small');
  if (item.source) {
    const link = element('a', '', item.source.label);
    link.href = item.source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', item.source.label + ' kılavuz kaynağı');
    attribution.append(link);
  } else {
    attribution.textContent = (item.edition || 'PDF') + ' s. ' + item.page;
  }
  footer.append(attribution);
  node.append(footer);
  return node;
}

function grid(items, parent) {
  const node = element('div', 'grid');
  node.append(...items.map(card));
  parent.append(node);
}

function subsectionPicker() {
  const label = element('label', 'exam-picker');
  const select = element('select');
  label.append(element('span', '', 'İnceleme'), select);
  for (const block of section.blocks) {
    select.append(new Option(block.sub, block.sub, false, block.sub === subsection));
  }
  select.addEventListener('change', () => {
    subsection = select.value;
    render();
    content.querySelector('.exam-picker select').focus({ preventScroll: true });
  });
  return label;
}

function sourceList(sources) {
  const list = element('ul', 'sources');
  for (const source of sources) {
    const item = element('li');
    const link = element('a', '', source.label);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(link);
    list.append(item);
  }
  return list;
}

function examOptions(number) {
  const menu = element('details', 'panel exam-options');
  menu.append(element('summary', '', 'Tetkike uygun seçimler'));
  for (const group of library.menuGroups) {
    if (group.exams.length && !group.exams.includes(number)) continue;
    const category = element('details');
    category.append(element('summary', '', group.title));
    category.addEventListener('toggle', () => {
      if (!category.open || category.childElementCount > 1) return;
      for (const field of group.fields) {
        const row = element('div', 'option-field');
        const choices = element('div', 'option-choices');
        choices.append(...field.options.map(option =>
          button('secondary', option, '', () => copy(option, field.label))
        ));
        row.append(element('h3', '', field.label), choices);
        category.append(row);
      }
    });
    menu.append(category);
  }
  return menu;
}

function render() {
  content.replaceChildren();
  const terms = folded(search.value).trim().split(/\s+/).filter(Boolean);
  const searching = terms.length > 0;
  favoritesButton.setAttribute('aria-pressed', String(showFavorites));
  for (const [id, control] of navButtons) {
    control.setAttribute('aria-current', String(!searching && !showFavorites && id === section.id));
  }
  if (searching || showFavorites) {
    const matches = entries.filter(item => {
      if (showFavorites && !favoriteIds.has(item.id)) return false;
      const haystack = folded(item.label + ' ' + item.context + ' ' + item.text);
      return terms.every(term => haystack.includes(term));
    });
    hero(showFavorites ? 'Favoriler' : 'Arama sonuçları', matches.length + ' kayıt');
    const block = element('section', 'block');
    if (matches.length) grid(matches, block);
    else block.append(element('p', 'empty', searching ? 'Aramanıza uygun ifade bulunamadı.' : 'Sık kullandığınız ifadeleri yıldız simgesiyle kaydedebilirsiniz.'));
    content.append(block);
    return;
  }
  const block = section.blocks.find(entry => entry.sub === subsection);
  const count = block.items.length;
  hero(section.title, count && block.number ? count + ' raporlama ifadesi' : '');
  if (section.blocks.length > 1) content.append(subsectionPicker());

  const region = element('section', 'block');
  region.append(element('h2', '', block.sub));
  if (block.context.length) region.append(element('p', 'exam-context', block.context.join(' ')));
  if (block.number) {
    region.append(examOptions(block.number));
    for (const [edition, label] of [['V2', 'Yeni ifadeler · V2'], ['V1', 'Önceki ifadeler · V1']]) {
      const items = block.items.filter(item => (item.edition || 'V1') === edition);
      if (!items.length) continue;
      const group = element('section', 'phrase-group');
      group.append(element('h3', '', label));
      grid(items, group);
      region.append(group);
    }
  } else if (count) {
    grid(block.items, region);
  }
  if (block.examples) {
    const examples = element('details', 'panel');
    examples.append(element('summary', '', 'Cümle oluşturma sırası ve örnekler'));
    examples.append(...block.examples.map(text => element('p', '', text)));
    region.append(examples);
  }
  if (block.notes.length) region.append(element('p', 'note', block.notes.join(' ')));
  if (block.sources) {
    region.append(sourceList(block.sources));
    const guide = element('details', 'panel');
    guide.append(element('summary', '', 'PDF’deki kullanım rehberi'));
    guide.append(...library.guideV2.map(text => element('p', '', text)));
    region.append(guide);
  }
  content.append(region);
}

render();
navButtons.get(section.id).scrollIntoView({ block: 'nearest', inline: 'nearest' });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
