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
const favoriteIds = new Set(read('pet-favorites', []));
let section = sections.find(entry => entry.id === read('pet-section', 1)) ?? sections[0];
let subsection = section.blocks[0].sub;
let showFavorites = false;
let toastTimer;

const entries = sections.flatMap(group => group.blocks.flatMap(block => block.items.map(item => ({
  ...item, context: [group.title, block.sub, block.title].filter(Boolean).join(' › ')
}))));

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
  save('pet-section', next.id);
  render();
  window.scrollTo(0, 0);
}

const navButtons = new Map();
for (const group of sections) {
  if (group.id === 1 || group.id === 12) {
    nav.append(element('p', 'nav-title', group.id === 1 ? 'Anatomik sistemler' : 'Raporlama'));
  }
  const control = button('system', '', '', () => selectSection(group));
  control.append(element('span', '', String(group.id).padStart(2, '0')), element('span', '', group.title));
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
  node.append(element('p', 'eyebrow', 'F-18 FDG PET/BT · İfade kütüphanesi'), element('h1', '', title));
  if (description) node.append(element('p', '', description));
  content.append(node);
}

function card(item) {
  const node = element('article', item.id === '16-template' ? 'card wide' : 'card');
  const heading = element('header');
  const star = button('icon-button star', '', 'star', () => {
    if (favoriteIds.has(item.id)) favoriteIds.delete(item.id);
    else favoriteIds.add(item.id);
    save('pet-favorites', [...favoriteIds]);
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

function renderPitfalls(tracers) {
  const panel = element('details', 'panel pitfalls');
  const count = Object.values(tracers).reduce((sum, references) => sum + references.length, 0);
  panel.append(
    element('summary', '', 'Bölgeye ait İnciler ve Tuzaklar · ' + count + ' kayıt'),
    anchor('Tüm PET/BT rehberini aç', './rehber.html', 'pitfall-source')
  );
  for (const [tracer, references] of Object.entries(tracers)) {
    const list = element('ol', 'pitfall-list');
    panel.append(element('h2', '', tracer), list);
    for (const reference of references) {
      const {label, sources} = regionalGuideReferences(reference);
      const [first] = sources;
      const row = element('li');
      row.append(element('h3', '', label || first.label));
      if (sources.length > 1 && sources.every(source => source.type === 'table')) {
        const details = element('dl', 'pitfall-details');
        for (const source of sources) {
          details.append(element('dt', '', source.label), element('dd', '', source.text));
        }
        row.append(details);
      } else {
        if (first.description) row.append(element('p', 'pitfall-context', first.description));
        for (const source of sources) row.append(element('p', '', source.text));
      }
      row.append(anchor('Rehber · PDF s. ' + first.page, guideSourceLink(first.id), 'pitfall-source'));
      list.append(row);
    }
  }
  content.append(panel);
}

function anchor(label, href, className) {
  const link = element('a', className, label);
  link.href = href;
  return link;
}

function renderGuideMatches(items) {
  const panel = element('section', 'panel pitfalls');
  panel.append(element('h2', '', 'Rehber sonuçları · ' + items.length + ' kayıt'));
  const list = element('ol', 'pitfall-list');
  for (const item of items.slice(0, 4)) {
    const row = element('li');
    row.append(
      anchor(item.label, guideSourceLink(item.id), 'pitfall-result-title'),
      element('p', 'pitfall-context', item.context + ' · PDF s. ' + item.page),
      element('p', '', item.text)
    );
    list.append(row);
  }
  panel.append(list, anchor('Rehberdeki tüm sonuçları aç', './rehber.html?ara=' + encodeURIComponent(search.value), 'pitfall-source'));
  content.append(panel);
}

function renderGenerator() {
  const block = section.blocks[0];
  const panel = element('section', 'panel');
  panel.append(element('h2', '', 'Lezyon bilgileri'));
  const fields = element('div', 'fields');
  const controls = block.items.map((item, index) => {
    const label = element('label', '', item.label);
    const options = index === 6 ? item.text.split(/\s*\/\s*/) : item.text.replace(/\.$/, '').split(', ');
    const input = element(index < 3 ? 'input' : 'select');
    input.id = 'generator-field-' + index;
    label.htmlFor = input.id;
    const caption = element('span', '', item.label);
    caption.id = input.id + '-label';
    input.setAttribute('aria-labelledby', caption.id);
    label.replaceChildren(caption, input);
    if (index < 3) {
      input.placeholder = item.text;
      input.autocomplete = 'off';
      if (index === 2) input.inputMode = 'decimal';
    } else {
      input.append(new Option('Seçiniz', ''), ...options.map(option => new Option(option, option)));
    }
    fields.append(label);
    return input;
  });
  const output = element('textarea');
  output.setAttribute('aria-label', 'Oluşturulan rapor cümlesi');
  output.readOnly = true;
  output.rows = 4;
  output.placeholder = 'Cümle için lokalizasyonu girin ve FDG tutulumu ile lezyon tipini seçin.';
  const copyButton = button('primary', 'Cümleyi kopyala', 'copy', () => copy(output.value, 'Oluşturulan cümle'));
  function updateSentence() {
    const [location, size, suv, morphology, uptake, lesion, conclusion] = controls.map(control => control.value.trim());
    const details = [size && size + ' mm boyutlarında', morphology && morphology.toLocaleLowerCase('tr')].filter(Boolean);
    output.value = location && uptake && lesion
      ? location + ' düzeyinde ' + (details.length ? details.join(', ') + ', ' : '') +
        uptake.toLocaleLowerCase('tr') + ' FDG tutulumu gösteren ' + lesion.toLocaleLowerCase('tr') +
        ' izlenmiştir' + (suv ? ' (SUVmaks: ' + suv + ')' : '') + '.' + (conclusion ? ' ' + conclusion : '')
      : '';
    copyButton.disabled = !output.value;
  }
  fields.addEventListener('input', updateSentence);
  updateSentence();
  panel.append(fields, output, copyButton);
  const reference = element('details', 'panel');
  reference.append(element('summary', '', 'PDF’deki şablon, örnek ve raporlama notları'));
  const paragraphs = [];
  for (const line of ['Genel şablon: ' + library.generatorNotes[0], ...library.generatorNotes.slice(1)]) {
    if (/^(Genel şablon|Örnek|•|Raporlama|Başlıca|https:|TSNM|EANM|Bu kütüphane)/.test(line)) paragraphs.push(line);
    else paragraphs[paragraphs.length - 1] += ' ' + line;
  }
  reference.append(...paragraphs.map(line => element('p', '', line)));
  content.append(panel, reference);
}

function renderMenuOptions() {
  const panel = element('section', 'panel menu-options');
  panel.append(element('h2', '', 'Tanımlama ve anatomi seçenekleri'));
  for (const [label, options] of Object.entries(library.menuOptions)) {
    const group = element('details');
    const choices = element('div', 'menu-choices');
    group.append(element('summary', '', label), choices);
    group.addEventListener('toggle', () => {
      if (group.open && !choices.childElementCount) {
        choices.append(...options.map(option => button('chip', option, '', () => copy(option, label))));
      }
    });
    panel.append(group);
  }
  content.append(panel);
}

function render() {
  content.replaceChildren();
  const terms = petSearchTerms(search.value);
  const searching = terms.length > 0;
  favoritesButton.setAttribute('aria-pressed', String(showFavorites));
  for (const [id, control] of navButtons) {
    control.setAttribute('aria-current', String(!searching && !showFavorites && id === section.id));
  }
  if (searching || showFavorites) {
    const matches = entries.filter(item => {
      if (showFavorites && !favoriteIds.has(item.id)) return false;
      const haystack = foldPetText(item.label + ' ' + item.context + ' ' + item.text);
      return terms.every(term => haystack.includes(term));
    });
    const matchingPitfalls = searching && !showFavorites ? matchingGuideEntries(terms) : [];
    hero(showFavorites ? 'Favoriler' : 'Arama sonuçları', (matches.length + matchingPitfalls.length) + ' kayıt');
    if (matchingPitfalls.length) renderGuideMatches(matchingPitfalls);
    if (!matches.length && matchingPitfalls.length) return;
    const block = element('section', 'block');
    if (matchingPitfalls.length) block.append(element('h2', '', 'Rapor ifadeleri'));
    if (matches.length) grid(matches, block);
    else block.append(element('p', 'empty', searching ? 'Aramanıza uygun ifade bulunamadı.' : 'Sık kullandığınız ifadeleri yıldız simgesiyle kaydedebilirsiniz.'));
    content.append(block);
    return;
  }
  const subsections = [...new Set(section.blocks.map(block => block.sub))].filter(Boolean);
  hero(section.title, subsections.length ? subsections.length + ' alt bölüm' : '');
  if (section.id === 17) {
    renderGenerator();
    return;
  }
  if (subsections.length) {
    const tabs = element('nav', 'subsections');
    tabs.setAttribute('aria-label', 'Alt bölümler');
    for (const sub of subsections) {
      const chip = button('chip', sub, '', () => {
        const left = tabs.scrollLeft;
        subsection = sub;
        render();
        const newTabs = content.querySelector('.subsections');
        newTabs.scrollLeft = left;
        newTabs.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      });
      chip.setAttribute('aria-pressed', String(sub === subsection));
      tabs.append(chip);
    }
    content.append(tabs);
  }
  const pitfalls = petPitfalls[section.id]?.[subsection];
  if (pitfalls) renderPitfalls(pitfalls);
  for (const block of section.blocks.filter(block => block.sub === subsection)) {
    const region = element('section', 'block');
    if (block.title || block.sub) region.append(element('h2', '', block.title || block.sub));
    if (block.items.length) grid(block.items, region);
    if (block.notes.length) region.append(element('p', 'note', block.notes.join(' ')));
    content.append(region);
  }
  if (section.id === 14) renderMenuOptions();
}

render();
navButtons.get(section.id).scrollIntoView({ block: 'nearest', inline: 'nearest' });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
