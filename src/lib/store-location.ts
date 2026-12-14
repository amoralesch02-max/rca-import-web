/**
 * Punto exacto de la tienda en el mapa.
 *
 * Lo usan el mapa del pie de página y el botón "Cómo llegar" de Contacto,
 * así siempre marcan el mismo lugar. La dirección escrita se cambia aparte,
 * en Admin → Configuración.
 *
 * Coordenadas tomadas del enlace de Apple Maps de la tienda:
 * Av. Industrial con Calle Hermanos Reynoso, Tacna.
 */
export const STORE_LOCATION = {
  lat: -17.997571,
  lng: -70.243841,
};

const COORDS = `${STORE_LOCATION.lat},${STORE_LOCATION.lng}`;

/** Mapa de Google para insertar en un iframe. */
export const STORE_MAP_EMBED_URL = `https://maps.google.com/maps?q=${COORDS}&z=17&output=embed`;

/** Abre Google Maps con la ruta hasta la tienda. */
export const STORE_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${COORDS}`;
