'use strict';

function foldPetText(text) {
  return text.toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '')
    .replaceAll('ı', 'i').replace(/[‐‑‒–—−]/g, '-');
}

function petSearchTerms(text) {
  return foldPetText(text).trim().split(/\s+/).filter(Boolean);
}

function guideSourceLink(id) {
  return './rehber.html#' + id;
}

function guidePdfLink(page) {
  return './rehber-kaynak.pdf#page=' + page;
}

const petGuideEntries = petGuide.flatMap(group => group.chapters.flatMap(chapter => {
  let topic = chapter.title;
  const items = [];
  for (const block of chapter.blocks) {
    if (block.type === 'heading') {
      topic = block.text;
      continue;
    }

    const context = topic === chapter.title ? topic : chapter.title + ' › ' + topic;
    const entries = block.type === 'table'
      ? block.rows.map(([label, text], index) => ({
          id: block.id + '-' + (index + 1), label, text, description: block.columns[1]
        }))
      : [{
          id: block.id,
          label: block.label ?? (block.type === 'reference' ? block.text : topic),
          text: block.type === 'figure' ? [block.caption, ...block.lines].join(' · ') : block.url ?? block.text,
          description: block.type === 'pearl' ? 'İnci' : ''
        }];
    for (const entry of entries) {
      items.push({
        ...entry, context, page: block.page, type: block.type,
        searchText: foldPetText(['İnciler ve Tuzaklar', group.title, context, entry.label, entry.text, entry.description].join(' '))
      });
    }
  }
  return items;
}));

const petGuideEntryById = new Map(petGuideEntries.map(entry => [entry.id, entry]));

function regionalGuideReferences(reference) {
  const [label, ...ids] = Array.isArray(reference) ? reference : ['', reference];
  return { label, sources: ids.map(id => petGuideEntryById.get(id)) };
}

const petGuideAliases = new Map();
for (const section of library.sections) {
  for (const [subsection, tracers] of Object.entries(petPitfalls[section.id] ?? {})) {
    for (const [tracer, references] of Object.entries(tracers)) {
      for (const reference of references) {
        const {label, sources} = regionalGuideReferences(reference);
        const alias = foldPetText([section.title, subsection, tracer, label].join(' '));
        for (const { id } of sources) {
          petGuideAliases.set(id, (petGuideAliases.get(id) ?? '') + ' ' + alias);
        }
      }
    }
  }
}

function matchingGuideEntries(terms) {
  return petGuideEntries.filter(entry => {
    const text = entry.searchText + ' ' + (petGuideAliases.get(entry.id) ?? '');
    return terms.every(term => text.includes(term));
  });
}
