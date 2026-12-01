'use strict'

const express = require('express')
const cors = require('cors')

const { generateToken, isAuthorized } = require('./token')
const { createCensoRepository, normalizeDni } = require('./repository')

const CENSUS_PATH = '/censo'
const PERSONA_FIELDS = [
   'dni',
   'nombre',
   'apellidos',
   'direccion',
   'fechaNacimiento',
]

function notFound(res) {
   res.status(404).json({ error: 'Not found' })
}

function toPersonaPublic(persona) {
   const salida = {}
   for (const field of PERSONA_FIELDS) {
      salida[field] = persona?.[field]
   }
   return salida
}

function createCensoApp({
   token = generateToken(),
   frontendOrigin = false,
   repository = createCensoRepository(),
} = {}) {
   const app = express()

   app.disable('x-powered-by')

   // CORS restringido a FRONTEND_ORIGIN; el preflight lo gestionamos nosotros
   // para dar precedencia a la respuesta 204 sobre 404/401/501.
   app.use(
      cors({
         origin: frontendOrigin,
         methods: ['GET', 'POST', 'OPTIONS'],
         allowedHeaders: ['Authorization', 'Content-Type'],
         preflightContinue: true,
      }),
   )

   // Orden de precedencia (ver diseño):
   // 1. OPTIONS /censo (preflight) -> 204 sin token
   // 2. ruta distinta de /censo o método distinto de GET -> 404 sin token
   app.use((req, res, next) => {
      if (req.method === 'OPTIONS' && req.path === CENSUS_PATH) {
         res.status(204).end()
         return
      }

      if (req.path !== CENSUS_PATH || req.method !== 'GET') {
         notFound(res)
         return
      }

      next()
   })

   app.get(CENSUS_PATH, (req, res) => {
      // 3. GET /censo sin dni, dni vacío o con parámetros adicionales -> 501 sin token
      const query = req.query ?? {}
      const keys = Object.keys(query)
      const dniValue = query.dni
      const dniValido =
         keys.length === 1 &&
         keys[0] === 'dni' &&
         typeof dniValue === 'string' &&
         dniValue.trim() !== ''

      if (!dniValido) {
         res.status(501).json({ error: 'Not implemented' })
         return
      }

      // 4. autenticación -> 401 o 200
      if (!isAuthorized(req, token)) {
         res.status(401).json({ error: 'Unauthorized' })
         return
      }

      const dni = normalizeDni(dniValue)
      const personas = (repository.findByDni(dni) ?? []).map(toPersonaPublic)

      res.status(200).json({ total: personas.length, personas })
   })

   // Las rutas de la API del censo se registran antes de este manejador.
   app.use((req, res) => {
      notFound(res)
   })

   return app
}

module.exports = { createCensoApp }
