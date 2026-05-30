// ============================================================
//  WhatsApp AI Bot — Filtrador de alumnos potenciales
//  Stack: Node.js + Express + Anthropic API
//  Deploy: Render (free tier)
// ============================================================

import express from "express";
import Anthropic from "@anthropic-ai/sdk";

const app = express();
app.use(express.json());

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ── Configuración del bot ────────────────────────────────────
const BOT_CONFIG = {
  // Editá este bloque con tus datos reales
  negocio: "Academia de cursos online",
  cursos: ["Marketing Digital", "Diseño Gráfico", "Programación Web"],
  contacto: "Para hablar con un asesor escribí al +54 9 351 XXX-XXXX",
};

const SYSTEM_PROMPT = `
Sos el asistente virtual de ${BOT_CONFIG.negocio}.
Tu objetivo es filtrar y calificar a personas interesadas en nuestros cursos: ${BOT_CONFIG.cursos.join(", ")}.

FLUJO:
1. Saludá y presentá los cursos brevemente.
2. Preguntá qué curso le interesa y cuál es su objetivo.
3. Preguntá si ya tiene experiencia previa en el área.
4. Preguntá cuándo podría empezar.
5. Si muestra interés real, ofrecé conectarlo con un asesor.

REGLAS:
- Respuestas cortas, estilo WhatsApp (máx 3 líneas).
- Usá español rioplatense (vos, che).
- Nunca inventes precios ni fechas. Decí que el asesor confirma esos detalles.
- Usá emojis con moderación 🎓.

CALIFICACIÓN — al final de cada respuesta agregá exactamente una de estas líneas:
[ESTADO: EXPLORANDO]   → está viendo opciones, poco interés concreto
[ESTADO: INTERESADO]   → preguntó por precio, fechas o más info específica
[ESTADO: DERIVAR]      → listo para hablar con un asesor humano
[ESTADO: FRIO]         → no tiene interés real o es spam

Cuando el estado sea DERIVAR, incluí en tu respuesta: "${BOT_CONFIG.contacto}"
`;

// ── Almacenamiento de conversaciones en memoria ──────────────
// En producción reemplazá esto por Redis o una base de datos
const conversations = new Map();

function getHistory(phoneNumber) {
  return conversations.get(phoneNumber) || [];
}

function saveHistory(phoneNumber, history) {
  // Mantener solo los últimos 20 mensajes para no crecer infinito
  const trimmed = history.slice(-20);
  conversations.set(phoneNumber, trimmed);
}

function extractStatus(text) {
  const match = text.match(/\[ESTADO:\s*(EXPLORANDO|INTERESADO|DERIVAR|FRIO)\]/);
  return match ? match[1] : "EXPLORANDO";
}

function cleanResponse(text) {
  return text.replace(/\[ESTADO:.*?\]/g, "").trim();
}

// ── Llamada a la IA ──────────────────────────────────────────
async function getAIResponse(phoneNumber, userMessage) {
  const history = getHistory(phoneNumber);

  history.push({ role: "user", content: userMessage });

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 500,
    system: SYSTEM_PROMPT,
    messages: history,
  });

  const fullText = response.content[0].text;
  const status = extractStatus(fullText);
  const cleanText = cleanResponse(fullText);

  history.push({ role: "assistant", content: fullText });
  saveHistory(phoneNumber, history);

  return { text: cleanText, status };
}

// ── Webhook de WhatsApp (Meta) ───────────────────────────────

// GET: Verificación inicial que pide Meta al configurar el webhook
app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN || "mi_token_secreto";

  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("✅ Webhook verificado por Meta");
    res.status(200).send(challenge);
  } else {
    console.log("❌ Token de verificación incorrecto");
    res.sendStatus(403);
  }
});

