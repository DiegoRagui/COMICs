export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta GEMINI_API_KEY en Vercel' });
  }

  try {
    const { action, title, totalPages, imageBase64, mimeType = 'image/jpeg', lang = 'es', sourceLang = 'auto' } = req.body || {};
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
      prompt = `Analiza esta página de cómic/manga (${title || 'sin título'}), cuyo idioma original es ${sourceLang} (incluye francés, inglés o japonés). Detecta CADA globo o recuadro de diálogo por separado y tradúcelos al ${lang} de forma natural. Responde ÚNICAMENTE con JSON válido con esta forma exacta: {"bubbles":[{"x":0.1,"y":0.1,"w":0.28,"h":0.1,"text":"..."}]}. No fusiones globos de distintas columnas ni hagas barras horizontales largas; usa coordenadas x, y, w, h de 0 a 1 relativas a la imagen.`;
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
        contents: [{ role: 'user', parts }],
        generationConfig: action === 'translate'
          ? { responseMimeType: 'application/json', temperature: 0.2 }
          : { temperature: 0.4 }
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
