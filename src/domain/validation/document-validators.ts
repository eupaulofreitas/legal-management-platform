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
