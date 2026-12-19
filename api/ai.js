export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta GEMINI_API_KEY en Vercel' });
  }

  try {
    const { action, imageBase64, mimeType = 'image/jpeg', lang = 'es', title = '', totalPages = 0 } = req.body || {};

    let prompt = '';
    const parts = [];

    if (action === 'translate') {
      prompt = `Analiza esta página de cómic/manga. Devuelve ÚNICAMENTE un JSON válido (sin markdown) con este formato:
{"bubbles":[{"text":"traducción natural al español","x":0.1,"y":0.1,"w":0.3,"h":0.12}]}
Reglas:
- Traduce diálogos, citas y textos relevantes (conserva nombres propios como Juri o Juni).
- Ignora logos gigantes de portada o pies de imprenta legales.
- x, y, w, h son porcentajes de 0 a 1 relativos a la imagen.
- Idioma de origen esperado: ${lang}.`;
      if (imageBase64) parts.push({ inlineData: { mimeType, data: imageBase64 } });
      parts.push({ text: prompt });
    } else if (action === 'summary') {
      prompt = `Explica en 3-5 líneas en español qué pasa o qué muestra esta página del cómic "${title}". Si hay contexto o referencias de personajes, menciónalo brevemente sin spoilers innecesarios.`;
      if (imageBase64) parts.push({ inlineData: { mimeType, data: imageBase64 } });
      parts.push({ text: prompt });
    } else if (action === 'order') {
      prompt = `Indica en español el orden de lectura recomendado para esta página (por ejemplo: cita arriba, viñetas de izquierda a derecha o derecha a izquierda si es manga). Sé breve y claro.`;
      if (imageBase64) parts.push({ inlineData: { mimeType, data: imageBase64 } });
      parts.push({ text: prompt });
    } else if (action === 'tags') {
      prompt = `Sugiere en JSON válido (sin markdown): {"collection":"Manga|Cómics|Especiales|General","tags":["etiqueta1","etiqueta2"]} para el título "${title}" con ${totalPages} páginas.`;
      parts.push({ text: prompt });
    } else {
      return res.status(400).json({ error: 'Acción no válida' });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: action === 'translate' ? 0.2 : 0.4
        }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || 'Error en Gemini API' });
    }

    const rawText = (data?.candidates?.[0]?.content?.parts || [])
      .map(p => p.text || '')
      .join('\n')
      .trim();

    return res.status(200).json({ text: rawText });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error interno' });
  }
}
