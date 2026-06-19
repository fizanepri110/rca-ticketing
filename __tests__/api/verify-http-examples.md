# Exemples HTTP — POST /api/tickets/verify

Tous les exemples ci-dessous supposent :
- Serveur en local : `http://localhost:3000`
- Header requis : `X-API-Key: votre_SCANNER_API_KEY`
- Tous les cas retournent **HTTP 200** (la sémantique est dans `{ status, code }`)

---

## ✅ CAS 1 — TICKET_VALID

**Requête**
```http
POST /api/tickets/verify HTTP/1.1
Host: localhost:3000
Content-Type: application/json
X-API-Key: votre_SCANNER_API_KEY

{
  "qrPayload": "{\"qr\":\"a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789\",\"id\":\"clxticket000abc\",\"ev\":\"clxevent000abc\",\"v\":1}"
}
```

**Réponse**
```json
{
  "status":    "VALID",
  "code":      "TICKET_VALID",
  "message":   "✅ Billet valide — accès autorisé.",
  "scannedAt": "2025-12-31T21:03:47.000Z",
  "ticket": {
    "id":        "clxticket000abc",
    "status":    "USED",
    "scannedAt": "2025-12-31T21:03:47.000Z"
  },
  "eventInfo": {
    "id":       "clxevent000abc",
    "title":    "Gala de Bangui 2025",
    "date":     "2025-12-31T20:00:00.000Z",
    "location": "Palais des Congrès, Bangui"
  },
  "holder":   { "name": "Marie Ndoumba", "phone": "+23675000002" },
  "category": { "name": "VIP", "color": "#F59E0B" }
}
```

---

## 🚫 CAS 2 — TICKET_ALREADY_USED

**Requête** (même QR scanné une deuxième fois)
```http
POST /api/tickets/verify HTTP/1.1
X-API-Key: votre_SCANNER_API_KEY
Content-Type: application/json

{
  "qrPayload": "{\"qr\":\"a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789\",\"id\":\"clxticket000abc\",\"ev\":\"clxevent000abc\",\"v\":1}"
}
```

**Réponse**
```json
{
  "status":    "ALREADY_USED",
  "code":      "TICKET_ALREADY_USED",
  "message":   "🚫 Billet déjà utilisé le 31/12/2025 à 21:03:47.",
  "scannedAt": "2025-12-31T21:03:47.000Z",
  "ticket": {
    "id":        "clxticket000abc",
    "status":    "USED",
    "scannedAt": "2025-12-31T21:03:47.000Z"
  },
  "eventInfo": { "title": "Gala de Bangui 2025", "..." : "..." },
  "holder":    { "name": "Marie Ndoumba", "phone": "+23675000002" }
}
```

---

## ⚡ CAS 3 — CONCURRENT_SCAN

**Situation** : deux contrôleurs scannent le même QR à la même milliseconde.
Le second reçoit :

```json
{
  "status":    "ALREADY_USED",
  "code":      "CONCURRENT_SCAN",
  "message":   "🚫 Scan concurrent détecté — billet consommé simultanément le 31/12/2025 à 21:03:47.",
  "scannedAt": "2025-12-31T21:03:47.000Z",
  "ticket": {
    "id":        "clxticket000abc",
    "status":    "USED",
    "scannedAt": "2025-12-31T21:03:47.000Z"
  }
}
```

---

## ⚠️ CAS 4 — SIGNATURE_INVALID

**Requête** (signature HMAC incorrecte — ticket potentiellement copié/forgé)
```http
POST /api/tickets/verify HTTP/1.1
X-API-Key: votre_SCANNER_API_KEY
Content-Type: application/json

{
  "qrCode":   "a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789",
  "ticketId": "clxticket000abc",
  "eventId":  "clxevent000abc"
}
```
*(le ticket existe mais sa signature en DB ne correspond pas au payload)*

**Réponse**
```json
{
  "status":  "INVALID",
  "code":    "SIGNATURE_INVALID",
  "message": "⚠️ Signature invalide — ce billet est potentiellement falsifié.",
  "eventInfo": { "title": "Gala de Bangui 2025", "..." : "..." }
}
```

---

## 💳 CAS 5 — PAYMENT_PENDING

**Réponse** (ticket créé mais paiement non encore confirmé)
```json
{
  "status":  "INVALID",
  "code":    "PAYMENT_PENDING",
  "message": "💳 Paiement non encore confirmé — ce billet n'est pas encore actif.",
  "eventInfo": { "title": "Gala de Bangui 2025", "..." : "..." },
  "holder":  { "name": "Jean Dupont", "phone": "+23672000099" }
}
```

---

## ❌ CAS 6 — TICKET_CANCELLED

