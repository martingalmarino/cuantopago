# Revisión bimestral — enero 2027

Fecha de verificación: **2027-01-01**. Mercado: Argentina.

## Precios cambiados (fuente oficial)

| Servicio / plan | Antes | Después | Fuente |
|---|---|---|---|
| ChatGPT Go | USD 6,00/mes | USD 8,00/mes | [chatgpt.com/pricing](https://chatgpt.com/pricing) |
| Claude Max 20x | sin precio publicado (`null`) | USD 200,00/mes (sin impuestos) | [claude.com/pricing](https://claude.com/pricing) |

### Promociones nuevas (precio de lista sin cambio)

Microsoft 365 en [microsoft.com/es-ar](https://www.microsoft.com/es-ar/microsoft-365/buy/compare-all-microsoft-365-products):

| Plan | Lista | Promo (1 ciclo) |
|---|---|---|
| Personal mensual | ARS 3.699 | ARS 2.499 primer mes |
| Personal anual | ARS 37.199 | ARS 25.599 primer año |
| Premium mensual | ARS 16.899 | ARS 11.499 primer mes |
| Premium anual | ARS 168.999 | ARS 114.899 primer año |

Familia (ARS 4.599/mes y 45.999/año) sin promo distinta en la página.

## Precios verificados sin cambio (muestra)

- Spotify Premium AR: Individual 4.499, Duo 5.999, Familiar 7.599, Estudiantes 2.299 (+ impuestos) — [spotify.com/ar/premium](https://www.spotify.com/ar/premium/)
- Meli+ Esencial desde 5.490 / Total desde 11.990 — [mercadolibre.com.ar/melimas](https://www.mercadolibre.com.ar/melimas)
- Vercel Pro USD 20/mes (sin impuestos) — [vercel.com/pricing](https://vercel.com/pricing)
- GitHub Team USD 4 / Enterprise USD 21; Copilot Pro 10 / Pro+ 39 / Max 100 — github.com
- Claude Pro USD 20 (mensual) / 200 (anual); Max 5x USD 100 — claude.com/pricing
- ChatGPT Plus USD 20; Pro desde 100 — chatgpt.com/pricing
- Notion Plus/Business equivalentes anuales USD 10 / 20 — notion.com/pricing

## Cambios impositivos

| Norma | Hallazgo | Fuente |
|---|---|---|
| IVA servicios digitales (RG 4240 / Ley IVA art. 28) | Sin cambio: 21%. Se actualizó `verifiedAt`. | [InfoLEG Ley IVA](https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/42701/norma.htm) (vigente en catálogo) |
| Percepción RG 5617 | Sin cambio: **30%** sobre operaciones alcanzadas en pesos con acceso al MULC. Texto vigente en InfoLEG. | [RG 5617 texto actualizado](https://servicios.infoleg.gob.ar/infolegInternet/anexos/405000-409999/407430/texact.htm) |
| Nómina exclusión RG 5677 | Re-descargada el 2027-01-01. Misma cobertura de plataformas de juegos (Steam, PlayStation, Xbox/Microsoft, Nintendo, EA, Ubisoft, Epic, Riot, Blizzard/Battle.net, Fortnite, etc.). **Roblox sigue fuera**. | [ARCA exclusiones](https://www.afip.gob.ar/regimen-devolucion-percepciones/percepcion/exclusiones.asp) + [NOMINA TXT](https://www.afip.gob.ar/regimen-devolucion-percepciones/documentos/NOMINA-PRESTADORES-RG-5677.zip) |
| IIBB provinciales | Tasas del catálogo reconfirmadas vía Estudio Piacentini (tabla vigente) y San Juan 3% vía Brinta (Res. DGR 894/2025). **Sin cambio de alícuotas** en `iibb-provinces.json`. | [Piacentini](https://www.estudiopiacentini.com.ar/impuestos-que-se-pagan-sobre-los-servicios-digitales-del-exterior/), [Brinta SJ](https://brinta.com/es/blog/san-juan-unifica-la-al%C3%ADcuota-del-r%C3%A9gimen-de-percepci%C3%B3n-para-servicios-digitales) |

## No verificados (se dejaron como estaban)

No se pudo leer un precio argentino oficial confiable (geo-bloqueo / redirección a EE.UU. o USD, anti-bot, o página sin monto AR):

Netflix, Disney+, HBO Max, YouTube Premium/Music, Paramount+, TIDAL, Deezer, Crunchyroll, MUBI, DGO, Flow, Personal Fibertel, Claro Internet, iplan, Xbox Game Pass (HTML sin monto), Canva (ruta `/es_ar` mostró USD en el scraper), Google One, Apple Music/One/Arcade/TV, iCloud+, la mayoría de apps App Store-only, Grok (JS/Cloudflare; la estructura de planes parece haber cambiado y no se mapeó sin fuente clara), Cursor (pricing redirige/bloquea en este entorno), y el resto de planes no listados arriba como verificados.

Secundarias periodísticas sobre Netflix (dic-2026) citan montos aproximados distintos a los del catálogo; **no se usaron** porque no son la página oficial del proveedor.
