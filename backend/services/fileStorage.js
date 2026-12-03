const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const mongoose = require('mongoose');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const getGridFSBucket = () => {
  if (!mongoose.connection || !mongoose.connection.db) {
    throw new Error('MongoDB connection is not initialized for GridFS file storage.');
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'dataset_files',
  });
};

const shouldUseGridFS = () => isServerless || process.env.USE_GRIDFS === 'true';

const saveBufferToGridFS = (buffer, filename, metadata = {}) =>
  new Promise((resolve, reject) => {
    const bucket = getGridFSBucket();
    const uploadStream = bucket.openUploadStream(filename, { metadata });
    const readable = Readable.from(buffer);
    readable
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => resolve(uploadStream.id));
  });

const readBufferFromGridFS = (fileId) =>
  new Promise((resolve, reject) => {
    const bucket = getGridFSBucket();
    const chunks = [];
    const downloadStream = bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));
    downloadStream
      .on('data', (chunk) => chunks.push(chunk))
      .on('error', reject)
      .on('end', () => resolve(Buffer.concat(chunks)));
  });

const deleteFromGridFS = async (fileId) => {
  if (!fileId) return;
  try {
    const bucket = getGridFSBucket();
    await bucket.delete(new mongoose.Types.ObjectId(fileId));
  } catch (err) {
    console.warn('GridFS delete warning:', err.message);
  }
};

/**
 * Read dataset bytes transparently from GridFS or local disk (including bundled sample_data).
 */
const readDatasetBuffer = async (dataset) => {
  if (dataset.storageType === 'gridfs' && dataset.gridfsFileId) {
    return readBufferFromGridFS(dataset.gridfsFileId);
  }

  let filePath = dataset.storageReference;
  if (!fs.existsSync(filePath) && dataset.isSample && dataset.fileName) {
    // Resolve bundled sample_data path reliably across environments
    const bundledPath = path.resolve(__dirname, '..', 'sample_data', dataset.fileName);
    if (fs.existsSync(bundledPath)) {
      filePath = bundledPath;
    }
  }

  if (!fs.existsSync(filePath)) {
    const err = new Error('Dataset file could not be located in storage.');
    err.statusCode = 404;
    throw err;
  }

  return fs.readFileSync(filePath);
};

const deleteDatasetStorage = async (dataset) => {
  if (dataset.storageType === 'gridfs' && dataset.gridfsFileId) {
    await deleteFromGridFS(dataset.gridfsFileId);
    return;
  }
  const sampleRoot = path.resolve(__dirname, '..', 'sample_data');
  const resolved = path.resolve(dataset.storageReference);
  if (!dataset.isSample && !resolved.startsWith(sampleRoot) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
};

module.exports = {
  shouldUseGridFS,
  saveBufferToGridFS,
  readDatasetBuffer,
  deleteDatasetStorage,
};
