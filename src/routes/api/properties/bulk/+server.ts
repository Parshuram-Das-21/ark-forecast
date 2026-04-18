import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { propertiesService } from '$lib/server/services/propertiesService';

const payloadSchema = z.object({
  csvText: z.string().min(1)
});

const numericColumns = new Set([
  'areasqft',
  'valuation',
  'yearbuilt'
]);

const csvToRows = (input: string) => {
  const rows: string[][] = [];
  let current = '';
  let row: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    const next = input[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(current);
      current = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i += 1;
      row.push(current);
      current = '';
      if (row.some((cell) => cell.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      continue;
    }

    current += char;
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    if (row.some((cell) => cell.trim() !== '')) {
      rows.push(row);
    }
  }

  return rows;
};

const normalizeKey = (value: string) => value.replace(/[\s_]+/g, '').toLowerCase();
const optionalString = (value: string | undefined) => {
  const next = value?.trim() ?? '';
  return next === '' ? null : next;
};
const optionalNumber = (value: string | undefined) => {
  const next = value?.trim() ?? '';
  if (next === '') return null;
  const parsed = Number(next.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : NaN;
};

export const POST = async (event) => {
  const session = requireSession(event);
  const body = await event.request.json();
  const parsed = payloadSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid CSV payload.');
  }

  const rows = csvToRows(parsed.data.csvText);
  if (rows.length < 2) {
    throw error(400, 'CSV file must include a header row and at least one property row.');
  }

  const [headerRow, ...dataRows] = rows;
  const headerMap = headerRow.map((cell) => normalizeKey(cell));
  const requiredColumns = ['name', 'street1', 'city', 'state'];
  const missingColumns = requiredColumns.filter((column) => !headerMap.includes(column));

  if (missingColumns.length > 0) {
    throw error(400, `Missing required CSV columns: ${missingColumns.join(', ')}`);
  }

  const validationErrors: Array<{ row: number; message: string }> = [];
  const validInputs = dataRows.flatMap((row, index) => {
    const rowNumber = index + 2;
    const record = Object.fromEntries(headerMap.map((key, cellIndex) => [key, row[cellIndex] ?? '']));

    for (const column of numericColumns) {
      if (record[column] && Number.isNaN(optionalNumber(record[column]))) {
        validationErrors.push({ row: rowNumber, message: `${column} must be a valid number.` });
        return [];
      }
    }

    const name = record.name?.trim() ?? '';
    const street1 = record.street1?.trim() ?? '';
    const city = record.city?.trim() ?? '';
    const state = record.state?.trim() ?? '';
    const country = record.country?.trim() || 'United States';

    if (!name || !street1 || !city || !state) {
      validationErrors.push({
        row: rowNumber,
        message: 'Name, Street 1, City, and State are required.'
      });
      return [];
    }

    return [
      {
        rowNumber,
        input: {
          name,
          street1,
          street2: optionalString(record.street2),
          city,
          state,
          country,
          propertyType: optionalString(record.propertytype),
          propertySubtype: optionalString(record.propertysubtype),
          areaSqFt: optionalNumber(record.areasqft),
          valuation: optionalNumber(record.valuation),
          yearBuilt: optionalNumber(record.yearbuilt),
          notes: optionalString(record.notes),
          advancedDetails: {
            fips: optionalString(record.fips),
            lotSize: optionalString(record.lotsize),
            buildingArea: optionalString(record.buildingarea),
            assessedLandValue: optionalString(record.assessedlandvalue),
            assessedImprovementValue: optionalString(record.assessedimprovementvalue),
            totalAssessedValue: optionalString(record.totalassessedvalue),
            totalMarketValue: optionalString(record.totalmarketvalue),
            marketValueLand: optionalString(record.marketvalueland),
            marketValueImprovement: optionalString(record.marketvalueimprovement),
            standardizedLandUseCode: optionalString(record.standardizedlandusecode),
            netRentableArea: optionalString(record.netrentablearea),
            accountAddress: optionalString(record.accountaddress),
            accountNumber: optionalString(record.accountnumber),
            accParcelStateCounty: optionalString(record.accparcelstatecounty),
            legalBriefDescription: optionalString(record.legalbriefdescription),
            legalBriefFullDescription: optionalString(record.legalbrieffulldescription)
          }
        }
      }
    ];
  });

  if (validInputs.length === 0) {
    throw error(400, validationErrors[0]?.message ?? 'No valid property rows found in CSV.');
  }

  const result = await propertiesService.bulkCreate(
    validInputs.map((entry) => entry.input),
    {
      customerId: session.customerId,
      userId: session.userId
    }
  );

  return json({
    ok: true,
    createdCount: result.created.length,
    errorCount: validationErrors.length + result.errors.length,
    validationErrors,
    serviceErrors: result.errors.map((entry) => ({
      row: validInputs[entry.index]?.rowNumber ?? entry.index + 2,
      message: entry.message
    }))
  });
};
