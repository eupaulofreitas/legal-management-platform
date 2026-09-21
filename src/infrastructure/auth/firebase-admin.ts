import { initializeApp, getApps, getApp, applicationDefault, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getEnv } from "@/config/env";

let adminApp: App | null = null;
let adminAuth: Auth | null = null;

/**
 * Inicializa e obtém a instância privilegiada do Firebase Admin SDK no servidor.
 *
 * Em ambientes gerenciados Google Cloud (Cloud Run, Cloud Functions), o Admin SDK
 * utiliza Application Default Credentials (ADC) automaticamente via Service Account do ambiente.
 *
 * Em ambiente local ou CI sem ADC configurado, o método falha de forma explícita e segura,
 * impedindo a execução de operações privilegiadas sem credenciais autênticas.
 */
export function getFirebaseAdminApp(): App {
  if (adminApp) {
    return adminApp;
  }

  if (getApps().length > 0) {
    adminApp = getApp();
    return adminApp;
  }

  const env = getEnv();
  const projectId = env.FIREBASE_PROJECT_ID ?? env.GCP_PROJECT_ID;

  if (!projectId) {
    throw new Error(
      "FIREBASE_PROJECT_ID ou GCP_PROJECT_ID não está configurado. Operações privilegiadas de backend foram bloqueadas por segurança."
    );
  }

  try {
    adminApp = initializeApp({
      credential: applicationDefault(),
      projectId,
    });
    return adminApp;
  } catch (error) {
    const originalMessage = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Falha na autenticação do Firebase Admin SDK: Application Default Credentials (ADC) não encontradas ou inválidas neste ambiente. ` +
      `Para desenvolvimento local, execute 'gcloud auth application-default login'. Detalhes: ${originalMessage}`
    );
  }
}

/**
 * Retorna o serviço de autenticação do Firebase Admin para validação de tokens JWT
 * e gerenciamento seguro de sessões no servidor.
 */
export function getFirebaseAdminAuth(): Auth {
  if (!adminAuth) {
    const app = getFirebaseAdminApp();
    adminAuth = getAuth(app);
  }

  return adminAuth;
}
