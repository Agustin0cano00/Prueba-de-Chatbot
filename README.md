# 🎓 WhatsApp AI Bot — Filtrador de alumnos

Bot de WhatsApp con IA (Claude) que califica prospectos interesados en cursos antes de derivarlos a un asesor humano.

---

## Deploy en Render (paso a paso)

### 1. Subir el código a GitHub

```bash
git init
git add .
git commit -m "primer commit"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/whatsapp-bot.git
git push -u origin main
```

### 2. Crear el servicio en Render

1. Entrá a [render.com](https://render.com) y creá una cuenta gratuita
2. Hacé click en **New → Web Service**
3. Conectá tu repositorio de GitHub
4. Configuración del servicio:
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free

### 3. Cargar las variables de entorno en Render

En el panel del servicio → **Environment** → agregar:

| Variable | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | Tu key de console.anthropic.com |
| `WEBHOOK_VERIFY_TOKEN` | Cualquier texto secreto que elijas |
| `WHATSAPP_PHONE_NUMBER_ID` | Del panel de Meta |
| `WHATSAPP_ACCESS_TOKEN` | Del panel de Meta |

### 4. Probar sin WhatsApp

Una vez deployado, Render te da una URL como `https://tu-bot.onrender.com`.

Abrí en el navegador:
```
https://tu-bot.onrender.com/test
```

Ahí podés chatear directamente con el bot para probarlo.

### 5. Conectar con Meta (cuando estés listo)

1. Entrá a [developers.facebook.com](https://developers.facebook.com)
2. Creá una app → WhatsApp → Configuration
3. En **Webhook URL** ponés: `https://tu-bot.onrender.com/webhook`
4. En **Verify Token** ponés el mismo valor que pusiste en `WEBHOOK_VERIFY_TOKEN`

---

## Estructura del proyecto

```
whatsapp-bot/
├── index.js          ← Servidor principal (toda la lógica)
├── package.json      ← Dependencias
├── .env.example      ← Variables de entorno de ejemplo
└── README.md         ← Este archivo
```

## Personalización rápida

Abrí `index.js` y editá el bloque `BOT_CONFIG` al principio:

```js
const BOT_CONFIG = {
  negocio: "Tu nombre de negocio",
  cursos: ["Curso 1", "Curso 2", "Curso 3"],
  contacto: "Para hablar con un asesor escribí al +54 9 XXX...",
};
```

---

## Costo estimado mensual

| Servicio | Costo |
|---|---|
| Render (free tier) | $0 |
| Anthropic API (500 conv/mes) | ~$1.50 USD |
| Meta WhatsApp API (<1000 conv) | $0 |
| **Total** | **~$1.50 USD/mes** |
