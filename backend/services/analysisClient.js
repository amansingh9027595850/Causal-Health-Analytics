const axios = require('axios');

const getBaseUrl = () => process.env.ANALYSIS_SERVICE_URL || 'http://127.0.0.1:8000';

const analysisClient = axios.create({
  timeout: 120000,
});

const isRemoteAnalysisService = () => {
  const url = getBaseUrl();
  return !url.includes('127.0.0.1') && !url.includes('localhost');
};

const extractServiceError = (err) => {
  if (err.response && err.response.data) {
    const detail = err.response.data.detail || err.response.data.message;
    if (detail) {
      const error = new Error(detail);
      error.statusCode = err.response.status >= 400 && err.response.status < 500 ? err.response.status : 502;
      return error;
    }
  }
  const error = new Error(
    `Statistical analysis microservice is unavailable (${getBaseUrl()}). Ensure the Python analysis-service is running and ANALYSIS_SERVICE_URL is configured.`
  );
  error.statusCode = 503;
  return error;
};

const profileDatasetRemote = async ({ filePath = null, fileType, fileContentBase64 = null }) => {
  try {
    const res = await analysisClient.post(`${getBaseUrl()}/profile`, {
      filePath,
      fileType,
      fileContentBase64,
    });
    return res.data.profile;
  } catch (err) {
    throw extractServiceError(err);
  }
};

const runCausalAnalysisRemote = async (payload) => {
  try {
    const res = await analysisClient.post(`${getBaseUrl()}/analyze`, payload);
    return res.data.results;
  } catch (err) {
    throw extractServiceError(err);
  }
};

const fetchReportBuffer = async (format, analysisPayload) => {
  try {
    const endpoint = format === 'pdf' ? '/report/pdf' : '/report/csv';
    const res = await analysisClient.post(
      `${getBaseUrl()}${endpoint}`,
      { analysis: analysisPayload },
      { responseType: 'arraybuffer' }
    );
    return Buffer.from(res.data);
  } catch (err) {
    throw extractServiceError(err);
  }
};

const checkAnalysisHealth = async () => {
  try {
    const res = await analysisClient.get(`${getBaseUrl()}/health`, { timeout: 3000 });
    return res.data;
  } catch {
    return null;
  }
};

module.exports = {
  profileDatasetRemote,
  runCausalAnalysisRemote,
  fetchReportBuffer,
  checkAnalysisHealth,
  isRemoteAnalysisService,
};
