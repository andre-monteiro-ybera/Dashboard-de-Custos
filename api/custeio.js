// ============================================================
// /api/custeio.js — proxy do webhook de custeio
//
// Por que existe: o token do n8n não pode viver no HTML. Qualquer
// pessoa com o link do painel veria o token no código-fonte e
// poderia chamar o webhook direto. Aqui o token fica em variável
// de ambiente da Vercel, no servidor, e nunca chega ao navegador.
//
// Efeito colateral bem-vindo: o painel passa a chamar a própria
// origem (/api/custeio), então não existe CORS para resolver.
//
// Onde colocar: na raiz do projeto Vercel, em  api/custeio.js
//
// Variáveis de ambiente (Vercel → Settings → Environment Variables):
//   N8N_CUSTEIO_URL    = https://n8n-homolog.yberaclub.com/webhook/...
//   N8N_CUSTEIO_TOKEN  = o valor do header configurado no n8n
//   N8N_CUSTEIO_HEADER = nome do header (opcional, padrão Authorization)
// ============================================================

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ erro: 'Método não permitido' });
  }

  const url    = process.env.N8N_CUSTEIO_URL;
  const token  = process.env.N8N_CUSTEIO_TOKEN;
  const header = process.env.N8N_CUSTEIO_HEADER || 'Authorization';

  if (!url || !token) {
    return res.status(500).json({
      erro: 'Configuração ausente',
      detalhe: 'Defina N8N_CUSTEIO_URL e N8N_CUSTEIO_TOKEN nas variáveis de ambiente da Vercel.',
    });
  }

  try {
    // O webhook lê 3 abas do Sheets e monta o payload — pode levar
    // alguns segundos. 25s cobre com folga e ainda respeita o limite
    // de execução da função na Vercel.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);

    const r = await fetch(url, {
      headers: { [header]: token, 'Accept': 'application/json' },
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    if (!r.ok) {
      const corpo = await r.text().catch(() => '');
      return res.status(502).json({
        erro: 'O n8n respondeu ' + r.status,
        detalhe: corpo.slice(0, 400),
      });
    }

    const dados = await r.json();

    // Sanidade mínima antes de repassar: payload truncado ou de outro
    // endpoint não deve chegar ao painel parecendo válido.
    if (!dados || !dados.meta || !Array.isArray(dados.ini)) {
      return res.status(502).json({ erro: 'Payload em formato inesperado' });
    }

    // Cache curto: recarregar a página várias vezes seguidas não
    // dispara leitura nova do Sheets. O pipeline roda uma vez por dia,
    // então 5 min de defasagem é irrelevante.
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=3600');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json(dados);

  } catch (e) {
    const timeout = e && e.name === 'AbortError';
    return res.status(timeout ? 504 : 500).json({
      erro: timeout ? 'O n8n não respondeu em 25s' : 'Falha ao consultar o n8n',
      detalhe: String(e && e.message ? e.message : e),
    });
  }
}
