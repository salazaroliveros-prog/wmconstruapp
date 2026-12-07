#!/bin/bash
# Script para iniciar Firebase Emulator Suite para wmconstruapp
# Ejecuta: Auth, Firestore UI en localhost (sin red externa)
# Presiona Ctrl+C para detener.

set -e

echo "🔥 Iniciando Firebase Emulator Suite para wmconstruapp..."
echo "   Auth:       http://localhost:9099"
echo "   Firestore:  http://localhost:8080"
echo "   UI Dashboard: http://localhost:4000"
echo ""

# Iniciar emuladores en background
npx firebase emulators:start --only auth,firestore --host=localhost --port=9099 &

# Wait for emulators to be ready (max 30s)
echo "⏳ Esperando a que los emuladores estén listos..."
for i in $(seq 1 30); do
  if curl -s "http://localhost:9099/.well-known/pem" > /dev/null 2>&1; then
    echo "✅ Emuladores listos!"
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "⚠️  Timeout esperando emuladores, pero continuando de todas formas..."
  fi
  sleep 1
done

echo ""
echo "========================================"
echo "📱 Para conectar tu app web:"
echo "   1. Copia .env.example a .env.local"
echo "   2. Asegúrate de que VITE_FIREBASE_AUTH_DOMAIN=localhost:9099"
echo "   3. Ejecuta: npm run dev"
echo "========================================"
echo ""
echo "🌐 Para ver el dashboard UI:"
echo "   Abre: http://localhost:4000 en tu navegador"
echo ""
echo "💡 Comandos útiles:"
echo "   - Detener: Ctrl+C"
echo "   - Revisar logs: npm run firebase:logs"
echo "   - Detener todo: npx firebase emulators:stop"
echo ""

# Mantener el script vivo hasta Ctrl+C
wait
