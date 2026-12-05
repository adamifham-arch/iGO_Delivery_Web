// Admin sessions may still have the full package list when switching or refreshing.
// The linked Partner Workspace must never render or edit a different partner's row.
export function packagesForWorkspace(rows, workspace, role, linkedPartnerId) {
  if (workspace !== 'Partner' || role !== 'admin') return rows;
  if (!linkedPartnerId) return [];
  return rows.filter((row) => row.partnerId === linkedPartnerId);
}
