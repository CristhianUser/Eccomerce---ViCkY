# Guía para implementar Mercado Pago (cualquier backend)

Guía paso a paso para cobrar con Mercado Pago (MP) en una tienda web, sea el backend en Java, Python, Node, PHP u otro. Está basada en lo que funcionó en Vicky (Perú, noviembre 2026) y en los errores que aparecieron en el camino.

> Este documento no contiene credenciales ni datos de cuentas. No los agregues nunca aquí.

---

## 1. Lo primero: las credenciales son tu identidad

La cuenta de Mercado Pago está a tu nombre (DNI/RUC, cuenta bancaria). Todo lo que se cobre con tus credenciales es responsabilidad tuya.

| Credencial | Qué es | ¿Puede ir en el front/navegador? | ¿Se puede compartir? |
|---|---|---|---|
| **Access Token** (`APP_USR-…` o `TEST-…`) | Llave para cobrar, devolver dinero y ver pagos | **No, nunca** | **No, nunca.** Quien la tenga puede operar como tú |
| **Public Key** | Solo sirve para que el formulario de tarjeta registre la tarjeta | Sí, es pública por diseño | Sí, pero solo de la app correcta |
| **Client Secret** | Para OAuth (integrar cuentas de terceros) | No | No |
| **Clave secreta del webhook** | Valida que las notificaciones vienen de MP | No | No |

**Reglas que no se rompen:**
1. El Access Token vive **solo en el backend**, en una **variable de entorno** (`MERCADOPAGO_ACCESS_TOKEN`). Nunca en el código, el repositorio, el front, capturas, chats ni correos.
2. `.env`, `.env.local` y la configuración del IDE (`.idea/workspace.xml`, `.vscode/launch.json`) van en `.gitignore`. Revísalo antes del primer commit: `git check-ignore -v .env`.
3. Los logs **no imprimen** el token ni el número de tarjeta. A lo mucho, los últimos 4 caracteres.
4. Si un token se filtra (lo subiste a GitHub, lo pegaste en un chat): en el panel de MP → tu app → *Credenciales* → **renovar**. El viejo deja de funcionar.
5. Si alguien te pide las credenciales "para ayudarte", dale acceso como **colaborador** desde el panel (*Gestión de accesos → Invitar colaboradores*), no le pases tus llaves. Así puedes quitarle el acceso cuando quieras.
6. Activa la verificación en dos pasos en tu cuenta de Mercado Pago.

---

## 2. Elegir el tipo de integración

| | **Checkout Pro** | **Checkout API / Bricks** |
|---|---|---|
| Dónde paga el cliente | En la página de MP (redirección) | Dentro de tu web, con el formulario (Brick) de MP |
| Dificultad | Baja | Media |
| Tus responsabilidades | Mínimas: MP maneja la tarjeta | El formulario lo da MP (no tocas el número de tarjeta), pero tú haces el cobro desde tu backend |
| Endpoint del backend | `POST /checkout/preferences` | `POST /v1/orders` (ver 6.3) |
| Medios de pago | Todos los de MP (tarjeta, Yape, saldo, efectivo) | Tarjetas, y otros según el Brick |

Puedes tener las dos (Vicky tiene ambas). **Una sola app con producto Checkout API** sirve para las dos: con su token se crean preferencias de Checkout Pro y también se cobra con tarjeta.

---

## 3. Configurar la cuenta en el panel de Mercado Pago

1. Entra con tu **cuenta principal** a `https://www.mercadopago.com.pe/developers/panel/app` (cambia `.com.pe` por tu país).
2. **+ Crear aplicación** → *Pagos online* → **Checkout API** (o Checkout Pro si solo vas a redirigir).
3. Dentro de la app → **Credenciales** → hay dos pestañas:
   - **Prueba**: para desarrollo. No mueven dinero real. Solo aceptan tarjetas de prueba.
   - **Producción**: cobran dinero real. Para activarlas MP pide datos del negocio (rubro, sitio web) y revisa la *Calidad de la integración*.