**Réponse** (billet annulé ou remboursé)
```json
{
  "status":  "INVALID",
  "code":    "TICKET_CANCELLED",
  "message": "❌ Ce billet a été annulé.",
  "eventInfo": { "title": "Gala de Bangui 2025", "..." : "..." },
  "holder":  { "name": "Jean Dupont", "phone": "+23672000099" }
}
```

---

## 🔀 CAS 7 — EVENT_MISMATCH

**Requête** (QR d'un événement A scanné à l'entrée de l'événement B)
```http
{
  "qrCode":   "a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789",
  "ticketId": "clxticket000abc",
  "eventId":  "clxAUTREevent000000000000"
}
```

**Réponse**
```json
{
  "status":  "INVALID",
  "code":    "EVENT_MISMATCH",
  "message": "Ce billet appartient à un autre événement : \"Gala de Bangui 2025\".",
  "eventInfo": {
    "id":       "clxevent000abc",
    "title":    "Gala de Bangui 2025",
    "date":     "2025-12-31T20:00:00.000Z",
    "location": "Palais des Congrès, Bangui"
  }
}
```

---

## 🔍 CAS 8 — TICKET_NOT_FOUND

**Réponse** (UUID/ticketId inconnus en base)
```json
{
  "status":  "INVALID",
  "code":    "TICKET_NOT_FOUND",
  "message": "Ticket introuvable — le QR code ne correspond à aucun billet valide."
}
```

---

## 💥 CAS 9 — QR_PAYLOAD_MALFORMED

**Requête** (JSON invalide dans qrPayload)
```http
{ "qrPayload": "{not valid json" }
```

**Réponse**
```json
{
  "status":  "INVALID",
  "code":    "QR_PAYLOAD_MALFORMED",
  "message": "Payload QR illisible : JSON invalide"
}
```

**Autre exemple** (champ qr manquant)
```http
{ "qrPayload": "{\"id\":\"clxticket000abc\",\"ev\":\"clxevent000abc\"}" }
```
```json
{
  "status":  "INVALID",
  "code":    "QR_PAYLOAD_MALFORMED",
  "message": "Payload QR illisible : Champ \"qr\" manquant ou invalide"
}
```

---

## 🚧 CAS 10 — VALIDATION_ERROR

**Requête** (qrCode pas un UUID, ticketId pas un CUID)
```http
{ "qrCode": "pas-un-uuid", "ticketId": "pas-un-cuid" }
```

**Réponse**
```json
{
  "status":  "INVALID",
  "code":    "VALIDATION_ERROR",
  "message": "Fournir soit qrPayload, soit { qrCode, ticketId }"
}
```

---

## 🔒 Cas d'erreurs d'authentification (non-200)

**Clé API absente**
```http
HTTP/1.1 401
{ "error": "Authentification requise (clé API ou session JWT)", "code": "UNAUTHORIZED" }
```

**Clé API invalide (production)**
```http
HTTP/1.1 403
{ "error": "Clé API invalide", "code": "API_KEY_INVALID" }
```

---

## 📋 Tableau récapitulatif

| status       | code                  | HTTP | Condition                                    |
|--------------|-----------------------|------|----------------------------------------------|
| VALID        | TICKET_VALID          | 200  | PAID + sig OK → marqué USED                  |
| ALREADY_USED | TICKET_ALREADY_USED   | 200  | Ticket déjà en statut USED                   |
| ALREADY_USED | CONCURRENT_SCAN       | 200  | Race condition → deux scans simultanés        |
| INVALID      | SIGNATURE_INVALID     | 200  | HMAC incorrect → falsification détectée       |
| INVALID      | PAYMENT_PENDING       | 200  | Statut PENDING_PAYMENT en base               |
| INVALID      | TICKET_CANCELLED      | 200  | Statut CANCELLED en base                     |
| INVALID      | EVENT_MISMATCH        | 200  | eventId QR ≠ ticket.eventId                  |
| INVALID      | TICKET_NOT_FOUND      | 200  | Aucun ticket avec cet id+qrCode              |
| INVALID      | QR_PAYLOAD_MALFORMED  | 200  | JSON invalide ou champs manquants dans le QR |
| INVALID      | VALIDATION_ERROR      | 200  | Body non-conforme au schéma Zod              |
| —            | UNAUTHORIZED          | 401  | Aucune clé API ni session JWT                |
| —            | API_KEY_INVALID       | 403  | Clé API reconnue mais invalide               |

> **Pourquoi toujours HTTP 200 ?**
> L'application scanner (offline, mobile) ne doit gérer qu'un seul chemin de code.
> Elle lit toujours `data.status` et `data.code`, indépendamment du code HTTP.
