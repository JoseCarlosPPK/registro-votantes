'use strict';

// URLs base de las APIs. Cambia estos valores por despliegue sin tocar el resto
// del código. No contiene secretos: los tokens se introducen en la interfaz,
// se guardan en sessionStorage y se envían solo en la cabecera Authorization.
// Requiere el siguiente formato exacto:
window.APP_CONFIG = {
  censoApiUrl: 'http://localhost:4001',
  votesApiUrl: 'http://localhost:4000',
};
