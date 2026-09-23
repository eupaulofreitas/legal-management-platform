/**
 * Validadores algorítmicos e funções puras de normalização de documentos e contatos.
 * Implementação determinística em TypeScript sem dependências externas.
 */

/**
 * Remove todos os caracteres não numéricos.
 */
export function normalizeDigits(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/\D/g, "");
}

/**
 * Normaliza e valida um CPF.
 * - Aceita entradas com ou sem máscara.
 * - Rejeita números com quantidade diferente de 11 dígitos.
 * - Rejeita sequências com todos os dígitos iguais.
 * - Valida os dois dígitos verificadores via algoritmo Módulo 11.
 */
export function validateCpf(cpfInput: string | null | undefined): boolean {
  const digits = normalizeDigits(cpfInput);

  if (digits.length !== 11) {
    return false;
  }

  // Rejeita sequências de dígitos repetidos conhecidas (ex: 00000000000, 11111111111)
  if (/^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  // Validação do 1º dígito verificador
  let sum1 = 0;
  for (let i = 0; i < 9; i++) {
    sum1 += Number(digits.charAt(i)) * (10 - i);
  }
  const remainder1 = (sum1 * 10) % 11;
  const expectedDigit1 = remainder1 === 10 || remainder1 === 11 ? 0 : remainder1;

  if (expectedDigit1 !== Number(digits.charAt(9))) {
    return false;
  }

  // Validação do 2º dígito verificador
  let sum2 = 0;
  for (let i = 0; i < 10; i++) {
    sum2 += Number(digits.charAt(i)) * (11 - i);
  }
  const remainder2 = (sum2 * 10) % 11;
  const expectedDigit2 = remainder2 === 10 || remainder2 === 11 ? 0 : remainder2;

  return expectedDigit2 === Number(digits.charAt(10));
}

/**
 * Normaliza e valida um CNPJ.
 * - Aceita entradas com ou sem máscara.
 * - Rejeita números com quantidade diferente de 14 dígitos.
 * - Rejeita sequências com todos os dígitos iguais.
 * - Valida os dois dígitos verificadores via algoritmo Módulo 11 com pesos.
 */
export function validateCnpj(cnpjInput: string | null | undefined): boolean {
  const digits = normalizeDigits(cnpjInput);

  if (digits.length !== 14) {
    return false;
  }

  // Rejeita sequências de dígitos repetidos conhecidas
  if (/^(\d)\1{13}$/.test(digits)) {
    return false;
  }

  // Pesos para o 1º dígito verificador
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum1 = 0;
  for (let i = 0; i < 12; i++) {
    sum1 += Number(digits.charAt(i)) * (weights1[i] as number);
  }
  const remainder1 = sum1 % 11;
  const expectedDigit1 = remainder1 < 2 ? 0 : 11 - remainder1;

  if (expectedDigit1 !== Number(digits.charAt(12))) {
    return false;
  }

  // Pesos para o 2º dígito verificador
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum2 = 0;
  for (let i = 0; i < 13; i++) {
    sum2 += Number(digits.charAt(i)) * (weights2[i] as number);
  }
  const remainder2 = sum2 % 11;
  const expectedDigit2 = remainder2 < 2 ? 0 : 11 - remainder2;

  return expectedDigit2 === Number(digits.charAt(13));
}

/**
 * Normaliza um número de telefone mantendo apenas os dígitos numéricos (DDD + número).
 */
export function normalizePhone(phone: string | null | undefined): string {
  return normalizeDigits(phone);
}

/**
 * Normaliza e-mail para minúsculas e sem espaços laterais.
 */
export function normalizeEmail(email: string | null | undefined): string {
  if (!email) return "";
  return email.trim().toLowerCase();
}

/**
 * Normaliza CEP para 8 dígitos numéricos.
 */
export function normalizePostalCode(cep: string | null | undefined): string {
  return normalizeDigits(cep);
}

/**
 * Normaliza um nome para comparação determinística em buscas de conflito.
 * Remove acentos (NFD), pontuações, caracteres especiais, reduz espaços múltiplos e converte para minúsculas.
 */
export function normalizeSearchName(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Mascara CPF ou CNPJ para conformidade com a LGPD e snapshots seguros.
 * CPF: 123.***.***-01
 * CNPJ: 12.***.***-0001-95
 */
export function maskDocument(document: string | null | undefined): string {
  const digits = normalizeDigits(document);
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.***.***-${digits.slice(9, 11)}`;
  }
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.***.***/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
  }
  if (!digits) return "";
  return digits.length > 4 ? `${digits.slice(0, 2)}***${digits.slice(-2)}` : "***";
}

/**
 * Mascara e-mail ou telefone para snapshots e evidências sem exposição desnecessária de PII.
 * Email: c***@empresa.com.br
 * Telefone: (11) ****-1234
 */
export function maskContact(contact: string | null | undefined, type: "email" | "phone" = "email"): string {
  if (!contact) return "";
  const trimmed = contact.trim();
  if (type === "email" || trimmed.includes("@")) {
    const parts = trimmed.split("@");
    if (parts.length !== 2) return "***";
    const [user, domain] = parts;
    const maskedUser = (user && user.length > 1) ? `${user.charAt(0)}***` : "***";
    return `${maskedUser}@${domain}`;
  }

  // Telefone
  const digits = normalizeDigits(trimmed);
  if (digits.length >= 10) {
    const ddd = digits.slice(0, 2);
    const lastDigits = digits.slice(-4);
    return `(${ddd}) ****-${lastDigits}`;
  }
  return "***";
}

/**
 * Normaliza número de processo judicial ou administrativo, mantendo apenas caracteres alfanuméricos.
 */
export function normalizeProcessNumber(processNumber: string | null | undefined): string {
  if (!processNumber) return "";
  return processNumber.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

/**
 * Valida deterministicamente número de processo judicial no padrão CNJ (Resolução 65/2008).
 * Formato esperado: NNNNNNN-DD.AAAA.J.TR.OOOO (20 dígitos).
 * Algoritmo: Módulo 97 Base 10 (ISO 7064).
 */
export function validateCnjProcessNumber(processNumber: string | null | undefined): boolean {
  if (!processNumber) return false;
  const digits = normalizeDigits(processNumber);
  if (digits.length !== 20) return false;

  const n = digits.substring(0, 7);
  const dd = digits.substring(7, 9);
  const aaaa = digits.substring(9, 13);
  const j = digits.substring(13, 14);
  const tr = digits.substring(14, 16);
  const oooo = digits.substring(16, 20);

  const year = Number(aaaa);
  if (year < 1900 || year > 2100) return false;

  const segment = Number(j);
  if (segment < 1 || segment > 9) return false;

  // Monta a sequência base de 18 dígitos: NNNNNNN + AAAA + J + TR + OOOO
  const baseSequence = `${n}${aaaa}${j}${tr}${oooo}`;
  const remainder = BigInt(baseSequence + "00") % 97n;
  const expectedDvNumber = 98n - remainder;
  const expectedDv = expectedDvNumber.toString().padStart(2, "0");

  return dd === expectedDv;
}

/**
 * Formata um número CNJ normalizado de 20 dígitos para exibição: NNNNNNN-DD.AAAA.J.TR.OOOO
 */
export function formatCnjProcessNumber(processNumber: string | null | undefined): string {
  if (!processNumber) return "";
  const digits = normalizeDigits(processNumber);
  if (digits.length !== 20) return processNumber;
  return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13, 14)}.${digits.slice(14, 16)}.${digits.slice(16, 20)}`;
}
