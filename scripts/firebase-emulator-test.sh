#!/bin/bash
# Script para probar Firebase Emulator Suite de forma rápida
# Inicia emuladores, crea un usuario de prueba y verifica flujo

set -e

PROJECT_ID="wmconstruapp-demo"
EMULATOR_AUTH="localhost:9099"
EMULATOR_FIRESTORE="localhost:8080"

echo "🔥 Iniciando emuladores..."
npx firebase emulators:start --only auth,firestore --project=$PROJECT_ID --host=localhost &
EMULATOR_PID=$!

# Wait for ready
echo "⏳ Esperando emuladores..."
sleep 10

echo ""
echo "📋 Creando usuario de prueba..."
# Usar la CLI del emulador para crear usuario
npx firebase emulators:exec --project="$PROJECT_ID" --only auth,firestore "admin auth create user testuser --display-name 'Test User'" 2>&1 || true

echo ""
echo "🌐 Tu app debe conectarse con:"
echo "   VITE_FIREBASE_AUTH_DOMAIN=$EMULATOR_AUTH"
echo "   VITE_FIREBASE_PROJECT_ID=$PROJECT_ID"
echo ""
echo "📊 Dashboard UI: http://localhost:4000"
echo ""
echo "⏳ Ejecutando app en modo desarrollo..."
echo "   Ejecuta 'npm run dev' en otro terminal"
echo ""
echo "⏳ Presiona Ctrl+C para detener emuladores en 30s..."

# Wait for interrupt
timeout 30 bash -c "while true; do sleep 1; done" 2>/dev/null || true

echo ""
echo "🛑 Deteniendo emuladores..."
npx firebase emulators:stop --project=$PROJECT_ID 2>/dev/null || true
echo "✅ Emuladores detenidos."
