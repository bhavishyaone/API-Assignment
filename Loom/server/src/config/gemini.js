const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// gemini-flash-latest confirmed working with this API key (free tier)
const chatModel = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });
// gemini-embedding-001 confirmed available (text-embedding-004 is 404 for this key)
const embeddingModel = genAI.getGenerativeModel({ model: 'gemini-embedding-001' });

module.exports = { genAI, chatModel, embeddingModel };
