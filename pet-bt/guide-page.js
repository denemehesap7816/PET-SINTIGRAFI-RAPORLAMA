'use strict';

const toc = document.querySelector('#guide-toc');
const guideContent = document.querySelector('#guide-content');
const guideSearch = document.querySelector('#guide-search');
const reading = document.querySelector('#guide-reading');
const results = document.querySelector('#guide-results');
const resultList = document.querySelector('#guide-result-list');

function guideElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function guideAnchor(text, href, className) {
  const link = guideElement('a', text, className);
  link.href = href;
  return link;
}

function pdfPageLink(page) {
  const link = guideAnchor('PDF s. ' + page, guidePdfLink(page), 'guide-page-link');
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

function guideTable(block, topic) {
  const table = guideElement('table');
  const caption = table.createCaption();
  caption.className = 'visually-hidden';
  caption.textContent = topic;
  const heading = table.createTHead().insertRow();
  for (const column of block.columns) {
    const cell = guideElement('th', column);
    cell.scope = 'col';
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const [index, [label, text]] of block.rows.entries()) {
    const row = body.insertRow();
    const cell = guideElement('th', label);
    cell.scope = 'row';
    row.id = block.id + '-' + (index + 1);
    row.append(cell, guideElement('td', text));
  }
  const wrapper = guideElement('div', '', 'guide-table');
  wrapper.append(table, pdfPageLink(block.page));
  return wrapper;
}

function guideFigure(block) {
  const figure = guideElement('figure', '', 'guide-figure');
  const link = guideAnchor('', guidePdfLink(block.page));
  link.target = '_blank';
  link.rel = 'noopener';
  link.setAttribute('aria-label', block.label + ' şemasını kaynak PDF’de aç');
  const image = guideElement('img');
  image.src = './' + block.image;
  image.alt = block.label;
  image.width = block.width;
  image.height = block.height;
  image.loading = 'lazy';
  const list = guideElement('ol');
  list.append(...block.lines.map(line => guideElement('li', line)));
  link.append(image);
  figure.append(link, guideElement('figcaption', block.caption), list, pdfPageLink(block.page));
  return figure;
}

function appendChapterBlocks(container, chapter) {
  let topic = chapter.title;
  let list;
  let listType;
  for (const block of chapter.blocks) {
    if (block.type === 'bullet' || block.type === 'check') {
      if (listType !== block.type) {
        listType = block.type;
        list = guideElement('ul', '', block.type === 'check' ? 'guide-checklist' : 'guide-list');
        container.append(list);
      }
      const numberedPearl = /^\d{2}\. /.test(block.text);
      const row = guideElement('li', block.type === 'bullet' && !numberedPearl ? block.text : '');
      row.id = block.id;
      if (block.type === 'check') {
        const label = guideElement('label');
        const input = guideElement('input');
        input.type = 'checkbox';
        label.append(input, guideElement('span', block.text));
        row.append(label);
      } else if (numberedPearl) {
        const [number, text] = [block.text.slice(0, 2), block.text.slice(4)];
        row.className = 'guide-numbered-pearl';
        row.append(guideElement('strong', number), guideElement('span', text));
      }
      list.append(row);
      continue;
    }
    listType = '';
    let node;
    if (block.type === 'table') {
      node = guideTable(block, topic);
    } else if (block.type === 'figure') {
      node = guideFigure(block);
    } else if (block.type === 'heading') {
      topic = block.text;
      node = guideElement('h3', topic);
    } else if (block.type === 'reference') {
      node = guideElement('p', '', 'guide-reference');
      const link = guideAnchor(block.text, block.url);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      node.append(link);
    } else if (block.type === 'pearl') {
      node = guideElement('aside', '', 'guide-note guide-pearl');
      node.append(guideElement('strong', 'İnci'), guideElement('p', block.text), pdfPageLink(block.page));
    } else {
      node = guideElement('p', block.text);
    }
    node.id = block.id;
    container.append(node);
  }
}

function renderGuide() {
  for (const group of petGuide) {
    const tocGroup = guideElement('details', '', 'guide-toc-group');
    const tocItems = guideElement('ul');
    const section = guideElement('section', '', 'guide-group');
    section.append(guideElement('h2', group.title, 'guide-group-title'));

    for (const chapter of group.chapters) {
      const fragment = 'bolum-' + chapter.id;
      const row = guideElement('li');
      row.append(guideAnchor(chapter.title, '#' + fragment));
      tocItems.append(row);

      const article = guideElement('details', '', 'guide-chapter');
      article.id = fragment;
      const summary = guideElement('summary');
      summary.append(guideElement('h3', chapter.title), guideElement('span', 'PDF s. ' + chapter.page));
      const body = guideElement('div', '', 'guide-chapter-body');
      appendChapterBlocks(body, chapter);
      article.append(summary, body);
      section.append(article);
    }

    tocGroup.append(guideElement('summary', group.title), tocItems);
    toc.append(tocGroup);
    guideContent.append(section);
  }
}

function searchGuide() {
  const terms = petSearchTerms(guideSearch.value);
  reading.hidden = terms.length > 0;
  results.hidden = !terms.length;
  resultList.replaceChildren();
  if (!terms.length) return;

  const matches = matchingGuideEntries(terms);
  document.querySelector('#guide-result-count').textContent = matches.length
    ? matches.length + ' kayıt'
    : 'Aramanıza uygun rehber kaydı bulunamadı.';
  for (const entry of matches) {
    const row = guideElement('li');
    const page = pdfPageLink(entry.page);
    const link = guideAnchor(entry.label, '#' + entry.id);
    row.append(guideElement('p', entry.context, 'guide-result-context'), link, guideElement('p', entry.text), page);
    resultList.append(row);
  }
}

function openGuideAnchor(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (guideSearch.value) {
    guideSearch.value = '';
    searchGuide();
    const url = new URL(location.href);
    url.searchParams.delete('ara');
    history.replaceState(null, '', url);
  }
  const chapter = target.closest('.guide-chapter');
  if (chapter) chapter.open = true;
  requestAnimationFrame(() => {
    target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'start'});
  });
}

renderGuide();
guideSearch.value = new URLSearchParams(location.search).get('ara') ?? '';
searchGuide();
guideSearch.addEventListener('input', searchGuide);
window.addEventListener('hashchange', () => openGuideAnchor(location.hash.slice(1)));
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash) openGuideAnchor(link.hash.slice(1));
});
if (location.hash) openGuideAnchor(location.hash.slice(1));

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