4. **Cuentas de prueba** (menú izquierdo): MP crea un **vendedor** y un **comprador** de prueba. Anota sus usuarios y contraseñas en un gestor de contraseñas, no en el código.

### Lo que aprendimos (y nos costó horas)

- **Usa las credenciales de la pestaña *Prueba* de la app de tu cuenta principal.** Las credenciales de prueba van asociadas al vendedor de prueba que MP creó para esa app.
- **Una cuenta no puede pagarse a sí misma.** Si en el navegador estás logueado en MP como el vendedor, el botón "Pagar" de Checkout Pro queda deshabilitado. Paga logueado como el **comprador de prueba**, o desde otra ventana o navegador. Las ventanas InPrivate comparten sesión entre sí.
- **Public Key y Access Token deben ser de la misma app.** Si no, el formulario registra la tarjeta en una cuenta y el backend intenta cobrar en otra.
- **Cada app tiene sus propias llaves.** El token de producción tiene la forma `APP_USR-<número de app>-…`, así que puedes ver de qué app es mirando ese número.

---

## 4. Flujo general (igual en cualquier lenguaje)

```
Navegador                       Tu backend                          Mercado Pago
   |  1. "Pagar" (carrito)  ---->  |                                    |
   |                               | 2. Arma el pedido, calcula el      |
   |                               |    MONTO EN EL SERVIDOR            |
   |                               | 3. Crea preferencia u orden  ----> |
   |                               | <---- 4. Respuesta (link o estado) |
   |  <---- 5. Redirige o muestra  |                                    |
   |                               | <---- 6. Webhook (aviso de pago)   |
   |                               | 7. Consulta el pago a MP     ----> |
   |                               | 8. Valida monto + pedido y aprueba |
```

**Reglas del flujo:**
- **El monto lo calcula el backend** con los precios de su base de datos. Nunca uses el monto que manda el front.
- **`external_reference` = id de tu pedido.** Así cada pago de MP se cruza con tu pedido.
- **Nunca apruebes un pedido porque el front lo dice.** Apruébalo solo después de consultar a MP (o de recibir la respuesta del cobro) y comprobar: estado aprobado, `external_reference` igual a tu pedido y monto igual al del pedido.
- **Idempotencia:** manda el header `X-Idempotency-Key` con el id del pedido. Si la petición se repite (doble clic, reintento), MP no cobra dos veces.
- **El webhook y el retorno pueden llegar los dos.** Si el pedido ya está resuelto, no lo vuelvas a procesar.

---

## 5. Checkout Pro (redirección)

### 5.1 Crear la preferencia (backend)

`POST https://api.mercadopago.com/checkout/preferences` con el header `Authorization: Bearer <ACCESS_TOKEN>`:

```json
{
  "items": [{ "title": "Pedido #abc123", "quantity": 1, "unit_price": 155.50, "currency_id": "PEN" }],
  "external_reference": "abc123",
  "back_urls": {
    "success": "https://tutienda.com/pago/resultado",
    "failure": "https://tutienda.com/pago/resultado",
    "pending": "https://tutienda.com/pago/resultado"
  },
  "auto_return": "approved",
  "notification_url": "https://api.tutienda.com/api/mp/webhook"
}
```

La respuesta trae `init_point`, que es el link de pago: el front redirige ahí.

**Limitaciones en localhost:**
- `auto_return` exige `back_urls` con **https**: en localhost hay que quitarlo, y el cliente vuelve con el botón "Volver a la tienda".
- `notification_url` debe ser pública: en localhost no llega. Para probar webhooks en local usa un túnel (ngrok, Cloudflare Tunnel).

### 5.2 Al volver a tu web

MP agrega a la URL `?payment_id=…&external_reference=…&status=…`. **No confíes en ese `status`.** El backend debe hacer `GET https://api.mercadopago.com/v1/payments/{payment_id}` y validar como en la sección 4.

---

## 6. Checkout API con Bricks (tarjeta dentro de tu web)

### 6.1 Front: el Brick de tarjeta

