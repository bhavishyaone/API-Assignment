/**
 * Phase 08 — AI Analyzer Worker (Google Gemini 1.5 Flash — FREE)
 * Generates: summary, aiTitle, action items, decisions, blockers
 */
const { chatModel } = require('../config/gemini');
const Video = require('../models/Video');
const ActionItem = require('../models/ActionItem');
const Decision = require('../models/Decision');
const Blocker = require('../models/Blocker');
const jobQueue = require('./jobQueue');

const SYSTEM_PROMPT = `You are an AI assistant that analyzes meeting and video transcripts.
Extract structured information and return ONLY valid JSON — no markdown fences, no extra text.`;

function buildPrompt(transcriptText) {
  // Truncate to ~30k words for free tier safety
  const words = transcriptText.split(' ');
  const safeText = words.slice(0, 30000).join(' ');

  return `${SYSTEM_PROMPT}

Analyze this transcript and extract the following. Return ONLY a JSON object:

Transcript:
${safeText}

Return this exact JSON structure (all fields required):
{
  "title": "concise video title (max 8 words)",
  "summary": "3-sentence summary of the main discussion",
  "keyPoints": ["key point 1", "key point 2"],
  "actionItems": [
    { "description": "task description", "assignee": "person name or null", "dueDate": "ISO date string or null" }
  ],
  "decisions": ["decision made 1", "decision made 2"],
  "blockers": ["blocker or risk 1"]
}`;
}

exports.analyzeVideo = async ({ videoId, transcriptId, fullText }) => {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('⚠️  GEMINI_API_KEY not set — skipping AI analysis');
    return;
  }

  try {
    console.log(`🤖 Analyzing video ${videoId} with Gemini...`);

    const result = await chatModel.generateContent(buildPrompt(fullText));
    const rawText = result.response.text().trim();

    // Strip markdown fences if Gemini wraps in ```json
    const jsonText = rawText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    const data = JSON.parse(jsonText);

    if (!data.title || !data.summary) {
      throw new Error('Gemini response missing required fields');
    }

    const video = await Video.findById(videoId);
    if (!video) throw new Error(`Video ${videoId} not found`);

    // Update video with AI title + summary
    await Video.findByIdAndUpdate(videoId, {
      aiTitle: data.title,
      summary: data.summary,
    });

    // Persist action items
    if (Array.isArray(data.actionItems) && data.actionItems.length > 0) {
      await ActionItem.insertMany(
        data.actionItems.map((a) => ({
          videoId,
          workspaceId: video.workspaceId,
          assigneeName: a.assignee || null,
          description: a.description,
          dueDate: a.dueDate ? new Date(a.dueDate) : null,
        }))
      );
    }

    // Persist decisions
    if (Array.isArray(data.decisions) && data.decisions.length > 0) {
      await Decision.insertMany(
        data.decisions.map((d) => ({
          videoId,
          workspaceId: video.workspaceId,
          content: d,
        }))
      );
    }

    // Persist blockers
    if (Array.isArray(data.blockers) && data.blockers.length > 0) {
      await Blocker.insertMany(
        data.blockers.map((b) => ({
          videoId,
          workspaceId: video.workspaceId,
          content: b,
        }))
      );
    }

    console.log(`✅ AI analysis complete for ${videoId}`);

    // Queue embeddings (Phase 09 — runs if key is set)
    if (transcriptId) {
      jobQueue.enqueue('embed-video', { videoId, transcriptId });
    }

  } catch (err) {
    console.error(`❌ AI analysis failed for ${videoId}:`, err.message);
  }
};
