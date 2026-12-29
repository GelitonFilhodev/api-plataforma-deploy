export interface AppFormValues {
  name: string;
  repoUrl: string;
  branch: string;
  port: string;
}

export type AppFormErrors = Partial<Record<keyof AppFormValues, string>>;

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function validateAppForm(values: AppFormValues): AppFormErrors {
  const errors: AppFormErrors = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = "Informe o nome da aplicação";
  } else if (!/^[a-z0-9-]+$/.test(name)) {
    errors.name = "Use apenas letras minúsculas, números e hífen";
  }

  const repoUrl = values.repoUrl.trim();
  if (!repoUrl) {
    errors.repoUrl = "Informe a URL do repositório";
  } else if (!isHttpsUrl(repoUrl)) {
    errors.repoUrl = "A URL deve ser válida e começar com https://";
  }

  if (!values.branch.trim()) {
    errors.branch = "Informe a branch";
  }

  const portText = values.port.trim();
  const port = Number(portText);
  if (!portText) {
    errors.port = "Informe a porta";
  } else if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.port = "A porta deve ser um número inteiro entre 1 e 65535";
  }

  return errors;
}