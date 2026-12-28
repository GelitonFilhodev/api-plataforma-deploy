export interface EnvFormValues {
  key: string;
  value: string;
  isSecret: boolean;
}

export type EnvFormErrors = Partial<Record<"key" | "value", string>>;

export function validateEnvForm(
  values: EnvFormValues,
  existingKeys: string[],
): EnvFormErrors {
  const errors: EnvFormErrors = {};

  const key = values.key.trim();
  if (!key) {
    errors.key = "Informe a chave";
  } else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    errors.key = "Use letras, números e _ (não pode começar com número)";
  } else if (existingKeys.includes(key)) {
    errors.key = "Já existe uma variável com essa chave";
  }

  if (values.value === "") {
    errors.value = "Informe o valor";
  }

  return errors;
}