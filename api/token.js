// Vercel Serverless Function: membuat token Ably untuk satu ruang.
// API key TIDAK pernah dikirim ke browser; browser hanya menerima token berumur pendek
// yang hanya boleh dipakai di channel ruang yang diminta.
const Ably = require('ably');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.ABLY_API_KEY;
  if (!key) return res.status(500).json({ error: 'ABLY_API_KEY belum diatur di Vercel.' });
  try {
    const room = String(req.query.room || 'LAB').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8) || 'LAB';
    const cid = String(req.query.cid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (!cid) return res.status(400).json({ error: 'cid wajib diisi.' });
    const rest = new Ably.Rest({ key });
    const tokenRequest = await rest.auth.createTokenRequest({
      clientId: cid,
      ttl: 60 * 60 * 1000,
      capability: JSON.stringify({ ['sketsa:' + room]: ['publish', 'subscribe', 'presence'] })
    });
    res.status(200).json(tokenRequest);
  } catch (e) {
    res.status(500).json({ error: 'Gagal membuat token: ' + (e && e.message) });
  }
};