```html
<script src="https://sdk.mercadopago.com/js/v2"></script>
<div id="cardPaymentBrick"></div>
<script>
  const mp = new MercadoPago(PUBLIC_KEY, { locale: 'es-PE' }); // Public Key (variable de entorno del front)
  mp.bricks().create('cardPayment', 'cardPaymentBrick', {
    initialization: { amount: 155.50, payer: { email: emailDelUsuario } }, // monto solo para mostrar
    callbacks: {
      onReady: () => {},
      onError: (e) => console.error(e),
      onSubmit: (cardData) =>
        fetch('/api/pedidos/pagar-tarjeta', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtDeTuApp },
          body: JSON.stringify({ items: carrito, tarjeta: cardData }) // cardData: token, payment_method_id, installments, payer...
        }).then(r => { if (!r.ok) throw new Error('pago rechazado'); })
    }
  });
</script>
```

En React/Vue/Angular existen wrappers oficiales (`@mercadopago/sdk-react`), pero el script de arriba funciona en cualquier framework. **El número de tarjeta nunca pasa por tu servidor**: el Brick lo convierte en un `token` de un solo uso.

### 6.2 Backend: cobrar con la API Orders

> **Importante (lo que vimos en Vicky):** con credenciales de prueba `APP_USR`, `POST /v1/payments` respondió siempre `401 "Unauthorized use of live credentials"` (código 7), con cualquier tarjeta y aunque el cobro no llevara tarjeta. **`POST /v1/orders` sí funcionó.** MP está migrando a Orders, así que úsalo desde el inicio.

`POST https://api.mercadopago.com/v1/orders` con los headers `Authorization: Bearer <ACCESS_TOKEN>` y `X-Idempotency-Key: <id del pedido>`:

```json
{
  "type": "online",
  "processing_mode": "automatic",
  "total_amount": "155.50",
  "external_reference": "abc123",
  "payer": { "email": "email-del-usuario-logueado", "identification": { "type": "DNI", "number": "12345678" } },
  "transactions": {
    "payments": [{
      "amount": "155.50",
      "payment_method": { "id": "master", "type": "credit_card", "token": "<cardData.token>", "installments": 1 }
    }]
  }
}
```

**Detalles que importan:**
- Los montos van como **texto con 2 decimales** (`"155.50"`).
- `payment_method.id` sale de `cardData.payment_method_id`.
- `type`: `credit_card` o `debit_card` (de `cardData.payment_type_id` si viene).
- El email del pagador sale del **usuario logueado en tu sistema**, no del front.

**Respuestas:**

| HTTP | Significado | Qué hacer |
|---|---|---|
| 201 | `status: "processed"`, `status_detail: "accredited"` → pagado | Aprobar el pedido (validando el monto) |
| 402 | Tarjeta rechazada. El cuerpo trae `data` (la orden) con `transactions.payments[0].status_detail`, por ejemplo `rejected_by_issuer` o `insufficient_amount` | Mostrar el motivo al cliente y no aprobar |
| 401 / 403 | Credenciales mal (de otra app, vencidas, de producción sin activar) | Revisar las llaves; al cliente decirle "error de la tienda" |
| 400 | Datos mal armados | Revisar el cuerpo |

Para consultar una orden después: `GET /v1/orders/{id}`. Los ids de pago de Orders (`PAY…`) **no existen** en `/v1/payments/{id}` (da 404). No los mezcles con los de Checkout Pro, que son numéricos.

---

## 7. Ejemplos por lenguaje

Todos leen el token de una variable de entorno. **No copies estos ejemplos con un token escrito dentro.**

### Python (FastAPI + httpx)

