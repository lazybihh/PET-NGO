export function formatMediaDate(value) {
  if (!value) return '';
  const date = new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date);
}

// Resolve selected records in the editor's order using only public API results.
// Category renames/deletions cannot affect a record's stable ID.
export function selectRelatedRecords(records, recordIds = []) {
  const byId = new Map(records.map(record => [record.id, record]));
  return recordIds.map(id => byId.get(id)).filter(Boolean);
}
