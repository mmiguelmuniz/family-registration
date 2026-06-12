const { onRequest } = require('firebase-functions/v2/https');
const fetch = require('node-fetch');

const APPS_SCRIPT_URL = 'https://script.google.com/a/macros/ear.com.br/s/AKfycbw9wCtsG-uKAeJqcPoxlDCWDCegsxz2s_yUEiMzuR_Kuk96yxxU2lf02N8kEtYkESDdSQ/exec';

exports.proxy = onRequest(
  { region: 'us-central1', minInstances: 1, maxInstances: 10, timeoutSeconds: 120, cors: true },
  async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') { res.status(204).end(); return; }

    try {
      let url, options;

      if (req.method === 'POST') {
        // Chunk upload — converte para GET com params pequenos
        const body   = req.body || {};
        const action = body.action || 'uploadChunk';
        // Re-encode o body como base64 para passar via query string
        const dados  = Buffer.from(JSON.stringify(body)).toString('base64');
        const qs     = new URLSearchParams({ action, dados }).toString();
        url          = `${APPS_SCRIPT_URL}?${qs}`;
        options      = { method: 'GET', redirect: 'follow' };
      } else {
        const qs = new URLSearchParams(req.query).toString();
        url      = qs ? `${APPS_SCRIPT_URL}?${qs}` : APPS_SCRIPT_URL;
        options  = { method: 'GET', redirect: 'follow' };
      }

      const response = await fetch(url, options);
      const text     = await response.text();

      // Verifica se recebeu HTML (erro do Apps Script)
      if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
        console.error('Apps Script retornou HTML:', text.slice(0, 200));
        res.status(200).json({ erro: 'Apps Script retornou HTML — verifique as permissões da implantação' });
        return;
      }

      res.setHeader('Content-Type', 'application/json');
      res.status(200).send(text);

    } catch (err) {
      console.error('Proxy error:', err);
      res.status(500).json({ erro: 'Proxy error: ' + err.message });
    }
  }
);