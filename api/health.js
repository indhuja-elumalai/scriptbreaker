/** Vercel serverless function: GET /api/health */
export default function handler(req, res) {
  res.status(200).json({ status: 'ok', ai: Boolean(process.env.GEMINI_API_KEY) });
}
