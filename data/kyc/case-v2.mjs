// Upgrade version 1 without inferring OCR confidence or provider check results.
const idDocuments = new Set([
  'passport',
  'identityCard',
  'identityCardReverse',
  'driverLicense',
  'taxCard',
]);

const ocrTitles = new Map(
  Object.entries({
    surname: 'Surname',
    givenNames: 'Given name(s)',
    documentNumber: 'Document number',
    dateOfBirth: 'Date of birth',
    expiryDate: 'Date of expiry',
    mrz: 'MRZ Strings',
  }),
);

function upgradeMaterial(material) {
  const fields = {};

  const entries = [];

  for (const [key, value] of Object.entries(material.fields)) {
    if (idDocuments.has(material.type) && ocrTitles.has(key)) {
      entries.push({
        title: ocrTitles.get(key),
        value: key === 'mrz' && Array.isArray(value) ? value.join('\n') : value,
      });
    } else if (key === 'dateOfBirth') {
      fields.person = { birthDate: value };
    } else if (key === 'holderName') {
      fields.fullName = value;
    } else {
      fields[key] = value;
    }
  }

  const result = { ...material, fields };

  if (entries.length) result.ocr = { fields: entries };

  return result;
}

export function asCaseV2(record) {
  if (record.schemaVersion === 2) return record;

  if (record.schemaVersion !== 1) throw new Error('Unsupported KYC case schema version');

  return { ...record, schemaVersion: 2, materials: record.materials.map(upgradeMaterial) };
}