```python
import os, httpx
from fastapi import FastAPI, HTTPException

MP = "https://api.mercadopago.com"
TOKEN = os.environ["MERCADOPAGO_ACCESS_TOKEN"]  # falla al arrancar si no está: mejor que fallar al cobrar
app = FastAPI()

def headers(idem: str | None = None):
    h = {"Authorization": f"Bearer {TOKEN}"}
    if idem: h["X-Idempotency-Key"] = idem
    return h

@app.post("/api/pedidos/{pedido_id}/pagar-tarjeta")
def pagar_tarjeta(pedido_id: str, tarjeta: dict, usuario=...):  # usuario: el de tu auth
    pedido = buscar_pedido(pedido_id, usuario)          # tu BD; el monto sale de aquí
    monto = f"{pedido.total:.2f}"
    body = {
        "type": "online", "processing_mode": "automatic", "total_amount": monto,
        "external_reference": pedido.id,
        "payer": {"email": usuario.email, **({"identification": tarjeta["payer"]["identification"]} if tarjeta.get("payer", {}).get("identification") else {})},
        "transactions": {"payments": [{"amount": monto, "payment_method": {
            "id": tarjeta["payment_method_id"], "type": tarjeta.get("payment_type_id", "credit_card"),
            "token": tarjeta["token"], "installments": tarjeta.get("installments", 1)}}]},
    }
    r = httpx.post(f"{MP}/v1/orders", json=body, headers=headers(pedido.id), timeout=20)
    if r.status_code in (401, 403):
        raise HTTPException(503, "Error de configuración de pagos de la tienda")
    if r.status_code == 402:
        detalle = r.json()["data"]["transactions"]["payments"][0]["status_detail"]
        raise HTTPException(402, motivo_rechazo(detalle))
    r.raise_for_status()
    orden = r.json()
    if orden["status"] == "processed" and orden["total_paid_amount"] == monto:
        aprobar_pedido(pedido, orden["transactions"]["payments"][0]["id"])
    return {"estado": orden["status"]}

@app.post("/api/pedidos/{pedido_id}/checkout-pro")
def crear_preferencia(pedido_id: str, usuario=...):
    pedido = buscar_pedido(pedido_id, usuario)
    r = httpx.post(f"{MP}/checkout/preferences", headers=headers(), timeout=20, json={
        "items": [{"title": f"Pedido #{pedido.id}", "quantity": 1, "unit_price": float(pedido.total), "currency_id": "PEN"}],
        "external_reference": pedido.id,
        "back_urls": {k: f"{os.environ['FRONT_URL']}/pago/resultado" for k in ("success", "failure", "pending")},
    })
    r.raise_for_status()
    return {"url": r.json()["init_point"]}
```

Con Django o Flask es igual: cambia solo el decorador de la ruta. También existe el SDK oficial `pip install mercadopago`, pero con HTTP directo ves exactamente qué se envía.

### Node (Express + fetch nativo, Node 18+)

```js
const MP = 'https://api.mercadopago.com';
const TOKEN = process.env.MERCADOPAGO_ACCESS_TOKEN;
if (!TOKEN) throw new Error('Falta MERCADOPAGO_ACCESS_TOKEN');

app.post('/api/pedidos/:id/pagar-tarjeta', auth, async (req, res) => {
  const pedido = await buscarPedido(req.params.id, req.user);   // el monto sale de la BD
  const monto = pedido.total.toFixed(2);
  const { tarjeta } = req.body;
  const r = await fetch(`${MP}/v1/orders`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': pedido.id },
    body: JSON.stringify({
      type: 'online', processing_mode: 'automatic', total_amount: monto, external_reference: pedido.id,
      payer: { email: req.user.email, ...(tarjeta.payer?.identification && { identification: tarjeta.payer.identification }) },
      transactions: { payments: [{ amount: monto, payment_method: {
        id: tarjeta.payment_method_id, type: tarjeta.payment_type_id ?? 'credit_card',
        token: tarjeta.token, installments: tarjeta.installments ?? 1 } }] },
    }),
  });
  const data = await r.json();
  if (r.status === 401 || r.status === 403) return res.status(503).json({ mensaje: 'Error de configuración de pagos' });
  if (r.status === 402) return res.status(402).json({ mensaje: motivoRechazo(data.data.transactions.payments[0].status_detail) });
  if (!r.ok) return res.status(400).json({ mensaje: 'Datos de pago inválidos' });
  if (data.status === 'processed' && data.total_paid_amount === monto) await aprobarPedido(pedido, data.transactions.payments[0].id);
  res.json({ estado: data.status });
});
```

