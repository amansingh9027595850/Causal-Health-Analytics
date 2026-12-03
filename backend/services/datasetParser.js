const fs = require('fs');
const XLSX = require('xlsx');

const readDatasetRowsFromBuffer = (buffer) => {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    return { columns: [], rows: [] };
  }
  const sheet = workbook.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: null });
  const columns = rows.length > 0 ? Object.keys(rows[0]).map((c) => String(c).trim()) : [];

  return { columns, rows };
};

/**
 * Parse a CSV or Excel dataset file into an array of row objects for previews and filtering.
 */
const readDatasetRows = (filePath) => {
  if (!fs.existsSync(filePath)) {
    const err = new Error('Dataset file could not be located in storage.');
    err.statusCode = 404;
    throw err;
  }
  return readDatasetRowsFromBuffer(fs.readFileSync(filePath));
};

const computeBasicProfileFromBuffer = (buffer) => {
  const { columns, rows } = readDatasetRowsFromBuffer(buffer);
  const recordCount = rows.length;
  let totalMissingCells = 0;

  const columnProfiles = columns.map((col) => {
    const vals = rows.map((r) => r[col]);
    const nonNull = vals.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    const missingCount = recordCount - nonNull.length;
    totalMissingCells += missingCount;

    const numericVals = nonNull.map(Number).filter((n) => !Number.isNaN(n));
    const isNumeric = numericVals.length === nonNull.length && nonNull.length > 0;
    const uniqueCount = new Set(nonNull.map(String)).size;

    let inferredType = 'categorical';
    if (nonNull.length === 0) {
      inferredType = 'empty';
    } else if (isNumeric) {
      const uniqSet = new Set(numericVals);
      if (uniqSet.size <= 2 && [...uniqSet].every((v) => v === 0 || v === 1)) {
        inferredType = 'binary';
      } else {
        inferredType = 'numeric';
      }
    } else if (uniqueCount === 2) {
      inferredType = 'binary_categorical';
    }

    const meta = {
      name: col,
      dtype: isNumeric ? 'number' : 'string',
      inferredType,
      missingCount,
      missingPct: recordCount > 0 ? Number(((missingCount / recordCount) * 100).toFixed(2)) : 0,
      uniqueCount,
    };

    if (isNumeric && numericVals.length > 0) {
      const sorted = [...numericVals].sort((a, b) => a - b);
      const mean = numericVals.reduce((a, b) => a + b, 0) / numericVals.length;
      const variance =
        numericVals.length > 1
          ? numericVals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (numericVals.length - 1)
          : 0;
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      meta.stats = {
        mean: Number(mean.toFixed(4)),
        std: Number(Math.sqrt(variance).toFixed(4)),
        min: Number(sorted[0].toFixed(4)),
        median: Number(median.toFixed(4)),
        max: Number(sorted[sorted.length - 1].toFixed(4)),
      };
    }

    return meta;
  });

  const totalCells = Math.max(recordCount * columns.length, 1);
  return {
    recordCount,
    columnCount: columns.length,
    columnNames: columns,
    totalMissingCells,
    completenessPct: Number(((1 - totalMissingCells / totalCells) * 100).toFixed(2)),
    columns: columnProfiles,
  };
};

const computeBasicProfileInNode = (filePath) => {
  if (!fs.existsSync(filePath)) {
    const err = new Error('Dataset file could not be located in storage.');
    err.statusCode = 404;
    throw err;
  }
  return computeBasicProfileFromBuffer(fs.readFileSync(filePath));
};

module.exports = {
  readDatasetRows,
  readDatasetRowsFromBuffer,
  computeBasicProfileInNode,
  computeBasicProfileFromBuffer,
};
