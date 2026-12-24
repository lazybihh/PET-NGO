// The public page and its admin preview share the same selection rules.
// Stored IDs remain untouched when a record becomes unavailable.
export function selectHomeRecords(records, selection, limit, autoFilter = () => true) {
  if (selection.automatic) return records.filter(autoFilter).slice(0, limit);
  const byId = new Map(records.map(record => [record.id, record]));
  return selection.ids.map(id => byId.get(id)).filter(Boolean).slice(0, limit);
}

export function selectHomeAnimals(records, selection) {
  return selectHomeRecords(records.filter(animal => animal.status === 'available' && animal.published !== false && !animal.archived), selection, 4, animal => animal.featured);
}

export function selectHomeGallery(records, home, animals, resolveImage = value => value) {
  const selection = home.featured.gallery;
  const usable = records.filter(item => item.src && item.published !== false && !item.archived);
  if (!selection.automatic) return selectHomeRecords(usable, selection, 5);
  // Exclude images already used by the above sections and alternate categories.
  const used = new Set([
    ...(home.banners || []).map(b => b.file),
    home.homepage.adoptionImage,
    home.work.animalPanelImage ?? '/images/home/animal-welfare-panel.jpg',
    home.work.humanPanelImage ?? '/images/home/human-welfare-panel.jpg',
    ...animals.map(animal => animal.images?.[0]),
  ].filter(Boolean).map(resolveImage));
  const groups = new Map();
  const seen = new Set(used);
  for (const item of usable) {
    const url = resolveImage(item.src);
    if (seen.has(url)) continue;
    seen.add(url);
    const key = item.categoryId || item.category || 'other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const lists = [...groups.values()];
  const selected = [];
  for (let i = 0; lists.some(list => i < list.length) && selected.length < 5; i++) {
    for (const list of lists) {
      if (list[i]) selected.push(list[i]);
      if (selected.length === 5) break;
    }
  }
  return selected;
}