SDK oficial alternativo: `npm i mercadopago`.

### Java (Spring Boot), como en Vicky

`RestClient` con `JdkClientHttpRequestFactory`. Con el `HttpURLConnection` por defecto se pierde el cuerpo de los errores 401 en POST, y no se ve el motivo que da MP. La implementación de referencia está en `api/src/main/java/com/example/api/service/MercadoPagoService.java` (`crearPreferencia`, `cobrarTarjeta`, `obtenerPago`).

### PHP, Go, .NET u otro

Es el mismo HTTP: `POST` con JSON y los headers `Authorization` y `X-Idempotency-Key`. MP tiene SDK oficial para PHP, .NET, Ruby, Go y Java, aunque no es obligatorio.

---

## 8. Webhooks (avisos de pago)

1. Panel → tu app → **Configuración de webhooks** → URL `https://api.tutienda.com/api/mp/webhook` → eventos **Pagos** (Checkout Pro) y **Order** (Checkout API con Orders) → guarda y copia la **clave secreta**.
2. Tu endpoint debe:
   - **Validar la firma** (si no, cualquiera puede llamar a tu webhook y "aprobar" pedidos):
     - el header `x-signature` trae `ts=…,v1=…`;
     - arma el texto `id:<data.id>;request-id:<header x-request-id>;ts:<ts>;`, donde `data.id` viene del query string y va en minúsculas si es alfanumérico;
     - calcula `HMAC-SHA256(texto, CLAVE_SECRETA)` en hexadecimal y compáralo con `v1` usando una comparación de tiempo constante.
   - **Responder 200 rápido** y procesar después. MP reintenta si no recibe 200.
   - **No confiar en el cuerpo:** con el id recibido, consulta el pago u orden a MP (`GET /v1/payments/{id}` o `GET /v1/orders/{id}`) y valida como en la sección 4.
   - **Ser idempotente:** el mismo aviso puede llegar varias veces.

Validar la firma en Python:

```python
import hmac, hashlib
def firma_valida(x_signature: str, x_request_id: str, data_id: str, secreto: str) -> bool:
    partes = dict(p.split("=", 1) for p in x_signature.split(","))
    texto = f"id:{data_id.lower()};request-id:{x_request_id};ts:{partes['ts']};"
    esperado = hmac.new(secreto.encode(), texto.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperado, partes["v1"])
```

En Node es lo mismo con `crypto.createHmac('sha256', secreto).update(texto).digest('hex')` y `crypto.timingSafeEqual`.

---

## 9. Pruebas

**Tarjetas de prueba (Perú):**
- Mastercard `5031 7557 3453 0604`.
- Visa `4009 1753 3280 6176`.
- CVV `123`, vencimiento `11/30`, DNI `12345678`.

El **nombre del titular** decide el resultado:

| Titular | Resultado |
|---|---|
| `APRO` | Aprobado |
| `OTHE` | Rechazado (error general) |
| `CONT` | Pendiente |
| `CALL` | Rechazado: llamar para autorizar |
| `FUND` | Rechazado: fondos insuficientes |
| `SECU` | Rechazado: código de seguridad |
| `EXPI` | Rechazado: fecha de vencimiento |
| `FORM` | Rechazado: error en el formulario |

**Lista de pruebas antes de producción:**
- [ ] APRO → pedido aprobado y stock descontado.
- [ ] OTHE / FUND → mensaje claro y pedido sin aprobar.
- [ ] Doble clic en "Pagar" → un solo cobro (idempotencia).
- [ ] Cambiar el monto desde las herramientas del navegador → el backend cobra el monto real.
- [ ] Checkout Pro: pagar logueado como comprador de prueba y volver → pedido aprobado.
- [ ] Webhook con firma inválida → rechazado (401).
- [ ] Webhook repetido → no duplica nada.
- [ ] Logs sin token ni datos de tarjeta.

---

## 10. Pasar a producción

