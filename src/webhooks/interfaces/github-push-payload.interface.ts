export interface GitHubPushPayload {
  ref?: string;
  after?: string;
  deleted?: boolean;
  repository?: {
    clone_url?: string;
    html_url?: string;
    full_name?: string;
  };
}

export interface TriggeredWebhookDeployment {
  appId: number;
  deploymentId: number;
  commitHash: string;
  status: string;
}

export interface WebhookHandlingResult {
  status: 'pong' | 'ignored' | 'queued';
  message?: string;
  reason?: string;
  triggered?: number;
  deployments?: TriggeredWebhookDeployment[];
}