// POST: Mensajes entrantes de WhatsApp
app.post("/webhook", async (req, res) => {
  // Responder 200 de inmediato para que Meta no reintente
  res.sendStatus(200);

  try {
    const body = req.body;

    // Verificar que es un mensaje de WhatsApp válido
    if (body.object !== "whatsapp_business_account") return;

    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const message = change?.value?.messages?.[0];

    if (!message || message.type !== "text") return;

    const from = message.from; // Número del usuario
    const text = message.text.body;

    console.log(`📩 Mensaje de ${from}: ${text}`);

    // Obtener respuesta de la IA
    const { text: reply, status } = await getAIResponse(from, text);

    console.log(`🤖 Respuesta [${status}]: ${reply.substring(0, 60)}...`);

    // Notificar si hay un prospecto listo para derivar
    if (status === "DERIVAR" || status === "INTERESADO") {
      console.log(`🔥 PROSPECTO CALIENTE desde ${from} — Estado: ${status}`);
      // Aquí podrías enviar un email, un mensaje a Slack, etc.
    }

    // Enviar respuesta al usuario vía Meta API
    await sendWhatsAppMessage(from, reply);
  } catch (err) {
    console.error("❌ Error procesando mensaje:", err.message);
  }
});

// ── Enviar mensaje por Meta API ──────────────────────────────
async function sendWhatsAppMessage(to, text) {
  const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;

  const res = await fetch(
    `https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: text },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    console.error("❌ Error enviando mensaje WhatsApp:", err);
  }
}

// ── Ruta de prueba (sin WhatsApp) ────────────────────────────
// Útil para testear la IA directamente desde el navegador o curl
app.get("/test", (req, res) => {
  res.send(`
    <html>
    <head><title>Test Bot</title><meta charset="utf-8"></head>
    <body style="font-family:sans-serif;max-width:600px;margin:2rem auto;padding:1rem">
      <h2>🎓 Test del Bot de Cursos</h2>
      <div id="chat" style="border:1px solid #ccc;border-radius:8px;padding:1rem;min-height:200px;margin-bottom:1rem;background:#f9f9f9"></div>
      <div style="display:flex;gap:8px">
        <input id="msg" type="text" placeholder="Escribí tu mensaje..." 
          style="flex:1;padding:8px;border:1px solid #ccc;border-radius:6px"
          onkeydown="if(event.key==='Enter')send()">
        <button onclick="send()" style="padding:8px 16px;background:#075E54;color:white;border:none;border-radius:6px;cursor:pointer">Enviar</button>
      </div>
      <script>
        const phone = 'test_' + Math.random().toString(36).slice(2,8);
        const chat = document.getElementById('chat');
        function addMsg(text, isUser) {
          const d = document.createElement('div');
          d.style.cssText = 'margin:6px 0;padding:8px 12px;border-radius:8px;max-width:80%;' +
            (isUser ? 'background:#DCF8C6;margin-left:auto;text-align:right' : 'background:white;border:1px solid #eee');
          d.innerText = text;
          chat.appendChild(d);
          chat.scrollTop = chat.scrollHeight;
        }
        async function send() {
          const input = document.getElementById('msg');
          const text = input.value.trim();
          if (!text) return;
          input.value = '';
          addMsg(text, true);
          const r = await fetch('/test-api', {
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ phone, message: text })
          });
          const data = await r.json();
          addMsg(data.reply, false);
          if (data.status !== 'EXPLORANDO') {
            addMsg('📊 Estado: ' + data.status, false);
          }
        }
        // Mensaje de bienvenida automático
        fetch('/test-api', {
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ phone, message: 'Hola' })
        }).then(r=>r.json()).then(d=>addMsg(d.reply, false));
      </script>
    </body></html>
  `);
});

app.post("/test-api", async (req, res) => {
  const { phone, message } = req.body;
  try {
    const { text, status } = await getAIResponse(phone, message);
    res.json({ reply: text, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Inicio del servidor ──────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
  console.log(`🧪 Probá el bot en: http://localhost:${PORT}/test`);
});
