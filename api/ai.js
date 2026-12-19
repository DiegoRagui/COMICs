export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta GEMINI_API_KEY en Vercel' });
  }

  try {
    const { action, title, totalPages, imageBase64, mimeType = 'image/jpeg', lang = 'es' } = req.body || {};
    const parts = [];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType,
          data: imageBase64
        }
      });
    }

    let prompt = '';
    if (action === 'translate') {
      prompt = `Analiza esta página de cómic/manga (${title || 'sin título'}). Detecta los globos o recuadros de diálogo y tradúcelos al ${lang}. Responde ÚNICAMENTE con JSON válido con esta forma exacta: {"bubbles":[{"x":0.1,"y":0.1,"w":0.3,"h":0.12,"text":"..."}]}. Las coordenadas x, y, w, h deben ir de 0 a 1 relativas a la imagen.`;
    } else if (action === 'summary') {
      prompt = `Resume en español y en 3 a 5 líneas qué ocurre en esta página del cómic "${title || 'sin título'}".`;
    } else if (action === 'order') {
      prompt = `Indica en español el orden de lectura recomendado para esta página (por ejemplo, izquierda a derecha o manga derecha a izquierda) y el orden de viñetas en 2 a 4 líneas.`;
    } else if (action === 'tags') {
      prompt = `Para el cómic "${title || 'sin título'}" (${totalPages || 0} páginas), sugiere una colección (Manga, Cómics, Especiales o General) y hasta 4 etiquetas cortas. Responde ÚNICAMENTE con JSON válido: {"collection":"General","tags":["..."]}.`;
    } else {
      return res.status(400).json({ error: 'Acción no válida' });
    }

    parts.push({ text: prompt });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'Error en Gemini API'
      });
    }

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    return res.status(200).json({ text });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error interno en /api/ai' });
  }
}