1. Panel → tu app → **Producción** → activar credenciales: rubro, URL del sitio y aceptar los términos. Revisa **Calidad de la integración** y corrige lo que marque.
2. En el hosting (Railway, Render, VPS…) configura como **variables de entorno**, no en archivos del repo:
   - `MERCADOPAGO_ACCESS_TOKEN` = token de **producción**;
   - `VITE_MP_PUBLIC_KEY` (o el nombre que use tu front) = Public Key de **producción** de la **misma app**;
   - `MP_WEBHOOK_SECRET` = clave secreta del webhook;
   - la URL pública del front y de la API (con https).
3. Configura el webhook de producción con tu dominio **https**.
4. Agrega `auto_return: "approved"` en Checkout Pro, que ya funciona con https.
5. Haz una compra real de monto bajo con tu propia tarjeta, sin pagarte a ti mismo: el comprador debe ser otra cuenta. Luego devuélvela desde el panel o con `POST /v1/orders/{id}/refund`.
6. **3DS (autenticación del banco):** según el banco y el monto, MP puede pedir validación extra. Si la orden vuelve con `status: "action_required"`, el front debe mostrar el desafío. Revisa la guía de 3DS de MP antes de abrir al público.
7. Revisa en el panel de MP los **datos fiscales** y la **cuenta bancaria** donde se retira el dinero.

---

## 11. Errores que ya vimos y cómo se resuelven

| Error | Causa | Solución |
|---|---|---|
| `401 Unauthorized use of live credentials` (código 7) en `/v1/payments` | Credenciales de prueba `APP_USR` en la API vieja de pagos | Cobrar con **`/v1/orders`** |
| Mismo código 7 en producción | Credenciales de producción sin activar, o comprador y vendedor mezclados (uno de prueba y otro real) | Activar las credenciales; en pruebas, todos deben ser de prueba |
| 401 con cuerpo vacío en Java | `HttpURLConnection` descarta el cuerpo del 401 | Usar `JdkClientHttpRequestFactory` (o el cliente HTTP de Java 11+) |
| Botón "Pagar" deshabilitado en Checkout Pro | El navegador está logueado en MP como el vendedor (no puedes pagarte a ti mismo) | Loguearse como el comprador de prueba en otra ventana o navegador |
| `auto_return invalid` al crear la preferencia | `back_urls` con http o localhost | Quitar `auto_return` en local; usarlo con https |
| El pedido no se aprueba solo tras pagar en Checkout Pro en local | El webhook no llega a localhost | Confirmar al volver (`GET /v1/payments/{id}`) o usar un túnel |
| `404 resource not found` al consultar un pago | Se consultó un id `PAY…` (de Orders) en `/v1/payments` | Consultar `/v1/orders/{id}`, o no reconsultar si el pedido ya está resuelto |
| El Brick registra la tarjeta pero el cobro falla | Public Key de una app y Access Token de otra | Copiar las dos llaves de la **misma** app y del mismo entorno |
| El front sigue con la Public Key vieja | Vite/Next leen el `.env` solo al arrancar | Reiniciar el servidor de desarrollo y hacer Ctrl+F5 |

---

## 12. Resumen en 10 pasos

1. Crea la app **Checkout API** en tu cuenta principal.
2. Copia las credenciales de **Prueba**: el token va al backend (variable de entorno) y la Public Key al front.
3. Pon `.env` y la configuración del IDE en `.gitignore`.
4. Backend: un endpoint que crea la **preferencia** (Checkout Pro) y otro que cobra con **`/v1/orders`** (tarjeta), los dos calculando el monto en el servidor y usando `external_reference` + `X-Idempotency-Key`.
5. Front: botón que redirige a `init_point`, y/o el **Card Payment Brick** con la Public Key.
6. Aprobar pedidos solo después de validar estado, pedido y monto con MP.
7. Webhook con **validación de firma**, idempotente.
8. Probar con APRO, OTHE y los comprador/vendedor de prueba (lista de la sección 9).
9. Activar las credenciales de producción, cargar las variables en el hosting y configurar el webhook con https.
10. Hacer una compra real pequeña, devolverla y abrir al público.
