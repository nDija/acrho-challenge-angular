export const PRACTICAL_SECTION_LABELS: Record<string, string> = {
  courseSummary: 'La course en quelques mots',
  directions: 'Pour arriver à bon port',
  parking: 'Parking',
  registration: 'Inscriptions',
  changingRoomsAndShowers: 'Vestiaires et douches',
  departureLocation: 'Départ',
  arrivalLocation: 'Arrivée',
  prizeGiving: 'Remise des prix',
  additionalInformation: 'Informations supplémentaires',
  contact: 'Contact',
  refreshments: 'Ravitaillements',
  otherSections: 'Autres informations',
};

export function formatPracticalValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(formatPracticalValue).filter(Boolean).join('\n');
  if (!value || typeof value !== 'object') return '';

  const { introduction, items, description, title, content, ...other } = value as Record<string, unknown>;
  const lines = [
    formatPracticalValue(introduction),
    ...(Array.isArray(items) ? items.map(item => `• ${formatPracticalValue(item)}`) : []),
    formatPracticalValue(description),
    [title, content].map(formatPracticalValue).filter(Boolean).join(' : '),
  ];
  for (const [key, item] of Object.entries(other)) {
    const label = key.replaceAll(/([A-Z])/g, ' $1').replace(/^./, first => first.toUpperCase());
    lines.push(`${label} : ${formatPracticalValue(item)}`);
  }
  return lines.filter(Boolean).join('\n');
}
