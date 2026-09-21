import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getEnv } from "@/config/env";

let firebaseClientApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;

/**
 * Retorna as credenciais públicas do Firebase para uso no cliente (browser).
 */
export function getFirebaseClientConfig() {
  const env = getEnv();

  return {
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
}

/**
 * Inicializa e obtém a instância do Firebase Web Client SDK.
 * Apenas parâmetros públicos são utilizados aqui.
 */
export function getFirebaseClientApp(): FirebaseApp {
  if (firebaseClientApp) {
    return firebaseClientApp;
  }

  if (getApps().length > 0) {
    firebaseClientApp = getApp();
    return firebaseClientApp;
  }

  const config = getFirebaseClientConfig();

  if (!config.apiKey || !config.projectId) {
    throw new Error(
      "Credenciais públicas do Firebase não configuradas. Configure as variáveis NEXT_PUBLIC_FIREBASE_* no .env.local."
    );
  }

  firebaseClientApp = initializeApp(config);
  return firebaseClientApp;
}

/**
 * Retorna o serviço de autenticação do cliente.
 */
export function getFirebaseAuthClient(): Auth {
  if (!firebaseAuth) {
    const app = getFirebaseClientApp();
    firebaseAuth = getAuth(app);
  }

  return firebaseAuth;
}
